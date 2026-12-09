"""
Pydantic Schemas Package.

This package contains request and response schemas (data validation and serialization)
for the API endpoints.
"""

from app.schemas.application import ApplicationCreate
from app.schemas.contact import ContactCreate
from app.schemas.output import (
    OutputAuthorSummary,
    OutputCreate,
    OutputLinks,
    OutputListResponse,
    OutputPatch,
    OutputProjectSummary,
    OutputResponse,
    OutputType,
    OutputUpdate,
)
from app.schemas.output_author import (
    AuthorItem,
    AuthorOrderEntry,
    OutputAuthorsAddRequest,
    OutputAuthorsListResponse,
    OutputAuthorsReorderRequest,
    OutputAuthorsReplaceRequest,
    PersonOutputsResponse,
    PersonProfileSummary,
)
from app.schemas.project import (
    PodSummary,
    ProjectCreate,
    ProjectLinks,
    ProjectListResponse,
    ProjectPatch,
    ProjectResponse,
    ProjectStatus,
    ProjectUpdate,
)
from app.schemas.upload import PdfAccessResponse, PdfUploadResponse
from app.schemas.update import UpdateListResponse, UpdateResponse

__all__ = [
    "ApplicationCreate",
    "ContactCreate",
    "ProjectStatus",
    "PodSummary",
    "ProjectLinks",
    "ProjectCreate",
    "ProjectUpdate",
    "ProjectPatch",
    "ProjectResponse",
    "ProjectListResponse",
    "OutputType",
    "OutputAuthorSummary",
    "OutputProjectSummary",
    "OutputLinks",
    "OutputCreate",
    "OutputUpdate",
    "OutputPatch",
    "OutputResponse",
    "OutputListResponse",
    "AuthorItem",
    "AuthorOrderEntry",
    "OutputAuthorsAddRequest",
    "OutputAuthorsReplaceRequest",
    "OutputAuthorsReorderRequest",
    "OutputAuthorsListResponse",
    "PersonProfileSummary",
    "PersonOutputsResponse",
    "PdfUploadResponse",
    "PdfAccessResponse",
    "UpdateResponse",
    "UpdateListResponse",
]
