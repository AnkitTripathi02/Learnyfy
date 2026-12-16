from uuid import UUID
from schemas.enrollment_schema import (
    EnrollmentCreate,
    EnrollmentResponse,
    MyCourseResponse
)
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from schemas.enrollment_schema import MyCourseResponse

from database import get_db
from models.course_model import Course
from models.user_model import User
from services.notification_service import create_notification, notify_admins
from utils.auth import get_current_user

from schemas.enrollment_schema import (
    EnrollmentCreate,
    EnrollmentResponse,
)

from services.enrollment_service import (
    enroll_course,
    get_my_courses,
    delete_enrollment,
    get_enrollment_by_id,
)

router = APIRouter()


@router.post(
    "/courses/{course_id}/enroll",
    response_model=EnrollmentResponse,
)
def enroll(
    course_id: UUID,
    data: EnrollmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if data.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only enroll your own account.")
    return enroll_course(
        db,
        course_id,
        data.user_id,
    )


@router.get(
    "/my-courses/{user_id}",
    response_model=list[MyCourseResponse],
)
def my_courses(
    user_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="You can only view your own enrollments.")
    return get_my_courses(
        db,
        user_id,
    )


@router.delete(
    "/enrollment/{enrollment_id}",
)
def remove_enrollment(
    enrollment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    enrollment = get_enrollment_by_id(
        db,
        enrollment_id,
    )

    if not enrollment:
        raise HTTPException(
            status_code=404,
            detail="Enrollment not found",
        )

    if enrollment.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="You can only cancel your own enrollment.")

    learner = db.query(User).filter(User.id == enrollment.user_id).first()
    course = db.query(Course).filter(Course.id == enrollment.course_id).first()
    if learner and course:
        create_notification(
            db,
            learner.id,
            "Course access cancelled",
            f"Your enrollment in {course.title} was cancelled.",
            "warning",
        )
        notify_admins(
            db,
            "Course enrollment cancelled",
            f"{learner.full_name}'s enrollment in {course.title} was cancelled.",
            "warning",
        )

    delete_enrollment(
        db,
        enrollment,
    )

    return {
        "message": "Enrollment deleted successfully"
    }