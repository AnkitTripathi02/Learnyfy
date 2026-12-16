from pydantic import BaseModel, EmailStr, Field
from typing import Literal


class ContactMessage(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    subject: Literal[
        "General question",
        "Course enquiry",
        "Account support",
        "Payment support",
        "Feedback",
        "Other",
    ] = "General question"
    message: str = Field(min_length=10, max_length=3000)
    website: str = Field(default="", max_length=200)
