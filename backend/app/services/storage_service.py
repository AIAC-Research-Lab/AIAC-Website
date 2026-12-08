"""
Supabase Storage service for secure research paper and technical report PDF uploads.

Design constraints:
- Enforces private Storage bucket access (`SUPABASE_STORAGE_PUBLIC=true` is rejected).
- Does NOT create or rename buckets automatically.
- Never generates or serves direct public Supabase Storage URLs.
- Never stores expiring signed URLs permanently in `outputs.pdf_url`.
- Generates signed URLs ONLY when `outputs.status == "published"`.
"""

import logging
import re
from pathlib import PurePosixPath, PureWindowsPath
from typing import Any, Dict, Optional, Tuple
from urllib.parse import urlparse
from uuid import UUID, uuid4

from fastapi import UploadFile
from postgrest.exceptions import APIError

from app.core.config import settings
from app.core.exceptions import (
    BadRequestError,
    ConfigurationError,
    ExternalServiceError,
    ForbiddenError,
    PayloadTooLargeError,
    ResourceNotFoundError,
    UnsupportedMediaTypeError,
    translate_postgrest_error,
)
from app.database.connection import (
    get_supabase_admin_client,
    get_supabase_client,
    get_supabase_user_client,
)
from app.utils.output_status import _is_published_output

logger = logging.getLogger("aiac.storage")

ALLOWED_PDF_CONTENT_TYPES = {"application/pdf", "application/x-pdf"}
PDF_MAGIC_BYTES = b"%PDF-"


def _sanitize_pdf_stem(filename: Optional[str]) -> str:
    """
    Validate PDF extension, prevent path traversal, and produce a safe ASCII filename stem.
    """
    if not filename or not filename.strip():
        raise BadRequestError("Uploaded file must have a valid filename.")

    if "\x00" in filename or ".." in filename:
        raise BadRequestError("Invalid filename.")

    # Extract leaf basename safely regardless of client OS path separators
    leaf = PurePosixPath(PureWindowsPath(filename).name).name
    if not leaf or leaf in (".", ".."):
        raise BadRequestError("Invalid filename.")

    if not leaf.lower().endswith(".pdf"):
        raise UnsupportedMediaTypeError("Only PDF (.pdf) files are accepted.")

    raw_stem = leaf[:-4]
    safe_stem = re.sub(r"[^a-zA-Z0-9_-]+", "-", raw_stem).strip("-_").lower()
    if not safe_stem:
        safe_stem = "document"
    return safe_stem[:64]


def _validate_pdf_upload(file: Optional[UploadFile], content: bytes) -> str:
    """Validate file presence, MIME type, size limit, and PDF magic bytes."""
    if file is None:
        raise BadRequestError("No file provided.")

    safe_stem = _sanitize_pdf_stem(file.filename)

    content_type = (file.content_type or "").split(";")[0].strip().lower()
    if content_type and content_type not in ALLOWED_PDF_CONTENT_TYPES:
        raise UnsupportedMediaTypeError(
            "Unsupported media type. Only application/pdf documents are allowed."
        )

    if not content:
        raise BadRequestError("Uploaded PDF file is empty.")

    if len(content) > settings.MAX_PDF_UPLOAD_BYTES:
        raise PayloadTooLargeError(
            f"PDF file exceeds maximum allowed size of {settings.MAX_PDF_UPLOAD_BYTES} bytes."
        )

    if not content.startswith(PDF_MAGIC_BYTES):
        raise UnsupportedMediaTypeError(
            "Uploaded file content is not a valid PDF document."
        )

    return safe_stem


def _extract_signed_url_value(signed_resp: Any) -> Optional[str]:
    if isinstance(signed_resp, dict):
        return signed_resp.get("signedURL") or signed_resp.get("signedUrl")
    return getattr(signed_resp, "signedURL", None) or getattr(signed_resp, "signedUrl", None)


