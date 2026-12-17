from pydantic import BaseModel, Field


class WeeklyLearningGoalUpdate(BaseModel):
    weekly_target: int = Field(ge=1)
