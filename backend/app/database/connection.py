"""
Database Connection Foundation for AIAC Backend.
Manages initialization of the Supabase PostgreSQL client.
"""

import logging
from typing import Optional
from supabase import create_client, Client, ClientOptions
from app.core.config import settings

logger = logging.getLogger("aiac.database")

# Internal singleton client reference
_supabase_client: Optional[Client] = None


def get_supabase_client() -> Client:
    """
    Returns an initialized Supabase client singleton.

    Raises:
        RuntimeError: If Supabase credentials are missing or set to placeholder values.
    """
    global _supabase_client

    if _supabase_client is not None:
        return _supabase_client

    if not settings.is_supabase_configured:
        error_msg = (
            "Supabase client cannot be initialized: SUPABASE_URL or SUPABASE_KEY is missing "
            "or set to template placeholders. Please configure your valid Supabase project "
            "credentials in backend/.env"
        )
        logger.error(error_msg)
        raise RuntimeError(error_msg)

    try:
        _supabase_client = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
        logger.info("Supabase client initialized successfully.")
        return _supabase_client
    except Exception as exc:
        # Avoid leaking raw credentials in error messages or logs
        logger.error("Failed to initialize Supabase client: %s", str(exc))
        raise RuntimeError("Database connection initialization failed. Verify your Supabase URL and network connectivity.") from exc


def is_database_configured() -> bool:
    """Helper to check if database credentials have been configured without attempting a connection."""
    return settings.is_supabase_configured


# Separate privileged client for backend-only operations
_admin_supabase_client: Optional[Client] = None


def get_supabase_admin_client() -> Client:
    """
    Returns a backend-only Supabase client using the service-role key.
    Never expose this client or its key to the frontend.
    """
    global _admin_supabase_client

    if _admin_supabase_client is not None:
        return _admin_supabase_client

    placeholder_indicators = ["your-project-id", "your_supabase", "example"]
    if (
        not settings.is_supabase_configured
        or not settings.SUPABASE_SERVICE_ROLE_KEY
        or any(
            indicator in settings.SUPABASE_SERVICE_ROLE_KEY.lower()
            for indicator in placeholder_indicators
        )
    ):
        raise RuntimeError(
            "Supabase service-role credentials are not configured."
        )

    try:
        _admin_supabase_client = create_client(
            settings.SUPABASE_URL,
            settings.SUPABASE_SERVICE_ROLE_KEY
        )
        logger.info("Supabase admin client initialized successfully.")
        return _admin_supabase_client

    except Exception as exc:
        logger.error("Failed to initialize Supabase admin client.")
        raise RuntimeError(
            "Admin database client initialization failed."
        ) from exc


def get_supabase_user_client(access_token: str) -> Client:
    """
    Create a per-request Supabase client scoped to an authenticated user's JWT.

    This ensures PostgreSQL Row Level Security (RLS) policies evaluate against
    the authenticated caller's JWT rather than bypassing RLS.
    """
    if not access_token or not access_token.strip():
        raise ValueError("Access token must not be empty.")

    if not settings.is_supabase_configured:
        raise RuntimeError(
            "Supabase client cannot be initialized: missing configuration."
        )

    try:
        options = ClientOptions(
            headers={"Authorization": f"Bearer {access_token.strip()}"},
            auto_refresh_token=False,
            persist_session=False,
        )
        return create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY, options=options)
    except Exception as exc:
        logger.error("Failed to initialize user-scoped Supabase client: %s", type(exc).__name__)
        raise RuntimeError("Database connection initialization failed.") from exc
