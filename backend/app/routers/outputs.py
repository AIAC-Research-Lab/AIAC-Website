"""
FastAPI router for Publications & Research Outputs (`/api/v1/outputs`).
"""

from datetime import date
from typing import Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status

from app.core.auth import AuthenticatedUser, require_admin_or_faculty
from app.schemas.output import (
    OutputCreate,
    OutputListResponse,
    OutputPatch,
    OutputResponse,
    OutputType,
    OutputUpdate,
)
from app.services import output_service

router = APIRouter(
    prefix="/api/v1/outputs",
    tags=["Outputs"],
)


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=OutputResponse,
)
def create_output(
    payload: OutputCreate,
    current_user: AuthenticatedUser = Depends(require_admin_or_faculty),
):
    """Create a publication or research output (admin or faculty role required)."""
    return output_service.create_output(payload, current_user.access_token)


@router.get(
    "",
    response_model=OutputListResponse,
)
def list_outputs(
    search: Optional[str] = Query(default=None, max_length=200),
    q: Optional[str] = Query(default=None, max_length=200),
    output_type: Optional[OutputType] = Query(default=None, alias="type"),
    project_id: Optional[UUID] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status", max_length=160),
    published_date: Optional[date] = Query(default=None),
    published_from: Optional[date] = Query(default=None),
    published_to: Optional[date] = Query(default=None),
    sort_by: Literal["published_date", "created_at", "updated_at", "title"] = Query(
        default="published_date"
    ),
    sort_order: Literal["asc", "desc"] = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
):
    """List research outputs with search, filtering, date sorting, and pagination."""
    return output_service.list_outputs(
        search=search or q,
        output_type=output_type,
        project_id=project_id,
        status_filter=status_filter,
        published_date=published_date,
        published_from=published_from,
        published_to=published_to,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        limit=limit,
    )


@router.get(
    "/slug/{slug}",
    response_model=OutputResponse,
)
def get_output_by_slug(slug: str):
    """Retrieve a single publication/output by its unique slug."""
    return output_service.get_output_by_slug(slug)


@router.get(
    "/{output_id}",
    response_model=OutputResponse,
)
def get_output(output_id: UUID):
    """Retrieve a single publication/output by UUID."""
    return output_service.get_output_by_id(output_id)


@router.put(
    "/{output_id}",
    response_model=OutputResponse,
)
def replace_output(
    output_id: UUID,
    payload: OutputUpdate,
    current_user: AuthenticatedUser = Depends(require_admin_or_faculty),
):
    """Fully update a research output (admin or faculty role required)."""
    return output_service.update_output(
        output_id, payload, current_user.access_token
    )


@router.patch(
    "/{output_id}",
    response_model=OutputResponse,
)
def patch_output(
    output_id: UUID,
    payload: OutputPatch,
    current_user: AuthenticatedUser = Depends(require_admin_or_faculty),
):
    """Partially update a research output (admin or faculty role required)."""
    return output_service.update_output(
        output_id, payload, current_user.access_token
    )


@router.delete(
    "/{output_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_output(
    output_id: UUID,
    current_user: AuthenticatedUser = Depends(require_admin_or_faculty),
):
    """Delete a research output (admin or faculty role required)."""
    output_service.delete_output(output_id, current_user.access_token)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
