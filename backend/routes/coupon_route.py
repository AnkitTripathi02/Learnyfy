from datetime import datetime, timezone

from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, aliased
from fastapi import APIRouter, Depends, HTTPException, status

from database import get_db
from models.course_model import Course
from models.coupon_model import Coupon, CouponPolicy
from models.user_model import User
from schemas.coupon_schema import CouponCreate, CouponPolicyUpdate
from services.notification_service import notify_admins
from utils.auth import get_current_user

router = APIRouter()


def require_admin(current_user: User) -> None:
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required.",
        )


def _expired(expires_at: datetime) -> bool:
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    return expires_at <= datetime.now(timezone.utc)


@router.get("/admin/coupons")
def list_coupons(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)
    redeemed_course = aliased(Course)
    rows = (
        db.query(
            Coupon,
            CouponPolicy,
            User.email,
            Course.title,
            redeemed_course.title,
        )
        .outerjoin(CouponPolicy, CouponPolicy.coupon_id == Coupon.id)
        .join(User, Coupon.user_id == User.id)
        .join(Course, Coupon.source_course_id == Course.id)
        .outerjoin(redeemed_course, Coupon.redeemed_course_id == redeemed_course.id)
        .order_by(Coupon.created_at.desc())
        .all()
    )

    return [
        {
            "id": coupon.id,
            "code": coupon.code,
            "user_email": email,
            "source_course": source_course,
            "redeemed_course": redeemed_title,
            "discount_percent": coupon.discount_percent,
            "redeemed_at": coupon.redeemed_at,
            "created_at": coupon.created_at,
            "is_active": policy.is_active if policy else True,
            "expires_at": policy.expires_at if policy else None,
            "allow_combination": policy.allow_combination if policy else False,
            "status": (
                "used" if coupon.redeemed_at else
                "inactive" if policy and not policy.is_active else
                "expired" if policy and policy.expires_at and _expired(policy.expires_at) else
                "available"
            ),
        }
        for coupon, policy, email, source_course, redeemed_title in rows
    ]


@router.post("/admin/coupons", status_code=status.HTTP_201_CREATED)
def create_coupon(
    data: CouponCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)
    code = data.code.strip().upper()
    user = db.query(User).filter(
        func.lower(User.email) == str(data.user_email).lower(),
        User.role == "student",
    ).first()
    if not user:
        raise HTTPException(status_code=404, detail="Student account not found.")

    course = db.query(Course).filter(
        Course.id == data.source_course_id
    ).first()
    if not course:
        raise HTTPException(status_code=404, detail="Source course not found.")

    if db.query(Coupon.id).filter(Coupon.code.ilike(code)).first():
        raise HTTPException(status_code=409, detail="That coupon code already exists.")

    try:
        coupon = Coupon(
            code=code,
            user_id=user.id,
            source_course_id=course.id,
            discount_percent=data.discount_percent,
        )
        db.add(coupon)
        db.flush()
        expires_at = data.expires_at
        if expires_at and expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        policy = CouponPolicy(
            coupon_id=coupon.id,
            is_active=True,
            expires_at=expires_at,
            allow_combination=data.allow_combination,
        )
        db.add(policy)
        notify_admins(
            db,
            "Coupon issued",
            f"A {data.discount_percent}% coupon was issued to {user.full_name}.",
        )
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="That coupon code already exists.",
        ) from error
    db.refresh(coupon)

    return {
        "id": coupon.id,
        "code": coupon.code,
        "user_email": user.email,
        "source_course": course.title,
        "redeemed_course": None,
        "discount_percent": coupon.discount_percent,
        "redeemed_at": None,
        "created_at": coupon.created_at,
        "is_active": policy.is_active,
        "expires_at": policy.expires_at,
        "allow_combination": policy.allow_combination,
        "status": "available",
    }


@router.patch("/admin/coupons/{coupon_id}/policy")
def update_coupon_policy(
    coupon_id: int,
    data: CouponPolicyUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)
    coupon = db.query(Coupon).filter(Coupon.id == coupon_id).first()
    if not coupon:
        raise HTTPException(status_code=404, detail="Coupon not found.")

    policy = db.query(CouponPolicy).filter(
        CouponPolicy.coupon_id == coupon_id
    ).first()
    if not policy:
        policy = CouponPolicy(coupon_id=coupon_id)
        db.add(policy)
    policy.is_active = data.is_active
    policy.allow_combination = data.allow_combination
    policy.expires_at = data.expires_at
    if policy.expires_at and policy.expires_at.tzinfo is None:
        policy.expires_at = policy.expires_at.replace(tzinfo=timezone.utc)
    notify_admins(
        db,
        "Coupon policy updated",
        f"Coupon {coupon.code} was {'activated' if policy.is_active else 'deactivated'} by an admin.",
    )
    db.commit()
    return {
        "id": coupon.id,
        "is_active": policy.is_active,
        "expires_at": policy.expires_at,
        "allow_combination": policy.allow_combination,
    }
