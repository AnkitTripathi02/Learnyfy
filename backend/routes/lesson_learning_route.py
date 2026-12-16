from collections import defaultdict
from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from database import get_db
from models.course_model import Course
from models.enrollment_model import Enrollment
from models.lesson_learning_model import (
    LessonDiscussion,
    LessonDiscussionVote,
    LessonPersonalization,
)
from models.lesson_model import Lesson
from models.module_model import Module
from models.user_model import User
from schemas.lesson_learning_schema import (
    DiscussionPostCreate,
    LessonPersonalizationUpdate,
)
from services.notification_service import create_notification, notify_admins
from utils.auth import get_current_user

router = APIRouter()


def _lesson_context(db: Session, lesson_id: UUID):
    row = (
        db.query(Lesson, Module, Course)
        .join(Module, Lesson.module_id == Module.id)
        .join(Course, Module.course_id == Course.id)
        .filter(Lesson.id == lesson_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Lesson not found.")
    return row


def _require_course_access(
    db: Session,
    module: Module,
    current_user: User,
    *,
    allow_admin: bool = True,
):
    if allow_admin and current_user.role == "admin":
        return
    if current_user.role != "student":
        raise HTTPException(status_code=403, detail="Student course access required.")

    enrollment = db.query(Enrollment).filter(
        Enrollment.user_id == current_user.id,
        Enrollment.course_id == module.course_id,
        Enrollment.isactive.is_(True),
    ).first()
    if not enrollment:
        raise HTTPException(
            status_code=403,
            detail="Enroll in this course to access lesson discussions and tools.",
        )
    if enrollment.expires_at:
        expires_at = enrollment.expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at <= datetime.now(timezone.utc):
            raise HTTPException(status_code=403, detail="Your course access has expired.")


def _serialize_threads(db: Session, roots, course_title: str | None = None):
    root_ids = [item.id for item in roots]
    replies = (
        db.query(LessonDiscussion, User.full_name)
        .join(User, User.id == LessonDiscussion.user_id)
        .filter(LessonDiscussion.parent_id.in_(root_ids))
        .order_by(LessonDiscussion.created_at.asc(), LessonDiscussion.id.asc())
        .all()
    ) if root_ids else []
    replies_by_root = defaultdict(list)
    reply_ids = [reply.id for reply, _ in replies]
    counts = dict(
        db.query(
            LessonDiscussionVote.discussion_id,
            func.count(LessonDiscussionVote.id),
        )
        .filter(LessonDiscussionVote.discussion_id.in_(root_ids + reply_ids))
        .group_by(LessonDiscussionVote.discussion_id)
        .all()
    ) if root_ids or reply_ids else {}

    author_ids = {item.user_id for item in roots}
    author_ids.update(reply.user_id for reply, _ in replies)
    authors = {
        user.id: user.full_name
        for user in db.query(User).filter(User.id.in_(author_ids)).all()
    } if author_ids else {}

    for reply, reply_author in replies:
        replies_by_root[reply.parent_id].append({
            "id": reply.id,
            "content": reply.content,
            "author": reply_author,
            "is_instructor_answer": reply.is_instructor_answer,
            "created_at": reply.created_at.isoformat() if reply.created_at else None,
            "vote_count": counts.get(reply.id, 0),
        })

    return [
        {
            "id": item.id,
            "lesson_id": str(item.lesson_id),
            "content": item.content,
            "author": authors.get(item.user_id, "Learnyfy learner"),
            "is_instructor_answer": item.is_instructor_answer,
            "created_at": item.created_at.isoformat() if item.created_at else None,
            "vote_count": counts.get(item.id, 0),
            "replies": replies_by_root[item.id],
            "course_title": course_title,
        }
        for item in roots
    ]


def _get_roots(
    db: Session,
    lesson_id: UUID | None = None,
    course_id: UUID | None = None,
    limit: int | None = 100,
):
    query = (
        db.query(LessonDiscussion)
        .filter(LessonDiscussion.parent_id.is_(None))
    )
    if lesson_id:
        query = query.filter(LessonDiscussion.lesson_id == lesson_id)
    if course_id:
        query = (
            query.join(Lesson, Lesson.id == LessonDiscussion.lesson_id)
            .join(Module, Module.id == Lesson.module_id)
            .filter(Module.course_id == course_id)
        )
    query = query.order_by(
        LessonDiscussion.created_at.desc(),
        LessonDiscussion.id.desc(),
    )
    return query.limit(limit).all() if limit is not None else query.all()


@router.get("/lessons/{lesson_id}/discussions")
def get_lesson_discussions(
    lesson_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _, module, _ = _lesson_context(db, lesson_id)
    _require_course_access(db, module, current_user)
    roots = _get_roots(db, lesson_id=lesson_id)
    threads = _serialize_threads(db, roots)

    voted_ids = {
        row[0]
        for row in db.query(LessonDiscussionVote.discussion_id).filter(
            LessonDiscussionVote.user_id == current_user.id,
            LessonDiscussionVote.discussion_id.in_(
                [entry["id"] for entry in threads]
                + [reply["id"] for entry in threads for reply in entry["replies"]]
            ),
        ).all()
    } if threads else set()
    for entry in threads:
        entry["voted"] = entry["id"] in voted_ids
        for reply in entry["replies"]:
            reply["voted"] = reply["id"] in voted_ids
    return threads


@router.post("/lessons/{lesson_id}/discussions", status_code=status.HTTP_201_CREATED)
def create_lesson_question(
    lesson_id: UUID,
    data: DiscussionPostCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    lesson, module, course = _lesson_context(db, lesson_id)
    _require_course_access(db, module, current_user, allow_admin=False)
    content = data.content.strip()
    if not content:
        raise HTTPException(status_code=422, detail="Question cannot be empty.")

    post = LessonDiscussion(
        lesson_id=lesson.id,
        user_id=current_user.id,
        content=content,
    )
    db.add(post)
    notify_admins(
        db,
        "Unanswered lesson question",
        f"{current_user.full_name} asked a question in {course.title} · {lesson.title}.",
    )
    db.commit()
    db.refresh(post)
    return {
        "id": post.id,
        "lesson_id": str(post.lesson_id),
        "content": post.content,
        "author": current_user.full_name,
        "is_instructor_answer": False,
        "created_at": post.created_at.isoformat() if post.created_at else None,
        "vote_count": 0,
        "replies": [],
        "voted": False,
    }


@router.post("/lessons/{lesson_id}/discussions/{discussion_id}/replies", status_code=201)
def create_lesson_reply(
    lesson_id: UUID,
    discussion_id: int,
    data: DiscussionPostCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    lesson, module, course = _lesson_context(db, lesson_id)
    _require_course_access(db, module, current_user)
    parent = db.query(LessonDiscussion).filter(
        LessonDiscussion.id == discussion_id,
        LessonDiscussion.lesson_id == lesson_id,
        LessonDiscussion.parent_id.is_(None),
    ).first()
    if not parent:
        raise HTTPException(status_code=404, detail="Discussion question not found.")
    if data.is_instructor_answer and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Only an admin can mark an instructor answer.")
    content = data.content.strip()
    if not content:
        raise HTTPException(status_code=422, detail="Reply cannot be empty.")

    if data.is_instructor_answer:
        db.query(LessonDiscussion).filter(
            LessonDiscussion.parent_id == parent.id,
            LessonDiscussion.is_instructor_answer.is_(True),
        ).update(
            {LessonDiscussion.is_instructor_answer: False},
            synchronize_session=False,
        )
    reply = LessonDiscussion(
        lesson_id=lesson_id,
        user_id=current_user.id,
        parent_id=parent.id,
        content=content,
        is_instructor_answer=data.is_instructor_answer,
    )
    db.add(reply)
    if parent.user_id != current_user.id:
        create_notification(
            db,
            parent.user_id,
            "Instructor answered your lesson question" if data.is_instructor_answer else "New reply to your lesson question",
            f"{current_user.full_name} answered your question in {course.title}."
            if data.is_instructor_answer
            else f"{current_user.full_name} replied to your question in {course.title}.",
            "success" if data.is_instructor_answer else "info",
        )
    if current_user.role != "admin":
        notify_admins(
            db,
            "New lesson discussion reply",
            f"{current_user.full_name} replied in {course.title} · {lesson.title}.",
        )
    db.commit()
    db.refresh(reply)
    return {
        "id": reply.id,
        "lesson_id": str(reply.lesson_id),
        "content": reply.content,
        "author": current_user.full_name,
        "is_instructor_answer": reply.is_instructor_answer,
        "created_at": reply.created_at.isoformat() if reply.created_at else None,
        "vote_count": 0,
        "voted": False,
    }


@router.post("/lessons/{lesson_id}/discussions/{discussion_id}/vote")
def toggle_discussion_vote(
    lesson_id: UUID,
    discussion_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    lesson, module, course = _lesson_context(db, lesson_id)
    _require_course_access(db, module, current_user)
    post = db.query(LessonDiscussion).filter(
        LessonDiscussion.id == discussion_id,
        LessonDiscussion.lesson_id == lesson_id,
    ).first()
    if not post:
        raise HTTPException(status_code=404, detail="Discussion post not found.")
    if post.user_id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot vote on your own post.")

    vote = db.query(LessonDiscussionVote).filter(
        LessonDiscussionVote.discussion_id == discussion_id,
        LessonDiscussionVote.user_id == current_user.id,
    ).first()
    if vote:
        db.delete(vote)
        voted = False
    else:
        db.add(LessonDiscussionVote(
            discussion_id=discussion_id,
            user_id=current_user.id,
        ))
        voted = True
        if current_user.role != "admin":
            notify_admins(
                db,
                "Lesson discussion received a vote",
                f"A learner voted on a post in {course.title} · {lesson.title}.",
            )
    db.flush()
    vote_count = db.query(func.count(LessonDiscussionVote.id)).filter(
        LessonDiscussionVote.discussion_id == discussion_id
    ).scalar()
    db.commit()
    return {"voted": voted, "vote_count": vote_count or 0}


@router.get("/lessons/{lesson_id}/personalization")
def get_lesson_personalization(
    lesson_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _, module, _ = _lesson_context(db, lesson_id)
    _require_course_access(db, module, current_user, allow_admin=False)
    item = db.query(LessonPersonalization).filter(
        LessonPersonalization.lesson_id == lesson_id,
        LessonPersonalization.user_id == current_user.id,
    ).first()
    return {
        "note": item.note if item else "",
        "is_bookmarked": item.is_bookmarked if item else False,
    }


@router.put("/lessons/{lesson_id}/personalization")
def save_lesson_personalization(
    lesson_id: UUID,
    data: LessonPersonalizationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    lesson, module, course = _lesson_context(db, lesson_id)
    _require_course_access(db, module, current_user, allow_admin=False)
    item = db.query(LessonPersonalization).filter(
        LessonPersonalization.lesson_id == lesson_id,
        LessonPersonalization.user_id == current_user.id,
    ).first()
    if not item:
        item = LessonPersonalization(
            lesson_id=lesson_id,
            user_id=current_user.id,
            note=data.note.strip(),
            is_bookmarked=data.is_bookmarked,
        )
        db.add(item)
    else:
        item.note = data.note.strip()
        item.is_bookmarked = data.is_bookmarked
    notify_admins(
        db,
        "Lesson learning activity",
        f"{current_user.full_name} updated personal learning tools in {course.title} · {lesson.title}.",
    )
    db.commit()
    return {
        "note": item.note,
        "is_bookmarked": item.is_bookmarked,
    }


@router.get("/admin/discussions")
def get_all_admin_discussions(
    course_id: UUID | None = None,
    unanswered_only: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    roots = _get_roots(db, course_id=course_id, limit=None)
    threads = _serialize_threads(db, roots)
    if unanswered_only:
        threads = [thread for thread in threads if not any(
            reply["is_instructor_answer"] for reply in thread["replies"]
        )]
    for thread in threads:
        lesson, _, course = _lesson_context(db, UUID(thread["lesson_id"]))
        thread["lesson_title"] = lesson.title
        thread["course_title"] = course.title
        thread["course_id"] = str(course.id)
    return threads
