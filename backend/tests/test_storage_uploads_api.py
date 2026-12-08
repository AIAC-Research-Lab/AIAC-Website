"""
Automated API tests for Supabase Storage PDF Uploads (`/api/v1/outputs/{id}/upload-pdf`
and `/api/v1/outputs/{id}/pdf`) and published-only signed URL security rules.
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

from app.core.config import settings
from app.main import app
from tests.fake_supabase import FakeSupabaseClient

SAMPLE_PDF_BYTES = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF"


class TestStorageUploadsAPI(unittest.TestCase):
    def setUp(self) -> None:
        self.db = FakeSupabaseClient()
        self.client = TestClient(app)
        self.admin_headers = {"Authorization": "Bearer admin-token"}
        self.faculty_headers = {"Authorization": "Bearer faculty-token"}
        self.student_headers = {"Authorization": "Bearer student-token"}

        self.patchers = [
            patch("app.core.auth.get_supabase_client", return_value=self.db),
            patch("app.services.output_service.get_supabase_client", return_value=self.db),
            patch("app.services.output_service.get_supabase_user_client", side_effect=lambda _t: self.db),
            patch("app.services.storage_service.get_supabase_client", return_value=self.db),
            patch("app.services.storage_service.get_supabase_admin_client", return_value=self.db),
            patch("app.services.storage_service.get_supabase_user_client", side_effect=lambda _t: self.db),
            patch.object(settings, "SUPABASE_URL", "https://mock-project.supabase.co"),
            patch.object(settings, "SUPABASE_KEY", "mock-anon-key"),
            patch.object(settings, "SUPABASE_SERVICE_ROLE_KEY", "mock-service-role-key"),
            patch.object(settings, "SUPABASE_STORAGE_BUCKET", "research-pdfs"),
            patch.object(settings, "SUPABASE_STORAGE_PUBLIC", False),
            patch.object(settings, "SUPABASE_SIGNED_URL_TTL_SECONDS", 3600),
            patch.object(settings, "MAX_PDF_UPLOAD_BYTES", 1024 * 1024),
        ]
        for p in self.patchers:
            p.start()

        self.output = self._create_output(status="published", title="AIAC Published Paper")

    def tearDown(self) -> None:
        for p in reversed(self.patchers):
            p.stop()

    def _create_output(self, *, status: str = "published", title: str = "AIAC Output"):
        resp = self.client.post(
            "/api/v1/outputs",
            json={
                "type": "Publications",
                "title": title,
                "authors_display": "Darshan K.",
                "display_date": "April 2026",
                "status": status,
                "summary": "Paper summary.",
            },
            headers=self.admin_headers,
        )
        self.assertEqual(resp.status_code, 201)
        return resp.json()

    def test_upload_valid_pdf_published_output_and_signed_access(self):
        resp = self.client.post(
            f"/api/v1/outputs/{self.output['id']}/upload-pdf",
            files={"file": ("Paper (Final) v2.pdf", SAMPLE_PDF_BYTES, "application/pdf")},
            headers=self.admin_headers,
        )
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["access_mode"], "private")
        self.assertEqual(body["bucket"], "research-pdfs")
        self.assertNotIn("..", body["storage_path"])
        self.assertTrue(body["storage_path"].startswith(f"outputs/{self.output['id']}/"))
        self.assertTrue(body["storage_path"].endswith("-paper-final-v2.pdf"))
        self.assertIn("/storage/v1/object/authenticated/research-pdfs/", body["pdf_url"])
        self.assertIn("token=signed-", body["signed_url"])
        self.assertEqual(body["expires_in"], 3600)
        self.assertNotIn("mock-service-role-key", resp.text)

        # Stored pdf_url on published output is preserved without expiring signed token
        stored_output = self.client.get(f"/api/v1/outputs/{self.output['id']}").json()
        self.assertIn("/storage/v1/object/authenticated/research-pdfs/", stored_output["pdf_url"])
        self.assertNotIn("token=", stored_output["pdf_url"])

        # Dynamic signed URL endpoint generates fresh signed URL for published output
        pdf_access = self.client.get(f"/api/v1/outputs/{self.output['id']}/pdf")
        self.assertEqual(pdf_access.status_code, 200)
        self.assertEqual(pdf_access.json()["access_mode"], "private")
        self.assertIn("token=signed-", pdf_access.json()["pdf_url"])
        self.assertNotIn("mock-service-role-key", pdf_access.text)

    def test_draft_upload_succeeds_without_signed_url_and_blocks_public_access(self):
        draft_output = self._create_output(status="draft", title="AIAC Draft Paper")

        with patch.object(self.db.storage, "from_", wraps=self.db.storage.from_) as from_spy:
            resp = self.client.post(
                f"/api/v1/outputs/{draft_output['id']}/upload-pdf",
                files={"file": ("draft-paper.pdf", SAMPLE_PDF_BYTES, "application/pdf")},
                headers=self.faculty_headers,
            )
            self.assertEqual(resp.status_code, 200)
            body = resp.json()
            self.assertEqual(body["access_mode"], "private")
            self.assertIsNone(body["signed_url"])
            self.assertIsNone(body["expires_in"])
            self.assertIn("/storage/v1/object/authenticated/research-pdfs/", body["pdf_url"])
            self.assertTrue(from_spy.called)

        # Verify PDF was persisted in DB for the draft output, while listing/detail redact it
        raw_row = next(o for o in self.db.tables["outputs"] if o["id"] == draft_output["id"])
        self.assertIsNotNone(raw_row["pdf_url"])

        detail_resp = self.client.get(f"/api/v1/outputs/{draft_output['id']}")
        self.assertEqual(detail_resp.status_code, 200)
        self.assertIsNone(detail_resp.json()["pdf_url"])
        self.assertIsNone(detail_resp.json()["links"]["pdf"])

        list_resp = self.client.get("/api/v1/outputs")
        self.assertEqual(list_resp.status_code, 200)
        draft_in_list = next(i for i in list_resp.json()["items"] if i["id"] == draft_output["id"])
        self.assertIsNone(draft_in_list["pdf_url"])
        self.assertIsNone(draft_in_list["links"]["pdf"])

        # Public signed URL access must return 403 for draft
        pdf_access = self.client.get(f"/api/v1/outputs/{draft_output['id']}/pdf")
        self.assertEqual(pdf_access.status_code, 403)

    def test_non_published_statuses_return_403_and_never_sign(self):
        disallowed_statuses = [
            "draft",
            "archived",
            "under_review",
            "unpublished",
            "Published",
            "PUBLISHED",
            "unknown_custom_status",
        ]
        for bad_status in disallowed_statuses:
            with self.subTest(status=bad_status):
                out = self._create_output(status=bad_status, title=f"Output {bad_status}")
                upload_resp = self.client.post(
                    f"/api/v1/outputs/{out['id']}/upload-pdf",
                    files={"file": ("doc.pdf", SAMPLE_PDF_BYTES, "application/pdf")},
                    headers=self.admin_headers,
                )
                self.assertEqual(upload_resp.status_code, 200)
                self.assertIsNone(upload_resp.json()["signed_url"])
                self.assertIsNone(upload_resp.json()["expires_in"])

                with patch.object(
                    self.db.storage, "from_", side_effect=AssertionError("create_signed_url must not be called")
                ):
                    access_resp = self.client.get(f"/api/v1/outputs/{out['id']}/pdf")
                    self.assertEqual(access_resp.status_code, 403)

    def test_upload_rejects_path_traversal_filename(self):
        resp = self.client.post(
            f"/api/v1/outputs/{self.output['id']}/upload-pdf",
            files={"file": ("../../traversal/Paper Final.pdf", SAMPLE_PDF_BYTES, "application/pdf")},
            headers=self.admin_headers,
        )
        self.assertEqual(resp.status_code, 400)

    def test_public_storage_configuration_rejected_with_503(self):
        # First attach a valid private PDF while in private mode
        self.client.post(
            f"/api/v1/outputs/{self.output['id']}/upload-pdf",
            files={"file": ("report.pdf", SAMPLE_PDF_BYTES, "application/pdf")},
            headers=self.admin_headers,
        )

        with patch.object(settings, "SUPABASE_STORAGE_PUBLIC", True):
            upload_resp = self.client.post(
                f"/api/v1/outputs/{self.output['id']}/upload-pdf",
                files={"file": ("report.pdf", SAMPLE_PDF_BYTES, "application/pdf")},
                headers=self.admin_headers,
            )
            self.assertEqual(upload_resp.status_code, 503)

            access_resp = self.client.get(f"/api/v1/outputs/{self.output['id']}/pdf")
            self.assertEqual(access_resp.status_code, 503)

    def test_legacy_public_storage_url_rejected_with_403(self):
        legacy_url = "https://mock-project.supabase.co/storage/v1/object/public/research-pdfs/outputs/legacy.pdf"
        self.client.patch(
            f"/api/v1/outputs/{self.output['id']}",
            json={"pdf_url": legacy_url},
            headers=self.admin_headers,
        )
        access_resp = self.client.get(f"/api/v1/outputs/{self.output['id']}/pdf")
        self.assertEqual(access_resp.status_code, 403)

    def test_upload_requires_admin_or_faculty_auth(self):
        unauth = self.client.post(
            f"/api/v1/outputs/{self.output['id']}/upload-pdf",
            files={"file": ("paper.pdf", SAMPLE_PDF_BYTES, "application/pdf")},
        )
        self.assertEqual(unauth.status_code, 401)

        forbidden = self.client.post(
            f"/api/v1/outputs/{self.output['id']}/upload-pdf",
            files={"file": ("paper.pdf", SAMPLE_PDF_BYTES, "application/pdf")},
            headers=self.student_headers,
        )
        self.assertEqual(forbidden.status_code, 403)

        spoofed = self.client.post(
            f"/api/v1/outputs/{self.output['id']}/upload-pdf",
            files={"file": ("paper.pdf", SAMPLE_PDF_BYTES, "application/pdf")},
            headers={"Authorization": "Bearer spoofed-token"},
        )
        self.assertEqual(spoofed.status_code, 403)

        faculty_ok = self.client.post(
            f"/api/v1/outputs/{self.output['id']}/upload-pdf",
            files={"file": ("faculty-paper.pdf", SAMPLE_PDF_BYTES, "application/pdf")},
            headers=self.faculty_headers,
        )
        self.assertEqual(faculty_ok.status_code, 200)
        self.assertIn("token=signed-", faculty_ok.json()["signed_url"])

    def test_service_role_key_not_exposed_in_frontend_js(self):
        js_dir = BACKEND_DIR.parent / "assets" / "js"
        for js_file in js_dir.glob("*.js"):
            content = js_file.read_text(encoding="utf-8")
            self.assertNotIn("SUPABASE_SERVICE_ROLE_KEY", content)
            self.assertNotIn("service_role", content)

    def test_upload_rejects_invalid_file_type_and_fake_pdf_magic_bytes(self):
        bad_ext = self.client.post(
            f"/api/v1/outputs/{self.output['id']}/upload-pdf",
            files={"file": ("notes.txt", b"hello", "text/plain")},
            headers=self.admin_headers,
        )
        self.assertEqual(bad_ext.status_code, 415)

        fake_pdf = self.client.post(
            f"/api/v1/outputs/{self.output['id']}/upload-pdf",
            files={"file": ("malware.pdf", b"<html>not a pdf</html>", "application/pdf")},
            headers=self.admin_headers,
        )
        self.assertEqual(fake_pdf.status_code, 415)

    def test_upload_rejects_oversized_empty_and_missing_file(self):
        with patch.object(settings, "MAX_PDF_UPLOAD_BYTES", 20):
            oversized = self.client.post(
                f"/api/v1/outputs/{self.output['id']}/upload-pdf",
                files={"file": ("big.pdf", SAMPLE_PDF_BYTES, "application/pdf")},
                headers=self.admin_headers,
            )
            self.assertEqual(oversized.status_code, 413)

        empty = self.client.post(
            f"/api/v1/outputs/{self.output['id']}/upload-pdf",
            files={"file": ("empty.pdf", b"", "application/pdf")},
            headers=self.admin_headers,
        )
        self.assertEqual(empty.status_code, 400)

        missing = self.client.post(
            f"/api/v1/outputs/{self.output['id']}/upload-pdf",
            headers=self.admin_headers,
        )
        self.assertEqual(missing.status_code, 422)

    def test_upload_missing_output_unconfigured_bucket_and_storage_failure(self):
        missing_output = self.client.post(
            f"/api/v1/outputs/{uuid4()}/upload-pdf",
            files={"file": ("paper.pdf", SAMPLE_PDF_BYTES, "application/pdf")},
            headers=self.admin_headers,
        )
        self.assertEqual(missing_output.status_code, 404)

        with patch.object(settings, "SUPABASE_STORAGE_BUCKET", ""):
            unconfigured = self.client.post(
                f"/api/v1/outputs/{self.output['id']}/upload-pdf",
                files={"file": ("paper.pdf", SAMPLE_PDF_BYTES, "application/pdf")},
                headers=self.admin_headers,
            )
            self.assertEqual(unconfigured.status_code, 503)

        self.db.storage.fail_on_upload = True
        failed_upload = self.client.post(
            f"/api/v1/outputs/{self.output['id']}/upload-pdf",
            files={"file": ("paper.pdf", SAMPLE_PDF_BYTES, "application/pdf")},
            headers=self.admin_headers,
        )
        self.assertEqual(failed_upload.status_code, 502)

    def test_upload_rolls_back_storage_object_if_db_update_fails(self):
        self.db.forced_errors[("outputs", "update")] = APIError(
            {"code": "50000", "message": "db write failure"}
        )
        resp = self.client.post(
            f"/api/v1/outputs/{self.output['id']}/upload-pdf",
            files={"file": ("rollback.pdf", SAMPLE_PDF_BYTES, "application/pdf")},
            headers=self.admin_headers,
        )
        self.assertEqual(resp.status_code, 502)
        self.assertEqual(len(self.db.storage.files.get("research-pdfs", {})), 0)


if __name__ == "__main__":
    unittest.main()
