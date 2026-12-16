from datetime import datetime, timedelta, timezone
from decimal import Decimal
import logging
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field
from uuid import UUID

from database import get_db
from config import RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET

from services.payment_service import (
    create_razorpay_order,
    verify_razorpay_payment,
)

from models.course_model import Course
from models.payment_model import Payment
from models.enrollment_model import Enrollment
from models.user_model import User
from models.coupon_model import (
    Coupon,
    CouponPaymentReservation,
    CouponReservation,
)
from schemas.coupon_schema import CouponValidate
from services.coupon_service import (
    get_available_coupons,
    get_discounted_total,
)
from services.notification_service import create_notification, notify_admins
from utils.auth import get_current_user

router = APIRouter(
    prefix="/payments",
    tags=["Payments"],
)
logger = logging.getLogger(__name__)


class CreateOrderRequest(BaseModel):
    course_id: UUID
    user_id: UUID
    coupon_code: str | None = Field(default=None, min_length=1, max_length=20)
    coupon_codes: list[str] = Field(default_factory=list, max_length=5)


class VerifyPaymentRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str
    course_id: UUID
    user_id: UUID


class PaymentStatusRequest(BaseModel):
    status: Literal["failed", "cancelled"]


def _require_admin(user: User) -> None:
    if user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required.",
        )


def _require_razorpay_credentials():
    if not RAZORPAY_KEY_ID or not RAZORPAY_KEY_SECRET:
        raise HTTPException(
            status_code=503,
            detail=(
                "Payments are not configured. Set matching "
                "RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET values in "
                "the backend environment, then restart or redeploy the backend."
            ),
        )


def _as_utc(value: datetime) -> datetime:
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value


def _has_active_enrollment(db: Session, user_id: UUID, course_id: UUID) -> bool:
    now = datetime.now(timezone.utc)
    enrollments = (
        db.query(Enrollment)
        .filter(
            Enrollment.user_id == user_id,
            Enrollment.course_id == course_id,
        )
        .with_for_update()
        .all()
    )
    return any(
        enrollment.isactive
        and (
            enrollment.expires_at is None
            or _as_utc(enrollment.expires_at) > now
        )
        for enrollment in enrollments
    )


def _activate_enrollment(db: Session, user_id: UUID, course: Course) -> None:
    now = datetime.now(timezone.utc)
    expires_at = (
        now + timedelta(days=course.access_duration_days)
        if course.access_duration_days
        else None
    )
    enrollment = (
        db.query(Enrollment)
        .filter(
            Enrollment.user_id == user_id,
            Enrollment.course_id == course.id,
        )
        .with_for_update()
        .first()
    )
    if enrollment:
        enrollment.isactive = True
        enrollment.expires_at = expires_at
        enrollment.updated_at = now
    else:
        db.add(Enrollment(
            user_id=user_id,
            course_id=course.id,
            isactive=True,
            expires_at=expires_at,
        ))


