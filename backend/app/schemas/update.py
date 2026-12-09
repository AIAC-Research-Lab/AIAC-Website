from datetime import date, datetime
from typing import List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, Field

UpdateCategory = Literal[
    "Research Update",
    "Engineering Update",
    "Workshop",
    "Event",
    "Announcement",
    "Milestone",
]


class UpdatePodSummary(BaseModel):
    id: UUID
    slug: str
    number: str
    badge: str
    name: str


class UpdateResponse(BaseModel):
    id: UUID
    slug: str
    display_date: str
    published_date: Optional[date] = None
    category: UpdateCategory
    title: str
    description: str
    pod_id: Optional[UUID] = None
    tag: str
    created_at: datetime
    pod: Optional[UpdatePodSummary] = None


class UpdateListResponse(BaseModel):
    items: List[UpdateResponse]
    total: int = Field(ge=0)
