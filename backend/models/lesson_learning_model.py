from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func

from database import Base


class LessonDiscussion(Base):
    __tablename__ = "lesson_discussions"

    id = Column(Integer, primary_key=True, index=True)
    lesson_id = Column(
        UUID(as_uuid=True),
        ForeignKey("lessons.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("mst_users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    parent_id = Column(
        Integer,
        ForeignKey("lesson_discussions.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    content = Column(Text, nullable=False)
    is_instructor_answer = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
    )


class LessonDiscussionVote(Base):
    __tablename__ = "lesson_discussion_votes"
    __table_args__ = (
        UniqueConstraint(
            "discussion_id",
            "user_id",
            name="uq_lesson_discussion_vote_user",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    discussion_id = Column(
        Integer,
        ForeignKey("lesson_discussions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("mst_users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class LessonPersonalization(Base):
    __tablename__ = "lesson_personalizations"
    __table_args__ = (
        UniqueConstraint(
            "lesson_id",
            "user_id",
            name="uq_lesson_personalization_user",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    lesson_id = Column(
        UUID(as_uuid=True),
        ForeignKey("lessons.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("mst_users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    note = Column(Text, nullable=False, default="")
    is_bookmarked = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
    )
