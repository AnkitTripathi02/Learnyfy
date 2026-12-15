from secrets import token_urlsafe, randbelow
from datetime import datetime, timedelta, timezone
import hashlib
import smtplib
from email.message import EmailMessage

import requests
from sqlalchemy import func
from sqlalchemy.orm import Session
from config import GOOGLE_CLIENT_ID
from utils.exceptions import AppException

from models.user_model import User
from schemas.auth_schema import UserSignup
from utils.hash import hash_password, verify_password
from utils.jwt import create_access_token
from models.password_reset_model import PasswordResetToken
from models.email_verification_model import EmailVerificationToken
from models.email_otp_model import EmailOtp
from models.pending_signup_model import PendingSignup
from config import SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM, FRONTEND_RESET_URL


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

    # ==============================
    # LOGIN RESPONSE
    # ==============================
    return {
        "access_token": access_token,
        "token_type": "bearer",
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


def google_login_user(db: Session, access_token: str):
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
            full_name=(identity.get("name") or normalized_email.split("@")[0])[:100],
            email=normalized_email,
            role="student",
            password=hash_password(token_urlsafe(32)),
            profile_image=identity.get("picture"),
            is_email_verified=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    elif not user.is_email_verified:
        user.is_email_verified = True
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


def request_password_reset(db: Session, email: str) -> str | None:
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
        reset_link = f"{FRONTEND_RESET_URL}?token={raw_token}"
        message = EmailMessage()
        message["Subject"] = "Reset your Learnyfy password"
        message["From"] = SMTP_FROM or SMTP_USER
        message["To"] = user.email
        message.set_content(
            f"Use this link to reset your Learnyfy password:\n\n{reset_link}\n\n"
            "The link expires in 30 minutes."
        )
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
            server.starttls()
            server.login(SMTP_USER, SMTP_PASSWORD)
            server.send_message(message)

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
        message = EmailMessage()
        message["Subject"] = "Verify your Learnyfy email"
        message["From"] = SMTP_FROM or SMTP_USER
        message["To"] = user.email
        message.set_content(f"Verify your Learnyfy email:\n\n{verify_link}\n\nThe link expires in 24 hours.")
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
            server.starttls()
            server.login(SMTP_USER, SMTP_PASSWORD)
            server.send_message(message)

    return raw_token


def verify_email(db: Session, raw_token: str) -> None:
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


def _send_verification_otp(email: str, otp: str) -> None:
    if not (SMTP_HOST and SMTP_USER and SMTP_PASSWORD):
        raise AppException(
            message="SMTP is not configured. Contact the administrator.",
            status_code=503,
        )

    message = EmailMessage()
    message["Subject"] = "Your Learnyfy email verification OTP"
    message["From"] = SMTP_FROM or SMTP_USER
    message["To"] = email
    message.set_content(
        f"Your Learnyfy verification OTP is {otp}.\n\n"
        "This OTP expires in 10 minutes and should not be shared."
    )
    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=15) as server:
            server.starttls()
            server.login(SMTP_USER, SMTP_PASSWORD)
            server.send_message(message)
    except (smtplib.SMTPException, OSError):
        raise AppException(
            message="Verification email could not be sent. Please try again.",
            status_code=503,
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


def verify_signup_otp(db: Session, email: str, otp: str) -> None:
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
        db.commit()
        return

    user = db.query(User).filter(func.lower(User.email) == normalized_email).first()
    if not user:
        raise AppException(
            message="Signup request not found or OTP has expired. Please sign up again.",
            status_code=404,
        )
    if user.is_email_verified:
        return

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