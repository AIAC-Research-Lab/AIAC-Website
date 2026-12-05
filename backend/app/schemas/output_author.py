"""
Pydantic schemas for Publication Author Management (`public.output_authors`).
"""

from typing import List, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.output import OutputAuthorSummary, OutputResponse


class AuthorItem(BaseModel):
    """Single author assignment specifying person_id and optional 1-based order."""

    model_config = ConfigDict(extra="forbid")

    person_id: UUID
    author_order: Optional[int] = Field(default=None, ge=1, le=32767)


class OutputAuthorsAddRequest(BaseModel):
    """
    Request payload to add one or multiple authors to an output.
    Supports either `{ "person_id": ..., "author_order": ... }` or
    `{ "authors": [ ... ] }`.
    """

    model_config = ConfigDict(extra="forbid")

    authors: Optional[List[AuthorItem]] = None
    person_id: Optional[UUID] = None
    author_order: Optional[int] = Field(default=None, ge=1, le=32767)

    @model_validator(mode="after")
    def normalize_authors(self):
        if self.authors is not None and self.person_id is not None:
            raise ValueError("Provide either 'authors' or 'person_id', not both.")
        if self.authors is None:
            if self.person_id is None:
                raise ValueError("Provide 'authors' list or 'person_id'.")
            self.authors = [
                AuthorItem(person_id=self.person_id, author_order=self.author_order)
            ]
        if not self.authors:
            raise ValueError("At least one author must be provided.")
        return self


class AuthorOrderEntry(BaseModel):
    """Author assignment with an explicit 1-based author_order."""

    model_config = ConfigDict(extra="forbid")

    person_id: UUID
    author_order: int = Field(ge=1, le=32767)


class OutputAuthorsReplaceRequest(BaseModel):
    """Request payload to safely replace the complete author list for an output."""

    model_config = ConfigDict(extra="forbid")

    authors: List[AuthorOrderEntry]

    @model_validator(mode="after")
    def validate_unique_entries(self):
        seen_people = set()
        seen_orders = set()
        for entry in self.authors:
            if entry.person_id in seen_people:
                raise ValueError(f"Duplicate person_id in authors list: {entry.person_id}")
            if entry.author_order in seen_orders:
                raise ValueError(f"Duplicate author_order in authors list: {entry.author_order}")
            seen_people.add(entry.person_id)
            seen_orders.add(entry.author_order)
        return self


class OutputAuthorsReorderRequest(BaseModel):
    """Request payload to update author ordering for an output."""

    model_config = ConfigDict(extra="forbid")

    authors: List[AuthorOrderEntry] = Field(min_length=1)

    @model_validator(mode="after")
    def validate_unique_entries(self):
        seen_people = set()
        seen_orders = set()
        for entry in self.authors:
            if entry.person_id in seen_people:
                raise ValueError(f"Duplicate person_id in reorder list: {entry.person_id}")
            if entry.author_order in seen_orders:
                raise ValueError(f"Duplicate author_order in reorder list: {entry.author_order}")
            seen_people.add(entry.person_id)
            seen_orders.add(entry.author_order)
        return self


class OutputAuthorsListResponse(BaseModel):
    """Response listing all ordered authors for a publication/output."""

    output_id: UUID
    authors_display: str
    authors: List[OutputAuthorSummary]


class PersonProfileSummary(BaseModel):
    """Minimal researcher profile from `public.people`."""

    id: UUID
    slug: str
    name: str
    category: Optional[str] = None
    affiliation: Optional[str] = None
    assigned_pod_label: Optional[str] = None
    github_url: Optional[str] = None


class PersonOutputsResponse(BaseModel):
    """All publications/outputs authored by a specific researcher."""

    person: PersonProfileSummary
    outputs: List[OutputResponse]
