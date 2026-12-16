import razorpay
from decimal import Decimal
import requests
from razorpay.errors import BadRequestError, GatewayError, ServerError

from config import RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET


class PaymentGatewayError(Exception):
    pass


def _get_client():
    if not RAZORPAY_KEY_ID or not RAZORPAY_KEY_SECRET:
        raise RuntimeError(
            "Razorpay is not configured. Set RAZORPAY_KEY_ID and "
            "RAZORPAY_KEY_SECRET in the backend environment."
        )

    return razorpay.Client(
        auth=(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET)
    )


def create_razorpay_order(
    amount: float,
    receipt: str,
):
    amount_in_paise = int(amount * 100)

    order = _get_client().order.create({
        "amount": amount_in_paise,
        "currency": "INR",
        "receipt": receipt,
        "payment_capture": 1
    })

    return order


def verify_razorpay_payment(
    razorpay_order_id: str,
    razorpay_payment_id: str,
    razorpay_signature: str,
):
    _get_client().utility.verify_payment_signature({
        "razorpay_order_id": razorpay_order_id,
        "razorpay_payment_id": razorpay_payment_id,
        "razorpay_signature": razorpay_signature,
    })

    return True


def create_razorpay_refund(
    payment_id: str,
    amount: Decimal,
    refund_request_id: int,
):
    amount_in_paise = int((amount * Decimal("100")).quantize(Decimal("1")))
    try:
        return _get_client().payment.refund(
            payment_id,
            {
                "amount": amount_in_paise,
                "notes": {
                    "learnyfy_refund_request_id": str(refund_request_id),
                },
            },
        )
    except (
        BadRequestError,
        GatewayError,
        ServerError,
        requests.RequestException,
        RuntimeError,
    ) as error:
        raise PaymentGatewayError("The payment gateway could not process the refund.") from error


def fetch_razorpay_refund(refund_id: str):
    try:
        return _get_client().refund.fetch(refund_id)
    except (
        BadRequestError,
        GatewayError,
        ServerError,
        requests.RequestException,
        RuntimeError,
    ) as error:
        raise PaymentGatewayError("The payment gateway refund status is unavailable.") from error