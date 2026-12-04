
import logging
from uuid import uuid4

from postgrest.exceptions import APIError

from app.database.connection import get_supabase_admin_client
from app.schemas.application import ApplicationCreate

logger = logging.getLogger("aiac.application")


def submit_application(application: ApplicationCreate) -> dict:
    """
    Saves a student application using the backend-only service-role client.
    """

    client = get_supabase_admin_client()

    application_data = application.model_dump()
    application_data["application_ref"] = (
        f"AIAC-{uuid4().hex.upper()}"
    )

    try:
        response = (
            client.table("student_applications")
            .insert(application_data)
            .execute()
        )

        if not response.data:
            raise RuntimeError("Application submission returned no data.")

        saved_application = response.data[0]

        return {
            "application_ref": saved_application["application_ref"],
            "submitted_at": saved_application["submitted_at"],
        }

    except APIError as exc:
        if getattr(exc, "code", None) == "23505":
            logger.warning("Duplicate student application rejected.")
            raise ValueError(
                "An application already exists for this USN or email."
            ) from exc

        logger.exception("Database rejected the application.")
        raise RuntimeError(
            "Unable to save the application."
        ) from exc

    except Exception:
        logger.exception("Student application submission failed.")
        raise
