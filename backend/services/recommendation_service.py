import re
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from typing import Any

from sqlalchemy import func
from sqlalchemy.orm import Session

from models.course_model import Course
from models.enrollment_model import Enrollment
from models.lesson_model import Lesson
from models.lesson_progress_model import LessonProgress
from models.module_model import Module
from models.wishlist_model import Wishlist


LEVEL_ORDER = {
    "beginner": 0,
    "intermediate": 1,
    "advanced": 2,
}
STOP_WORDS = {
    "and",
    "for",
    "from",
    "the",
    "this",
    "that",
    "with",
    "your",
    "course",
    "courses",
    "learn",
    "learning",
}


def _id_key(value: Any) -> str:
    return str(value)


def _timestamp(value: datetime | None) -> float:
    if value is None:
        return 0
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.timestamp()


def _topic_terms(*values: str | None) -> set[str]:
    return {
        term
        for value in values
        if value
        for term in re.findall(r"[a-z0-9+#]{2,}", value.lower())
        if term not in STOP_WORDS
    }


def rank_course_recommendations(
    courses: list[dict[str, Any]],
    history_categories: Counter[str],
    history_topics: Counter[str],
    reference_level: str | None,
    active_enrolled_ids: set[Any],
    started_course_ids: set[Any],
    completed_course_ids: set[Any],
    limit: int = 4,
    today: date | None = None,
) -> list[dict[str, Any]]:
    today = today or datetime.now(timezone.utc).date()
    enrolled_keys = {_id_key(course_id) for course_id in active_enrolled_ids}
    started_keys = {_id_key(course_id) for course_id in started_course_ids}
    completed_keys = {_id_key(course_id) for course_id in completed_course_ids}

    eligible_courses = []
    for course in courses:
        course_key = _id_key(course["id"])
        if course_key in completed_keys:
            continue
        if course_key in enrolled_keys and course_key not in started_keys:
            continue
        eligible_courses.append(course)

    popularity_order = sorted(
        eligible_courses,
        key=lambda course: (
            int(course.get("enrollment_count", 0)),
            _timestamp(course.get("created_at")),
            _id_key(course["id"]),
        ),
        reverse=True,
    )
    popularity_ranks = {
        _id_key(course["id"]): rank
        for rank, course in enumerate(popularity_order)
    }

    reference_level_key = (reference_level or "").strip().lower()
    reference_level_number = LEVEL_ORDER.get(reference_level_key)
    ranked = []

    for course in eligible_courses:
        course_key = _id_key(course["id"])
        category = (course.get("category") or "").strip()
        category_count = history_categories.get(category.lower(), 0)
        topic_count = sum(
            history_topics.get(term, 0)
            for term in _topic_terms(
                category,
                course.get("title"),
                course.get("short_description"),
            )
        )
        level = (course.get("level") or "").strip()
        level_number = LEVEL_ORDER.get(level.lower())
        is_continuing = course_key in enrolled_keys and course_key in started_keys

        score = 0
        if is_continuing:
            score += 1000
        score += min(category_count, 3) * 5
        score += min(topic_count, 5) * 2

        if reference_level_number is not None and level_number is not None:
            if level_number == reference_level_number:
                score += 2
            elif level_number == reference_level_number + 1:
                score += 3

        popularity_rank = popularity_ranks[course_key]
        score += max(0, 5 - popularity_rank)

        created_at = course.get("created_at")
        is_recent = (
            created_at is not None
            and _timestamp(created_at)
            >= _timestamp(
                datetime.combine(
                    today - timedelta(days=30),
                    datetime.min.time(),
                    tzinfo=timezone.utc,
                )
            )
        )
        if is_recent:
            score += 1

        if is_continuing:
            reason = "Continue where you left off"
        elif category_count:
            reason = f"Based on your interest in {category}"
        elif topic_count:
            reason = "Related to topics you've studied"
        elif level_number is not None and level_number == reference_level_number:
            reason = f"Matches your {level} learning level"
        elif popularity_rank < 3:
            reason = "Popular with other learners"
        elif is_recent:
            reason = "Recently added"
        else:
            reason = "Recommended for you"

        ranked.append(
            (
                score,
                _timestamp(course.get("updated_at")),
                course,
                reason,
            )
        )

    ranked.sort(
        key=lambda item: (
            item[0],
            item[1],
            _id_key(item[2]["id"]),
        ),
        reverse=True,
    )

    recommendations = []
    for _, _, course, reason in ranked[:limit]:
        recommendations.append(
            {
                "id": _id_key(course["id"]),
                "title": course["title"],
                "short_description": course.get("short_description") or "",
                "thumbnail": course.get("thumbnail"),
                "category": course.get("category"),
                "level": course.get("level"),
                "duration": course.get("duration"),
                "price": course.get("price"),
                "reason": reason,
            }
        )
    return recommendations


