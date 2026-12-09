"""
Shared Pydantic validators and pagination schemas.
"""

import re
from typing import Optional
from urllib.parse import urlparse

from pydantic import BaseModel, Field

HTTP_URL_REGEX = re.compile(r"^https?://[^\s]+$", re.IGNORECASE)
EMAIL_REGEX = re.compile(
    r"^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@"
    r"[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?"
    r"(?:\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)+$",
    re.IGNORECASE,
)


def normalize_email_address(value: str, field_name: str = "Email") -> str:
    """Normalize an email address and reject malformed input."""
    if not isinstance(value, str):
        raise ValueError(f"{field_name} must be a string.")
    cleaned = value.strip().lower()
    local_part, separator, _ = cleaned.rpartition("@")
    if (
        len(cleaned) > 254
        or not separator
        or len(local_part) > 64
        or local_part.startswith(".")
        or local_part.endswith(".")
        or ".." in local_part
        or not EMAIL_REGEX.fullmatch(cleaned)
    ):
        raise ValueError(f"{field_name} must be a valid email address.")
    return cleaned


def validate_optional_http_url(value: Optional[str], field_name: str = "URL") -> Optional[str]:
    """Validate optional HTTP/HTTPS URLs matching PostgreSQL `^https?://` constraints."""
    if value is None:
        return None
    if not isinstance(value, str):
        raise ValueError(f"{field_name} must be a string.")
    cleaned = value.strip()
    if not cleaned:
        return None
    if len(cleaned) > 2048:
        raise ValueError(f"{field_name} must be at most 2048 characters.")
    if not HTTP_URL_REGEX.match(cleaned):
        raise ValueError(f"{field_name} must start with http:// or https:// and contain no spaces.")
    parsed = urlparse(cleaned)
    if parsed.scheme.lower() not in ("http", "https") or not parsed.netloc:
        raise ValueError(f"{field_name} must be a valid HTTP or HTTPS URL.")
    return cleaned


def validate_non_empty_text(value: str, field_name: str = "Field") -> str:
    """Strip whitespace and ensure text is non-empty."""
    if not isinstance(value, str):
        raise ValueError(f"{field_name} must be a string.")
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{field_name} cannot be empty.")
    return cleaned


class PaginationMeta(BaseModel):
    """Pagination metadata returned by list endpoints."""

    page: int = Field(ge=1)
    limit: int = Field(ge=1)
    total: int = Field(ge=0)
    total_pages: int = Field(ge=0)
