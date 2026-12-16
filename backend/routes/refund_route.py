from datetime import datetime, timedelta, timezone
from decimal import Decimal
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_db
from models.course_model import Course
from models.enrollment_model import Enrollment
from models.payment_model import Payment
from models.refund_model import RefundRequest
from models.user_model import User
from schemas.refund_schema import RefundDecision, RefundRequestCreate
from services.notification_service import create_notification, notify_admins
from services.payment_service import (
    PaymentGatewayError,
    create_razorpay_refund,
    fetch_razorpay_refund,
)
from utils.auth import get_current_user

router = APIRouter()

REFUND_REQUEST_WINDOW = timedelta(days=7)
logger = logging.getLogger(__name__)


def _require_admin(user: User) -> None:
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")


def _payment_time(payment: Payment) -> datetime:
    if not payment.created_at:
        raise HTTPException(
            status_code=409,
            detail="This payment has no purchase timestamp and cannot be refunded online.",
        )
    created_at = payment.created_at
    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=timezone.utc)
    return created_at


def _within_refund_window(payment: Payment, now: datetime) -> bool:
    age = now - _payment_time(payment)
    return timedelta(0) <= age <= REFUND_REQUEST_WINDOW


def _serialize_refund(
    refund: RefundRequest,
    payment: Payment,
    user: User,
    course: Course,
):
    return {
        "id": refund.id,
        "payment_id": payment.id,
        "user_id": str(user.id),
        "user_name": user.full_name,
        "user_email": user.email,
        "course_id": str(course.id),
        "course_title": course.title,
        "amount": float(payment.amount),
        "currency": payment.currency,
        "payment_status": payment.status,
        "reason": refund.reason,
        "status": refund.status,
        "admin_note": refund.admin_note,
        "razorpay_refund_id": refund.razorpay_refund_id,
        "created_at": refund.created_at.isoformat() if refund.created_at else None,
        "processed_at": refund.processed_at.isoformat() if refund.processed_at else None,
    }


@router.get("/payments/mine")
def list_my_payments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = (
        db.query(Payment, Course, RefundRequest)
        .join(Course, Course.id == Payment.course_id)
        .outerjoin(RefundRequest, RefundRequest.payment_id == Payment.id)
        .filter(Payment.user_id == current_user.id)
        .order_by(Payment.created_at.desc(), Payment.id.desc())
        .limit(100)
        .all()
    )
    now = datetime.now(timezone.utc)
    return [
        {
            "id": payment.id,
            "course_id": str(course.id),
            "course_title": course.title,
            "amount": float(payment.amount),
            "currency": payment.currency,
            "status": payment.status,
            "created_at": payment.created_at.isoformat() if payment.created_at else None,
            "refund": {
                "id": refund.id,
                "status": refund.status,
                "reason": refund.reason,
                "admin_note": refund.admin_note,
            } if refund else None,
            "can_request_refund": bool(
                payment.status == "paid"
                and payment.created_at
                and _within_refund_window(payment, now)
                and refund is None
            ),
        }
        for payment, course, refund in rows
    ]


