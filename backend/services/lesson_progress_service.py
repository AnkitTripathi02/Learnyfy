from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy.orm import Session

from models.lesson_progress_model import LessonProgress
from models.lesson_model import Lesson
from models.course_model import Course
from models.module_model import Module
from models.user_model import User
from models.enrollment_model import Enrollment
from services.notification_service import create_notification, notify_admins


def _require_lesson_access(
    db: Session,
    user_id,
    course_id,
    lesson: Lesson,
):
    if lesson.is_preview:
        return

    if not user_id:
        raise HTTPException(
            status_code=403,
            detail="Purchase or enroll in this course to access this lesson.",
        )

    enrollment = (
        db.query(Enrollment)
        .filter(
            Enrollment.user_id == user_id,
            Enrollment.course_id == course_id,
            Enrollment.isactive.is_(True),
        )
        .first()
    )

    if not enrollment:
        raise HTTPException(
            status_code=403,
            detail="Purchase or enroll in this course to access this lesson.",
        )

    if enrollment.expires_at:
        expires_at = enrollment.expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at <= datetime.now(timezone.utc):
            raise HTTPException(
                status_code=403,
                detail="Your course access has expired.",
            )


def mark_lesson_accessed(
    db: Session,
    user_id,
    course_id,
    lesson_id,
):
    course = (
        db.query(Course)
        .filter(Course.id == course_id)
        .first()
    )

    if not course:
        raise HTTPException(
            status_code=404,
            detail="Course not found",
        )

    lesson = (
        db.query(Lesson)
        .join(
            Module,
            Lesson.module_id == Module.id,
        )
        .filter(
            Lesson.id == lesson_id,
            Module.course_id == course_id,
        )
        .first()
    )

    if not lesson:
        raise HTTPException(
            status_code=404,
            detail="Lesson not found for this course",
        )

    _require_lesson_access(
        db,
        user_id,
        course_id,
        lesson,
    )

    progress = (
        db.query(LessonProgress)
        .filter(
            LessonProgress.user_id == user_id,
            LessonProgress.course_id == course_id,
            LessonProgress.lesson_id == lesson_id,
        )
        .first()
    )

    if progress:
        progress.updated_at = datetime.utcnow()

    else:
        progress = LessonProgress(
            user_id=user_id,
            course_id=course_id,
            lesson_id=lesson_id,
            is_completed=False,
            completed_at=None,
        )

        db.add(progress)

    db.commit()
    db.refresh(progress)

    return progress

def mark_lesson_completed(
    db: Session,
    user_id,
    course_id,
    lesson_id,
):

    course = (
        db.query(Course)
        .filter(Course.id == course_id)
        .first()
    )

    if not course:
        raise HTTPException(
            status_code=404,
            detail="Course not found",
        )

    lesson = (
        db.query(Lesson)
        .join(
            Module,
            Lesson.module_id == Module.id,
        )
        .filter(
            Lesson.id == lesson_id,
            Module.course_id == course_id,
        )
        .first()
    )

    if not lesson:
        raise HTTPException(
            status_code=404,
            detail="Lesson not found for this course",
        )

    _require_lesson_access(
        db,
        user_id,
        course_id,
        lesson,
    )

    progress = (
        db.query(LessonProgress)
        .filter(
            LessonProgress.user_id == user_id,
            LessonProgress.course_id == course_id,
            LessonProgress.lesson_id == lesson_id,
        )
        .first()
    )

    already_completed = bool(progress and progress.is_completed)
    completed_at = datetime.now(timezone.utc).replace(tzinfo=None)

    if progress:

        progress.is_completed = True
        progress.updated_at = completed_at
        if not already_completed or progress.completed_at is None:
            progress.completed_at = completed_at

    else:

        progress = LessonProgress(
            user_id=user_id,
            course_id=course_id,
            lesson_id=lesson_id,
            is_completed=True,
            completed_at=completed_at,
        )

        db.add(progress)

    if not already_completed:
        create_notification(
            db,
            user_id,
            "Lesson completed",
            f'You completed "{lesson.title}" in {course.title}.',
            "success",
        )
        learner = db.query(User).filter(User.id == user_id).first()
        notify_admins(
            db,
            "Lesson completed",
            f"{learner.full_name if learner else 'A learner'} completed {lesson.title} in {course.title}.",
            "success",
        )

    db.commit()
    db.refresh(progress)

    return progress


def get_course_progress(
    db: Session,
    user_id,
    course_id,
):

    total_lessons = (
        db.query(Lesson)
        .join(Module, Lesson.module_id == Module.id)
        .filter(Module.course_id == course_id)
        .count()
    )

    completed_lessons = (
        db.query(LessonProgress)
        .join(Lesson, LessonProgress.lesson_id == Lesson.id)
        .join(Module, Lesson.module_id == Module.id)
        .filter(
            LessonProgress.user_id == user_id,
            LessonProgress.course_id == course_id,
            LessonProgress.is_completed == True,
            Module.course_id == course_id,
        )
        .count()
    )

    completed_lesson_list = (
        db.query(LessonProgress.lesson_id)
        .filter(
            LessonProgress.user_id == user_id,
            LessonProgress.course_id == course_id,
            LessonProgress.is_completed == True,
        )
        .all()
    )

    if total_lessons == 0:
        progress = 0
    else:
        progress = round(
            (completed_lessons / total_lessons) * 100
        )

    is_completed = (
        total_lessons > 0
        and completed_lessons >= total_lessons
    )


    last_progress = (
        db.query(LessonProgress)
        .filter(
            LessonProgress.user_id == user_id,
            LessonProgress.course_id == course_id,
        )
        .order_by(
            LessonProgress.updated_at.desc()
        )
        .first()
    )

    last_lesson_id = (
        last_progress.lesson_id
        if last_progress
        else None
    )

    return {
        "course_id": course_id,
        "total_lessons": total_lessons,
        "completed_lessons": completed_lessons,
        "completed_lesson_list": completed_lesson_list,
        "progress_percentage": progress,
        "is_completed": is_completed,
        "last_lesson_id": last_lesson_id,
    }