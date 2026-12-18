from typing import Optional

from pydantic import BaseModel, EmailStr, Field, field_validator

from utils.validation import normalize_full_name

class ProfileUpdate(BaseModel):
    full_name: str = Field(
        ...,
        min_length=3,
        max_length=50
    )

    email: EmailStr

    profile_image: Optional[str] = Field(
        default=None,
        max_length=1_400_000,
    )

    @field_validator("full_name", mode="before")
    @classmethod
    def validate_full_name(cls, value: str) -> str:
        return normalize_full_name(value)

    @field_validator("profile_image")
    @classmethod
    def validate_profile_image(cls, value: Optional[str]) -> Optional[str]:
        if value is not None and not value.startswith(
            ("http://", "https://", "data:image/")
        ):
            raise ValueError("Profile image must be an image URL or data URI.")

        return value


class PasswordUpdate(BaseModel):
    current_password: str = Field(
        ...,
        min_length=1
    )

    new_password: str = Field(
        ...,
        min_length=1,
        max_length=20
    )