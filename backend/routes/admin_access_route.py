from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from models.course_model import Course
from models.enrollment_model import Enrollment
from models.payment_model import Payment
from models.refund_model import RefundRequest
from models.user_model import User
from services.notification_service import create_notification, notify_admins
from utils.auth import get_current_user

router = APIRouter()


class EnrollmentAccessUpdate(BaseModel):
    is_active: bool


def _require_admin(user: User) -> None:
    if user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required.",
        )


@router.get("/enrollments")
def list_enrollments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_admin(current_user)
    rows = (
        db.query(Enrollment, User, Course)
        .join(User, Enrollment.user_id == User.id)
        .join(Course, Enrollment.course_id == Course.id)
        .order_by(Enrollment.created_at.desc(), Enrollment.id.desc())
        .limit(1000)
        .all()
    )
    return [
        {
            "id": enrollment.id,
            "user_id": str(user.id),
            "user_name": user.full_name,
            "user_email": user.email,
            "course_id": str(course.id),
            "course_title": course.title,
            "is_active": enrollment.isactive,
            "expires_at": enrollment.expires_at.isoformat() if enrollment.expires_at else None,
            "created_at": enrollment.created_at.isoformat() if enrollment.created_at else None,
        }
        for enrollment, user, course in rows
    ]


@router.patch("/enrollments/{enrollment_id}/access")
def update_enrollment_access(
    enrollment_id: int,
    data: EnrollmentAccessUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_admin(current_user)
    enrollment = db.query(Enrollment).filter(
        Enrollment.id == enrollment_id
    ).first()
    if not enrollment:
        raise HTTPException(status_code=404, detail="Course enrollment not found.")

    user = db.query(User).filter(User.id == enrollment.user_id).first()
    course = db.query(Course).filter(Course.id == enrollment.course_id).first()
    if not user or not course:
        raise HTTPException(status_code=404, detail="Enrollment account or course not found.")
    if (
        data.is_active
        and enrollment.expires_at
        and (
            enrollment.expires_at.replace(tzinfo=timezone.utc)
            if enrollment.expires_at.tzinfo is None
            else enrollment.expires_at
        ) <= datetime.now(timezone.utc)
    ):
        raise HTTPException(
            status_code=409,
            detail="This enrollment has expired. Renew the course before restoring access.",
        )
    if data.is_active and db.query(RefundRequest.id).join(
        Payment,
        Payment.id == RefundRequest.payment_id,
    ).filter(
        RefundRequest.user_id == user.id,
        RefundRequest.status == "processing",
        Payment.course_id == course.id,
    ).first():
        raise HTTPException(
            status_code=409,
            detail="Course access cannot be restored while a gateway refund is processing.",
        )
    if enrollment.isactive == data.is_active:
        return {
            "id": enrollment.id,
            "is_active": enrollment.isactive,
            "message": "Course access is already in that state.",
        }

    enrollment.isactive = data.is_active
    action = "restored" if data.is_active else "paused"
    create_notification(
        db,
        user.id,
        f"Course access {action}",
        f"An administrator {action} your access to {course.title}.",
        "success" if data.is_active else "warning",
    )
    notify_admins(
        db,
        "Course access updated",
        f"{current_user.full_name} {action} {user.full_name}'s access to {course.title}.",
        "success" if data.is_active else "warning",
    )
    db.commit()
    return {
        "id": enrollment.id,
        "is_active": enrollment.isactive,
        "message": f"Course access {action}.",
    }
