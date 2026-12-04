
from typing import Literal
from pydantic import BaseModel, Field, field_validator, ConfigDict


class ApplicationCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(min_length=1, max_length=120)
    usn: str = Field(min_length=1, max_length=30)
    college_email: str = Field(min_length=1, max_length=254)
    phone: str = Field(min_length=7, max_length=20)
    college: str = Field(min_length=1, max_length=160)
    program: str = Field(min_length=1, max_length=120)

    study_year: Literal[
        "1st year", "2nd year", "3rd year", "4th year", "Other"
    ]

    github_url: str = Field(min_length=9, max_length=2048)
    research_interest: str = Field(min_length=1, max_length=160)
    experience: str = Field(min_length=1, max_length=1200)
    motivation: str = Field(min_length=20, max_length=1500)

    weekly_hours: Literal[
        "Under 8 hours", "8–10 hours", "More than 10 hours"
    ]

    evaluation_acknowledged: Literal[True]

    @field_validator(
        "full_name",
        "phone",
        "college",
        "program",
        "research_interest",
        "experience",
        "motivation",
        mode="before",
    )
    @classmethod
    def strip_whitespace(cls, value):
        if isinstance(value, str):
            value = value.strip()
            if not value:
                raise ValueError("This field cannot be empty.")
        return value

    @field_validator("usn", mode="before")
    @classmethod
    def normalize_usn(cls, value):
        if isinstance(value, str):
            value = value.strip().upper()
            if not value:
                raise ValueError("USN cannot be empty.")
        return value

    @field_validator("college_email", mode="before")
    @classmethod
    def normalize_email(cls, value):
        if isinstance(value, str):
            value = value.strip().lower()
            if not value:
                raise ValueError("College email cannot be empty.")
        return value

    @field_validator("github_url", mode="before")
    @classmethod
    def validate_github_url(cls, value):
        if isinstance(value, str):
            value = value.strip()
            if not value.startswith("https://"):
                raise ValueError("GitHub URL must start with https://")
        return value
