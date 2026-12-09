import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from postgrest.exceptions import APIError

from app.main import app
from tests.fake_supabase import FakeSupabaseClient

BACKEND_DIR = Path(__file__).resolve().parent.parent


class TestContactAPI(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.valid_data = {
            "name": "  Ada Lovelace  ",
            "email": " ADA@example.edu ",
            "subject": "Research collaboration",
            "message": "I would like to discuss a research collaboration.",
            "website": "",
        }

    @patch("app.services.contact_service.get_supabase_admin_client")
    def test_successful_contact_submission_stores_sanitized_fields(
        self, get_admin_client
    ):
        db = FakeSupabaseClient()
        get_admin_client.return_value = db

        response = self.client.post("/api/v1/contact", json=self.valid_data)

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json(), {"message": "Your message has been received."})
        self.assertEqual(
            db.tables["contact_messages"],
            [
                {
                    "name": "Ada Lovelace",
                    "email": "ada@example.edu",
                    "subject": "Research collaboration",
                    "message": "I would like to discuss a research collaboration.",
                }
            ],
        )

    def test_required_fields_invalid_email_and_empty_message_are_rejected(self):
        missing_name = self.valid_data.copy()
        missing_name.pop("name")
        missing_subject = self.valid_data.copy()
        missing_subject.pop("subject")
        invalid_email = {**self.valid_data, "email": "invalid"}
        empty_message = {**self.valid_data, "message": "   "}

        for data in (
            missing_name,
            missing_subject,
            invalid_email,
            empty_message,
        ):
            with self.subTest(data=data):
                response = self.client.post("/api/v1/contact", json=data)
                self.assertEqual(response.status_code, 422)

        invalid_email_response = self.client.post(
            "/api/v1/contact",
            json=invalid_email,
        )
        self.assertNotIn("invalid", invalid_email_response.text)

    def test_invalid_types_and_excessively_long_fields_are_rejected(self):
        invalid_type = {**self.valid_data, "name": 42}
        long_message = {**self.valid_data, "message": "x" * 5001}
        long_subject = {**self.valid_data, "subject": "x" * 161}

        for data in (invalid_type, long_message, long_subject):
            with self.subTest(data=data):
                response = self.client.post("/api/v1/contact", json=data)
                self.assertEqual(response.status_code, 422)

    def test_honeypot_submission_is_rejected_without_database_write(self):
        db = FakeSupabaseClient()
        with patch(
            "app.services.contact_service.get_supabase_admin_client",
            return_value=db,
        ):
            response = self.client.post(
                "/api/v1/contact",
                json={**self.valid_data, "website": "spam.example"},
            )

        self.assertEqual(response.status_code, 422)
        self.assertEqual(db.tables["contact_messages"], [])

    @patch("app.services.contact_service.get_supabase_admin_client")
    def test_database_failure_returns_safe_error(self, get_admin_client):
        db = FakeSupabaseClient()
        db.forced_errors[("contact_messages", "insert")] = APIError(
            {"code": "08006", "message": "database host internal-db"}
        )
        get_admin_client.return_value = db

        response = self.client.post("/api/v1/contact", json=self.valid_data)

        self.assertEqual(response.status_code, 502)
        self.assertNotIn("internal-db", response.text)

    @patch(
        "app.services.contact_service.get_supabase_admin_client",
        side_effect=RuntimeError("Supabase service-role credentials are not configured."),
    )
    def test_missing_database_configuration_returns_service_unavailable(
        self, get_admin_client
    ):
        response = self.client.post("/api/v1/contact", json=self.valid_data)

        self.assertTrue(get_admin_client.called)
        self.assertEqual(response.status_code, 503)
        self.assertNotIn("service-role", response.text)

    def test_contact_message_migration_enforces_private_rls(self):
        migration = (
            BACKEND_DIR
            / "migrations"
            / "002_contact_and_published_updates.sql"
        ).read_text(encoding="utf-8")

        self.assertIn(
            "ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY",
            migration,
        )
        self.assertIn(
            "REVOKE ALL ON TABLE public.contact_messages FROM PUBLIC, anon, authenticated",
            migration,
        )
        self.assertIn(
            "GRANT ALL ON TABLE public.contact_messages TO service_role",
            migration,
        )
        self.assertNotIn("CREATE POLICY contact_messages", migration)
