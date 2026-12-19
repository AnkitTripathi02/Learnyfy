from uuid import UUID
from decimal import Decimal
import json
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from database import get_db
from utils.auth import get_current_user
from models.user_model import User
from models.course_model import Course
from models.course_review_model import CourseReview
from models.wishlist_model import Wishlist
from models.assessment_model import Quiz, QuizQuestion, QuizAttempt
from services.notification_service import notify_admins
from schemas.phase_one_schema import (
    ReviewCreate,
    QuizCreate,
    QuizQuestionCreate,
    QuizSubmit,
)

router = APIRouter(tags=["Phase One"])


@router.get("/courses/{course_id}/reviews")
def get_reviews(course_id: UUID, db: Session = Depends(get_db)):
    rows = db.query(CourseReview).filter(
        CourseReview.course_id == course_id,
        CourseReview.is_approved == True,
    ).order_by(CourseReview.created_at.desc()).all()

    summary = db.query(
        func.count(CourseReview.id),
        func.avg(CourseReview.rating),
    ).filter(
        CourseReview.course_id == course_id,
        CourseReview.is_approved == True,
    ).one()

    result = []
    for row in rows:
        user = db.query(User).filter(User.id == row.user_id).first()
        result.append({
            "id": row.id,
            "rating": row.rating,
            "title": row.title,
            "comment": row.comment,
            "created_at": row.created_at,
            "student_name": user.full_name if user else "Learnyfy Student",
        })

    return {
        "count": summary[0] or 0,
        "average_rating": round(float(summary[1] or 0), 1),
        "reviews": result,
    }


@router.put("/courses/{course_id}/reviews")
def upsert_review(
    course_id: UUID,
    data: ReviewCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    review = db.query(CourseReview).filter(
        CourseReview.course_id == course_id,
        CourseReview.user_id == current_user.id,
    ).first()
    if review:
        review.rating = data.rating
        review.title = data.title
        review.comment = data.comment
    else:
        review = CourseReview(
            course_id=course_id,
            user_id=current_user.id,
            rating=data.rating,
            title=data.title,
            comment=data.comment,
        )
        db.add(review)
    notify_admins(
        db,
        "Course review submitted",
        f"{current_user.full_name} submitted a review for {course.title}.",
    )
    db.commit()
    db.refresh(review)
    return {"message": "Review saved.", "review": {
        "id": review.id,
        "rating": review.rating,
        "title": review.title,
        "comment": review.comment,
    }}


@router.get("/wishlist")
def get_wishlist(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = db.query(Wishlist).filter(Wishlist.user_id == current_user.id).all()
    courses = [db.query(Course).filter(Course.id == row.course_id).first() for row in rows]
    return [course for course in courses if course is not None]


@router.put("/courses/{course_id}/wishlist")
def add_wishlist(
    course_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    existing = db.query(Wishlist).filter(
        Wishlist.course_id == course_id,
        Wishlist.user_id == current_user.id,
    ).first()
    if not existing:
        db.add(Wishlist(course_id=course_id, user_id=current_user.id))
        notify_admins(
            db,
            "Course added to wishlist",
            f"{current_user.full_name} saved {course.title} to their wishlist.",
        )
        db.commit()
    return {"message": "Added to wishlist.", "wishlisted": True}


@router.delete("/courses/{course_id}/wishlist")
def remove_wishlist(
    course_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    db.query(Wishlist).filter(
        Wishlist.course_id == course_id,
        Wishlist.user_id == current_user.id,
    ).delete()
    course = db.query(Course).filter(Course.id == course_id).first()
    if course:
        notify_admins(
            db,
            "Course removed from wishlist",
            f"{current_user.full_name} removed {course.title} from their wishlist.",
        )
    db.commit()
    return {"message": "Removed from wishlist.", "wishlisted": False}


@router.post("/courses/{course_id}/quizzes")
def create_quiz(
    course_id: UUID,
    data: QuizCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    quiz = Quiz(course_id=course_id, **data.model_dump())
    db.add(quiz)
    db.commit()
    db.refresh(quiz)
    return {"id": quiz.id, "title": quiz.title, "passing_score": quiz.passing_score}


@router.post("/quizzes/{quiz_id}/questions")
def add_question(
    quiz_id: int,
    data: QuizQuestionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    question = QuizQuestion(
        quiz_id=quiz_id,
        **data.model_dump(exclude={"correct_option"}),
        correct_option=data.correct_option.upper(),
    )
    db.add(question)
    db.commit()
    db.refresh(question)
    return {"id": question.id}


@router.get("/courses/{course_id}/quizzes")
def get_course_quizzes(course_id: UUID, db: Session = Depends(get_db)):
    quizzes = db.query(Quiz).filter(
        Quiz.course_id == course_id,
        Quiz.is_published == True,
    ).all()
    return [{
        "id": quiz.id,
        "title": quiz.title,
        "description": quiz.description,
        "passing_score": quiz.passing_score,
        "time_limit_minutes": quiz.time_limit_minutes,
        "max_attempts": quiz.max_attempts,
    } for quiz in quizzes]


@router.get("/quizzes/{quiz_id}")
def get_quiz(
    quiz_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")
    questions = db.query(QuizQuestion).filter(
        QuizQuestion.quiz_id == quiz_id
    ).order_by(QuizQuestion.order).all()
    return {
        "id": quiz.id,
        "title": quiz.title,
        "description": quiz.description,
        "passing_score": quiz.passing_score,
        "time_limit_minutes": quiz.time_limit_minutes,
        "questions": [{
            "id": question.id,
            "question": question.question,
            "option_a": question.option_a,
            "option_b": question.option_b,
            "option_c": question.option_c,
            "option_d": question.option_d,
            "marks": question.marks,
        } for question in questions],
    }


@router.post("/quizzes/{quiz_id}/submit")
def submit_quiz(
    quiz_id: int,
    data: QuizSubmit,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")
    if quiz.max_attempts:
        attempts = db.query(func.count(QuizAttempt.id)).filter(
            QuizAttempt.quiz_id == quiz_id,
            QuizAttempt.user_id == current_user.id,
        ).scalar()
        if attempts >= quiz.max_attempts:
            raise HTTPException(status_code=400, detail="Maximum quiz attempts reached")

    questions = db.query(QuizQuestion).filter(QuizQuestion.quiz_id == quiz_id).all()
    if not questions:
        raise HTTPException(status_code=400, detail="Quiz has no questions")

    earned = 0
    total = 0
    for question in questions:
        total += question.marks
        selected = str(data.answers.get(str(question.id), "")).upper()
        if selected == question.correct_option:
            earned += question.marks

    score = Decimal(str(round((earned / total) * 100, 2)))
    passed = score >= quiz.passing_score
    attempt = QuizAttempt(
        quiz_id=quiz_id,
        user_id=current_user.id,
        score=score,
        is_passed=passed,
        answers=json.dumps(data.answers),
        completed_at=datetime.utcnow(),
    )
    db.add(attempt)
    notify_admins(
        db,
        "Course quiz completed",
        f"{current_user.full_name} completed the quiz for course {quiz.course_id} and scored {score}%.",
    )
    db.commit()
    db.refresh(attempt)
    return {
        "attempt_id": attempt.id,
        "score": float(score),
        "passing_score": quiz.passing_score,
        "is_passed": passed,
    }