@router.post("/create-order")
def create_order(
    data: CreateOrderRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if data.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only pay for your own account.")

    course = (
        db.query(Course)
        .filter(Course.id == data.course_id)
        .first()
    )

    if not course:
        raise HTTPException(
            status_code=404,
            detail="Course not found",
        )

    if course.price is None or Decimal(str(course.price)) <= 0:
        raise HTTPException(
            status_code=400,
            detail="This course is free",
        )
    if _has_active_enrollment(db, current_user.id, course.id):
        raise HTTPException(status_code=409, detail="You are already enrolled in this course.")

    base_amount = Decimal(str(course.price)).quantize(Decimal("0.01"))
    coupon_codes = [
        code.strip().upper()
        for code in (data.coupon_codes or ([data.coupon_code] if data.coupon_code else []))
        if code.strip()
    ]
    coupons = []
    amount = base_amount
    if coupon_codes:
        coupons = get_available_coupons(
            db,
            coupon_codes,
            current_user.id,
            lock=True,
        )
        amount = get_discounted_total(base_amount, coupons)

    if amount == 0:
        if not coupons:
            raise HTTPException(status_code=400, detail="Invalid zero-value order.")
        if _has_active_enrollment(db, current_user.id, course.id):
            raise HTTPException(status_code=409, detail="You are already enrolled in this course.")
        _activate_enrollment(db, current_user.id, course)
        for coupon in coupons:
            coupon.redeemed_at = datetime.now(timezone.utc)
            coupon.redeemed_course_id = course.id
        create_notification(
            db,
            current_user.id,
            "Enrollment confirmed",
            f"You are now enrolled in {course.title}.",
            "success",
        )
        notify_admins(
            db,
            "Coupon enrollment completed",
            f"{current_user.full_name} enrolled in {course.title} using {len(coupons)} coupon(s).",
            "success",
        )
        db.commit()
        return {
            "free_enrollment": True,
            "message": "Coupon applied. You are enrolled at no cost.",
            "discount_percent": 100,
        }

    _require_razorpay_credentials()

    try:
        order = create_razorpay_order(
            amount=float(amount),
            receipt=f"course_{course.id}",
        )

        payment = Payment(
            user_id=current_user.id,
            course_id=course.id,
            razorpay_order_id=order["id"],
            amount=amount,
            currency=order["currency"],
            status="created",
        )

        db.add(payment)
        db.flush()
        notify_admins(
            db,
            "Payment started",
            f"{current_user.full_name} started a payment of {amount} INR for {course.title}.",
        )
        if coupons:
            now = datetime.now(timezone.utc)
            expires_at = now + timedelta(minutes=20)
            for coupon in coupons:
                db.add(CouponPaymentReservation(
                    coupon_id=coupon.id,
                    payment_id=payment.id,
                    is_redeemed=False,
                    reserved_at=now,
                    expires_at=expires_at,
                ))
        db.commit()

        return {
            "key_id": RAZORPAY_KEY_ID,
            "order_id": order["id"],
            "amount": order["amount"],
            "currency": order["currency"],
            "base_amount": float(base_amount),
            "discount_amount": float(base_amount - amount),
            "discount_percent": (
                round(float((base_amount - amount) * Decimal(100) / base_amount), 2)
                if coupons else 0
            ),
            "coupon_codes": [coupon.code for coupon in coupons],
        }

    except Exception as error:
        db.rollback()
        print("Create order error:", error)

        raise HTTPException(
            status_code=502,
            detail=(
                "Razorpay could not create the order. Check that the key ID "
                "and secret are a matching pair from the same Razorpay mode "
                "(test or live), then restart the backend."
            ),
        ) from error


@router.post("/validate-coupon")
def validate_coupon(
    data: CouponValidate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    course = db.query(Course).filter(Course.id == data.course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")
    if course.price is None or Decimal(str(course.price)) <= 0:
        raise HTTPException(status_code=400, detail="Coupons can only be used on paid courses.")

    try:
        codes = data.normalized_codes()
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    coupons = get_available_coupons(db, codes, current_user.id)
    base_amount = Decimal(str(course.price)).quantize(Decimal("0.01"))
    discounted_amount = get_discounted_total(base_amount, coupons)
    return {
        "code": ", ".join(coupon.code for coupon in coupons),
        "codes": [coupon.code for coupon in coupons],
        "discount_percent": round(
            float((base_amount - discounted_amount) * Decimal(100) / base_amount),
            2,
        ),
        "base_amount": float(base_amount),
        "discount_amount": float(base_amount - discounted_amount),
        "final_amount": float(discounted_amount),
    }


@router.post("/verify")
def verify_payment(
    data: VerifyPaymentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if data.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only verify your own payment.")

    payment = (
        db.query(Payment)
        .filter(Payment.razorpay_order_id == data.razorpay_order_id)
        .with_for_update()
        .first()
    )
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found.")
    if payment.user_id != current_user.id or payment.course_id != data.course_id:
        raise HTTPException(status_code=403, detail="Payment does not belong to this account or course.")

    _require_razorpay_credentials()
    try:
        verify_razorpay_payment(
            razorpay_order_id=data.razorpay_order_id,
            razorpay_payment_id=data.razorpay_payment_id,
            razorpay_signature=data.razorpay_signature,
        )
    except Exception as error:
        raise HTTPException(status_code=400, detail=str(error)) from error

    already_paid = payment.status == "paid"
    if payment.status not in {"created", "paid", "failed", "cancelled"}:
        raise HTTPException(status_code=409, detail="This payment is no longer available for verification.")
    payment.razorpay_payment_id = data.razorpay_payment_id
    payment.razorpay_signature = data.razorpay_signature
    payment.status = "paid"

    coupon_reservations = (
        db.query(CouponPaymentReservation)
        .filter(CouponPaymentReservation.payment_id == payment.id)
        .with_for_update()
        .all()
    )
    coupon_reservation_conflict = False
    if coupon_reservations and not already_paid:
        now = datetime.now(timezone.utc)
        coupon_ids = [reservation.coupon_id for reservation in coupon_reservations]
        coupons = (
            db.query(Coupon)
            .filter(Coupon.id.in_(coupon_ids))
            .with_for_update()
            .all()
        )
        if len(coupons) != len(coupon_reservations):
            coupon_reservation_conflict = True
        for item in coupons:
            if item.user_id != current_user.id or item.redeemed_at:
                coupon_reservation_conflict = True
                continue
            item.redeemed_at = now
            item.redeemed_course_id = payment.course_id
        for reservation in coupon_reservations:
            reservation.is_redeemed = True

    pending_reservation = (
        db.query(CouponReservation)
        .filter(CouponReservation.payment_id == payment.id)
        .with_for_update()
        .first()
    )
    if pending_reservation and not coupon_reservations:
        coupon = (
            db.query(Coupon)
            .filter(Coupon.id == pending_reservation.coupon_id)
            .with_for_update()
            .first()
        )
        if coupon and coupon.user_id == current_user.id and not coupon.redeemed_at:
            pending_reservation.is_redeemed = True
            coupon.redeemed_at = datetime.now(timezone.utc)
            coupon.redeemed_course_id = payment.course_id
        else:
            coupon_reservation_conflict = True

    course = db.query(Course).filter(Course.id == payment.course_id).first()
    if not already_paid:
        if course:
            _activate_enrollment(db, current_user.id, course)
        if coupon_reservation_conflict:
            logger.error(
                "Coupon reservation conflict after successful payment %s.",
                payment.id,
            )
            notify_admins(
                db,
                "Coupon redemption needs review",
                f"Payment {payment.id} was confirmed, but its coupon reservation could not be redeemed cleanly.",
                "warning",
            )
        create_notification(
            db,
            current_user.id,
            "Payment successful",
            f"Your payment for {course.title if course else 'your course'} was confirmed.",
            "success",
        )
        notify_admins(
            db,
            "Payment successful",
            f"{current_user.full_name} paid {payment.amount} {payment.currency} for {course.title if course else 'a course'}.",
            "success",
        )

    db.commit()

    return {
        "success": True,
        "message": "Payment verified successfully",
    }


@router.post("/orders/{razorpay_order_id}/status")
def update_payment_status(
    razorpay_order_id: str,
    data: PaymentStatusRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    payment = db.query(Payment).filter(
        Payment.razorpay_order_id == razorpay_order_id,
        Payment.user_id == current_user.id,
    ).with_for_update().first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment order not found.")
    if payment.status == data.status:
        return {"status": payment.status}
    if payment.status != "created":
        raise HTTPException(
            status_code=409,
            detail="Only pending payment orders can be marked failed or cancelled.",
        )

    payment.status = data.status
    released_at = datetime.now(timezone.utc)
    for reservation in db.query(CouponPaymentReservation).filter(
        CouponPaymentReservation.payment_id == payment.id
    ).all():
        reservation.expires_at = released_at
    legacy_reservation = db.query(CouponReservation).filter(
        CouponReservation.payment_id == payment.id
    ).first()
    if legacy_reservation:
        legacy_reservation.expires_at = released_at
    course = db.query(Course).filter(Course.id == payment.course_id).first()
    title = "Payment cancelled" if data.status == "cancelled" else "Payment failed"
    create_notification(
        db,
        current_user.id,
        title,
        f"Your payment for {course.title if course else 'the course'} was {data.status}.",
        "warning",
    )
    notify_admins(
        db,
        title,
        f"{current_user.full_name}'s payment for {course.title if course else 'a course'} was {data.status}.",
        "warning",
    )
    db.commit()
    return {"status": payment.status}



@router.get("/admin")
def get_admin_payments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_admin(current_user)
    payments = (
        db.query(
            Payment.id,
            Payment.user_id,
            User.full_name.label("user_name"),
            User.email.label("user_email"),
            Payment.course_id,
            Course.title.label("course_title"),
            Payment.razorpay_order_id,
            Payment.razorpay_payment_id,
            Payment.amount,
            Payment.currency,
            Payment.status,
            Payment.created_at,
        )
        .join(User, Payment.user_id == User.id)
        .join(Course, Payment.course_id == Course.id)
        .order_by(Payment.created_at.desc())
        .all()
    )

    return [
        {
            "id": payment.id,
            "user_id": str(payment.user_id),
            "user_name": payment.user_name,
            "user_email": payment.user_email,
            "course_id": str(payment.course_id),
            "course_title": payment.course_title,
            "razorpay_order_id": payment.razorpay_order_id,
            "razorpay_payment_id": payment.razorpay_payment_id,
            "amount": float(payment.amount),
            "currency": payment.currency,
            "status": payment.status,
            "created_at": payment.created_at,
        }
        for payment in payments
    ]