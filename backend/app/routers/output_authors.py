"""
FastAPI router for Publication Author Management (`/api/v1/outputs/{output_id}/authors`
and `/api/v1/people/{person_id}/outputs`).
"""

from uuid import UUID

from fastapi import APIRouter, Depends, Response, status

from app.core.auth import AuthenticatedUser, require_admin_or_faculty
from app.schemas.output_author import (
    OutputAuthorsAddRequest,
    OutputAuthorsListResponse,
    OutputAuthorsReorderRequest,
    OutputAuthorsReplaceRequest,
    PersonOutputsResponse,
)
from app.services import output_author_service

router = APIRouter(
    prefix="/api/v1",
    tags=["Publication Authors"],
)


@router.post(
    "/outputs/{output_id}/authors",
    status_code=status.HTTP_201_CREATED,
    response_model=OutputAuthorsListResponse,
)
def add_output_authors(
    output_id: UUID,
    payload: OutputAuthorsAddRequest,
    current_user: AuthenticatedUser = Depends(require_admin_or_faculty),
):
    """Add one or multiple researchers as authors of a publication/output."""
    return output_author_service.add_authors(
        output_id, payload, current_user.access_token
    )


@router.get(
    "/outputs/{output_id}/authors",
    response_model=OutputAuthorsListResponse,
)
def get_output_authors(output_id: UUID):
    """Retrieve ordered authors for a publication/output."""
    return output_author_service.get_output_authors(output_id)


@router.put(
    "/outputs/{output_id}/authors",
    response_model=OutputAuthorsListResponse,
)
def replace_output_authors(
    output_id: UUID,
    payload: OutputAuthorsReplaceRequest,
    current_user: AuthenticatedUser = Depends(require_admin_or_faculty),
):
    """Replace the complete author list for a publication/output safely."""
    return output_author_service.replace_authors(
        output_id, payload, current_user.access_token
    )


@router.patch(
    "/outputs/{output_id}/authors/reorder",
    response_model=OutputAuthorsListResponse,
)
def reorder_output_authors(
    output_id: UUID,
    payload: OutputAuthorsReorderRequest,
    current_user: AuthenticatedUser = Depends(require_admin_or_faculty),
):
    """Update author ordering for a publication/output safely."""
    return output_author_service.reorder_authors(
        output_id, payload, current_user.access_token
    )


@router.delete(
    "/outputs/{output_id}/authors/{person_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def remove_output_author(
    output_id: UUID,
    person_id: UUID,
    current_user: AuthenticatedUser = Depends(require_admin_or_faculty),
):
    """Remove an author from a publication/output."""
    output_author_service.remove_author(
        output_id, person_id, current_user.access_token
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/people/{person_id}/outputs",
    response_model=PersonOutputsResponse,
)
def get_person_outputs(person_id: UUID):
    """Retrieve all publications/outputs authored by a specific researcher."""
    return output_author_service.get_person_outputs(person_id)
