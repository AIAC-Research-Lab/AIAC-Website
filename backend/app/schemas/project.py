"""
Pydantic schemas for the Research Projects module (`public.projects`).
"""

from datetime import datetime
from typing import List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.common import (
    PaginationMeta,
    validate_non_empty_text,
    validate_optional_http_url,
)
from app.utils.slug import normalize_and_validate_slug

ProjectStatus = Literal[
    "Proposed",
    "Active",
    "Validating",
    "Completed",
    "Published",
]


def _normalize_tech_stack(value: List[str]) -> List[str]:
    if value is None:
        return []
    if not isinstance(value, list):
        raise ValueError("tech_stack must be a list of strings.")
    if len(value) > 30:
        raise ValueError("tech_stack can contain at most 30 items.")
    cleaned_items: List[str] = []
    seen = set()
    for item in value:
        if not isinstance(item, str):
            raise ValueError("Each tech_stack entry must be a string.")
        stripped = item.strip()
        if not stripped:
            raise ValueError("tech_stack entries cannot be empty.")
        if len(stripped) > 80:
            raise ValueError("Each tech_stack entry must be at most 80 characters.")
        key = stripped.lower()
        if key not in seen:
            seen.add(key)
            cleaned_items.append(stripped)
    return cleaned_items


class PodSummary(BaseModel):
    """Related research pod metadata from `public.pods`."""

    id: UUID
    slug: str
    number: str
    badge: str
    name: str


class ProjectLinks(BaseModel):
    """Frontend-compatible links structure matching `assets/js/projects-data.js`."""

    code: Optional[str] = None
    report: Optional[str] = None
    demo: Optional[str] = None


class ProjectBase(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=250)
    pod_id: UUID
    status: ProjectStatus
    objective: str = Field(min_length=1, max_length=3000)
    tech_stack: List[str] = Field(default_factory=list)
    cycle: str = Field(min_length=1, max_length=60)
    code_url: Optional[str] = Field(default=None, max_length=2048)
    report_url: Optional[str] = Field(default=None, max_length=2048)
    demo_url: Optional[str] = Field(default=None, max_length=2048)

    @field_validator("title", "objective", "cycle", mode="before")
    @classmethod
    def check_required_text(cls, value, info):
        return validate_non_empty_text(value, info.field_name)

    @field_validator("tech_stack", mode="before")
    @classmethod
    def check_tech_stack(cls, value):
        return _normalize_tech_stack(value)

    @field_validator("code_url", "report_url", "demo_url", mode="before")
    @classmethod
    def check_urls(cls, value, info):
        return validate_optional_http_url(value, info.field_name)


class ProjectCreate(ProjectBase):
    """Payload for creating a research project."""

    slug: Optional[str] = Field(default=None, max_length=120)

    @field_validator("slug", mode="before")
    @classmethod
    def check_slug(cls, value):
        if value is None:
            return None
        if isinstance(value, str) and not value.strip():
            return None
        return normalize_and_validate_slug(value)


class ProjectUpdate(ProjectBase):
    """Payload for full project replacement (PUT)."""

    slug: Optional[str] = Field(default=None, max_length=120)

    @field_validator("slug", mode="before")
    @classmethod
    def check_slug(cls, value):
        if value is None:
            return None
        if isinstance(value, str) and not value.strip():
            return None
        return normalize_and_validate_slug(value)


class ProjectPatch(BaseModel):
    """Payload for partial project update (PATCH)."""

    model_config = ConfigDict(extra="forbid")

    slug: Optional[str] = Field(default=None, max_length=120)
    title: Optional[str] = Field(default=None, min_length=1, max_length=250)
    pod_id: Optional[UUID] = None
    status: Optional[ProjectStatus] = None
    objective: Optional[str] = Field(default=None, min_length=1, max_length=3000)
    tech_stack: Optional[List[str]] = None
    cycle: Optional[str] = Field(default=None, min_length=1, max_length=60)
    code_url: Optional[str] = Field(default=None, max_length=2048)
    report_url: Optional[str] = Field(default=None, max_length=2048)
    demo_url: Optional[str] = Field(default=None, max_length=2048)

    @field_validator("slug", mode="before")
    @classmethod
    def check_slug(cls, value):
        if value is None:
            return None
        return normalize_and_validate_slug(value)

    @field_validator("title", "objective", "cycle", mode="before")
    @classmethod
    def check_optional_non_empty_text(cls, value, info):
        if value is None:
            return None
        return validate_non_empty_text(value, info.field_name)

    @field_validator("tech_stack", mode="before")
    @classmethod
    def check_tech_stack(cls, value):
        if value is None:
            return None
        return _normalize_tech_stack(value)

    @field_validator("code_url", "report_url", "demo_url", mode="before")
    @classmethod
    def check_urls(cls, value, info):
        return validate_optional_http_url(value, info.field_name)

    @model_validator(mode="after")
    def reject_null_required_fields_and_empty_patch(self):
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided for update.")
        non_nullable = ("slug", "title", "pod_id", "status", "objective", "tech_stack", "cycle")
        for field_name in non_nullable:
            if field_name in self.model_fields_set and getattr(self, field_name) is None:
                raise ValueError(f"Field '{field_name}' cannot be null.")
        return self


class ProjectResponse(BaseModel):
    """Serialized research project response with optional POD details."""

    id: UUID
    slug: str
    title: str
    pod_id: UUID
    status: ProjectStatus
    objective: str
    tech_stack: List[str] = Field(default_factory=list)
    cycle: str
    code_url: Optional[str] = None
    report_url: Optional[str] = None
    demo_url: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    pod: Optional[PodSummary] = None
    links: ProjectLinks


class ProjectListResponse(BaseModel):
    """Paginated list of research projects."""

    items: List[ProjectResponse]
    pagination: PaginationMeta
