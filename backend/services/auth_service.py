from secrets import token_urlsafe, randbelow
from datetime import datetime, timedelta, timezone
import hashlib
import logging

import requests
from sqlalchemy import func
from sqlalchemy.orm import Session
from config import GOOGLE_CLIENT_ID
from utils.exceptions import AppException
from services.email_service import send_branded_email, send_email_verified_confirmation
from services.notification_service import notify_admins

from models.user_model import User
from models.auth_session_model import AuthSession
from schemas.auth_schema import UserSignup
from utils.hash import hash_password, verify_password
from utils.jwt import create_access_token
from models.password_reset_model import PasswordResetToken
from models.email_verification_model import EmailVerificationToken
from models.email_otp_model import EmailOtp
from models.pending_signup_model import PendingSignup
from config import (
    CONTACT_RECIPIENT,
    FRONTEND_ORIGINS,
    FRONTEND_RESET_URL,
    SMTP_HOST,
    SMTP_PASSWORD,
    SMTP_USER,
)

logger = logging.getLogger(__name__)
REFRESH_SESSION_DAYS = 30


def _create_refresh_session(db: Session, user_id, now: datetime) -> str:
    refresh_token = token_urlsafe(48)
    db.add(
        AuthSession(
            user_id=user_id,
            refresh_token_hash=hashlib.sha256(refresh_token.encode()).hexdigest(),
            expires_at=now + timedelta(days=REFRESH_SESSION_DAYS),
        )
    )
    return refresh_token


def _send_email_verified_confirmation(email: str, full_name: str) -> bool:
    try:
        send_email_verified_confirmation(email, full_name)
    except AppException as exc:
        logger.warning(
            "Account verification succeeded but the confirmation email failed: %s",
            exc.message,
        )
        return False
    return True


def signup_user(db: Session, user: UserSignup):
    email = str(user.email).lower()
    existing_user = db.query(User).filter(func.lower(User.email) == email).first()
    if existing_user:
        raise AppException(
            message="Email already registered.",
            status_code=400,
        )

    pending = db.query(PendingSignup).filter(PendingSignup.email == email).first()
    otp = f"{randbelow(900000) + 100000}"
    if pending:
        pending.full_name = user.full_name
        pending.password = hash_password(user.password)
        pending.otp_hash = hashlib.sha256(otp.encode()).hexdigest()
        pending.expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)
        pending.attempts = 0
    else:
        pending = PendingSignup(
            email=email,
            full_name=user.full_name,
            password=hash_password(user.password),
            otp_hash=hashlib.sha256(otp.encode()).hexdigest(),
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=10),
            attempts=0,
        )
        db.add(pending)
    db.commit()
    _send_verification_otp(email, otp)
    return {"email": email, "otp_sent": True}


def login_user(
    db: Session,
    email: str,
    password: str,
    remember_me: bool = False,
):
    # ==============================
    # CHECK USER EXISTS
    # ==============================
    user = (
        db.query(User)
        .filter(User.email == email)
        .first()
    )

    if not user:
        pending_signup = db.query(PendingSignup).filter(
            PendingSignup.email == email.lower()
        ).first()
        if pending_signup:
            if not verify_password(password, pending_signup.password):
                raise AppException(
                    message="Invalid email or password.",
                    status_code=401,
                )
            raise AppException(
                message="Verify your email OTP before logging in.",
                status_code=403,
            )
        raise AppException(
            message="Account not found. Please sign up first.",
            status_code=404,
        )

    # ==============================
    # CHECK PASSWORD
    # ==============================
    if not verify_password(
        password,
        user.password,
    ):
        raise AppException(
            message="Invalid email or password.",
            status_code=401,
        )

    if not user.is_email_verified:
        raise AppException(
            message="Please verify your email with the OTP sent to you.",
            status_code=403,
        )

    # ==============================
    # CREATE ACCESS TOKEN
    # ==============================
    access_token = create_access_token(
        {
            "sub": str(user.id),
            "email": user.email,
            "role": user.role,
        }
    )
    now = datetime.now(timezone.utc)
    is_new_user = user.last_login_at is None
    user.last_login_at = now
    db.flush()
    refresh_token = _create_refresh_session(db, user.id, now) if remember_me else None
    db.commit()

    # ==============================
    # LOGIN RESPONSE
    # ==============================
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "is_new_user": is_new_user,
        "refresh_token": refresh_token,
        "user": {
            "id": str(user.id),
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role,
            "profile_image": user.profile_image,
            "is_email_verified": user.is_email_verified,
            "is_active": user.is_active,
        },
    }


