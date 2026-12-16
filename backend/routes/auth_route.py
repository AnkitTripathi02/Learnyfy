from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from database import get_db
from schemas.auth_schema import (
    UserSignup,
    UserLogin,
    GoogleLoginRequest,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    VerifyEmailRequest,
    VerifyOtpRequest,
)
from services.auth_service import (
    signup_user,
    login_user,
    google_login_user,
    request_password_reset,
    reset_password,
    request_email_verification,
    verify_email,
    send_signup_otp,
    verify_signup_otp,
)
from utils.response import success_response
from config import SMTP_HOST

router = APIRouter()

@router.post("/signup")
def signup(
    user: UserSignup,
    db: Session = Depends(get_db),
):
    pending_signup = signup_user(db, user)

    return success_response(
        message="Verification OTP sent. Complete email verification to create your account.",
        status_code=status.HTTP_201_CREATED,
        data={
            "email": pending_signup["email"],
            "otp_sent": pending_signup["otp_sent"],
            "account_created": False,
        },
    )


@router.post("/login")
def login(
    user: UserLogin,
    db: Session = Depends(get_db),
):
    result = login_user(
        db,
        user.email,
        user.password,
    )

    return success_response(
        message="Login successful.",
        data=result,
    )


@router.post("/google")
def google_login(
    request: GoogleLoginRequest,
    db: Session = Depends(get_db),
):
    result = google_login_user(db, request.access_token)

    return success_response(
        message="Google login successful.",
        data=result,
    )


@router.post("/forgot-password")
def forgot_password(request: ForgotPasswordRequest, db: Session = Depends(get_db)):
    raw_token = request_password_reset(db, request.email)
    data = None
    if raw_token:
        data = {"reset_token": raw_token} if not SMTP_HOST else None
    return success_response(
        message="If an account exists for this email, password reset instructions have been sent.",
        data=data,
    )


@router.post("/reset-password")
def reset_password_endpoint(request: ResetPasswordRequest, db: Session = Depends(get_db)):
    reset_password(db, request.token, request.password)
    return success_response(message="Password reset successfully.")


@router.post("/request-email-verification")
def request_email_verification_endpoint(
    request: ForgotPasswordRequest,
    db: Session = Depends(get_db),
):
    raw_token = request_email_verification(db, request.email)
    data = None if SMTP_HOST else ({"verification_token": raw_token} if raw_token else None)
    return success_response(
        message="If verification is required, instructions have been sent.",
        data=data,
    )


@router.post("/verify-email")
def verify_email_endpoint(
    request: VerifyEmailRequest,
    db: Session = Depends(get_db),
):
    confirmation_email_sent = verify_email(db, request.token)
    message = (
        "Email verified successfully."
        if confirmation_email_sent
        else "Email verified successfully, but the confirmation email could not be sent."
    )
    return success_response(
        message=message,
        data={"confirmation_email_sent": confirmation_email_sent},
    )


@router.post("/send-signup-otp")
def send_signup_otp_endpoint(
    request: ForgotPasswordRequest,
    db: Session = Depends(get_db),
):
    send_signup_otp(db, request.email)
    return success_response(message="A 6-digit OTP has been sent to your email.")


@router.post("/verify-signup-otp")
def verify_signup_otp_endpoint(
    request: VerifyOtpRequest,
    db: Session = Depends(get_db),
):
    confirmation_email_sent = verify_signup_otp(db, request.email, request.otp)
    message = (
        "Email verified successfully."
        if confirmation_email_sent is not False
        else "Email verified successfully, but the confirmation email could not be sent."
    )
    return success_response(
        message=message,
        data={"confirmation_email_sent": confirmation_email_sent},
    )