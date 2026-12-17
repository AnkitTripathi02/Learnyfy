from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from database import get_db
from models.course_model import Course
from models.user_model import User

router = APIRouter()


@router.get("")
def get_site_stats(db: Session = Depends(get_db)):
    total_students = (
        db.query(func.count(User.id))
        .filter(User.role == "student")
        .scalar()
    ) or 0
    total_courses = db.query(func.count(Course.id)).scalar() or 0

    return {
        "total_students": total_students,
        "total_courses": total_courses,
    }
