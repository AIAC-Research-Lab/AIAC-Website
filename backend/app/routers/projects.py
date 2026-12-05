"""
FastAPI router for Research Projects (`/api/v1/projects`).
"""

from typing import Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status

from app.core.auth import AuthenticatedUser, require_admin_or_faculty
from app.schemas.output import OutputListResponse, OutputType
from app.schemas.project import (
    ProjectCreate,
    ProjectListResponse,
    ProjectPatch,
    ProjectResponse,
    ProjectStatus,
    ProjectUpdate,
)
from app.services import output_service, project_service

router = APIRouter(
    prefix="/api/v1/projects",
    tags=["Projects"],
)


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=ProjectResponse,
)
def create_project(
    payload: ProjectCreate,
    current_user: AuthenticatedUser = Depends(require_admin_or_faculty),
):
    """Create a new research project (admin or faculty role required)."""
    return project_service.create_project(payload, current_user.access_token)


@router.get(
    "",
    response_model=ProjectListResponse,
)
def list_projects(
    search: Optional[str] = Query(default=None, max_length=200),
    q: Optional[str] = Query(default=None, max_length=200),
    pod_id: Optional[UUID] = Query(default=None),
    pod_slug: Optional[str] = Query(default=None, max_length=120),
    status_filter: Optional[ProjectStatus] = Query(default=None, alias="status"),
    cycle: Optional[str] = Query(default=None, max_length=60),
    sort_by: Literal["created_at", "updated_at", "title", "cycle", "status"] = Query(
        default="created_at"
    ),
    sort_order: Literal["asc", "desc"] = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
):
    """List research projects with search, filtering, sorting, and pagination."""
    return project_service.list_projects(
        search=search or q,
        pod_id=pod_id,
        pod_slug=pod_slug,
        status_filter=status_filter,
        cycle=cycle,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        limit=limit,
    )


@router.get(
    "/slug/{slug}",
    response_model=ProjectResponse,
)
def get_project_by_slug(slug: str):
    """Retrieve a single research project by its unique slug."""
    return project_service.get_project_by_slug(slug)


@router.get(
    "/{project_id}",
    response_model=ProjectResponse,
)
def get_project(project_id: UUID):
    """Retrieve a single research project by UUID."""
    return project_service.get_project_by_id(project_id)


@router.get(
    "/{project_id}/outputs",
    response_model=OutputListResponse,
)
def list_project_outputs(
    project_id: UUID,
    output_type: Optional[OutputType] = Query(default=None, alias="type"),
    sort_by: Literal["published_date", "created_at", "updated_at", "title"] = Query(
        default="published_date"
    ),
    sort_order: Literal["asc", "desc"] = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
):
    """Retrieve research outputs associated with a particular project."""
    return output_service.list_outputs_by_project(
        project_id=project_id,
        output_type=output_type,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        limit=limit,
    )


@router.put(
    "/{project_id}",
    response_model=ProjectResponse,
)
def replace_project(
    project_id: UUID,
    payload: ProjectUpdate,
    current_user: AuthenticatedUser = Depends(require_admin_or_faculty),
):
    """Fully update an existing research project (admin or faculty role required)."""
    return project_service.update_project(
        project_id, payload, current_user.access_token
    )


@router.patch(
    "/{project_id}",
    response_model=ProjectResponse,
)
def patch_project(
    project_id: UUID,
    payload: ProjectPatch,
    current_user: AuthenticatedUser = Depends(require_admin_or_faculty),
):
    """Partially update an existing research project (admin or faculty role required)."""
    return project_service.update_project(
        project_id, payload, current_user.access_token
    )


@router.delete(
    "/{project_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_project(
    project_id: UUID,
    current_user: AuthenticatedUser = Depends(require_admin_or_faculty),
):
    """Delete a research project (admin or faculty role required)."""
    project_service.delete_project(project_id, current_user.access_token)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
