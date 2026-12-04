"""Database connection foundation package."""

from app.database.connection import get_supabase_client, is_database_configured

__all__ = ["get_supabase_client", "is_database_configured"]
