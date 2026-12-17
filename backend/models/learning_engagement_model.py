from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func

from database import Base


class StudentLearningGoal(Base):
    __tablename__ = "student_learning_goals"

    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("mst_users.id", ondelete="CASCADE"),
        primary_key=True,
    )
    weekly_target = Column(Integer, nullable=False, default=5)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class UserBadge(Base):
    __tablename__ = "user_badges"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("mst_users.id", ondelete="CASCADE"),
        nullable=False,
    )
    badge_code = Column(String(50), nullable=False)
    awarded_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "badge_code",
            name="uq_user_badge",
        ),
    )
