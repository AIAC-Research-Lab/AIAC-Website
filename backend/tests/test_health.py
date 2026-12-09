"""
Unit tests for AIAC Backend Health and Root endpoints.
Can be executed with either `unittest` (standard library) or `pytest`.
"""

import sys
import unittest
from pathlib import Path

# Add backend directory to sys.path to allow standalone script execution
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient
from app.main import app
from app.core.config import settings


class TestHealthEndpoints(unittest.TestCase):
    """Test cases for basic API availability and health check."""

    def setUp(self):
        """Initialize the FastAPI test client."""
        self.client = TestClient(app)

    def test_root_endpoint(self):
        """Verify that the root endpoint returns 200 OK and expected metadata."""
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["project"], "AIAC Research Lab API")
        self.assertIn("docs_url", data)
        self.assertIn("health_url", data)

    def test_health_check_endpoint(self):
        """Verify that GET /health returns 200 OK, healthy status, and timestamp."""
        response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["status"], "healthy")
        self.assertEqual(data["message"], "AIAC Backend is running smoothly")
        self.assertIn("timestamp", data)
        self.assertIn("database_configured", data)

    def test_api_cors_allows_configured_origin_and_rejects_other_origin(self):
        configured_origin = settings.ALLOWED_ORIGINS[0]
        headers = {
            "Origin": configured_origin,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        }

        allowed = self.client.options("/api/v1/contact", headers=headers)
        self.assertEqual(allowed.status_code, 200)
        self.assertEqual(
            allowed.headers.get("access-control-allow-origin"),
            configured_origin,
        )

        rejected = self.client.options(
            "/api/v1/contact",
            headers={**headers, "Origin": "https://untrusted.example"},
        )
        self.assertEqual(rejected.status_code, 400)
        self.assertNotIn("access-control-allow-origin", rejected.headers)

    def test_api_cors_allows_frontend_on_port_5501(self):
        origin = "http://127.0.0.1:5501"
        self.assertIn(origin, settings.ALLOWED_ORIGINS)

        response = self.client.options(
            "/api/v1/projects",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "GET",
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers.get("access-control-allow-origin"), origin)

    def test_invalid_api_route_returns_404(self):
        response = self.client.get("/api/v1/does-not-exist")

        self.assertEqual(response.status_code, 404)


if __name__ == "__main__":
    unittest.main()
