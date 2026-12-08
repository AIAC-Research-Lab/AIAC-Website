"""
Authentication and authorization dependencies using Supabase Auth JWTs.

Follows the project's RLS security model defined in 001_initial_schema.sql:
- Public read operations use anon/public RLS access.
- Write operations require a valid Supabase access token whose server-managed
  `app_metadata.role` is `'admin'` or `'faculty'`.
- Client-editable `user_metadata` is never trusted for authorization.
"""

import logging
from dataclasses import dataclass
from typing import Optional

from fastapi import Depends, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.exceptions import (
    ConfigurationError,
    ForbiddenError,
    UnauthorizedError,
)
from app.database.connection import get_supabase_client

logger = logging.getLogger("aiac.auth")

ALLOWED_WRITE_ROLES = ("admin", "faculty")
_bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class AuthenticatedUser:
    """Verified Supabase user extracted from a validated JWT."""

    id: str
    email: Optional[str]
    role: Optional[str]
    access_token: str


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Security(_bearer_scheme),
) -> AuthenticatedUser:
    """
    Validate a Supabase Bearer JWT via Supabase Auth and return the user context.
    """
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise UnauthorizedError("Missing or invalid Authorization Bearer token.")

    token = credentials.credentials.strip()
    if not token:
        raise UnauthorizedError("Authorization token cannot be empty.")

    try:
        client = get_supabase_client()
    except RuntimeError as exc:
        raise ConfigurationError(
            "Authentication service is unavailable because Supabase is not configured."
        ) from exc

    try:
        user_response = client.auth.get_user(token)
    except Exception as exc:
        logger.warning("JWT validation failed: %s", type(exc).__name__)
        raise UnauthorizedError("Invalid or expired authentication token.") from exc

    user = getattr(user_response, "user", None)
    if user is None:
        raise UnauthorizedError("Invalid or expired authentication token.")

    app_metadata = getattr(user, "app_metadata", None) or {}
    role = app_metadata.get("role") if isinstance(app_metadata, dict) else None

    return AuthenticatedUser(
        id=str(getattr(user, "id", "")),
        email=getattr(user, "email", None),
        role=role,
        access_token=token,
    )


def require_admin_or_faculty(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> AuthenticatedUser:
    """
    Ensure the authenticated user has server-managed `app_metadata.role`
    set to `'admin'` or `'faculty'`.
    """
    if current_user.role not in ALLOWED_WRITE_ROLES:
        logger.warning(
            "Forbidden write attempt by user_id=%s with role=%s.",
            current_user.id,
            current_user.role,
        )
        raise ForbiddenError(
            "Insufficient permissions. Only admin or faculty users may perform this action."
        )

    return current_user