def _ensure_private_storage_mode() -> None:
    """Reject public Storage mode so research PDFs cannot bypass signed-URL checks."""
    if settings.SUPABASE_STORAGE_PUBLIC:
        raise ConfigurationError(
            "Public Supabase Storage mode is disabled for research PDFs. "
            "Set SUPABASE_STORAGE_PUBLIC=false for a private bucket."
        )


def _is_legacy_public_storage_url(pdf_url: str) -> bool:
    """Detect direct Supabase Storage public object URLs."""
    parsed_path = urlparse(pdf_url).path.lower()
    return "/storage/v1/object/public/" in parsed_path


def _has_valid_service_role_key() -> bool:
    """Return True only when a non-placeholder service-role key is configured."""
    key = settings.SUPABASE_SERVICE_ROLE_KEY
    if not key:
        return False
    placeholder_indicators = ("your_supabase", "example", "placeholder")
    return not any(indicator in key.lower() for indicator in placeholder_indicators)


def _parse_private_storage_object(pdf_url: str) -> Optional[Tuple[str, str]]:
    """
    If `pdf_url` is a canonical authenticated object URL for the configured Supabase project
    and bucket, return `(bucket, storage_path)`; otherwise return `None`.
    """
    if not settings.SUPABASE_URL or not settings.SUPABASE_STORAGE_BUCKET:
        return None
    prefix = (
        f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/authenticated/"
        f"{settings.SUPABASE_STORAGE_BUCKET}/"
    )
    if pdf_url.startswith(prefix):
        storage_path = pdf_url[len(prefix) :]
        if storage_path:
            return settings.SUPABASE_STORAGE_BUCKET, storage_path
    return None


