"""
Slug generation, sanitization, and uniqueness resolution helpers.
"""

import re
from typing import Optional
from uuid import uuid4

from postgrest.exceptions import APIError
from supabase import Client

from app.core.exceptions import ConflictError, translate_postgrest_error

SLUG_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


def slugify(text: str, max_length: int = 80) -> str:
    """Convert arbitrary text into a clean lowercase hyphenated URL slug."""
    normalized = text.strip().lower()
    normalized = re.sub(r"[^a-z0-9]+", "-", normalized)
    normalized = normalized.strip("-")
    if not normalized:
        normalized = f"item-{uuid4().hex[:8]}"
    if len(normalized) > max_length:
        normalized = normalized[:max_length].rstrip("-")
    return normalized or f"item-{uuid4().hex[:8]}"


def normalize_and_validate_slug(raw_slug: str) -> str:
    """Normalize and validate an explicitly supplied slug."""
    cleaned = raw_slug.strip().lower()
    if not cleaned or not SLUG_PATTERN.match(cleaned):
        raise ValueError(
            "Slug must contain only lowercase letters, numbers, and single hyphens."
        )
    if len(cleaned) > 120:
        raise ValueError("Slug must be at most 120 characters.")
    return cleaned


def resolve_unique_slug(
    client: Client,
    table_name: str,
    title: str,
    requested_slug: Optional[str] = None,
    exclude_id: Optional[str] = None,
) -> str:
    """
    Resolve a unique slug for `table_name`.

    - If `requested_slug` is provided and already exists (for another row),
      raises `ConflictError`.
    - If `requested_slug` is omitted, auto-generates a slug from `title` and
      appends numeric suffixes (`-2`, `-3`, ...) if needed.
    """
    if requested_slug is not None:
        query = (
            client.table(table_name)
            .select("id")
            .eq("slug", requested_slug)
        )
        if exclude_id is not None:
            query = query.neq("id", exclude_id)
        try:
            existing = query.execute()
        except APIError as exc:
            raise translate_postgrest_error(exc) from exc
        if existing.data:
            raise ConflictError(
                f"Slug '{requested_slug}' is already in use."
            )
        return requested_slug

    base_slug = slugify(title)
    try:
        existing_resp = (
            client.table(table_name)
            .select("id, slug")
            .like("slug", f"{base_slug}%")
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc
    existing_slugs = {
        row["slug"]
        for row in (existing_resp.data or [])
        if exclude_id is None or str(row.get("id")) != str(exclude_id)
    }

    if base_slug not in existing_slugs:
        return base_slug

    counter = 2
    while f"{base_slug}-{counter}" in existing_slugs and counter < 1000:
        counter += 1

    candidate = f"{base_slug}-{counter}"
    if candidate in existing_slugs:
        return f"{base_slug}-{uuid4().hex[:6]}"
    return candidate
