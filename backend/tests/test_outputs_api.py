"""
Automated API and validation tests for Publications & Research Outputs (`/api/v1/outputs`).
"""

import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient

from app.main import app
from tests.fake_supabase import FakeSupabaseClient


class TestOutputsAPI(unittest.TestCase):
    def setUp(self) -> None:
        self.db = FakeSupabaseClient()
        self.client = TestClient(app)
        self.admin_headers = {"Authorization": "Bearer admin-token"}
        self.faculty_headers = {"Authorization": "Bearer faculty-token"}
        self.student_headers = {"Authorization": "Bearer student-token"}

        self.patchers = [
            patch("app.core.auth.get_supabase_client", return_value=self.db),
            patch("app.services.project_service.get_supabase_client", return_value=self.db),
            patch("app.services.project_service.get_supabase_user_client", side_effect=lambda _t: self.db),
            patch("app.services.output_service.get_supabase_client", return_value=self.db),
            patch("app.services.output_service.get_supabase_user_client", side_effect=lambda _t: self.db),
        ]
        for p in self.patchers:
            p.start()

        self.project = self.client.post(
            "/api/v1/projects",
            json={
                "title": "Edge Vision Quantization",
                "pod_id": self.db.pod_2_id,
                "status": "Active",
                "objective": "Benchmark YOLOv8 INT8 inference.",
                "tech_stack": ["TensorRT", "ONNX"],
                "cycle": "Cycle 2026.1",
            },
            headers=self.admin_headers,
        ).json()

    def tearDown(self) -> None:
        for p in reversed(self.patchers):
            p.stop()

    def _sample_output(self, **overrides):
        data = {
            "project_id": self.project["id"],
            "type": "Benchmark Reports",
            "title": "AIAC-BR-2026-01: INT8 vs FP16 YOLOv8 Latency",
            "authors_display": "Vikas M., Chetan L.",
            "display_date": "March 2026",
            "published_date": "2026-03-15",
            "status": "Benchmarking Complete",
            "summary": "Empirical throughput analysis across TensorRT engines.",
            "pdf_url": None,
            "code_url": "https://github.com/aiac-lab/edge-vision-quantization",
            "demo_url": None,
        }
        data.update(overrides)
        return data

    def test_create_output_with_and_without_project(self):
        r1 = self.client.post(
            "/api/v1/outputs",
            json=self._sample_output(),
            headers=self.faculty_headers,
        )
        self.assertEqual(r1.status_code, 201)
        out1 = r1.json()
        self.assertEqual(out1["project"]["id"], self.project["id"])
        self.assertEqual(out1["slug"], "aiac-br-2026-01-int8-vs-fp16-yolov8-latency")

        # Standalone output without project_id
        r2 = self.client.post(
            "/api/v1/outputs",
            json=self._sample_output(
                project_id=None,
                type="Open Source Releases",
                title="AIAC IndicNLP Tokenizer Utilities",
            ),
            headers=self.admin_headers,
        )
        self.assertEqual(r2.status_code, 201)
        self.assertIsNone(r2.json()["project_id"])
        self.assertIsNone(r2.json()["project"])

    def test_create_output_rejects_invalid_type_project_and_duplicate_slug(self):
        bad_type = self.client.post(
            "/api/v1/outputs",
            json=self._sample_output(type="Blog Post"),
            headers=self.admin_headers,
        )
        self.assertEqual(bad_type.status_code, 422)

        bad_project = self.client.post(
            "/api/v1/outputs",
            json=self._sample_output(project_id=str(uuid4())),
            headers=self.admin_headers,
        )
        self.assertEqual(bad_project.status_code, 404)

        self.client.post(
            "/api/v1/outputs",
            json=self._sample_output(slug="dup-output-slug"),
            headers=self.admin_headers,
        )
        dup_slug = self.client.post(
            "/api/v1/outputs",
            json=self._sample_output(title="Different Title", slug="dup-output-slug"),
            headers=self.admin_headers,
        )
        self.assertEqual(dup_slug.status_code, 409)

    def test_retrieve_search_filter_sort_and_project_outputs(self):
        o1 = self.client.post(
            "/api/v1/outputs",
            json=self._sample_output(
                type="Publications",
                title="Older Paper",
                published_date="2026-01-10",
                status="Published",
            ),
            headers=self.admin_headers,
        ).json()
        o2 = self.client.post(
            "/api/v1/outputs",
            json=self._sample_output(
                type="Preprints",
                title="Newer Preprint on Kannada NLP",
                published_date="2026-04-20",
                status="Draft Under Review",
                project_id=None,
            ),
            headers=self.admin_headers,
        ).json()

        # By ID and slug
        self.assertEqual(self.client.get(f"/api/v1/outputs/{o1['id']}").status_code, 200)
        self.assertEqual(
            self.client.get(f"/api/v1/outputs/slug/{o2['slug']}").json()["id"],
            o2["id"],
        )

        # Filter by type + search
        filtered = self.client.get("/api/v1/outputs?type=Preprints&search=Kannada")
        self.assertEqual(filtered.status_code, 200)
        self.assertEqual(filtered.json()["pagination"]["total"], 1)
        self.assertEqual(filtered.json()["items"][0]["id"], o2["id"])

        # Filter by project endpoint
        proj_outs = self.client.get(f"/api/v1/projects/{self.project['id']}/outputs")
        self.assertEqual(proj_outs.status_code, 200)
        self.assertEqual(proj_outs.json()["pagination"]["total"], 1)
        self.assertEqual(proj_outs.json()["items"][0]["id"], o1["id"])

        # Sort by published_date desc
        sorted_desc = self.client.get("/api/v1/outputs?sort_by=published_date&sort_order=desc")
        self.assertEqual(sorted_desc.status_code, 200)
        self.assertEqual(
            [item["id"] for item in sorted_desc.json()["items"]],
            [o2["id"], o1["id"]],
        )

    def test_update_and_delete_output_cascades_authors(self):
        created = self.client.post(
            "/api/v1/outputs",
            json=self._sample_output(),
            headers=self.admin_headers,
        ).json()

        # Insert a linked author directly in fake DB to verify ON DELETE CASCADE
        self.db.tables["output_authors"].append(
            {
                "output_id": created["id"],
                "person_id": self.db.person_1_id,
                "author_order": 1,
            }
        )

        patched = self.client.patch(
            f"/api/v1/outputs/{created['id']}",
            json={"status": "Published (IEEE)", "demo_url": "https://demo.aiac.edu/yolo"},
            headers=self.faculty_headers,
        )
        self.assertEqual(patched.status_code, 200)
        self.assertEqual(patched.json()["status"], "Published (IEEE)")
        self.assertEqual(patched.json()["demo_url"], "https://demo.aiac.edu/yolo")
        self.assertEqual(patched.json()["title"], created["title"])

        # Unauthorized delete rejected
        self.assertEqual(
            self.client.delete(
                f"/api/v1/outputs/{created['id']}", headers=self.student_headers
            ).status_code,
            403,
        )

        # Delete output -> 204 and cascades output_authors
        deleted = self.client.delete(
            f"/api/v1/outputs/{created['id']}", headers=self.admin_headers
        )
        self.assertEqual(deleted.status_code, 204)
        self.assertEqual(len(self.db.tables["output_authors"]), 0)
        self.assertEqual(self.client.get(f"/api/v1/outputs/{created['id']}").status_code, 404)

    def test_unpublished_pdf_urls_redacted_across_output_endpoints(self):
        pub_out = self.client.post(
            "/api/v1/outputs",
            json=self._sample_output(
                status="published",
                title="Published Output With PDF",
                pdf_url="https://example.org/published.pdf",
            ),
            headers=self.admin_headers,
        ).json()
        draft_out = self.client.post(
            "/api/v1/outputs",
            json=self._sample_output(
                status="draft",
                title="Draft Output With PDF",
                pdf_url="https://example.org/draft.pdf",
            ),
            headers=self.admin_headers,
        ).json()
        archived_out = self.client.post(
            "/api/v1/outputs",
            json=self._sample_output(
                status="archived",
                title="Archived Output With PDF",
                pdf_url="https://example.org/archived.pdf",
            ),
            headers=self.admin_headers,
        ).json()

        # Link draft_out to person_1 to verify /people/{id}/outputs redaction too
        self.db.tables["output_authors"].append(
            {"output_id": draft_out["id"], "person_id": self.db.person_1_id, "author_order": 1}
        )

        # Listing endpoint
        listing = self.client.get("/api/v1/outputs").json()["items"]
        by_id = {item["id"]: item for item in listing}
        self.assertEqual(by_id[pub_out["id"]]["pdf_url"], "https://example.org/published.pdf")
        self.assertEqual(by_id[pub_out["id"]]["links"]["pdf"], "https://example.org/published.pdf")
        self.assertIsNone(by_id[draft_out["id"]]["pdf_url"])
        self.assertIsNone(by_id[draft_out["id"]]["links"]["pdf"])
        self.assertIsNone(by_id[archived_out["id"]]["pdf_url"])
        self.assertIsNone(by_id[archived_out["id"]]["links"]["pdf"])

        # Detail & slug endpoints
        self.assertIsNone(self.client.get(f"/api/v1/outputs/{draft_out['id']}").json()["pdf_url"])
        self.assertIsNone(self.client.get(f"/api/v1/outputs/slug/{draft_out['slug']}").json()["links"]["pdf"])

        # Project outputs endpoint
        proj_outs = self.client.get(f"/api/v1/projects/{self.project['id']}/outputs").json()["items"]
        proj_by_id = {item["id"]: item for item in proj_outs}
        self.assertEqual(proj_by_id[pub_out["id"]]["pdf_url"], "https://example.org/published.pdf")
        self.assertIsNone(proj_by_id[draft_out["id"]]["pdf_url"])

        # Person outputs endpoint
        with patch("app.services.output_author_service.get_supabase_client", return_value=self.db):
            person_outs = self.client.get(f"/api/v1/people/{self.db.person_1_id}/outputs").json()["outputs"]
            self.assertIsNone(person_outs[0]["pdf_url"])
            self.assertIsNone(person_outs[0]["links"]["pdf"])


if __name__ == "__main__":
    unittest.main()
