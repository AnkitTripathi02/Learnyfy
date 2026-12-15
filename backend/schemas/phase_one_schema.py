from pydantic import BaseModel, Field
from typing import Optional
from uuid import UUID
from decimal import Decimal


class ReviewCreate(BaseModel):
    rating: int = Field(ge=1, le=5)
    title: Optional[str] = Field(default=None, max_length=150)
    comment: Optional[str] = Field(default=None, max_length=3000)


class ReviewResponse(BaseModel):
    id: int
    course_id: UUID
    user_id: UUID
    rating: int
    title: Optional[str]
    comment: Optional[str]


class QuizQuestionCreate(BaseModel):
    question: str
    option_a: str
    option_b: str
    option_c: str
    option_d: str
    correct_option: str = Field(pattern="^[ABCDabcd]$")
    marks: int = Field(default=1, ge=1)
    order: int = 0


class QuizCreate(BaseModel):
    title: str
    description: Optional[str] = None
    passing_score: int = Field(default=70, ge=1, le=100)
    time_limit_minutes: Optional[int] = Field(default=None, ge=1)
    max_attempts: Optional[int] = Field(default=None, ge=1)


class QuizSubmit(BaseModel):
    answers: dict[str, str]
