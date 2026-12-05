"""
Focused tests for core configuration integer env var defaults and
global PostgREST APIError translation/response handling.
"""

import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient
from postgrest.exceptions import APIError

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import Settings, _get_int_env
from app.core.exceptions import (
    ConflictError,
    DomainValidationError,
    ExternalServiceError,
    ForbiddenError,
    ResourceNotFoundError,
    register_exception_handlers,
    translate_postgrest_error,
)
from app.main import app
from tests.fake_supabase import FakeSupabaseClient


class TestCoreConfigDefaults(unittest.TestCase):
    """Verify safe integer env parsing when vars are missing, empty, or custom."""

    def test_empty_and_missing_integer_env_vars_use_defaults(self):
        with patch.dict(
            os.environ,
            {
                "PORT": "",
                "SUPABASE_SIGNED_URL_TTL_SECONDS": "   ",
                "MAX_PDF_UPLOAD_BYTES": "",
            },
            clear=False,
        ):
            self.assertEqual(_get_int_env("PORT", "8000"), 8000)
            self.assertEqual(_get_int_env("SUPABASE_SIGNED_URL_TTL_SECONDS", "3600"), 3600)
            self.assertEqual(_get_int_env("MAX_PDF_UPLOAD_BYTES", "20971520"), 20971520)

    def test_missing_integer_env_vars_use_defaults(self):
        env_copy = os.environ.copy()
        for key in ("PORT", "SUPABASE_SIGNED_URL_TTL_SECONDS", "MAX_PDF_UPLOAD_BYTES"):
            env_copy.pop(key, None)

        with patch.dict(os.environ, env_copy, clear=True):
            self.assertEqual(_get_int_env("PORT", "8000"), 8000)
            self.assertEqual(_get_int_env("SUPABASE_SIGNED_URL_TTL_SECONDS", "3600"), 3600)
            self.assertEqual(_get_int_env("MAX_PDF_UPLOAD_BYTES", "20971520"), 20971520)

    def test_valid_custom_integer_env_vars_with_whitespace(self):
        with patch.dict(
            os.environ,
            {
                "PORT": " 9001 ",
                "SUPABASE_SIGNED_URL_TTL_SECONDS": " 7200 ",
                "MAX_PDF_UPLOAD_BYTES": " 10485760 ",
            },
            clear=False,
        ):
            self.assertEqual(_get_int_env("PORT", "8000"), 9001)
            self.assertEqual(_get_int_env("SUPABASE_SIGNED_URL_TTL_SECONDS", "3600"), 7200)
            self.assertEqual(_get_int_env("MAX_PDF_UPLOAD_BYTES", "20971520"), 10485760)

    def test_settings_class_instantiates_cleanly_with_empty_int_envs(self):
        with patch.dict(
            os.environ,
            {
                "PORT": "",
                "SUPABASE_SIGNED_URL_TTL_SECONDS": "",
                "MAX_PDF_UPLOAD_BYTES": "",
            },
            clear=False,
        ):
            # Re-evaluate class body defaults cleanly via _get_int_env
            self.assertIsInstance(Settings(), Settings)
            self.assertEqual(_get_int_env("PORT", "8000"), 8000)


class TestPostgrestErrorHandling(unittest.TestCase):
    """Verify PostgREST APIError translation and global FastAPI handler."""

    def test_translate_postgrest_error_mappings_hide_raw_details(self):
        secret_msg = "FATAL: password authentication failed for internal_db_user"
        self.assertIsInstance(
            translate_postgrest_error(APIError({"code": "23505", "message": secret_msg})),
            ConflictError,
        )
        self.assertIsInstance(
            translate_postgrest_error(APIError({"code": "23503", "message": secret_msg})),
            ResourceNotFoundError,
        )
        self.assertIsInstance(
            translate_postgrest_error(
                APIError({"code": "23503", "message": secret_msg}),
                foreign_key_is_conflict=True,
            ),
            ConflictError,
        )
        self.assertIsInstance(
            translate_postgrest_error(APIError({"code": "23514", "message": secret_msg})),
            DomainValidationError,
        )
        self.assertIsInstance(
            translate_postgrest_error(APIError({"code": "42501", "message": secret_msg})),
            ForbiddenError,
        )
        self.assertIsInstance(
            translate_postgrest_error(APIError({"code": "PGRST116", "message": secret_msg})),
            ResourceNotFoundError,
        )
        fallback = translate_postgrest_error(APIError({"code": "08006", "message": secret_msg}))
        self.assertIsInstance(fallback, ExternalServiceError)
        self.assertNotIn("internal_db_user", fallback.message)

    def test_global_api_error_handler_returns_safe_json(self):
        test_app = FastAPI()
        register_exception_handlers(test_app)

        @test_app.get("/boom-rls")
        def boom_rls():
            raise APIError({"code": "42501", "message": "permission denied for secret_table"})

        @test_app.get("/boom-db")
        def boom_db():
            raise APIError({"code": "08006", "message": "connection string postgres://secret"})

        client = TestClient(test_app)

        r1 = client.get("/boom-rls")
        self.assertEqual(r1.status_code, 403)
        self.assertEqual(r1.json()["error_code"], "forbidden")
        self.assertNotIn("secret_table", r1.json()["detail"])

        r2 = client.get("/boom-db")
        self.assertEqual(r2.status_code, 502)
        self.assertEqual(r2.json()["error_code"], "external_service_error")
        self.assertNotIn("postgres://secret", r2.json()["detail"])

    def test_helper_query_api_errors_are_translated_in_endpoints(self):
        db = FakeSupabaseClient()
        client = TestClient(app)
        with patch("app.services.project_service.get_supabase_client", return_value=db):
            db.forced_errors[("pods", "select")] = APIError(
                {"code": "08006", "message": "raw internal db connection failure"}
            )
            resp = client.get("/api/v1/projects?pod_slug=pod-01")
            self.assertEqual(resp.status_code, 502)
            self.assertEqual(resp.json()["error_code"], "external_service_error")
            self.assertNotIn("raw internal db", resp.json()["detail"])

        db.tables["outputs"].append(
            {
                "id": "cccccccc-cccc-cccc-cccc-ccccccccccc1",
                "slug": "test-out",
                "project_id": "dddddddd-dddd-dddd-dddd-ddddddddddd1",
                "type": "Preprints",
                "title": "Test",
                "authors_display": "Author",
                "display_date": "2026",
                "published_date": None,
                "status": "Draft",
                "summary": "Summary",
                "pdf_url": None,
                "code_url": None,
                "demo_url": None,
                "created_at": "2026-04-01T00:00:00+00:00",
                "updated_at": "2026-04-01T00:00:00+00:00",
            }
        )
        with patch("app.services.output_service.get_supabase_client", return_value=db):
            db.forced_errors[("projects", "select")] = APIError(
                {"code": "42501", "message": "raw rls detail"}
            )
            resp2 = client.get("/api/v1/outputs/cccccccc-cccc-cccc-cccc-ccccccccccc1")
            self.assertEqual(resp2.status_code, 403)
            self.assertEqual(resp2.json()["error_code"], "forbidden")
            self.assertNotIn("raw rls detail", resp2.json()["detail"])


if __name__ == "__main__":
    unittest.main()
