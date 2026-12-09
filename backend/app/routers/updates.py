from typing import Optional

from fastapi import APIRouter, Query

from app.schemas.update import UpdateCategory, UpdateListResponse
from app.services.update_service import list_updates

router = APIRouter(
    prefix="/api/v1/updates",
    tags=["Updates"],
)


@router.get("", response_model=UpdateListResponse)
def get_updates(
    category: Optional[UpdateCategory] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=100),
):
    return list_updates(category=category, limit=limit)
