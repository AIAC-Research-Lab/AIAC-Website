
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from app.main import app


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
