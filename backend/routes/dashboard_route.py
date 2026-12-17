from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database import get_db
from models.user_model import User
from schemas.learning_engagement_schema import WeeklyLearningGoalUpdate
from utils.auth import get_current_user

from services.dashboard_service import get_dashboard_stats
from services.learning_engagement_service import (
    get_dashboard_engagement,
    update_weekly_goal,
)

router = APIRouter()


@router.get("/stats")
def dashboard_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    stats = get_dashboard_stats(
        db=db,
        current_user=current_user,
    )

    return {
        "message": "Dashboard loaded successfully",
        "data": stats,
    }


@router.get("/engagement")
def dashboard_engagement(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return {
        "message": "Learning engagement loaded successfully",
        "data": get_dashboard_engagement(
            db=db,
            current_user=current_user,
        ),
    }


@router.put("/learning-goal")
def set_dashboard_learning_goal(
    goal: WeeklyLearningGoalUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return {
        "message": "Weekly learning goal updated successfully",
        "data": update_weekly_goal(
            db=db,
            current_user=current_user,
            weekly_target=goal.weekly_target,
        ),
    }