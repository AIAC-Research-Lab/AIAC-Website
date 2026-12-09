import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from postgrest.exceptions import APIError

from app.main import app
from tests.fake_supabase import FakeSupabaseClient


class TestUpdatesAPI(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.db = FakeSupabaseClient()
        self.client_patch = patch(
            "app.services.update_service.get_supabase_client",
            return_value=self.db,
        )
        self.client_patch.start()
        self.addCleanup(self.client_patch.stop)

    def test_list_updates_returns_only_published_rows_with_pod_summary(self):
        response = self.client.get("/api/v1/updates")

        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["total"], 1)
        self.assertEqual(len(data["items"]), 1)
        self.assertEqual(data["items"][0]["category"], "Workshop")
        self.assertEqual(data["items"][0]["pod"]["slug"], "pod-01")

    def test_category_filter_and_limit_are_applied(self):
        response = self.client.get("/api/v1/updates?category=Announcement&limit=1")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"items": [], "total": 0})

        invalid_limit = self.client.get("/api/v1/updates?limit=101")
        self.assertEqual(invalid_limit.status_code, 422)

    def test_empty_updates_return_an_empty_list(self):
        self.db.tables["updates"] = []

        response = self.client.get("/api/v1/updates")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"items": [], "total": 0})

    def test_database_failure_returns_safe_error(self):
        self.db.forced_errors[("updates", "select")] = APIError(
            {"code": "08006", "message": "internal database details"}
        )

        response = self.client.get("/api/v1/updates")

        self.assertEqual(response.status_code, 502)
        self.assertNotIn("internal database", response.text)

    def test_outdated_database_schema_returns_migration_guidance(self):
        self.db.forced_errors[("updates", "select")] = APIError(
            {"code": "42703", "message": "column updates.is_published does not exist"}
        )

        response = self.client.get("/api/v1/updates")

        self.assertEqual(response.status_code, 503)
        self.assertEqual(
            response.json()["detail"],
            "The database schema is out of date. Apply the latest backend migrations.",
        )
