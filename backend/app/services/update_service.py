from typing import Optional

from postgrest.exceptions import APIError

from app.core.exceptions import translate_postgrest_error
from app.database.connection import get_supabase_client
from app.schemas.update import UpdateCategory


def list_updates(
    category: Optional[UpdateCategory] = None,
    limit: int = 100,
) -> dict:
    query = (
        get_supabase_client()
        .table("updates")
        .select(
            "id,slug,display_date,published_date,category,title,description,"
            "pod_id,tag,created_at,pods(id,slug,number,badge,name)",
            count="exact",
        )
        .eq("is_published", True)
    )
    if category is not None:
        query = query.eq("category", category)

    try:
        response = (
            query.order("published_date", desc=True, nullsfirst=False)
            .order("created_at", desc=True)
            .range(0, limit - 1)
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc

    rows = response.data or []
    items = [
        {
            **row,
            "pod": row.get("pods"),
        }
        for row in rows
    ]
    return {
        "items": items,
        "total": response.count if response.count is not None else len(items),
    }