def google_login_user(db: Session, access_token: str, remember_me: bool = False):
    if not GOOGLE_CLIENT_ID:
        raise AppException(
            message="Google sign-in is not configured on the server.",
            status_code=503,
        )

    try:
        token_response = requests.get(
            "https://oauth2.googleapis.com/tokeninfo",
            params={"access_token": access_token},
            timeout=5,
        )
    except requests.RequestException:
        raise AppException(
            message="Google sign-in is temporarily unavailable. Please try again.",
            status_code=503,
        )

    if token_response.status_code != 200:
        raise AppException(
            message="Google sign-in could not verify your account. Please try again.",
            status_code=401,
        )

    token_info = token_response.json()
    if token_info.get("aud") != GOOGLE_CLIENT_ID:
        raise AppException(
            message="Google sign-in token was issued for a different application.",
            status_code=401,
        )

    try:
        userinfo_response = requests.get(
            "https://openidconnect.googleapis.com/v1/userinfo",
            headers={"Authorization": f"Bearer {access_token}"},
            timeout=5,
        )
    except requests.RequestException:
        raise AppException(
            message="Google sign-in is temporarily unavailable. Please try again.",
            status_code=503,
        )

    if userinfo_response.status_code != 200:
        raise AppException(
            message="Google sign-in could not verify your account. Please try again.",
            status_code=401,
        )

    identity = userinfo_response.json()
    if identity.get("sub") != token_info.get("sub"):
        raise AppException(
            message="Google sign-in could not verify your account. Please try again.",
            status_code=401,
        )

    email = identity.get("email")
    if not email or not identity.get("email_verified") or not identity.get("sub"):
        raise AppException(
            message="Google did not provide a verified email address.",
            status_code=401,
        )

    normalized_email = email.lower()
    user = (
        db.query(User)
        .filter(func.lower(User.email) == normalized_email)
        .first()
    )

    if user and not user.is_active:
        raise AppException(
            message="This account is currently disabled.",
            status_code=403,
        )

    if not user:
        user = User(
            full_name=(identity.get("name") or normalized_email.split("@")[0])[:50],
            email=normalized_email,
            role="student",
            password=hash_password(token_urlsafe(32)),
            profile_image=identity.get("picture"),
            is_email_verified=True,
        )
        db.add(user)
        notify_admins(
            db,
            "New student account",
            f"{user.full_name} created a LearnyFy account with Google.",
            "success",
        )
    elif not user.is_email_verified:
        user.is_email_verified = True

    now = datetime.now(timezone.utc)
    is_new_user = user.last_login_at is None
    user.last_login_at = now
    db.flush()
    refresh_token = _create_refresh_session(db, user.id, now) if remember_me else None
    db.commit()
    db.refresh(user)

    access_token = create_access_token(
        {
            "sub": str(user.id),
            "email": user.email,
            "role": user.role,
        }
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "is_new_user": is_new_user,
        "refresh_token": refresh_token,
        "user": {
            "id": str(user.id),
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role,
            "profile_image": user.profile_image,
            "is_email_verified": user.is_email_verified,
            "is_active": user.is_active,
        },
    }


def refresh_login_session(db: Session, raw_refresh_token: str) -> dict:
    token_hash = hashlib.sha256(raw_refresh_token.encode()).hexdigest()
    session = (
        db.query(AuthSession)
        .filter(AuthSession.refresh_token_hash == token_hash)
        .with_for_update()
        .first()
    )
    now = datetime.now(timezone.utc)
    if not session or session.expires_at <= now:
        if session:
            db.delete(session)
            db.commit()
        raise AppException(message="Your saved login has expired. Please sign in again.", status_code=401)

    user = db.query(User).filter(User.id == session.user_id).first()
    if not user or not user.is_active:
        db.delete(session)
        db.commit()
        raise AppException(message="Your saved login is no longer valid. Please sign in again.", status_code=401)

    db.delete(session)
    next_refresh_token = _create_refresh_session(db, user.id, now)
    db.commit()
    access_token = create_access_token(
        {
            "sub": str(user.id),
            "email": user.email,
            "role": user.role,
        }
    )
    return {"access_token": access_token, "refresh_token": next_refresh_token}


