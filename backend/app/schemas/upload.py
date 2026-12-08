"""
Pydantic schemas for Research Paper & Document Uploads (Supabase Storage).
"""

from typing import Literal, Optional
from uuid import UUID

from pydantic import BaseModel


class PdfUploadResponse(BaseModel):
    """Response returned after uploading a PDF document for an output."""

    output_id: UUID
    bucket: str
    storage_path: str
    pdf_url: str
    signed_url: Optional[str] = None
    expires_in: Optional[int] = None
    access_mode: Literal["private"]
    file_size: int
    content_type: str


class PdfAccessResponse(BaseModel):
    """Response containing a usable URL (fresh signed or external) for an output PDF."""

    output_id: UUID
    pdf_url: str
    access_mode: Literal["private", "external"]
    expires_in: Optional[int] = None
