from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.common import normalize_email_address


class ContactCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=254)
    subject: str = Field(min_length=1, max_length=160)
    message: str = Field(min_length=10, max_length=5000)
    website: str = Field(default="", max_length=2048)

    @field_validator("name", "subject", "message", mode="before")
    @classmethod
    def normalize_text(cls, value):
        if not isinstance(value, str):
            return value
        cleaned = value.strip()
        if any(ord(char) < 32 and char not in "\r\n\t" for char in cleaned):
            raise ValueError("Text contains unsupported control characters.")
        if not cleaned:
            raise ValueError("This field cannot be empty.")
        return cleaned

    @field_validator("website", mode="before")
    @classmethod
    def normalize_honeypot(cls, value):
        if isinstance(value, str):
            return value.strip()
        return value

    @field_validator("subject")
    @classmethod
    def validate_subject_line(cls, value: str) -> str:
        if "\r" in value or "\n" in value:
            raise ValueError("Subject must be a single line.")
        return value

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value):
        if isinstance(value, str):
            return normalize_email_address(value)
        return value

    @field_validator("message")
    @classmethod
    def validate_message_content(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Message cannot be empty.")
        return value