def revoke_refresh_session(db: Session, raw_refresh_token: str | None) -> None:
    if not raw_refresh_token:
        return
    token_hash = hashlib.sha256(raw_refresh_token.encode()).hexdigest()
    db.query(AuthSession).filter(
        AuthSession.refresh_token_hash == token_hash
    ).delete(synchronize_session=False)
    db.commit()


def _build_password_reset_link(
    raw_token: str,
    frontend_origin: str | None = None,
) -> str:
    reset_url = FRONTEND_RESET_URL
    if frontend_origin in FRONTEND_ORIGINS:
        reset_url = f"{frontend_origin.rstrip('/')}/reset-password"

    separator = "&" if "?" in reset_url else "?"
    return f"{reset_url}{separator}token={raw_token}"


def request_password_reset(
    db: Session,
    email: str,
    frontend_origin: str | None = None,
) -> str | None:
    user = db.query(User).filter(func.lower(User.email) == email.lower()).first()
    if not user:
        return None

    db.query(PasswordResetToken).filter(PasswordResetToken.user_id == user.id).delete()

    raw_token = token_urlsafe(32)
    token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
    db.add(PasswordResetToken(
        token_hash=token_hash,
        user_id=user.id,
        expires_at=datetime.utcnow() + timedelta(minutes=30),
    ))
    db.commit()

    if SMTP_HOST and SMTP_USER and SMTP_PASSWORD:
        reset_link = _build_password_reset_link(raw_token, frontend_origin)
        send_branded_email(
            recipient=user.email,
            subject="LearnyFy | Reset your password",
            heading="Reset your password",
            body="We received a request to reset your LearnyFy account password. This secure link expires in 30 minutes.",
            action_label="Reset password",
            action_url=reset_link,
        )

    return raw_token


def reset_password(db: Session, raw_token: str, new_password: str) -> None:
    token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
    reset = db.query(PasswordResetToken).filter(
        PasswordResetToken.token_hash == token_hash,
        PasswordResetToken.expires_at > datetime.utcnow(),
    ).first()
    if not reset:
        raise AppException(
            message="Reset link is invalid or has expired.",
            status_code=400,
        )

    user = db.query(User).filter(User.id == reset.user_id).first()
    if not user:
        raise AppException(message="Account not found.", status_code=404)

    user.password = hash_password(new_password)
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id
    ).delete()
    db.commit()


def request_email_verification(db: Session, email: str) -> str | None:
    user = db.query(User).filter(func.lower(User.email) == email.lower()).first()
    if not user or user.is_email_verified:
        return None

    db.query(EmailVerificationToken).filter(
        EmailVerificationToken.user_id == user.id
    ).delete()
    raw_token = token_urlsafe(32)
    db.add(EmailVerificationToken(
        token_hash=hashlib.sha256(raw_token.encode()).hexdigest(),
        user_id=user.id,
        expires_at=datetime.utcnow() + timedelta(hours=24),
    ))
    db.commit()

    if SMTP_HOST and SMTP_USER and SMTP_PASSWORD:
        verify_link = f"{FRONTEND_RESET_URL.replace('/reset-password', '/verify-email')}?token={raw_token}"
        send_branded_email(
            recipient=user.email,
            subject="LearnyFy | Verify your email",
            heading="Verify your email address",
            body="Please verify your email address to secure your LearnyFy account. This link expires in 24 hours.",
            action_label="Verify email",
            action_url=verify_link,
        )

    return raw_token


def verify_email(db: Session, raw_token: str) -> bool:
    token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
    verification = db.query(EmailVerificationToken).filter(
        EmailVerificationToken.token_hash == token_hash,
        EmailVerificationToken.expires_at > datetime.utcnow(),
    ).first()
    if not verification:
        raise AppException(
            message="Verification link is invalid or has expired.",
            status_code=400,
        )

    user = db.query(User).filter(User.id == verification.user_id).first()
    if not user:
        raise AppException(message="Account not found.", status_code=404)
    user.is_email_verified = True
    db.query(EmailVerificationToken).filter(
        EmailVerificationToken.user_id == user.id
    ).delete()
    db.commit()
    return _send_email_verified_confirmation(user.email, user.full_name)


