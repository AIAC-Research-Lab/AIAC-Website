"""
Business logic and Supabase query service for Research Projects (`public.projects`).
"""

import logging
import math
from typing import Any, Dict, List, Optional, Union
from uuid import UUID

from postgrest.exceptions import APIError
from supabase import Client

from app.core.exceptions import (
    ConflictError,
    ResourceNotFoundError,
    translate_postgrest_error,
)
from app.database.connection import get_supabase_client, get_supabase_user_client
from app.schemas.project import ProjectCreate, ProjectPatch, ProjectUpdate
from app.utils.slug import resolve_unique_slug

logger = logging.getLogger("aiac.projects")

PROJECT_SELECT_WITH_POD = "*, pods(id, slug, number, badge, name)"
ALLOWED_PROJECT_SORT_FIELDS = {"created_at", "updated_at", "title", "cycle", "status"}


def _serialize_project(
    row: Dict[str, Any],
    pods_by_id: Optional[Dict[str, Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Normalize a database row into the API ProjectResponse shape."""
    pod_data = row.get("pods")
    if isinstance(pod_data, list):
        pod_data = pod_data[0] if pod_data else None
    if pod_data is None and pods_by_id is not None:
        pod_data = pods_by_id.get(str(row.get("pod_id")))

    return {
        "id": row["id"],
        "slug": row["slug"],
        "title": row["title"],
        "pod_id": row["pod_id"],
        "status": row["status"],
        "objective": row["objective"],
        "tech_stack": row.get("tech_stack") or [],
        "cycle": row["cycle"],
        "code_url": row.get("code_url"),
        "report_url": row.get("report_url"),
        "demo_url": row.get("demo_url"),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
        "pod": pod_data,
        "links": {
            "code": row.get("code_url"),
            "report": row.get("report_url"),
            "demo": row.get("demo_url"),
        },
    }


def _ensure_pod_exists(client: Client, pod_id: UUID) -> Dict[str, Any]:
    """Verify that the referenced research pod exists in `public.pods`."""
    try:
        resp = (
            client.table("pods")
            .select("id, slug, number, badge, name")
            .eq("id", str(pod_id))
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc

    if not resp.data:
        raise ResourceNotFoundError(f"Research pod '{pod_id}' was not found.")
    return resp.data[0]


def _get_existing_project_row(client: Client, project_id: UUID) -> Dict[str, Any]:
    """Fetch an existing project row by UUID or raise ResourceNotFoundError."""
    try:
        resp = (
            client.table("projects")
            .select(PROJECT_SELECT_WITH_POD)
            .eq("id", str(project_id))
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc

    if not resp.data:
        raise ResourceNotFoundError(f"Project '{project_id}' was not found.")
    return resp.data[0]


def create_project(payload: ProjectCreate, access_token: str) -> Dict[str, Any]:
    """Create a new research project in `public.projects` using the user's RLS context."""
    client = get_supabase_user_client(access_token)
    pod = _ensure_pod_exists(client, payload.pod_id)

    slug = resolve_unique_slug(
        client=client,
        table_name="projects",
        title=payload.title,
        requested_slug=payload.slug,
    )

    insert_data = payload.model_dump()
    insert_data["pod_id"] = str(payload.pod_id)
    insert_data["slug"] = slug

    try:
        resp = client.table("projects").insert(insert_data).execute()
    except APIError as exc:
        raise translate_postgrest_error(
            exc,
            conflict_message=f"A project with slug '{slug}' already exists.",
            foreign_key_message=f"Referenced pod '{payload.pod_id}' does not exist.",
        ) from exc

    if not resp.data:
        raise RuntimeError("Project creation returned no data.")

    created = resp.data[0]
    return _serialize_project(created, pods_by_id={str(pod["id"]): pod})


def list_projects(
    *,
    search: Optional[str] = None,
    pod_id: Optional[UUID] = None,
    pod_slug: Optional[str] = None,
    status_filter: Optional[str] = None,
    cycle: Optional[str] = None,
    sort_by: str = "created_at",
    sort_order: str = "desc",
    page: int = 1,
    limit: int = 20,
) -> Dict[str, Any]:
    """Retrieve paginated, filtered, and sorted research projects."""
    client = get_supabase_client()

    resolved_pod_id: Optional[str] = str(pod_id) if pod_id is not None else None
    if pod_slug is not None and resolved_pod_id is None:
        try:
            pod_resp = (
                client.table("pods")
                .select("id")
                .eq("slug", pod_slug.strip().lower())
                .execute()
            )
        except APIError as exc:
            raise translate_postgrest_error(exc) from exc
        if not pod_resp.data:
            return {
                "items": [],
                "pagination": {
                    "page": page,
                    "limit": limit,
                    "total": 0,
                    "total_pages": 0,
                },
            }
        resolved_pod_id = str(pod_resp.data[0]["id"])

    query = client.table("projects").select(PROJECT_SELECT_WITH_POD, count="exact")

    if search and search.strip():
        query = query.ilike("title", f"%{search.strip()}%")
    if resolved_pod_id is not None:
        query = query.eq("pod_id", resolved_pod_id)
    if status_filter is not None:
        query = query.eq("status", status_filter)
    if cycle and cycle.strip():
        query = query.eq("cycle", cycle.strip())

    order_field = sort_by if sort_by in ALLOWED_PROJECT_SORT_FIELDS else "created_at"
    descending = sort_order.lower() != "asc"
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
        "items": [_serialize_project(row) for row in rows],
        "pagination": {
            "page": page,
            "limit": limit,
            "total": total,
            "total_pages": total_pages,
        },
    }


def get_project_by_id(project_id: UUID) -> Dict[str, Any]:
    """Retrieve a single research project by UUID."""
    client = get_supabase_client()
    row = _get_existing_project_row(client, project_id)
    return _serialize_project(row)


def get_project_by_slug(slug: str) -> Dict[str, Any]:
    """Retrieve a single research project by its unique slug."""
    client = get_supabase_client()
    normalized_slug = slug.strip().lower()
    try:
        resp = (
            client.table("projects")
            .select(PROJECT_SELECT_WITH_POD)
            .eq("slug", normalized_slug)
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc

    if not resp.data:
        raise ResourceNotFoundError(f"Project with slug '{normalized_slug}' was not found.")
    return _serialize_project(resp.data[0])


def update_project(
    project_id: UUID,
    payload: Union[ProjectUpdate, ProjectPatch],
    access_token: str,
) -> Dict[str, Any]:
    """Update an existing project (supports full PUT and partial PATCH)."""
    client = get_supabase_user_client(access_token)
    existing = _get_existing_project_row(client, project_id)

    if isinstance(payload, ProjectPatch):
        update_data = payload.model_dump(exclude_unset=True)
    else:
        update_data = payload.model_dump()
        if update_data.get("slug") is None:
            update_data["slug"] = existing["slug"]

    pod_summary = existing.get("pods")
    if "pod_id" in update_data and update_data["pod_id"] is not None:
        pod_summary = _ensure_pod_exists(client, update_data["pod_id"])
        update_data["pod_id"] = str(update_data["pod_id"])

    if "slug" in update_data and update_data["slug"] is not None:
        update_data["slug"] = resolve_unique_slug(
            client=client,
            table_name="projects",
            title=update_data.get("title", existing["title"]),
            requested_slug=update_data["slug"],
            exclude_id=str(project_id),
        )

    try:
        resp = (
            client.table("projects")
            .update(update_data)
            .eq("id", str(project_id))
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(
            exc,
            conflict_message="A project with this slug already exists.",
            foreign_key_message="Referenced research pod does not exist.",
        ) from exc

    if not resp.data:
        raise ResourceNotFoundError(f"Project '{project_id}' was not found.")

    updated_row = resp.data[0]
    pods_by_id = (
        {str(pod_summary["id"]): pod_summary}
        if isinstance(pod_summary, dict) and "id" in pod_summary
        else None
    )
    return _serialize_project(updated_row, pods_by_id=pods_by_id)


def delete_project(project_id: UUID, access_token: str) -> None:
    """
    Delete a project safely.
    Related outputs have `ON DELETE SET NULL` per schema; any `RESTRICT`
    relationship errors are surfaced as `409 Conflict`.
    """
    client = get_supabase_user_client(access_token)
    _get_existing_project_row(client, project_id)

    try:
        resp = (
            client.table("projects")
            .delete()
            .eq("id", str(project_id))
            .execute()
        )
    except APIError as exc:
        if getattr(exc, "code", None) == "23503":
            raise ConflictError(
                "Project cannot be deleted because it is still referenced by related records."
            ) from exc
        raise translate_postgrest_error(exc, foreign_key_is_conflict=True) from exc

    if resp.data == []:
        # PostgREST returns empty list when no matching row was deleted (e.g. race condition)
        logger.info("Delete completed for project_id=%s.", project_id)
