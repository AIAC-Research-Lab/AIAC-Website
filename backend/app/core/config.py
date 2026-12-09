
"""
Centralized Configuration Module for AIAC Backend.
Loads and validates environment variables from .env using python-dotenv.
"""

import os
from pathlib import Path
from typing import List
from dotenv import load_dotenv

# Base paths
BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
ENV_PATH = BACKEND_DIR / ".env"

# Load environment variables
if ENV_PATH.is_file():
    load_dotenv(dotenv_path=ENV_PATH)
else:
    load_dotenv()


def _get_int_env(name: str, default: str) -> int:
    """Parse an integer environment variable safely, falling back to default if missing or empty."""
    return int((os.getenv(name) or default).strip() or default)


class Settings:
    """Application settings and environment variable management."""

    # Project Information
    PROJECT_NAME: str = "AIAC Research Lab API"
    PROJECT_DESCRIPTION: str = (
        "Backend API foundation for the Advanced Intelligence and Applied Computing "
        "(AIAC) Research Lab website at BMSIT, Department of CSE."
    )
    API_VERSION: str = "0.1.0"

    # Environment
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    HOST: str = os.getenv("HOST", "127.0.0.1")
    PORT: int = _get_int_env("PORT", "8000")

    # CORS Configuration
    _raw_origins: str = os.getenv(
        "ALLOWED_ORIGINS",
        ""
        if ENVIRONMENT.strip().lower() == "production"
        else "http://127.0.0.1:5500,http://localhost:5500,http://127.0.0.1:5501,http://localhost:5501,http://localhost:3000,http://127.0.0.1:8000",
    )
    _configured_origins: List[str] = [
        origin.strip() for origin in _raw_origins.split(",") if origin.strip()
    ]
    _local_origins: List[str] = (
        []
        if ENVIRONMENT.strip().lower() == "production"
        else [
            "http://127.0.0.1:5500",
            "http://localhost:5500",
            "http://127.0.0.1:5501",
            "http://localhost:5501",
            "http://localhost:3000",
            "http://127.0.0.1:8000",
        ]
    )
    ALLOWED_ORIGINS: List[str] = list(
        dict.fromkeys(_configured_origins + _local_origins)
    )
    if ENVIRONMENT.strip().lower() == "production" and not ALLOWED_ORIGINS:
        raise ValueError("ALLOWED_ORIGINS must be configured for production.")

    # Supabase Configuration
    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "").strip()
    SUPABASE_KEY: str = os.getenv("SUPABASE_KEY", "").strip()

    # Private service-role key. Backend only.
    SUPABASE_SERVICE_ROLE_KEY: str = os.getenv(
        "SUPABASE_SERVICE_ROLE_KEY", ""
    ).strip()

    # Supabase Storage Configuration (private bucket required for research PDFs)
    SUPABASE_STORAGE_BUCKET: str = (
        os.getenv("SUPABASE_STORAGE_BUCKET") or "research-pdfs"
    ).strip()
    SUPABASE_STORAGE_PUBLIC: bool = (
        os.getenv("SUPABASE_STORAGE_PUBLIC", "false").strip().lower()
        in ("1", "true", "yes")
    )
    SUPABASE_SIGNED_URL_TTL_SECONDS: int = _get_int_env(
        "SUPABASE_SIGNED_URL_TTL_SECONDS", "3600"
    )
    MAX_PDF_UPLOAD_BYTES: int = _get_int_env(
        "MAX_PDF_UPLOAD_BYTES", str(20 * 1024 * 1024)
    )

    @property
    def is_supabase_configured(self) -> bool:
        """Check whether valid Supabase credentials have been configured."""
        placeholder_indicators = ["your-project-id", "your_supabase", "example"]

        if not self.SUPABASE_URL or not self.SUPABASE_KEY:
            return False

        if any(p in self.SUPABASE_URL.lower() for p in placeholder_indicators):
            return False

        if any(p in self.SUPABASE_KEY.lower() for p in placeholder_indicators):
            return False

        return True

    @property
    def is_storage_configured(self) -> bool:
        """Check whether Supabase Storage bucket configuration is present."""
        placeholder_indicators = ["your-bucket", "your_bucket", "example"]
        if not self.is_supabase_configured or not self.SUPABASE_STORAGE_BUCKET:
            return False
        if any(p in self.SUPABASE_STORAGE_BUCKET.lower() for p in placeholder_indicators):
            return False
        return True


# Instantiate settings
settings = Settings()
