"""
Business logic for Publication Author Management (`public.output_authors` & `public.people`).
"""

import logging
from typing import Any, Dict, List
from uuid import UUID

from postgrest.exceptions import APIError
from supabase import Client

from app.core.exceptions import (
    ConflictError,
    ResourceNotFoundError,
    translate_postgrest_error,
)
from app.database.connection import get_supabase_client, get_supabase_user_client
from app.schemas.output_author import (
    OutputAuthorsAddRequest,
    OutputAuthorsReorderRequest,
    OutputAuthorsReplaceRequest,
)
from app.services.output_service import enrich_output_rows

logger = logging.getLogger("aiac.output_authors")

PEOPLE_COLUMNS = "id, slug, name, category, affiliation, assigned_pod_label, github_url"


def _ensure_output_exists(client: Client, output_id: UUID) -> Dict[str, Any]:
    try:
        resp = (
            client.table("outputs")
            .select("id, authors_display")
            .eq("id", str(output_id))
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc

    if not resp.data:
        raise ResourceNotFoundError(f"Research output '{output_id}' was not found.")
    return resp.data[0]


def _ensure_people_exist(client: Client, person_ids: List[str]) -> Dict[str, Dict[str, Any]]:
    if not person_ids:
        return {}
    unique_ids = list(dict.fromkeys(person_ids))
    try:
        resp = (
            client.table("people")
            .select(PEOPLE_COLUMNS)
            .in_("id", unique_ids)
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc

    found_map = {str(row["id"]): row for row in (resp.data or [])}
    missing = [pid for pid in unique_ids if pid not in found_map]
    if missing:
        raise ResourceNotFoundError(
            f"Researcher(s) not found in people directory: {', '.join(missing)}"
        )
    return found_map


def _fetch_raw_output_authors(client: Client, output_id: UUID) -> List[Dict[str, Any]]:
    try:
        resp = (
            client.table("output_authors")
            .select("output_id, person_id, author_order")
            .eq("output_id", str(output_id))
            .order("author_order", desc=False)
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc
    return resp.data or []


def _build_ordered_author_list(
    client: Client,
    output_id: UUID,
) -> List[Dict[str, Any]]:
    raw_links = _fetch_raw_output_authors(client, output_id)
    if not raw_links:
        return []

    person_ids = [str(row["person_id"]) for row in raw_links]
    people_map = _ensure_people_exist(client, person_ids)

    authors: List[Dict[str, Any]] = []
    for link in raw_links:
        person = people_map[str(link["person_id"])]
        authors.append(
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
    authors.sort(key=lambda item: item["author_order"])
    return authors


def _sync_authors_display(
    client: Client,
    output_id: UUID,
    fallback_display: str,
) -> Dict[str, Any]:
    """
    Re-read ordered authors and synchronize `outputs.authors_display`
    when structured authors exist.
    """
    authors = _build_ordered_author_list(client, output_id)
    if authors:
        authors_display = ", ".join(author["name"] for author in authors)
        try:
            client.table("outputs").update({"authors_display": authors_display}).eq(
                "id", str(output_id)
            ).execute()
        except APIError as exc:
            raise translate_postgrest_error(exc) from exc
    else:
        authors_display = fallback_display

    return {
        "output_id": output_id,
        "authors_display": authors_display,
        "authors": authors,
    }


def _replace_rows_with_rollback(
    client: Client,
    output_id: UUID,
    old_rows: List[Dict[str, Any]],
    new_rows: List[Dict[str, Any]],
) -> None:
    """
    Safely replace `output_authors` rows for `output_id` without violating
    `uq_output_authors_order` during order swaps, restoring `old_rows` on failure.
    """
    try:
        client.table("output_authors").delete().eq("output_id", str(output_id)).execute()
        if new_rows:
            client.table("output_authors").insert(new_rows).execute()
    except APIError as exc:
        logger.warning("Author replacement failed for output_id=%s; attempting rollback.", output_id)
        if old_rows:
            try:
                client.table("output_authors").delete().eq(
                    "output_id", str(output_id)
                ).execute()
                client.table("output_authors").insert(old_rows).execute()
            except Exception:
                logger.exception("Rollback failed for output_id=%s.", output_id)
        raise translate_postgrest_error(
            exc,
            conflict_message="Duplicate author or conflicting author_order detected.",
            foreign_key_message="Referenced output or researcher does not exist.",
        ) from exc


def get_output_authors(output_id: UUID) -> Dict[str, Any]:
    """Retrieve ordered authors for a publication/output."""
    client = get_supabase_client()
    output_row = _ensure_output_exists(client, output_id)
    authors = _build_ordered_author_list(client, output_id)
    return {
        "output_id": output_id,
        "authors_display": output_row["authors_display"],
        "authors": authors,
    }


def add_authors(
    output_id: UUID,
    payload: OutputAuthorsAddRequest,
    access_token: str,
) -> Dict[str, Any]:
    """Add one or multiple researchers as authors of an output."""
    client = get_supabase_user_client(access_token)
    output_row = _ensure_output_exists(client, output_id)

    requested_items = payload.authors or []
    requested_person_ids = [str(item.person_id) for item in requested_items]
    if len(set(requested_person_ids)) != len(requested_person_ids):
        raise ConflictError("Duplicate person_id in request payload.")

    _ensure_people_exist(client, requested_person_ids)

    existing_rows = _fetch_raw_output_authors(client, output_id)
    existing_person_ids = {str(row["person_id"]) for row in existing_rows}
    existing_orders = {int(row["author_order"]) for row in existing_rows}

    already_linked = [pid for pid in requested_person_ids if pid in existing_person_ids]
    if already_linked:
        raise ConflictError(
            f"Researcher(s) already assigned to this output: {', '.join(already_linked)}"
        )

    next_order = max(existing_orders, default=0) + 1
    used_orders = set(existing_orders)
    rows_to_insert: List[Dict[str, Any]] = []

    for item in requested_items:
        order_val = item.author_order
        if order_val is None:
            while next_order in used_orders:
                next_order += 1
            order_val = next_order
            next_order += 1
        elif order_val in used_orders:
            raise ConflictError(
                f"Author order {order_val} is already assigned for this output."
            )

        used_orders.add(order_val)
        rows_to_insert.append(
            {
                "output_id": str(output_id),
                "person_id": str(item.person_id),
                "author_order": order_val,
            }
        )

    try:
        client.table("output_authors").insert(rows_to_insert).execute()
    except APIError as exc:
        raise translate_postgrest_error(
            exc,
            conflict_message="Author or author_order already exists for this output.",
            foreign_key_message="Referenced output or researcher does not exist.",
        ) from exc

    return _sync_authors_display(client, output_id, output_row["authors_display"])


def replace_authors(
    output_id: UUID,
    payload: OutputAuthorsReplaceRequest,
    access_token: str,
) -> Dict[str, Any]:
    """Safely replace the complete author list for an output."""
    client = get_supabase_user_client(access_token)
    output_row = _ensure_output_exists(client, output_id)

    person_ids = [str(entry.person_id) for entry in payload.authors]
    _ensure_people_exist(client, person_ids)

    old_rows = _fetch_raw_output_authors(client, output_id)
    new_rows = [
        {
            "output_id": str(output_id),
            "person_id": str(entry.person_id),
            "author_order": entry.author_order,
        }
        for entry in payload.authors
    ]

    _replace_rows_with_rollback(client, output_id, old_rows, new_rows)
    return _sync_authors_display(client, output_id, output_row["authors_display"])


def reorder_authors(
    output_id: UUID,
    payload: OutputAuthorsReorderRequest,
    access_token: str,
) -> Dict[str, Any]:
    """Safely reorder authors of an output without triggering unique order conflicts."""
    client = get_supabase_user_client(access_token)
    output_row = _ensure_output_exists(client, output_id)

    old_rows = _fetch_raw_output_authors(client, output_id)
    if not old_rows:
        raise ResourceNotFoundError(
            f"No authors are currently assigned to output '{output_id}'."
        )

    existing_by_person = {str(row["person_id"]): int(row["author_order"]) for row in old_rows}
    updated_orders = dict(existing_by_person)

    for entry in payload.authors:
        pid = str(entry.person_id)
        if pid not in existing_by_person:
            raise ResourceNotFoundError(
                f"Researcher '{pid}' is not an author of output '{output_id}'."
            )
        updated_orders[pid] = entry.author_order

    if len(set(updated_orders.values())) != len(updated_orders):
        raise ConflictError("Duplicate author_order values after applying reorder.")

    new_rows = [
        {
            "output_id": str(output_id),
            "person_id": pid,
            "author_order": order,
        }
        for pid, order in sorted(updated_orders.items(), key=lambda kv: kv[1])
    ]

    _replace_rows_with_rollback(client, output_id, old_rows, new_rows)
    return _sync_authors_display(client, output_id, output_row["authors_display"])


def remove_author(
    output_id: UUID,
    person_id: UUID,
    access_token: str,
) -> None:
    """Remove an author from an output and synchronize `authors_display` if needed."""
    client = get_supabase_user_client(access_token)
    output_row = _ensure_output_exists(client, output_id)

    try:
        existing_link = (
            client.table("output_authors")
            .select("output_id, person_id")
            .eq("output_id", str(output_id))
            .eq("person_id", str(person_id))
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc

    if not existing_link.data:
        raise ResourceNotFoundError(
            f"Researcher '{person_id}' is not an author of output '{output_id}'."
        )

    try:
        (
            client.table("output_authors")
            .delete()
            .eq("output_id", str(output_id))
            .eq("person_id", str(person_id))
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc

    _sync_authors_display(client, output_id, output_row["authors_display"])


def get_person_outputs(person_id: UUID) -> Dict[str, Any]:
    """Retrieve a researcher's profile and all publications/outputs they authored."""
    client = get_supabase_client()
    people_map = _ensure_people_exist(client, [str(person_id)])
    person = people_map[str(person_id)]

    try:
        links_resp = (
            client.table("output_authors")
            .select("output_id")
            .eq("person_id", str(person_id))
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc

    output_ids = [str(row["output_id"]) for row in (links_resp.data or [])]
    if not output_ids:
        return {"person": person, "outputs": []}

    try:
        outputs_resp = (
            client.table("outputs")
            .select("*")
            .in_("id", output_ids)
            .order("published_date", desc=True, nullsfirst=False)
            .order("created_at", desc=True)
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc

    enriched_outputs = enrich_output_rows(client, outputs_resp.data or [])
    return {
        "person": person,
        "outputs": enriched_outputs,
    }