@router.post(
    "/payments/{payment_id}/refund-request",
    status_code=status.HTTP_201_CREATED,
)
def request_payment_refund(
    payment_id: int,
    data: RefundRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    payment = db.query(Payment).filter(
        Payment.id == payment_id,
        Payment.user_id == current_user.id,
    ).with_for_update().first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found.")
    if payment.status != "paid":
        raise HTTPException(status_code=409, detail="Only paid transactions can be refunded.")
    reason = data.reason.strip()
    if len(reason) < 10:
        raise HTTPException(status_code=422, detail="Refund reason must be at least 10 characters.")
    if not _within_refund_window(payment, datetime.now(timezone.utc)):
        raise HTTPException(status_code=400, detail="Refund requests must be submitted within 7 days of purchase.")
    if db.query(RefundRequest.id).filter(
        RefundRequest.payment_id == payment.id
    ).first():
        raise HTTPException(status_code=409, detail="A refund request already exists for this payment.")

    course = db.query(Course).filter(Course.id == payment.course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")
    refund = RefundRequest(
        payment_id=payment.id,
        user_id=current_user.id,
        reason=reason,
        status="requested",
    )
    db.add(refund)
    create_notification(
        db,
        current_user.id,
        "Refund request submitted",
        f"Your refund request for {course.title} is under review. Course access remains active while it is reviewed.",
    )
    notify_admins(
        db,
        "New refund request",
        f"{current_user.full_name} requested a refund for {course.title}.",
        "warning",
    )
    db.commit()
    db.refresh(refund)
    return {
        "id": refund.id,
        "status": refund.status,
        "message": "Refund request submitted for admin review.",
    }


@router.get("/admin/refunds")
def list_refund_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_admin(current_user)
    rows = (
        db.query(RefundRequest, Payment, User, Course)
        .join(Payment, Payment.id == RefundRequest.payment_id)
        .join(User, User.id == RefundRequest.user_id)
        .join(Course, Course.id == Payment.course_id)
        .order_by(RefundRequest.created_at.desc(), RefundRequest.id.desc())
        .limit(500)
        .all()
    )
    return [
        _serialize_refund(refund, payment, user, course)
        for refund, payment, user, course in rows
    ]


@router.post("/admin/refunds/{refund_id}/reject")
def reject_refund_request(
    refund_id: int,
    data: RefundDecision,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_admin(current_user)
    refund = db.query(RefundRequest).filter(
        RefundRequest.id == refund_id
    ).with_for_update().first()
    if not refund:
        raise HTTPException(status_code=404, detail="Refund request not found.")
    if refund.status != "requested":
        raise HTTPException(status_code=409, detail="Only pending refund requests can be rejected.")

    payment = db.query(Payment).filter(Payment.id == refund.payment_id).first()
    course = db.query(Course).filter(Course.id == payment.course_id).first() if payment else None
    refund.status = "rejected"
    refund.admin_note = data.admin_note.strip() if data.admin_note else None
    create_notification(
        db,
        refund.user_id,
        "Refund request declined",
        f"Your refund request for {course.title if course else 'the course'} was declined."
        + (f" Admin note: {refund.admin_note}" if refund.admin_note else ""),
        "warning",
    )
    db.commit()
    return {"id": refund.id, "status": refund.status}


@router.post("/admin/refunds/{refund_id}/approve")
def approve_refund_request(
    refund_id: int,
    data: RefundDecision,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_admin(current_user)
    refund = db.query(RefundRequest).filter(
        RefundRequest.id == refund_id
    ).with_for_update().first()
    if not refund:
        raise HTTPException(status_code=404, detail="Refund request not found.")
    if refund.status != "requested":
        raise HTTPException(status_code=409, detail="Only pending refund requests can be approved.")

    payment = db.query(Payment).filter(Payment.id == refund.payment_id).first()
    if not payment or payment.status != "paid" or not payment.razorpay_payment_id:
        raise HTTPException(status_code=409, detail="The original payment is not available for a gateway refund.")
    course = db.query(Course).filter(Course.id == payment.course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")

    refund.status = "processing"
    refund.admin_note = data.admin_note.strip() if data.admin_note else None
    db.commit()

    try:
        gateway_refund = create_razorpay_refund(
            payment.razorpay_payment_id,
            Decimal(str(payment.amount)),
            refund.id,
        )
    except PaymentGatewayError as error:
        logger.exception("Razorpay refund request failed for request %s.", refund.id)
        refund.status = "failed"
        refund.processed_at = datetime.now(timezone.utc)
        db.add(refund)
        create_notification(
            db,
            refund.user_id,
            "Refund could not be processed",
            f"The gateway could not process your refund for {course.title}. Your course access remains active. Please contact support.",
            "warning",
        )
        notify_admins(
            db,
            "Refund processing failed",
            f"Refund request {refund.id} for {course.title} failed at the payment gateway.",
            "warning",
        )
        db.commit()
        raise HTTPException(
            status_code=502,
            detail="The payment gateway could not process this refund. Course access was not changed.",
        ) from error

    gateway_status = str(gateway_refund.get("status", "")).lower()
    gateway_refund_id = gateway_refund.get("id")
    if gateway_status in {"failed", "cancelled"}:
        refund.status = "failed"
        payment.status = "paid"
        refund.processed_at = datetime.now(timezone.utc)
        create_notification(
            db,
            refund.user_id,
            "Refund could not be processed",
            f"The payment gateway declined the refund for {course.title}. Your course access remains active.",
            "warning",
        )
        notify_admins(
            db,
            "Refund processing failed",
            f"The gateway declined refund request {refund.id} for {course.title}.",
            "warning",
        )
        db.commit()
        raise HTTPException(
            status_code=502,
            detail="The payment gateway declined this refund. Course access was not changed.",
        )

    if not gateway_refund_id or gateway_status not in {"pending", "processed"}:
        refund.status = "failed"
        refund.processed_at = datetime.now(timezone.utc)
        payment.status = "paid"
        create_notification(
            db,
            refund.user_id,
            "Refund could not be processed",
            f"The payment gateway returned an invalid status for {course.title}. Your course access remains active.",
            "warning",
        )
        notify_admins(
            db,
            "Refund processing failed",
            f"The gateway returned an unexpected response for refund request {refund.id}.",
            "warning",
        )
        db.commit()
        raise HTTPException(
            status_code=502,
            detail="The payment gateway returned an unexpected refund status. Course access was not changed.",
        )

    refund.razorpay_refund_id = gateway_refund_id
    refund.status = "processed" if gateway_status == "processed" else "processing"
    refund.processed_at = datetime.now(timezone.utc)
    payment.status = "refunded" if refund.status == "processed" else "refund_pending"
    enrollments = db.query(Enrollment).filter(
        Enrollment.user_id == refund.user_id,
        Enrollment.course_id == payment.course_id,
        Enrollment.isactive.is_(True),
    ).all()
    refund.access_was_active = bool(enrollments)
    for enrollment in enrollments:
        enrollment.isactive = False

    create_notification(
        db,
        refund.user_id,
        "Refund approved",
        f"Your refund for {course.title} is {refund.status}. Course access has been revoked.",
        "success",
    )
    notify_admins(
        db,
        "Refund approved",
        f"Refund for {course.title} · {payment.amount} {payment.currency} is {refund.status}. Course access was revoked.",
        "success",
    )
    db.commit()
    return {
        "id": refund.id,
        "status": refund.status,
        "payment_status": payment.status,
        "razorpay_refund_id": refund.razorpay_refund_id,
    }


@router.post("/admin/refunds/{refund_id}/sync")
def sync_refund_status(
    refund_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_admin(current_user)
    refund = db.query(RefundRequest).filter(
        RefundRequest.id == refund_id
    ).with_for_update().first()
    if not refund:
        raise HTTPException(status_code=404, detail="Refund request not found.")
    if refund.status != "processing" or not refund.razorpay_refund_id:
        raise HTTPException(status_code=409, detail="This refund has no pending gateway status.")

    try:
        gateway_refund = fetch_razorpay_refund(refund.razorpay_refund_id)
    except PaymentGatewayError as error:
        logger.exception("Razorpay refund status fetch failed for request %s.", refund.id)
        raise HTTPException(
            status_code=502,
            detail="The payment gateway refund status is unavailable. Please try again.",
        ) from error

    payment = db.query(Payment).filter(Payment.id == refund.payment_id).first()
    course = db.query(Course).filter(Course.id == payment.course_id).first() if payment else None
    gateway_status = str(gateway_refund.get("status", "")).lower()
    if gateway_status == "processed":
        refund.status = "processed"
        if payment:
            payment.status = "refunded"
        status_message = "The refund has been processed by the payment gateway."
        notification_type = "success"
    elif gateway_status in {"failed", "cancelled"}:
        refund.status = "failed"
        if payment:
            payment.status = "paid"
        if refund.access_was_active and payment:
            enrollments = db.query(Enrollment).filter(
                Enrollment.user_id == refund.user_id,
                Enrollment.course_id == payment.course_id,
            ).all()
            now = datetime.now(timezone.utc)
            for enrollment in enrollments:
                if (
                    not enrollment.expires_at
                    or (
                        enrollment.expires_at.replace(tzinfo=timezone.utc)
                        if enrollment.expires_at.tzinfo is None
                        else enrollment.expires_at
                    ) > now
                ):
                    enrollment.isactive = True
        status_message = "The payment gateway declined the refund. Course access has been restored if it was active before approval."
        notification_type = "warning"
    else:
        return {
            "id": refund.id,
            "status": refund.status,
            "payment_status": payment.status if payment else None,
            "gateway_status": gateway_status or "unknown",
        }

    refund.processed_at = datetime.now(timezone.utc)
    create_notification(
        db,
        refund.user_id,
        "Refund status updated",
        f"{status_message} Course: {course.title if course else 'your course'}.",
        notification_type,
    )
    notify_admins(
        db,
        "Refund status updated",
        f"Refund request {refund.id} is {refund.status} for {course.title if course else 'a course'}.",
        notification_type,
    )
    db.commit()
    return {
        "id": refund.id,
        "status": refund.status,
        "payment_status": payment.status if payment else None,
        "gateway_status": gateway_status,
    }
