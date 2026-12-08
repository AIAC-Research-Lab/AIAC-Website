"""
Automated API and validation tests for the Research Projects module (`/api/v1/projects`).
"""

import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

from postgrest.exceptions import APIError

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient

from app.main import app
from tests.fake_supabase import FakeSupabaseClient


class TestProjectsAPI(unittest.TestCase):
    def setUp(self) -> None:
        self.db = FakeSupabaseClient()
        self.client = TestClient(app)
        self.admin_headers = {"Authorization": "Bearer admin-token"}
        self.faculty_headers = {"Authorization": "Bearer faculty-token"}
        self.student_headers = {"Authorization": "Bearer student-token"}
        self.spoofed_headers = {"Authorization": "Bearer spoofed-token"}

        self.patchers = [
            patch("app.core.auth.get_supabase_client", return_value=self.db),
            patch("app.services.project_service.get_supabase_client", return_value=self.db),
            patch("app.services.project_service.get_supabase_user_client", side_effect=lambda _t: self.db),
            patch("app.services.output_service.get_supabase_client", return_value=self.db),
            patch("app.services.output_service.get_supabase_user_client", side_effect=lambda _t: self.db),
        ]
        for p in self.patchers:
            p.start()

    def tearDown(self) -> None:
        for p in reversed(self.patchers):
            p.stop()

    def _sample_project(self, **overrides):
        data = {
            "title": "Kannada Morphological Tokenizer",
            "pod_id": self.db.pod_1_id,
            "status": "Active",
            "objective": "Develop standardized morphological tokenization for Kannada corpora.",
            "tech_stack": ["PyTorch", "Hugging Face", "spaCy"],
            "cycle": "Cycle 2026.1",
            "code_url": "https://github.com/aiac-lab/kannada-tokenizer",
            "report_url": None,
            "demo_url": None,
        }
        data.update(overrides)
        return data

    def test_create_requires_authentication_and_admin_or_faculty_role(self):
        resp_unauth = self.client.post("/api/v1/projects", json=self._sample_project())
        self.assertEqual(resp_unauth.status_code, 401)

        resp_student = self.client.post(
            "/api/v1/projects",
            json=self._sample_project(),
            headers=self.student_headers,
        )
        self.assertEqual(resp_student.status_code, 403)

        resp_spoofed = self.client.post(
            "/api/v1/projects",
            json=self._sample_project(),
            headers=self.spoofed_headers,
        )
        self.assertEqual(resp_spoofed.status_code, 403)

    def test_create_project_auto_slug_and_duplicate_auto_slug_resolution(self):
        r1 = self.client.post(
            "/api/v1/projects",
            json=self._sample_project(),
            headers=self.admin_headers,
        )
        self.assertEqual(r1.status_code, 201)
        body1 = r1.json()
        self.assertEqual(body1["slug"], "kannada-morphological-tokenizer")
        self.assertEqual(body1["pod"]["slug"], "pod-01")
        self.assertEqual(body1["links"]["code"], "https://github.com/aiac-lab/kannada-tokenizer")

        # Creating another project with the same title without explicit slug gets `-2`
        r2 = self.client.post(
            "/api/v1/projects",
            json=self._sample_project(),
            headers=self.faculty_headers,
        )
        self.assertEqual(r2.status_code, 201)
        self.assertEqual(r2.json()["slug"], "kannada-morphological-tokenizer-2")

    def test_create_project_duplicate_explicit_slug_returns_409(self):
        r1 = self.client.post(
            "/api/v1/projects",
            json=self._sample_project(slug="custom-proj"),
            headers=self.admin_headers,
        )
        self.assertEqual(r1.status_code, 201)

        r2 = self.client.post(
            "/api/v1/projects",
            json=self._sample_project(title="Another Title", slug="custom-proj"),
            headers=self.admin_headers,
        )
        self.assertEqual(r2.status_code, 409)

    def test_create_project_invalid_status_url_and_pod_id(self):
        bad_status = self.client.post(
            "/api/v1/projects",
            json=self._sample_project(status="Archived"),
            headers=self.admin_headers,
        )
        self.assertEqual(bad_status.status_code, 422)

        bad_url = self.client.post(
            "/api/v1/projects",
            json=self._sample_project(code_url="ftp://invalid.local/repo"),
            headers=self.admin_headers,
        )
        self.assertEqual(bad_url.status_code, 422)

        missing_pod = self.client.post(
            "/api/v1/projects",
            json=self._sample_project(pod_id=str(uuid4())),
            headers=self.admin_headers,
        )
        self.assertEqual(missing_pod.status_code, 404)

    def test_get_projects_by_id_slug_and_filtering_pagination(self):
        p1 = self.client.post(
            "/api/v1/projects",
            json=self._sample_project(title="Alpha Indic NLP", status="Active", cycle="Cycle 2026.1"),
            headers=self.admin_headers,
        ).json()
        p2 = self.client.post(
            "/api/v1/projects",
            json=self._sample_project(
                title="Beta Edge Vision",
                pod_id=self.db.pod_2_id,
                status="Proposed",
                cycle="Cycle 2026.2",
            ),
            headers=self.admin_headers,
        ).json()

        # Get by ID
        by_id = self.client.get(f"/api/v1/projects/{p1['id']}")
        self.assertEqual(by_id.status_code, 200)
        self.assertEqual(by_id.json()["title"], "Alpha Indic NLP")

        # Invalid UUID
        self.assertEqual(self.client.get("/api/v1/projects/not-a-uuid").status_code, 422)
        # Missing UUID
        self.assertEqual(self.client.get(f"/api/v1/projects/{uuid4()}").status_code, 404)

        # Get by slug
        by_slug = self.client.get(f"/api/v1/projects/slug/{p2['slug']}")
        self.assertEqual(by_slug.status_code, 200)
        self.assertEqual(by_slug.json()["id"], p2["id"])

        # Filter by pod_slug + status + search
        filtered = self.client.get("/api/v1/projects?pod_slug=pod-02&status=Proposed&search=Edge")
        self.assertEqual(filtered.status_code, 200)
        self.assertEqual(filtered.json()["pagination"]["total"], 1)
        self.assertEqual(filtered.json()["items"][0]["id"], p2["id"])

        # Filter by cycle and paginate
        paginated = self.client.get("/api/v1/projects?page=1&limit=1&sort_by=title&sort_order=asc")
        self.assertEqual(paginated.status_code, 200)
        data = paginated.json()
        self.assertEqual(len(data["items"]), 1)
        self.assertEqual(data["items"][0]["title"], "Alpha Indic NLP")
        self.assertEqual(data["pagination"]["total"], 2)
        self.assertEqual(data["pagination"]["total_pages"], 2)

    def test_update_project_patch_and_put(self):
        created = self.client.post(
            "/api/v1/projects",
            json=self._sample_project(),
            headers=self.admin_headers,
        ).json()

        # Partial PATCH preserves unchanged fields
        patched = self.client.patch(
            f"/api/v1/projects/{created['id']}",
            json={"status": "Validating", "demo_url": "https://demo.aiac.edu/ner"},
            headers=self.faculty_headers,
        )
        self.assertEqual(patched.status_code, 200)
        self.assertEqual(patched.json()["status"], "Validating")
        self.assertEqual(patched.json()["title"], created["title"])
        self.assertEqual(patched.json()["demo_url"], "https://demo.aiac.edu/ner")

        # Empty PATCH rejected
        empty_patch = self.client.patch(
            f"/api/v1/projects/{created['id']}",
            json={},
            headers=self.faculty_headers,
        )
        self.assertEqual(empty_patch.status_code, 422)

        # PUT full replacement preserves slug when omitted
        put_payload = self._sample_project(title="Updated Kannada NER", status="Completed")
        replaced = self.client.put(
            f"/api/v1/projects/{created['id']}",
            json=put_payload,
            headers=self.admin_headers,
        )
        self.assertEqual(replaced.status_code, 200)
        self.assertEqual(replaced.json()["title"], "Updated Kannada NER")
        self.assertEqual(replaced.json()["slug"], created["slug"])
        self.assertIsNone(replaced.json()["demo_url"])

    def test_delete_project_detaches_outputs_and_handles_restrict_error(self):
        project = self.client.post(
            "/api/v1/projects",
            json=self._sample_project(),
            headers=self.admin_headers,
        ).json()

        output = self.client.post(
            "/api/v1/outputs",
            json={
                "project_id": project["id"],
                "type": "Technical Reports",
                "title": "AIAC-TR-2026-01",
                "authors_display": "Darshan K.",
                "display_date": "March 2026",
                "status": "Published",
                "summary": "Baseline report.",
            },
            headers=self.admin_headers,
        ).json()
        self.assertEqual(output["project_id"], project["id"])

        # Delete project -> 204 and output.project_id becomes None
        deleted = self.client.delete(
            f"/api/v1/projects/{project['id']}",
            headers=self.admin_headers,
        )
        self.assertEqual(deleted.status_code, 204)

        fetched_output = self.client.get(f"/api/v1/outputs/{output['id']}").json()
        self.assertIsNone(fetched_output["project_id"])

        # Simulate FK RESTRICT error on delete -> 409
        p2 = self.client.post(
            "/api/v1/projects",
            json=self._sample_project(title="Restricted Project"),
            headers=self.admin_headers,
        ).json()
        self.db.forced_errors[("projects", "delete")] = APIError(
            {"code": "23503", "message": "update or delete on table projects violates foreign key constraint"}
        )
        restrict_resp = self.client.delete(
            f"/api/v1/projects/{p2['id']}",
            headers=self.admin_headers,
        )
        self.assertEqual(restrict_resp.status_code, 409)


if __name__ == "__main__":
    unittest.main()
