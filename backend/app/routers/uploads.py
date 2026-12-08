"""
FastAPI router for Research Paper & Technical Report PDF Uploads (`/api/v1/outputs/{output_id}/upload-pdf`).
"""

from uuid import UUID

from fastapi import APIRouter, Depends, File, UploadFile

from app.core.auth import AuthenticatedUser, require_admin_or_faculty
from app.schemas.upload import PdfAccessResponse, PdfUploadResponse
from app.services import storage_service

router = APIRouter(
    prefix="/api/v1/outputs",
    tags=["Output Documents"],
)


@router.post(
    "/{output_id}/upload-pdf",
    response_model=PdfUploadResponse,
)
async def upload_output_pdf(
    output_id: UUID,
    file: UploadFile = File(...),
    current_user: AuthenticatedUser = Depends(require_admin_or_faculty),
):
    """
    Upload a PDF research paper or technical report to Supabase Storage and
    associate it with the specified output (admin or faculty role required).
    """
    return await storage_service.upload_output_pdf(
        output_id=output_id,
        file=file,
        access_token=current_user.access_token,
    )


@router.get(
    "/{output_id}/pdf",
    response_model=PdfAccessResponse,
)
def get_output_pdf_url(output_id: UUID):
    """
    Retrieve an accessible URL for an output's attached PDF (generates a fresh
    short-lived signed URL when using a private Supabase Storage bucket).
    """
    return storage_service.get_output_pdf_access(output_id)
