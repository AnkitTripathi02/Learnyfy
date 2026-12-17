from pydantic import BaseModel, EmailStr, Field, field_validator

from utils.validation import normalize_full_name

class ProfileUpdate(BaseModel):
    full_name: str = Field(
        ...,
        min_length=3,
        max_length=50
    )

    email: EmailStr

    @field_validator("full_name", mode="before")
    @classmethod
    def validate_full_name(cls, value: str) -> str:
        return normalize_full_name(value)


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