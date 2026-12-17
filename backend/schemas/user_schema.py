from pydantic import BaseModel, EmailStr, Field, field_validator
from typing import Optional

from utils.validation import normalize_full_name


class UserProfileUpdate(BaseModel):
    full_name: str = Field(
        ...,
        min_length=3,
        max_length=50
    )

    email: EmailStr

    profile_image: Optional[str] = None

    @field_validator("full_name", mode="before")
    @classmethod
    def validate_full_name(cls, value: str) -> str:
        return normalize_full_name(value)