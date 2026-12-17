from datetime import date, datetime, timedelta, timezone
from typing import Iterable

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from models.enrollment_model import Enrollment
from models.learning_engagement_model import StudentLearningGoal, UserBadge
from models.lesson_progress_model import LessonProgress
from models.user_model import User
from services.recommendation_service import get_course_recommendations


BADGE_CATALOG = (
    {
        "code": "first-lesson",
        "name": "First Lesson",
        "description": "Complete your first lesson.",
    },
    {
        "code": "consistent-learner",
        "name": "Consistent Learner",
        "description": "Build a learning streak of 7 consecutive days.",
    },
    {
        "code": "weekly-champion",
        "name": "Weekly Champion",
        "description": "Meet your weekly lesson goal.",
    },
    {
        "code": "course-explorer",
        "name": "Course Explorer",
        "description": "Enroll in 3 courses.",
    },
    {
        "code": "knowledge-seeker",
        "name": "Knowledge Seeker",
        "description": "Complete 10 lessons.",
    },
)


def calculate_streaks(
    activity_dates: Iterable[date],
    today: date,
) -> tuple[int, int]:
    days = {
        activity_day
        for activity_day in activity_dates
        if activity_day <= today
    }
    if not days:
        return 0, 0

    longest_streak = 0
    current_run = 0
    previous_day = None
    for activity_day in sorted(days):
        if previous_day is not None and activity_day == previous_day + timedelta(days=1):
            current_run += 1
        else:
            current_run = 1
        longest_streak = max(longest_streak, current_run)
        previous_day = activity_day

    if today in days:
        streak_day = today
    elif today - timedelta(days=1) in days:
        streak_day = today - timedelta(days=1)
    else:
        return 0, longest_streak

    current_streak = 0
    while streak_day in days:
        current_streak += 1
        streak_day -= timedelta(days=1)
    return current_streak, longest_streak


def count_weekly_completions(
    completion_dates: Iterable[date],
    today: date,
) -> int:
    week_start = today - timedelta(days=today.weekday())
    return sum(
        1
        for completion_date in completion_dates
        if week_start <= completion_date <= today
    )


def eligible_badge_codes(
    total_completed: int,
    best_streak: int,
    weekly_completed: int,
    weekly_target: int,
    active_course_count: int,
) -> set[str]:
    eligible = set()
    if total_completed >= 1:
        eligible.add("first-lesson")
    if best_streak >= 7:
        eligible.add("consistent-learner")
    if weekly_completed >= weekly_target:
        eligible.add("weekly-champion")
    if active_course_count >= 3:
        eligible.add("course-explorer")
    if total_completed >= 10:
        eligible.add("knowledge-seeker")
    return eligible


def _completion_date(progress: LessonProgress) -> date | None:
    completed_at = progress.completed_at
    if completed_at is None:
        return None
    if completed_at.tzinfo is not None:
        return completed_at.astimezone(timezone.utc).date()
    return completed_at.date()


def get_dashboard_engagement(db: Session, current_user: User) -> dict:
    now = datetime.now(timezone.utc)
    today = now.date()
    week_start = today - timedelta(days=today.weekday())

    progress_rows = (
        db.query(LessonProgress)
        .filter(
            LessonProgress.user_id == current_user.id,
        )
        .all()
    )
    completed_progress_rows = [
        progress
        for progress in progress_rows
        if progress.is_completed
    ]
    completion_dates = {
        completed_date
        for progress in completed_progress_rows
        if (completed_date := _completion_date(progress)) is not None
    }
    current_streak, best_streak = calculate_streaks(completion_dates, today)
    weekly_completed = count_weekly_completions(
        (
            completed_date
            for progress in completed_progress_rows
            if (completed_date := _completion_date(progress)) is not None
        ),
        today,
    )

    goal = (
        db.query(StudentLearningGoal)
        .filter(StudentLearningGoal.user_id == current_user.id)
        .first()
    )
    weekly_target = goal.weekly_target if goal else 5

    enrollments = (
        db.query(Enrollment)
        .filter(Enrollment.user_id == current_user.id)
        .all()
    )
    active_enrolled_ids = {
        enrollment.course_id
        for enrollment in enrollments
        if enrollment.isactive
    }
    enrolled_course_ids = {
        enrollment.course_id
        for enrollment in enrollments
    }

    earned_badges = (
        db.query(UserBadge)
        .filter(UserBadge.user_id == current_user.id)
        .all()
    )
    earned_codes = {badge.badge_code for badge in earned_badges}
    eligible_badges = eligible_badge_codes(
        total_completed=len(completed_progress_rows),
        best_streak=best_streak,
        weekly_completed=weekly_completed,
        weekly_target=weekly_target,
        active_course_count=len(enrolled_course_ids),
    )

    new_badge_codes = eligible_badges - earned_codes
    if new_badge_codes:
        db.add_all(
            UserBadge(
                user_id=current_user.id,
                badge_code=badge_code,
            )
            for badge_code in new_badge_codes
        )
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            earned_codes = {
                badge.badge_code
                for badge in db.query(UserBadge)
                .filter(UserBadge.user_id == current_user.id)
                .all()
            }
            if not new_badge_codes.issubset(earned_codes):
                raise

    earned_badges = (
        db.query(UserBadge)
        .filter(UserBadge.user_id == current_user.id)
        .all()
    )
    earned_by_code = {
        badge.badge_code: badge.awarded_at
        for badge in earned_badges
    }
    badges = [
        {
            **badge,
            "earned": badge["code"] in earned_by_code,
            "earned_at": earned_by_code.get(badge["code"]),
        }
        for badge in BADGE_CATALOG
    ]

    recommendations = get_course_recommendations(
        db=db,
        user_id=current_user.id,
        active_enrolled_ids=active_enrolled_ids,
        progress_rows=progress_rows,
        today=today,
    )

    return {
        "learning_streak": {
            "current_days": current_streak,
            "best_days": best_streak,
            "last_activity_date": (
                max(completion_dates).isoformat()
                if completion_dates
                else None
            ),
        },
        "weekly_goal": {
            "target": weekly_target,
            "completed": weekly_completed,
            "week_starts_on": week_start.isoformat(),
            "progress_percent": min(
                100,
                round((weekly_completed / weekly_target) * 100),
            ),
        },
        "badges": badges,
        "recommendations": recommendations,
    }


def update_weekly_goal(
    db: Session,
    current_user: User,
    weekly_target: int,
) -> dict:
    goal = (
        db.query(StudentLearningGoal)
        .filter(StudentLearningGoal.user_id == current_user.id)
        .first()
    )
    if goal is None:
        goal = StudentLearningGoal(
            user_id=current_user.id,
            weekly_target=weekly_target,
        )
        db.add(goal)
    else:
        goal.weekly_target = weekly_target

    db.commit()
    return get_dashboard_engagement(db, current_user)
