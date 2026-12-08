"""
Business logic and Supabase query service for Publications & Research Outputs (`public.outputs`).
"""

import logging
import math
from datetime import date
from typing import Any, Dict, List, Optional, Union
from uuid import UUID

from postgrest.exceptions import APIError
from supabase import Client

from app.core.exceptions import (
    ResourceNotFoundError,
    translate_postgrest_error,
)
from app.database.connection import get_supabase_client, get_supabase_user_client
from app.schemas.output import OutputCreate, OutputPatch, OutputUpdate
from app.utils.output_status import _is_published_output
from app.utils.slug import resolve_unique_slug

logger = logging.getLogger("aiac.outputs")

ALLOWED_OUTPUT_SORT_FIELDS = {"published_date", "created_at", "updated_at", "title"}


def _ensure_project_exists(client: Client, project_id: UUID) -> Dict[str, Any]:
    """Verify that the referenced project exists in `public.projects`."""
    try:
        resp = (
            client.table("projects")
            .select("id, slug, title, status, pod_id")
            .eq("id", str(project_id))
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc

    if not resp.data:
        raise ResourceNotFoundError(f"Project '{project_id}' was not found.")
    return resp.data[0]


def _get_existing_output_row(client: Client, output_id: UUID) -> Dict[str, Any]:
    """Fetch a single output row by UUID or raise ResourceNotFoundError."""
    try:
        resp = (
            client.table("outputs")
            .select("*")
            .eq("id", str(output_id))
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc

    if not resp.data:
        raise ResourceNotFoundError(f"Research output '{output_id}' was not found.")
    return resp.data[0]


def _fetch_projects_map(client: Client, project_ids: List[str]) -> Dict[str, Dict[str, Any]]:
    """Batch-fetch minimal project summaries for a list of project IDs."""
    if not project_ids:
        return {}
    try:
        resp = (
            client.table("projects")
            .select("id, slug, title, status, pod_id")
            .in_("id", project_ids)
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc
    return {str(row["id"]): row for row in (resp.data or [])}


def _fetch_authors_by_output(
    client: Client,
    output_ids: List[str],
) -> Dict[str, List[Dict[str, Any]]]:
    """Batch-fetch ordered author profiles for a list of output IDs."""
    if not output_ids:
        return {}

    try:
        links_resp = (
            client.table("output_authors")
            .select("output_id, person_id, author_order")
            .in_("output_id", output_ids)
            .order("author_order", desc=False)
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc
    link_rows = links_resp.data or []
    if not link_rows:
        return {}

    person_ids = list({str(row["person_id"]) for row in link_rows})
    try:
        people_resp = (
            client.table("people")
            .select("id, slug, name, category, affiliation, assigned_pod_label, github_url")
            .in_("id", person_ids)
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc
    people_map = {str(p["id"]): p for p in (people_resp.data or [])}

    grouped: Dict[str, List[Dict[str, Any]]] = {oid: [] for oid in output_ids}
    for link in link_rows:
        oid = str(link["output_id"])
        pid = str(link["person_id"])
        person = people_map.get(pid)
        if person is None:
            continue
        grouped.setdefault(oid, []).append(
            {
                "person_id": person["id"],
                "slug": person["slug"],
                "name": person["name"],
                "author_order": link["author_order"],
                "category": person.get("category"),
                "affiliation": person.get("affiliation"),
                "assigned_pod_label": person.get("assigned_pod_label"),
                "github_url": person.get("github_url"),
            }
        )

    for oid in grouped:
        grouped[oid].sort(key=lambda item: item["author_order"])

    return grouped


def enrich_output_rows(client: Client, rows: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Attach related project summary, ordered authors, and frontend links to output rows."""
    if not rows:
        return []

    output_ids = [str(row["id"]) for row in rows]
    project_ids = list({str(row["project_id"]) for row in rows if row.get("project_id")})

    projects_map = _fetch_projects_map(client, project_ids)
    authors_map = _fetch_authors_by_output(client, output_ids)

    enriched: List[Dict[str, Any]] = []
    for row in rows:
        oid = str(row["id"])
        pid = str(row["project_id"]) if row.get("project_id") else None
        exposed_pdf_url = row.get("pdf_url") if _is_published_output(row) else None
        enriched.append(
            {
                "id": row["id"],
                "slug": row["slug"],
                "project_id": row.get("project_id"),
                "type": row["type"],
                "title": row["title"],
                "authors_display": row["authors_display"],
                "display_date": row["display_date"],
                "published_date": row.get("published_date"),
                "status": row["status"],
                "summary": row["summary"],
                "pdf_url": exposed_pdf_url,
                "code_url": row.get("code_url"),
                "demo_url": row.get("demo_url"),
                "created_at": row["created_at"],
                "updated_at": row["updated_at"],
                "project": projects_map.get(pid) if pid else None,
                "authors": authors_map.get(oid, []),
                "links": {
                    "pdf": exposed_pdf_url,
                    "code": row.get("code_url"),
                    "demo": row.get("demo_url"),
                },
            }
        )
    return enriched


def create_output(payload: OutputCreate, access_token: str) -> Dict[str, Any]:
    """Create a publication or research output in `public.outputs`."""
    client = get_supabase_user_client(access_token)

    if payload.project_id is not None:
        _ensure_project_exists(client, payload.project_id)

    slug = resolve_unique_slug(
        client=client,
        table_name="outputs",
        title=payload.title,
        requested_slug=payload.slug,
    )

    insert_data = payload.model_dump()
    insert_data["slug"] = slug
    if payload.project_id is not None:
        insert_data["project_id"] = str(payload.project_id)
    if payload.published_date is not None:
        insert_data["published_date"] = payload.published_date.isoformat()

    try:
        resp = client.table("outputs").insert(insert_data).execute()
    except APIError as exc:
        raise translate_postgrest_error(
            exc,
            conflict_message=f"A research output with slug '{slug}' already exists.",
            foreign_key_message=f"Referenced project '{payload.project_id}' does not exist.",
        ) from exc

    if not resp.data:
        raise RuntimeError("Research output creation returned no data.")

    return enrich_output_rows(client, [resp.data[0]])[0]


def list_outputs(
    *,
    search: Optional[str] = None,
    output_type: Optional[str] = None,
    project_id: Optional[UUID] = None,
    status_filter: Optional[str] = None,
    published_date: Optional[date] = None,
    published_from: Optional[date] = None,
    published_to: Optional[date] = None,
    sort_by: str = "published_date",
    sort_order: str = "desc",
    page: int = 1,
    limit: int = 20,
) -> Dict[str, Any]:
    """Retrieve paginated, filtered, and sorted research outputs."""
    client = get_supabase_client()
    query = client.table("outputs").select("*", count="exact")

    if search and search.strip():
        query = query.ilike("title", f"%{search.strip()}%")
    if output_type is not None:
        query = query.eq("type", output_type)
    if project_id is not None:
        query = query.eq("project_id", str(project_id))
    if status_filter and status_filter.strip():
        query = query.ilike("status", f"%{status_filter.strip()}%")
    if published_date is not None:
        query = query.eq("published_date", published_date.isoformat())
    if published_from is not None:
        query = query.gte("published_date", published_from.isoformat())
    if published_to is not None:
        query = query.lte("published_date", published_to.isoformat())

    order_field = sort_by if sort_by in ALLOWED_OUTPUT_SORT_FIELDS else "published_date"
    descending = sort_order.lower() != "asc"
    if order_field == "published_date":
        query = query.order(order_field, desc=descending, nullsfirst=False)
    else:
        query = query.order(order_field, desc=descending)

    offset = (page - 1) * limit
    query = query.range(offset, offset + limit - 1)

    try:
        resp = query.execute()
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc

    rows: List[Dict[str, Any]] = resp.data or []
    total = resp.count if resp.count is not None else len(rows)
    total_pages = math.ceil(total / limit) if total > 0 else 0

    return {
        "items": enrich_output_rows(client, rows),
        "pagination": {
            "page": page,
            "limit": limit,
            "total": total,
            "total_pages": total_pages,
        },
    }


def get_output_by_id(output_id: UUID) -> Dict[str, Any]:
    """Retrieve a single research output by UUID with full details and authors."""
    client = get_supabase_client()
    row = _get_existing_output_row(client, output_id)
    return enrich_output_rows(client, [row])[0]


def get_output_by_slug(slug: str) -> Dict[str, Any]:
    """Retrieve a single research output by its unique slug."""
    client = get_supabase_client()
    normalized_slug = slug.strip().lower()
    try:
        resp = (
            client.table("outputs")
            .select("*")
            .eq("slug", normalized_slug)
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc

    if not resp.data:
        raise ResourceNotFoundError(
            f"Research output with slug '{normalized_slug}' was not found."
        )
    return enrich_output_rows(client, [resp.data[0]])[0]


def list_outputs_by_project(
    project_id: UUID,
    *,
    output_type: Optional[str] = None,
    sort_by: str = "published_date",
    sort_order: str = "desc",
    page: int = 1,
    limit: int = 20,
) -> Dict[str, Any]:
    """Retrieve all outputs associated with a specific project."""
    client = get_supabase_client()
    _ensure_project_exists(client, project_id)
    return list_outputs(
        project_id=project_id,
        output_type=output_type,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        limit=limit,
    )


def update_output(
    output_id: UUID,
    payload: Union[OutputUpdate, OutputPatch],
    access_token: str,
) -> Dict[str, Any]:
    """Update an existing research output (supports full PUT and partial PATCH)."""
    client = get_supabase_user_client(access_token)
    existing = _get_existing_output_row(client, output_id)

    if isinstance(payload, OutputPatch):
        update_data = payload.model_dump(exclude_unset=True)
    else:
        update_data = payload.model_dump()
        if update_data.get("slug") is None:
            update_data["slug"] = existing["slug"]

    if "project_id" in update_data and update_data["project_id"] is not None:
        _ensure_project_exists(client, update_data["project_id"])
        update_data["project_id"] = str(update_data["project_id"])

    if "published_date" in update_data and update_data["published_date"] is not None:
        update_data["published_date"] = update_data["published_date"].isoformat()

    if "slug" in update_data and update_data["slug"] is not None:
        update_data["slug"] = resolve_unique_slug(
            client=client,
            table_name="outputs",
            title=update_data.get("title", existing["title"]),
            requested_slug=update_data["slug"],
            exclude_id=str(output_id),
        )

    try:
        resp = (
            client.table("outputs")
            .update(update_data)
            .eq("id", str(output_id))
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(
            exc,
            conflict_message="A research output with this slug already exists.",
            foreign_key_message="Referenced project does not exist.",
        ) from exc

    if not resp.data:
        raise ResourceNotFoundError(f"Research output '{output_id}' was not found.")

    return enrich_output_rows(client, [resp.data[0]])[0]


def delete_output(output_id: UUID, access_token: str) -> None:
    """
    Delete a research output.
    Related `output_authors` rows are removed automatically via `ON DELETE CASCADE`.
    """
    client = get_supabase_user_client(access_token)
    _get_existing_output_row(client, output_id)

    try:
        client.table("outputs").delete().eq("id", str(output_id)).execute()
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc
