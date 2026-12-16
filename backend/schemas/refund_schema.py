from pydantic import BaseModel, Field


class RefundRequestCreate(BaseModel):
    reason: str = Field(min_length=10, max_length=2000)


class RefundDecision(BaseModel):
    admin_note: str | None = Field(default=None, max_length=2000)
