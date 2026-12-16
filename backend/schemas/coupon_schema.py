from uuid import UUID
from datetime import datetime

from pydantic import BaseModel, EmailStr, Field


class CouponCreate(BaseModel):
    code: str = Field(
        min_length=4,
        max_length=20,
        pattern=r"^[A-Za-z0-9_-]+$",
    )
    user_email: EmailStr
    source_course_id: UUID
    discount_percent: int = Field(ge=1, le=100)
    expires_at: datetime | None = None
    allow_combination: bool = False


class CouponPolicyUpdate(BaseModel):
    is_active: bool
    expires_at: datetime | None = None
    allow_combination: bool = False


class CouponValidate(BaseModel):
    course_id: UUID
    code: str | None = Field(default=None, min_length=1, max_length=20)
    codes: list[str] = Field(default_factory=list, max_length=5)

    def normalized_codes(self) -> list[str]:
        values = self.codes or ([self.code] if self.code else [])
        normalized = [value.strip().upper() for value in values if value.strip()]
        if not normalized:
            raise ValueError("At least one coupon code is required.")
        if len(set(normalized)) != len(normalized):
            raise ValueError("Coupon codes must be unique.")
        return normalized
