"""
Automated API tests for Publication Author Management (`/api/v1/outputs/{id}/authors`
and `/api/v1/people/{id}/outputs`).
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


class TestOutputAuthorsAPI(unittest.TestCase):
    def setUp(self) -> None:
        self.db = FakeSupabaseClient()
        self.client = TestClient(app)
        self.admin_headers = {"Authorization": "Bearer admin-token"}
        self.student_headers = {"Authorization": "Bearer student-token"}

        self.patchers = [
            patch("app.core.auth.get_supabase_client", return_value=self.db),
            patch("app.services.output_service.get_supabase_client", return_value=self.db),
            patch("app.services.output_service.get_supabase_user_client", side_effect=lambda _t: self.db),
            patch("app.services.output_author_service.get_supabase_client", return_value=self.db),
            patch("app.services.output_author_service.get_supabase_user_client", side_effect=lambda _t: self.db),
        ]
        for p in self.patchers:
            p.start()

        self.output = self.client.post(
            "/api/v1/outputs",
            json={
                "type": "Technical Reports",
                "title": "AIAC-TR-2026-01: Kannada Corpora Tokenization",
                "authors_display": "Pending Author Assignment",
                "display_date": "February 2026",
                "status": "Published (Internal Lab Series)",
                "summary": "Tokenization study.",
            },
            headers=self.admin_headers,
        ).json()

    def tearDown(self) -> None:
        for p in reversed(self.patchers):
            p.stop()

    def test_add_single_and_multiple_authors_and_sync_display(self):
        # Add single author
        r1 = self.client.post(
            f"/api/v1/outputs/{self.output['id']}/authors",
            json={"person_id": self.db.person_1_id},
            headers=self.admin_headers,
        )
        self.assertEqual(r1.status_code, 201)
        self.assertEqual(r1.json()["authors"][0]["author_order"], 1)
        self.assertEqual(r1.json()["authors_display"], "Darshan K.")

        # Add multiple authors in one request
        r2 = self.client.post(
            f"/api/v1/outputs/{self.output['id']}/authors",
            json={
                "authors": [
                    {"person_id": self.db.person_2_id, "author_order": 2},
                    {"person_id": self.db.person_3_id, "author_order": 3},
                ]
            },
            headers=self.admin_headers,
        )
        self.assertEqual(r2.status_code, 201)
        self.assertEqual(len(r2.json()["authors"]), 3)
        self.assertEqual(r2.json()["authors_display"], "Darshan K., Aditi S., Bhavana V.")

    def test_duplicate_author_invalid_person_and_invalid_order_rejected(self):
        self.client.post(
            f"/api/v1/outputs/{self.output['id']}/authors",
            json={"person_id": self.db.person_1_id, "author_order": 1},
            headers=self.admin_headers,
        )

        # Duplicate person_id -> 409
        dup_person = self.client.post(
            f"/api/v1/outputs/{self.output['id']}/authors",
            json={"person_id": self.db.person_1_id, "author_order": 2},
            headers=self.admin_headers,
        )
        self.assertEqual(dup_person.status_code, 409)

        # Duplicate author_order -> 409
        dup_order = self.client.post(
            f"/api/v1/outputs/{self.output['id']}/authors",
            json={"person_id": self.db.person_2_id, "author_order": 1},
            headers=self.admin_headers,
        )
        self.assertEqual(dup_order.status_code, 409)

        # Invalid person_id -> 404
        missing_person = self.client.post(
            f"/api/v1/outputs/{self.output['id']}/authors",
            json={"person_id": str(uuid4()), "author_order": 2},
            headers=self.admin_headers,
        )
        self.assertEqual(missing_person.status_code, 404)

        # Invalid author_order (< 1) -> 422
        bad_order = self.client.post(
            f"/api/v1/outputs/{self.output['id']}/authors",
            json={"person_id": self.db.person_2_id, "author_order": 0},
            headers=self.admin_headers,
        )
        self.assertEqual(bad_order.status_code, 422)

    def test_reorder_and_replace_authors_safely(self):
        self.client.post(
            f"/api/v1/outputs/{self.output['id']}/authors",
            json={
                "authors": [
                    {"person_id": self.db.person_1_id, "author_order": 1},
                    {"person_id": self.db.person_2_id, "author_order": 2},
                ]
            },
            headers=self.admin_headers,
        )

        # Swap orders 1 <-> 2 without violating uq_output_authors_order
        reordered = self.client.patch(
            f"/api/v1/outputs/{self.output['id']}/authors/reorder",
            json={
                "authors": [
                    {"person_id": self.db.person_2_id, "author_order": 1},
                    {"person_id": self.db.person_1_id, "author_order": 2},
                ]
            },
            headers=self.admin_headers,
        )
        self.assertEqual(reordered.status_code, 200)
        self.assertEqual(reordered.json()["authors_display"], "Aditi S., Darshan K.")
        self.assertEqual(
            [a["person_id"] for a in reordered.json()["authors"]],
            [self.db.person_2_id, self.db.person_1_id],
        )

        # Replace complete author list
        replaced = self.client.put(
            f"/api/v1/outputs/{self.output['id']}/authors",
            json={
                "authors": [
                    {"person_id": self.db.person_3_id, "author_order": 1},
                    {"person_id": self.db.person_1_id, "author_order": 2},
                ]
            },
            headers=self.admin_headers,
        )
        self.assertEqual(replaced.status_code, 200)
        self.assertEqual(replaced.json()["authors_display"], "Bhavana V., Darshan K.")

    def test_remove_author_and_get_person_outputs(self):
        self.client.post(
            f"/api/v1/outputs/{self.output['id']}/authors",
            json={
                "authors": [
                    {"person_id": self.db.person_1_id, "author_order": 1},
                    {"person_id": self.db.person_2_id, "author_order": 2},
                ]
            },
            headers=self.admin_headers,
        )

        # Person outputs endpoint
        person_outputs = self.client.get(f"/api/v1/people/{self.db.person_1_id}/outputs")
        self.assertEqual(person_outputs.status_code, 200)
        self.assertEqual(person_outputs.json()["person"]["name"], "Darshan K.")
        self.assertEqual(len(person_outputs.json()["outputs"]), 1)

        # Remove author 1
        removed = self.client.delete(
            f"/api/v1/outputs/{self.output['id']}/authors/{self.db.person_1_id}",
            headers=self.admin_headers,
        )
        self.assertEqual(removed.status_code, 204)

        authors_after = self.client.get(f"/api/v1/outputs/{self.output['id']}/authors").json()
        self.assertEqual(len(authors_after["authors"]), 1)
        self.assertEqual(authors_after["authors_display"], "Aditi S.")

        # Removing non-assigned author returns 404
        missing_remove = self.client.delete(
            f"/api/v1/outputs/{self.output['id']}/authors/{self.db.person_1_id}",
            headers=self.admin_headers,
        )
        self.assertEqual(missing_remove.status_code, 404)

        # Unknown person outputs returns 404
        self.assertEqual(self.client.get(f"/api/v1/people/{uuid4()}/outputs").status_code, 404)

    def test_author_mutations_enforce_admin_or_faculty_rbac(self):
        payload = {"person_id": self.db.person_1_id, "author_order": 1}
        self.assertEqual(
            self.client.post(f"/api/v1/outputs/{self.output['id']}/authors", json=payload).status_code,
            401,
        )
        self.assertEqual(
            self.client.post(
                f"/api/v1/outputs/{self.output['id']}/authors",
                json=payload,
                headers=self.student_headers,
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                f"/api/v1/outputs/{self.output['id']}/authors",
                json=payload,
                headers={"Authorization": "Bearer spoofed-token"},
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                f"/api/v1/outputs/{self.output['id']}/authors",
                json=payload,
                headers={"Authorization": "Bearer faculty-token"},
            ).status_code,
            201,
        )
        self.assertEqual(
            self.client.put(
                f"/api/v1/outputs/{self.output['id']}/authors",
                json={"authors": [payload]},
                headers=self.student_headers,
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.patch(
                f"/api/v1/outputs/{self.output['id']}/authors/reorder",
                json={"authors": [payload]},
                headers=self.student_headers,
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.delete(
                f"/api/v1/outputs/{self.output['id']}/authors/{self.db.person_1_id}",
                headers=self.student_headers,
            ).status_code,
            403,
        )


if __name__ == "__main__":
    unittest.main()
