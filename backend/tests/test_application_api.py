
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from app.main import app
from postgrest.exceptions import APIError
from tests.fake_supabase import FakeSupabaseClient
from pathlib import Path


class TestApplicationAPI(unittest.TestCase):

    def setUp(self):
        self.client = TestClient(app)

        self.valid_data = {
            "full_name": "Test Student",
            "usn": "BMS123",
            "college_email": "test@example.com",
            "phone": "9876543210",
            "college": "BMS Institute of Technology",
            "program": "Computer Science",
            "study_year": "3rd year",
            "github_url": "https://github.com/test",
            "research_interest": "Artificial Intelligence",
            "experience": "Beginner Python experience",
            "motivation": "I want to learn and contribute to research projects.",
            "weekly_hours": "8–10 hours",
            "evaluation_acknowledged": True,
        }

    def test_missing_required_field(self):
        data = self.valid_data.copy()
        data.pop("phone")

        response = self.client.post(
            "/api/v1/applications/",
            json=data
        )

        self.assertEqual(response.status_code, 422)

    def test_invalid_application_data(self):
        data = self.valid_data.copy()
        data["github_url"] = "invalid-url"

        response = self.client.post(
            "/api/v1/applications/",
            json=data
        )

        self.assertEqual(response.status_code, 422)

    def test_invalid_email_address_is_rejected(self):
        data = self.valid_data.copy()
        data["college_email"] = "not-an-email"

        response = self.client.post("/api/v1/applications/", json=data)

        self.assertEqual(response.status_code, 422)

    @patch("app.services.application_service.get_supabase_admin_client")
    def test_successful_application_submission(self, get_admin_client):
        db = FakeSupabaseClient()
        get_admin_client.return_value = db

        response = self.client.post(
            "/api/v1/applications/",
            json=self.valid_data,
        )

        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.json()["application_ref"].startswith("AIAC-"))
        self.assertIn("submitted_at", response.json())
        self.assertEqual(len(db.tables["student_applications"]), 1)

    @patch("app.services.application_service.get_supabase_admin_client")
    def test_duplicate_application_is_rejected_by_database_constraint(
        self, get_admin_client
    ):
        db = FakeSupabaseClient()
        get_admin_client.return_value = db

        first = self.client.post(
            "/api/v1/applications/",
            json=self.valid_data,
        )
        duplicate = self.client.post(
            "/api/v1/applications/",
            json=self.valid_data,
        )

        self.assertEqual(first.status_code, 201)
        self.assertEqual(duplicate.status_code, 409)

    @patch("app.services.application_service.get_supabase_admin_client")
    def test_database_failure_does_not_expose_internal_details(self, get_admin_client):
        db = FakeSupabaseClient()
        db.forced_errors[("student_applications", "insert")] = APIError(
            {"code": "08006", "message": "database host internal-db"}
        )
        get_admin_client.return_value = db

        response = self.client.post(
            "/api/v1/applications/",
            json=self.valid_data,
        )

        self.assertEqual(response.status_code, 500)
        self.assertNotIn("internal-db", response.text)

    @patch(
        "app.services.application_service.get_supabase_admin_client",
        side_effect=RuntimeError("Supabase service-role credentials are not configured."),
    )
    def test_missing_database_configuration_returns_service_unavailable(
        self, get_admin_client
    ):
        response = self.client.post(
            "/api/v1/applications/",
            json=self.valid_data,
        )

        self.assertTrue(get_admin_client.called)
        self.assertEqual(response.status_code, 503)
        self.assertNotIn("service-role", response.text)

    def test_application_form_uses_shared_api_configuration(self):
        repo_root = Path(__file__).resolve().parents[2]
        application_page = (repo_root / "application.html").read_text(encoding="utf-8")
        form_script = (
            repo_root / "assets" / "js" / "application-form.js"
        ).read_text(encoding="utf-8")

        self.assertIn('assets/js/api-config.js', application_page)
        self.assertIn("window.aiacApi.fetchJson", form_script)
        self.assertNotIn("127.0.0.1:8001", form_script)

    @patch("app.routers.applications.submit_application")
    def test_duplicate_application_returns_409(self, mock_submit):
        mock_submit.side_effect = ValueError(
            "An application already exists for this USN or email."
        )

        response = self.client.post(
            "/api/v1/applications/",
            json=self.valid_data
        )

        self.assertEqual(response.status_code, 409)
        self.assertIn(
            "already exists",
            response.json()["detail"]
        )

    @patch("app.routers.applications.submit_application")
    def test_unexpected_error_returns_500(self, mock_submit):
        mock_submit.side_effect = RuntimeError("Test error")

        response = self.client.post(
            "/api/v1/applications/",
            json=self.valid_data
        )

        self.assertEqual(response.status_code, 500)
        self.assertEqual(
            response.json()["detail"],
            "Unable to submit the application. Please try again later."
        )


if __name__ == "__main__":
    unittest.main()
