from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func

from database import Base


class Coupon(Base):
    __tablename__ = "coupons"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(20), nullable=False, unique=True, index=True)
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("mst_users.id"),
        nullable=False,
        index=True,
    )
    source_course_id = Column(
        UUID(as_uuid=True),
        ForeignKey("courses.id"),
        nullable=False,
    )
    redeemed_course_id = Column(
        UUID(as_uuid=True),
        ForeignKey("courses.id"),
        nullable=True,
    )
    discount_percent = Column(Integer, nullable=False)
    redeemed_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class CouponReservation(Base):
    __tablename__ = "coupon_reservations"

    coupon_id = Column(
        Integer,
        ForeignKey("coupons.id"),
        primary_key=True,
    )
    payment_id = Column(
        Integer,
        ForeignKey("payments.id"),
        nullable=False,
        unique=True,
    )
    is_redeemed = Column(Boolean, nullable=False, default=False)
    reserved_at = Column(DateTime(timezone=True), server_default=func.now())
    expires_at = Column(DateTime(timezone=True), nullable=False)


class CouponPolicy(Base):
    __tablename__ = "coupon_policies"

    coupon_id = Column(
        Integer,
        ForeignKey("coupons.id", ondelete="CASCADE"),
        primary_key=True,
    )
    is_active = Column(Boolean, nullable=False, default=True)
    expires_at = Column(DateTime(timezone=True), nullable=True)
    allow_combination = Column(Boolean, nullable=False, default=False)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
    )


class CouponPaymentReservation(Base):
    __tablename__ = "coupon_payment_reservations"
    __table_args__ = (
        UniqueConstraint(
            "coupon_id",
            "payment_id",
            name="uq_coupon_payment_reservation",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    coupon_id = Column(
        Integer,
        ForeignKey("coupons.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    payment_id = Column(
        Integer,
        ForeignKey("payments.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    is_redeemed = Column(Boolean, nullable=False, default=False)
    reserved_at = Column(DateTime(timezone=True), server_default=func.now())
    expires_at = Column(DateTime(timezone=True), nullable=False)
