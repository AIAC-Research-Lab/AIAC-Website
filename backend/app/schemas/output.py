"""
Pydantic schemas for Publications & Research Outputs (`public.outputs`).
"""

from datetime import date, datetime
from typing import List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.common import (
    PaginationMeta,
    validate_non_empty_text,
    validate_optional_http_url,
)
from app.utils.slug import normalize_and_validate_slug

OutputType = Literal[
    "Publications",
    "Preprints",
    "Technical Reports",
    "Benchmark Reports",
    "Posters",
    "Demos",
    "Open Source Releases",
]


class OutputAuthorSummary(BaseModel):
    """Author record joined from `public.output_authors` and `public.people`."""

    person_id: UUID
    slug: str
    name: str
    author_order: int = Field(ge=1)
    category: Optional[str] = None
    affiliation: Optional[str] = None
    assigned_pod_label: Optional[str] = None
    github_url: Optional[str] = None


class OutputProjectSummary(BaseModel):
    """Minimal related project summary from `public.projects`."""

    id: UUID
    slug: str
    title: str
    status: str
    pod_id: UUID


class OutputLinks(BaseModel):
    """Frontend-compatible links structure matching `assets/js/outputs-data.js`."""

    pdf: Optional[str] = None
    code: Optional[str] = None
    demo: Optional[str] = None


class OutputBase(BaseModel):
    model_config = ConfigDict(extra="forbid")

    project_id: Optional[UUID] = None
    type: OutputType
    title: str = Field(min_length=1, max_length=300)
    authors_display: str = Field(min_length=1, max_length=500)
    display_date: str = Field(min_length=1, max_length=120)
    published_date: Optional[date] = None
    status: str = Field(min_length=1, max_length=160)
    summary: str = Field(min_length=1, max_length=4000)
    pdf_url: Optional[str] = Field(default=None, max_length=2048)
    code_url: Optional[str] = Field(default=None, max_length=2048)
    demo_url: Optional[str] = Field(default=None, max_length=2048)

    @field_validator(
        "title",
        "authors_display",
        "display_date",
        "status",
        "summary",
        mode="before",
    )
    @classmethod
    def check_required_text(cls, value, info):
        return validate_non_empty_text(value, info.field_name)

    @field_validator("pdf_url", "code_url", "demo_url", mode="before")
    @classmethod
    def check_urls(cls, value, info):
        return validate_optional_http_url(value, info.field_name)


class OutputCreate(OutputBase):
    """Payload for creating a publication or research output."""

    slug: Optional[str] = Field(default=None, max_length=120)

    @field_validator("slug", mode="before")
    @classmethod
    def check_slug(cls, value):
        if value is None:
            return None
        if isinstance(value, str) and not value.strip():
            return None
        return normalize_and_validate_slug(value)


class OutputUpdate(OutputBase):
    """Payload for full output replacement (PUT)."""

    slug: Optional[str] = Field(default=None, max_length=120)

    @field_validator("slug", mode="before")
    @classmethod
    def check_slug(cls, value):
        if value is None:
            return None
        if isinstance(value, str) and not value.strip():
            return None
        return normalize_and_validate_slug(value)


class OutputPatch(BaseModel):
    """Payload for partial output update (PATCH)."""

    model_config = ConfigDict(extra="forbid")

    slug: Optional[str] = Field(default=None, max_length=120)
    project_id: Optional[UUID] = None
    type: Optional[OutputType] = None
    title: Optional[str] = Field(default=None, min_length=1, max_length=300)
    authors_display: Optional[str] = Field(default=None, min_length=1, max_length=500)
    display_date: Optional[str] = Field(default=None, min_length=1, max_length=120)
    published_date: Optional[date] = None
    status: Optional[str] = Field(default=None, min_length=1, max_length=160)
    summary: Optional[str] = Field(default=None, min_length=1, max_length=4000)
    pdf_url: Optional[str] = Field(default=None, max_length=2048)
    code_url: Optional[str] = Field(default=None, max_length=2048)
    demo_url: Optional[str] = Field(default=None, max_length=2048)

    @field_validator("slug", mode="before")
    @classmethod
    def check_slug(cls, value):
        if value is None:
            return None
        return normalize_and_validate_slug(value)

    @field_validator(
        "title",
        "authors_display",
        "display_date",
        "status",
        "summary",
        mode="before",
    )
    @classmethod
    def check_optional_non_empty_text(cls, value, info):
        if value is None:
            return None
        return validate_non_empty_text(value, info.field_name)

    @field_validator("pdf_url", "code_url", "demo_url", mode="before")
    @classmethod
    def check_urls(cls, value, info):
        return validate_optional_http_url(value, info.field_name)

    @model_validator(mode="after")
    def reject_null_required_fields_and_empty_patch(self):
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided for update.")
        non_nullable = (
            "slug",
            "type",
            "title",
            "authors_display",
            "display_date",
            "status",
            "summary",
        )
        for field_name in non_nullable:
            if field_name in self.model_fields_set and getattr(self, field_name) is None:
                raise ValueError(f"Field '{field_name}' cannot be null.")
        return self


class OutputResponse(BaseModel):
    """Serialized publication/output response with authors and links."""

    id: UUID
    slug: str
    project_id: Optional[UUID] = None
    type: OutputType
    title: str
    authors_display: str
    display_date: str
    published_date: Optional[date] = None
    status: str
    summary: str
    pdf_url: Optional[str] = None
    code_url: Optional[str] = None
    demo_url: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    project: Optional[OutputProjectSummary] = None
    authors: List[OutputAuthorSummary] = Field(default_factory=list)
    links: OutputLinks


class OutputListResponse(BaseModel):
    """Paginated list of research outputs."""

    items: List[OutputResponse]
    pagination: PaginationMeta