def _send_verification_otp(email: str, otp: str) -> None:
    support_email = CONTACT_RECIPIENT or "learnyfy.official@gmail.com"
    send_branded_email(
        recipient=email,
        subject="LearnyFy | Verify your email address",
        heading="Verify your email address",
        body=(
            "Use the one-time password below to complete your LearnyFy signup. "
            "This code expires in 10 minutes. For your security, never share it with anyone."
        ),
        reply_to=support_email,
        footer_note=(
            "If you did not request this code, you can safely ignore this email. "
            f"For help, contact {support_email}."
        ),
        otp_code=otp,
    )


def send_signup_otp(db: Session, email: str) -> None:
    normalized_email = email.lower()
    pending = db.query(PendingSignup).filter(
        PendingSignup.email == normalized_email
    ).first()
    if pending:
        otp = f"{randbelow(900000) + 100000}"
        pending.otp_hash = hashlib.sha256(otp.encode()).hexdigest()
        pending.expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)
        pending.attempts = 0
        db.commit()
        _send_verification_otp(normalized_email, otp)
        return

    user = db.query(User).filter(func.lower(User.email) == normalized_email).first()
    if not user:
        raise AppException(message="Account not found. Please sign up first.", status_code=404)
    if user.is_email_verified:
        raise AppException(message="This email is already verified.", status_code=400)

    db.query(EmailOtp).filter(EmailOtp.user_id == user.id).delete()
    otp = f"{randbelow(900000) + 100000}"
    db.add(EmailOtp(
        user_id=user.id,
        otp_hash=hashlib.sha256(otp.encode()).hexdigest(),
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=10),
        attempts=0,
    ))
    db.commit()
    _send_verification_otp(user.email, otp)


def verify_signup_otp(db: Session, email: str, otp: str) -> bool | None:
    normalized_email = email.lower()
    pending = db.query(PendingSignup).filter(
        PendingSignup.email == normalized_email,
        PendingSignup.expires_at > datetime.now(timezone.utc),
    ).first()
    otp_hash = hashlib.sha256(otp.encode()).hexdigest()
    if pending:
        if pending.attempts >= 5:
            db.delete(pending)
            db.commit()
            raise AppException(
                message="Too many incorrect attempts. Sign up again to request a new OTP.",
                status_code=429,
            )
        if pending.otp_hash != otp_hash:
            pending.attempts += 1
            db.commit()
            raise AppException(message="Incorrect OTP.", status_code=400)

        user = User(
            full_name=pending.full_name,
            email=pending.email,
            role="student",
            password=pending.password,
            is_email_verified=True,
        )
        db.add(user)
        db.delete(pending)
        notify_admins(
            db,
            "New student account",
            f"{user.full_name} completed signup and email verification.",
            "success",
        )
        db.commit()
        return _send_email_verified_confirmation(user.email, user.full_name)

    user = db.query(User).filter(func.lower(User.email) == normalized_email).first()
    if not user:
        raise AppException(
            message="Signup request not found or OTP has expired. Please sign up again.",
            status_code=404,
        )
    if user.is_email_verified:
        return None

    verification = db.query(EmailOtp).filter(
        EmailOtp.user_id == user.id,
        EmailOtp.expires_at > datetime.now(timezone.utc),
    ).order_by(EmailOtp.id.desc()).first()
    if not verification:
        raise AppException(
            message="OTP is invalid or has expired. Request a new OTP.",
            status_code=400,
        )

    if verification.attempts >= 5:
        db.delete(verification)
        db.commit()
        raise AppException(
            message="Too many incorrect attempts. Request a new OTP.",
            status_code=429,
        )

    if verification.otp_hash != otp_hash:
        verification.attempts += 1
        db.commit()
        raise AppException(
            message="Incorrect OTP.",
            status_code=400,
        )

    user.is_email_verified = True
    db.delete(verification)
    db.commit()
    return _send_email_verified_confirmation(user.email, user.full_name)