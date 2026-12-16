from collections import deque
from time import monotonic

from fastapi import APIRouter, HTTPException, Request, status

from config import CONTACT_RECIPIENT
from schemas.contact_schema import ContactMessage
from services.email_service import send_branded_email
from utils.response import success_response

router = APIRouter()

_RATE_LIMIT_WINDOW_SECONDS = 600
_MAX_MESSAGES_PER_WINDOW = 3
_submissions: dict[str, deque[float]] = {}


@router.post("")
def submit_contact_message(data: ContactMessage, request: Request):
    if data.website:
        return success_response(message="Your message has been received.")

    client_ip = request.client.host if request.client else "unknown"
    now = monotonic()
    recent_submissions = _submissions.setdefault(client_ip, deque())
    while (
        recent_submissions
        and now - recent_submissions[0] >= _RATE_LIMIT_WINDOW_SECONDS
    ):
        recent_submissions.popleft()

    if len(recent_submissions) >= _MAX_MESSAGES_PER_WINDOW:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Please wait before sending another message.",
        )

    body = (
        f"From: {data.name}\n"
        f"Email: {data.email}\n\n"
        f"Subject: {data.subject}\n\n"
        f"Message:\n{data.message}"
    )
    send_branded_email(
        recipient=CONTACT_RECIPIENT,
        subject=f"LearnyFy | {data.subject}",
        heading="A new message from your website",
        body=body,
        reply_to=str(data.email),
        footer_note="Reply to this email to respond directly to the sender.",
    )
    recent_submissions.append(now)

    return success_response(
        message="Thanks for contacting LearnyFy. Your message has been sent.",
    )