def get_course_recommendations(
    db: Session,
    user_id,
    active_enrolled_ids: set[Any],
    progress_rows: list[LessonProgress],
    today: date | None = None,
) -> list[dict[str, Any]]:
    courses = (
        db.query(
            Course.id,
            Course.title,
            Course.short_description,
            Course.thumbnail,
            Course.category,
            Course.level,
            Course.duration,
            Course.price,
            Course.created_at,
            Course.updated_at,
        )
        .filter(Course.is_published.is_(True))
        .all()
    )
    if not courses:
        return []

    course_ids = [course.id for course in courses]
    started_course_ids = {progress.course_id for progress in progress_rows}
    completed_counts = Counter(
        progress.course_id
        for progress in progress_rows
        if progress.is_completed
    )

    lesson_totals = dict(
        db.query(Module.course_id, func.count(Lesson.id))
        .join(Lesson, Lesson.module_id == Module.id)
        .filter(Module.course_id.in_(course_ids))
        .group_by(Module.course_id)
        .all()
    )
    completed_course_ids = {
        course_id
        for course_id, total in lesson_totals.items()
        if total > 0 and completed_counts.get(course_id, 0) >= total
    }

    enrollment_counts = dict(
        db.query(Enrollment.course_id, func.count(Enrollment.id))
        .filter(
            Enrollment.isactive.is_(True),
            Enrollment.course_id.in_(course_ids),
        )
        .group_by(Enrollment.course_id)
        .all()
    )

    wishlist_course_ids = {
        course_id
        for (course_id,) in db.query(Wishlist.course_id)
        .filter(Wishlist.user_id == user_id)
        .all()
    }
    history_course_ids = (
        set(active_enrolled_ids)
        | started_course_ids
        | wishlist_course_ids
    )
    history_courses = (
        db.query(
            Course.id,
            Course.category,
            Course.level,
            Course.title,
            Course.short_description,
        )
        .filter(Course.id.in_(history_course_ids))
        .all()
        if history_course_ids
        else []
    )

    history_categories: Counter[str] = Counter(
        category.strip().lower()
        for _, category, _, _, _ in history_courses
        if category and category.strip()
    )
    history_topics: Counter[str] = Counter()
    for _, category, _, title, short_description in history_courses:
        history_topics.update(
            _topic_terms(category, title, short_description)
        )
    level_counts = Counter(
        level.strip()
        for _, _, level, _, _ in history_courses
        if level and level.strip()
    )
    reference_level = (
        level_counts.most_common(1)[0][0]
        if level_counts
        else None
    )

    recommendation_courses = [
        {
            "id": course.id,
            "title": course.title,
            "short_description": course.short_description,
            "thumbnail": course.thumbnail,
            "category": course.category,
            "level": course.level,
            "duration": course.duration,
            "price": course.price,
            "created_at": course.created_at,
            "updated_at": course.updated_at,
            "enrollment_count": enrollment_counts.get(course.id, 0),
        }
        for course in courses
    ]

    return rank_course_recommendations(
        courses=recommendation_courses,
        history_categories=history_categories,
        history_topics=history_topics,
        reference_level=reference_level,
        active_enrolled_ids=active_enrolled_ids,
        started_course_ids=started_course_ids,
        completed_course_ids=completed_course_ids,
        today=today,
    )
