from pydantic import BaseModel, Field


class DiscussionPostCreate(BaseModel):
    content: str = Field(min_length=1, max_length=5000)
    is_instructor_answer: bool = False


class LessonPersonalizationUpdate(BaseModel):
    note: str = Field(default="", max_length=20000)
    is_bookmarked: bool = False
