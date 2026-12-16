from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from models.coupon_model import (
    Coupon,
    CouponPaymentReservation,
    CouponPolicy,
    CouponReservation,
)


def get_available_coupon(
    db: Session,
    code: str,
    user_id: UUID,
    lock: bool = False,
) -> tuple[Coupon, CouponReservation | None]:
    query = db.query(Coupon).filter(
        func.upper(Coupon.code) == code.strip().upper(),
        Coupon.user_id == user_id,
    )
    if lock:
        query = query.with_for_update()
    coupon = query.first()
    if not coupon:
        raise HTTPException(
            status_code=400,
            detail="This coupon is invalid or not assigned to your account.",
        )
    if coupon.redeemed_at:
        raise HTTPException(
            status_code=400,
            detail="This coupon has already been used.",
        )

    policy_query = db.query(CouponPolicy).filter(
        CouponPolicy.coupon_id == coupon.id
    )
    if lock:
        policy_query = policy_query.with_for_update()
    policy = policy_query.first()
    if policy and not policy.is_active:
        raise HTTPException(status_code=400, detail="This coupon is inactive.")
    if policy and policy.expires_at:
        expires_at = policy.expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at <= datetime.now(timezone.utc):
            raise HTTPException(status_code=400, detail="This coupon has expired.")

    reservation_query = db.query(CouponReservation).filter(
        CouponReservation.coupon_id == coupon.id
    )
    if lock:
        reservation_query = reservation_query.with_for_update()
    reservation = reservation_query.first()
    now = datetime.now(timezone.utc)
    if reservation and reservation.is_redeemed:
        raise HTTPException(
            status_code=400,
            detail="This coupon has already been used.",
        )
    if reservation and _as_utc(reservation.expires_at) > now:
        raise HTTPException(
            status_code=409,
            detail="This coupon is currently reserved for another payment.",
        )

    latest_reservation_query = (
        db.query(CouponPaymentReservation)
        .filter(CouponPaymentReservation.coupon_id == coupon.id)
        .order_by(CouponPaymentReservation.reserved_at.desc())
    )
    if lock:
        latest_reservation_query = latest_reservation_query.with_for_update()
    latest_reservation = latest_reservation_query.first()
    if (
        latest_reservation
        and not latest_reservation.is_redeemed
        and _as_utc(latest_reservation.expires_at) > now
    ):
        raise HTTPException(
            status_code=409,
            detail="This coupon is currently reserved for another payment.",
        )

    return coupon, reservation


def _as_utc(value: datetime) -> datetime:
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value


def get_available_coupons(
    db: Session,
    codes: list[str],
    user_id: UUID,
    lock: bool = False,
) -> list[Coupon]:
    if not codes:
        return []
    if len(codes) > 5 or len(set(code.strip().upper() for code in codes)) != len(codes):
        raise HTTPException(status_code=400, detail="Use up to five unique coupon codes.")

    coupons = [
        get_available_coupon(db, code, user_id, lock=lock)[0]
        for code in codes
    ]
    if len(coupons) > 1:
        policy_query = db.query(CouponPolicy).filter(
            CouponPolicy.coupon_id.in_([coupon.id for coupon in coupons])
        )
        if lock:
            policy_query = policy_query.with_for_update()
        policies = {
            policy.coupon_id: policy
            for policy in policy_query.all()
        }
        if not all(
            policies.get(coupon.id) and policies[coupon.id].allow_combination
            for coupon in coupons
        ):
            raise HTTPException(
                status_code=400,
                detail="These coupons cannot be combined. Ask an admin to allow coupon stacking.",
            )
    return coupons


def get_discounted_amount(amount: Decimal, discount_percent: int) -> Decimal:
    discounted = amount * Decimal(100 - discount_percent) / Decimal(100)
    return discounted.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def get_discounted_total(amount: Decimal, coupons: list[Coupon]) -> Decimal:
    discounted_amount = amount
    for coupon in coupons:
        discounted_amount = get_discounted_amount(
            discounted_amount,
            coupon.discount_percent,
        )
    return discounted_amount
