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


if __name__ == "__main__":
    unittest.main()
