from fastapi import APIRouter, status

from app.core.exceptions import DomainValidationError
from app.schemas.contact import ContactCreate
from app.services.contact_service import submit_contact_message

router = APIRouter(
    prefix="/api/v1/contact",
    tags=["Contact"],
)


@router.post("", status_code=status.HTTP_201_CREATED)
def create_contact_message(contact: ContactCreate):
    try:
        submit_contact_message(contact)
    except ValueError as exc:
        raise DomainValidationError(str(exc)) from exc

    return {"message": "Your message has been received."}
