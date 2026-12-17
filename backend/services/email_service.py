from email.message import EmailMessage
from html import escape
from pathlib import Path
import smtplib

from config import (
    CONTACT_RECIPIENT,
    SMTP_FROM,
    SMTP_HOST,
    SMTP_PASSWORD,
    SMTP_PORT,
    SMTP_USER,
)
from utils.exceptions import AppException


def send_branded_email(
    recipient: str,
    subject: str,
    heading: str,
    body: str,
    action_label: str | None = None,
    action_url: str | None = None,
    reply_to: str | None = None,
    footer_note: str = "If you did not request this, you can safely ignore this email.",
    otp_code: str | None = None,
) -> None:
    if not (SMTP_HOST and SMTP_USER and SMTP_PASSWORD):
        raise AppException(
            message="Email service is not configured. Please contact support.",
            status_code=503,
        )

    text_body = f"{heading}\n\n{body}"
    if otp_code:
        text_body += f"\n\nYour one-time password: {otp_code}"
    if action_label and action_url:
        text_body += f"\n\n{action_label}: {action_url}"
    support_email = CONTACT_RECIPIENT or "learnyfy.official@gmail.com"
    text_body += f"\n\nNeed help? Contact LearnyFy Support: {support_email}"

    action_html = ""
    if action_label and action_url:
        action_html = (
            '<p style="margin:28px 0">'
            f'<a href="{escape(action_url, quote=True)}" '
            'style="display:inline-block;background:#5942b8;color:#fff;'
            'padding:13px 22px;border-radius:8px;text-decoration:none;'
            f'font-weight:600">{escape(action_label)}</a></p>'
        )

    otp_html = ""
    if otp_code:
        otp_html = (
            '<div style="margin:28px 0;padding:18px 20px;border:1px solid #e8e1f4;'
            'border-radius:12px;background:#f8f6fc;text-align:center">'
            '<span style="display:block;margin-bottom:8px;color:#777386;font-size:12px;'
            'font-weight:600;letter-spacing:1.5px;text-transform:uppercase">Your verification code</span>'
            f'<strong style="color:#5942b8;font-size:32px;letter-spacing:10px">{escape(otp_code)}</strong>'
            '</div>'
        )
    support_html = (
        f'<a href="mailto:{escape(support_email, quote=True)}" '
        'style="color:#5942b8;text-decoration:none">'
        f'{escape(support_email)}</a>'
    )

    html_body = f"""<!doctype html>
<html>
  <body style="margin:0;background:#f4f3f8;font-family:Arial,sans-serif;color:#252238">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 12px">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fff;border:1px solid #e8e5ef;border-radius:16px;overflow:hidden">
          <tr><td style="background:#171329;padding:20px 30px">
            <table role="presentation" cellspacing="0" cellpadding="0">
              <tr>
                <td width="44" height="44" align="center" style="padding-right:12px">
                  <img src="cid:learnyfy-logo" width="44" height="44" alt="LearnyFy" style="display:block;object-fit:contain">
                </td>
                <td style="color:#fff;font-size:20px;font-weight:700">LearnyFy</td>
              </tr>
            </table>
          </td></tr>
          <tr><td style="padding:32px 30px">
            <h1 style="margin:0 0 18px;font-size:23px;color:#252238">{escape(heading)}</h1>
            <p style="margin:0;color:#514d61;font-size:15px;line-height:1.75">{escape(body).replace(chr(10), "<br>")}</p>
            {otp_html}
            {action_html}
            <p style="margin:26px 0 0;color:#777386;font-size:13px;line-height:1.6">{escape(footer_note)}</p>
          </td></tr>
          <tr><td style="border-top:1px solid #eeeaf4;padding:18px 30px;color:#777386;font-size:12px;line-height:1.7">
            Need help? Contact LearnyFy Support at {support_html}.<br>
            Learn something new, every day.
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>"""

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = SMTP_FROM or SMTP_USER
    message["To"] = recipient
    if reply_to:
        message["Reply-To"] = reply_to
    message.set_content(text_body)
    message.add_alternative(html_body, subtype="html")
    html_part = message.get_payload()[-1]
    logo_path = (
        Path(__file__).resolve().parents[2]
        / "frontend"
        / "src"
        / "images"
        / "logo.png"
    )
    try:
        logo_data = logo_path.read_bytes()
    except OSError as exc:
        raise AppException(
            message="Email branding is unavailable. Please contact support.",
            status_code=503,
        ) from exc

    html_part.add_related(
        logo_data,
        maintype="image",
        subtype="png",
        cid="<learnyfy-logo>",
        disposition="inline",
        filename="learnyfy-logo.png",
    )

    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=15) as server:
            server.starttls()
            server.login(SMTP_USER, SMTP_PASSWORD)
            server.send_message(message)
    except (smtplib.SMTPException, OSError) as exc:
        raise AppException(
            message="Email could not be sent. Please try again later.",
            status_code=503,
        ) from exc


def send_email_verified_confirmation(recipient: str, full_name: str) -> None:
    support_email = CONTACT_RECIPIENT or "learnyfy.official@gmail.com"
    name = full_name.strip()
    send_branded_email(
        recipient=recipient,
        subject="LearnyFy | Your email is verified!",
        heading=f"You're all set, {name}!" if name else "You're all set!",
        body=(
            "Your email has been verified and your LearnyFy account is now active.\n\n"
            "We're so happy to have you with us. Wishing you a fun and successful "
            "learning journey!"
        ),
        reply_to=support_email,
        footer_note=(
            "If you did not complete this signup, please contact LearnyFy Support."
        ),
    )
