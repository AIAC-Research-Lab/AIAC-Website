"""
Database Connection Foundation for AIAC Backend.
Manages initialization of the Supabase PostgreSQL client.
"""

import logging
from typing import Optional
from supabase import create_client, Client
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

    if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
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
