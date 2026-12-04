
import logging

from fastapi import APIRouter, HTTPException, status

from app.schemas.application import ApplicationCreate
from app.services.application_service import submit_application

logger = logging.getLogger("aiac.applications")

router = APIRouter(
    prefix="/api/v1/applications",
    tags=["Applications"],
)


@router.post("/", status_code=status.HTTP_201_CREATED)
def create_application(application: ApplicationCreate):
    try:
        result = submit_application(application)

        return {
            "message": "Application submitted successfully.",
            **result,
        }

    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc

    except Exception as exc:
        logger.exception("Application submission failed.")

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to submit the application. Please try again later.",
        ) from exc
