import logging

from postgrest.exceptions import APIError

from app.core.exceptions import (
    ConfigurationError,
    ExternalServiceError,
    translate_postgrest_error,
)
from app.database.connection import get_supabase_admin_client
from app.schemas.contact import ContactCreate

logger = logging.getLogger("aiac.contact")


def submit_contact_message(contact: ContactCreate) -> None:
    if contact.website:
        raise ValueError("Contact form submission was rejected.")

    try:
        client = get_supabase_admin_client()
        client.table("contact_messages").insert(
            contact.model_dump(exclude={"website"})
        ).execute()
    except APIError as exc:
        raise translate_postgrest_error(exc) from exc
    except RuntimeError as exc:
        if "not configured" in str(exc).lower() or "missing" in str(exc).lower():
            raise ConfigurationError(
                "The contact service is not configured."
            ) from exc
        logger.error("Contact message could not be stored: %s", type(exc).__name__)
        raise ExternalServiceError(
            "Unable to submit your message right now. Please try again later."
        ) from exc
    except Exception as exc:
        logger.exception("Contact message persistence failed.")
        raise ExternalServiceError(
            "Unable to submit your message right now. Please try again later."
        ) from exc