async def upload_output_pdf(
    output_id: UUID,
    file: UploadFile,
    access_token: str,
) -> Dict[str, Any]:
    """
    Validate and upload a PDF document to Supabase Storage and update `outputs.pdf_url`.
    """
    if file is None:
        raise BadRequestError("No file provided.")

    # Read up to MAX_PDF_UPLOAD_BYTES + 1 to fail fast on oversized payloads
    max_bytes = settings.MAX_PDF_UPLOAD_BYTES
    content = await file.read(max_bytes + 1)
    if len(content) > max_bytes:
        raise PayloadTooLargeError(
            f"PDF file exceeds maximum allowed size of {max_bytes} bytes."
        )

    safe_stem = _validate_pdf_upload(file, content)

    _ensure_private_storage_mode()

    if not settings.is_storage_configured:
        raise ConfigurationError(
            "Supabase Storage bucket is not configured. "
            "Set SUPABASE_STORAGE_BUCKET in backend/.env after creating the bucket in Supabase."
        )

    client = get_supabase_user_client(access_token)

    try:
        output_resp = (
            client.table("outputs")
            .select("id, status")
            .eq("id", str(output_id))
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc

    if not output_resp.data:
        raise ResourceNotFoundError(f"Research output '{output_id}' was not found.")

    output_row = output_resp.data[0]
    bucket = settings.SUPABASE_STORAGE_BUCKET
    unique_filename = f"{uuid4().hex}-{safe_stem}.pdf"
    storage_path = f"outputs/{output_id}/{unique_filename}"

    storage_bucket = client.storage.from_(bucket)
    try:
        storage_bucket.upload(
            path=storage_path,
            file=content,
            file_options={"content-type": "application/pdf", "upsert": "false"},
        )
    except Exception as exc:
        logger.warning(
            "Supabase Storage upload failed for output_id=%s (%s).",
            output_id,
            type(exc).__name__,
        )
        msg_lower = str(exc).lower()
        if "unauthorized" in msg_lower or "policy" in msg_lower or "403" in msg_lower:
            raise ForbiddenError(
                "Insufficient storage permissions to upload PDF to the configured bucket."
            ) from exc
        raise ExternalServiceError(
            "Failed to upload PDF to Supabase Storage. Verify bucket existence and policies."
        ) from exc

    access_mode = "private"
    # Persist a canonical non-expiring object URI rather than a short-lived signed token.
    persisted_url = (
        f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/authenticated/"
        f"{bucket}/{storage_path}"
    )

    signed_url: Optional[str] = None
    expires_in: Optional[int] = None
    if _is_published_output(output_row):
        expires_in = settings.SUPABASE_SIGNED_URL_TTL_SECONDS
        try:
            signed_resp = storage_bucket.create_signed_url(storage_path, expires_in)
            signed_url = _extract_signed_url_value(signed_resp)
        except Exception as exc:
            logger.warning(
                "Uploaded PDF for output_id=%s, but failed to generate immediate signed URL (%s).",
                output_id,
                type(exc).__name__,
            )

    try:
        (
            client.table("outputs")
            .update({"pdf_url": persisted_url})
            .eq("id", str(output_id))
            .execute()
        )
    except APIError as exc:
        logger.warning(
            "Failed to update outputs.pdf_url after upload for output_id=%s; rolling back storage object.",
            output_id,
        )
        try:
            storage_bucket.remove([storage_path])
        except Exception:
            logger.exception("Failed to roll back uploaded PDF at path=%s.", storage_path)
        raise translate_postgrest_error(exc) from exc

    return {
        "output_id": output_id,
        "bucket": bucket,
        "storage_path": storage_path,
        "pdf_url": persisted_url,
        "signed_url": signed_url,
        "expires_in": expires_in,
        "access_mode": access_mode,
        "file_size": len(content),
        "content_type": "application/pdf",
    }


def get_output_pdf_access(output_id: UUID) -> Dict[str, Any]:
    """
    Resolve a downloadable URL for a published output's PDF:
    - Rejects public Storage mode (`SUPABASE_STORAGE_PUBLIC=true`).
    - Requires exact lowercase `outputs.status == "published"`.
    - Rejects legacy direct public Supabase Storage URLs.
    - Generates a fresh signed URL on demand for private Supabase Storage objects.
    """
    _ensure_private_storage_mode()

    client = get_supabase_client()
    try:
        resp = (
            client.table("outputs")
            .select("id, pdf_url, status")
            .eq("id", str(output_id))
            .execute()
        )
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc

    if not resp.data:
        raise ResourceNotFoundError(f"Research output '{output_id}' was not found.")

    row = resp.data[0]
    if not _is_published_output(row):
        raise ForbiddenError("PDF access is restricted to published research outputs.")

    pdf_url = row.get("pdf_url")
    if not pdf_url:
        raise ResourceNotFoundError(
            f"No PDF document is attached to research output '{output_id}'."
        )

    if _is_legacy_public_storage_url(pdf_url):
        raise ForbiddenError(
            "Direct public Supabase Storage PDF URLs are disabled. Re-upload to private storage."
        )

    parsed_private = _parse_private_storage_object(pdf_url)
    if parsed_private is not None:
        bucket, storage_path = parsed_private
        ttl = settings.SUPABASE_SIGNED_URL_TTL_SECONDS
        try:
            signer_client = (
                get_supabase_admin_client()
                if _has_valid_service_role_key()
                else client
            )
            signed_resp = signer_client.storage.from_(bucket).create_signed_url(
                storage_path, ttl
            )
            signed_url = _extract_signed_url_value(signed_resp)
            if not signed_url:
                raise ExternalServiceError("Storage service did not return a signed URL.")
            return {
                "output_id": output_id,
                "pdf_url": signed_url,
                "access_mode": "private",
                "expires_in": ttl,
            }
        except ConfigurationError:
            raise
        except ExternalServiceError:
            raise
        except Exception as exc:
            logger.warning(
                "Failed to sign PDF URL for output_id=%s (%s).",
                output_id,
                type(exc).__name__,
            )
            raise ExternalServiceError(
                "Unable to generate signed PDF access URL."
            ) from exc

    return {
        "output_id": output_id,
        "pdf_url": pdf_url,
        "access_mode": "external",
        "expires_in": None,
    }
