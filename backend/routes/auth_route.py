from fastapi import APIRouter, Depends, Request, Response, status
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
    refresh_login_session,
    revoke_refresh_session,
)
from utils.response import success_response
from utils.exceptions import AppException
from config import SMTP_HOST

router = APIRouter()
REFRESH_COOKIE_NAME = "learnyfy_refresh"
REFRESH_COOKIE_PATH = "/api/auth"
REFRESH_COOKIE_MAX_AGE = 30 * 24 * 60 * 60


def _set_refresh_cookie(response: Response, request: Request, token: str) -> None:
    secure = request.url.scheme == "https"
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=token,
        max_age=REFRESH_COOKIE_MAX_AGE,
        httponly=True,
        secure=secure,
        samesite="none" if secure else "lax",
        path=REFRESH_COOKIE_PATH,
    )


def _clear_refresh_cookie(response: Response, request: Request) -> None:
    secure = request.url.scheme == "https"
    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        httponly=True,
        secure=secure,
        path=REFRESH_COOKIE_PATH,
        samesite="none" if secure else "lax",
    )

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
    request: Request,
    db: Session = Depends(get_db),
):
    result = login_user(
        db,
        user.email,
        user.password,
        user.remember_me,
    )
    refresh_token = result.pop("refresh_token")
    login_response = success_response(
        message="Login successful.",
        data=result,
    )
    revoke_refresh_session(db, request.cookies.get(REFRESH_COOKIE_NAME))
    if refresh_token:
        _set_refresh_cookie(login_response, request, refresh_token)
    else:
        _clear_refresh_cookie(login_response, request)
    return login_response


@router.post("/google")
def google_login(
    request: GoogleLoginRequest,
    http_request: Request,
    db: Session = Depends(get_db),
):
    result = google_login_user(db, request.access_token, request.remember_me)
    refresh_token = result.pop("refresh_token")
    login_response = success_response(
        message="Google login successful.",
        data=result,
    )
    revoke_refresh_session(db, http_request.cookies.get(REFRESH_COOKIE_NAME))
    if refresh_token:
        _set_refresh_cookie(login_response, http_request, refresh_token)
    else:
        _clear_refresh_cookie(login_response, http_request)
    return login_response


@router.post("/refresh")
def refresh_login(
    request: Request,
    db: Session = Depends(get_db),
):
    token = request.cookies.get(REFRESH_COOKIE_NAME)
    if not token:
        raise AppException(message="No saved login was found. Please sign in again.", status_code=401)
    result = refresh_login_session(db, token)
    refresh_response = success_response(message="Session refreshed.", data={
        "access_token": result["access_token"],
    })
    _set_refresh_cookie(refresh_response, request, result["refresh_token"])
    return refresh_response


@router.post("/logout")
def logout(
    request: Request,
    db: Session = Depends(get_db),
):
    revoke_refresh_session(db, request.cookies.get(REFRESH_COOKIE_NAME))
    logout_response = success_response(message="Logged out successfully.")
    _clear_refresh_cookie(logout_response, request)
    return logout_response


@router.post("/forgot-password")
def forgot_password(
    request: ForgotPasswordRequest,
    http_request: Request,
    db: Session = Depends(get_db),
):
    raw_token = request_password_reset(
        db,
        request.email,
        http_request.headers.get("origin"),
    )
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