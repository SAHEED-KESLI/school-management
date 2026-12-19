"""Paystack client helpers: initialize, verify, webhook signature."""
import hashlib
import hmac

import requests
from django.conf import settings
from rest_framework.exceptions import APIException

from config.exceptions import PaymentGatewayError

PLACEHOLDER_MARKERS = ("xxxx", "change-me", "your-", "placeholder", "test_secret")


class WebhookSignatureError(APIException):
    status_code = 401
    default_detail = "Invalid Paystack signature."
    default_code = "invalid_webhook_signature"


def is_placeholder_key(key: str | None) -> bool:
    """True when no real Paystack key is configured (local/demo mode)."""
    if not key:
        return True
    lowered = key.lower()
    return any(marker in lowered for marker in PLACEHOLDER_MARKERS)


def dev_fallback_enabled() -> bool:
    return is_placeholder_key(settings.PAYSTACK_SECRET_KEY)


def initialize_transaction(
    *,
    email: str,
    amount_kobo: int,
    reference: str,
    callback_url: str | None = None,
    metadata: dict | None = None,
) -> dict:
    """Initialize a Paystack transaction. Returns authorization_url + access_code."""
    if dev_fallback_enabled():
        # Local/demo fallback when PAYSTACK_SECRET_KEY is a placeholder.
        return {
            "authorization_url": f"https://checkout.paystack.com/{reference}",
            "access_code": f"dev_{reference}",
            "reference": reference,
        }

    url = f"{settings.PAYSTACK_BASE_URL.rstrip('/')}/transaction/initialize"
    try:
        response = requests.post(
            url,
            json={
                "email": email,
                "amount": int(amount_kobo),
                "reference": reference,
                "callback_url": callback_url or settings.PAYSTACK_CALLBACK_URL,
                "metadata": metadata or {},
            },
            headers={
                "Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}",
                "Content-Type": "application/json",
            },
            timeout=15,
        )
        payload = response.json()
    except requests.RequestException as exc:
        raise PaymentGatewayError("Unable to reach Paystack. Please try again.") from exc
    except ValueError as exc:
        raise PaymentGatewayError("Invalid response from Paystack.") from exc

    if not response.ok or not payload.get("status"):
        raise PaymentGatewayError(
            payload.get("message") or "Paystack could not initialize the payment."
        )
    data = payload.get("data") or {}
    return {
        "authorization_url": data.get("authorization_url"),
        "access_code": data.get("access_code"),
        "reference": data.get("reference") or reference,
    }


def verify_transaction(reference: str) -> dict | None:
    """Verify a transaction with Paystack.

    Returns the verification data, or None when running with a placeholder key
    (in that case the signed webhook payload itself is the source of truth).
    """
    if dev_fallback_enabled():
        return None

    url = f"{settings.PAYSTACK_BASE_URL.rstrip('/')}/transaction/verify/{reference}"
    try:
        response = requests.get(
            url,
            headers={"Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}"},
            timeout=15,
        )
        payload = response.json()
    except requests.RequestException as exc:
        raise PaymentGatewayError("Unable to verify payment with Paystack.") from exc
    except ValueError as exc:
        raise PaymentGatewayError("Invalid verification response from Paystack.") from exc

    if not response.ok or not payload.get("status"):
        raise PaymentGatewayError(payload.get("message") or "Paystack verification failed.")
    return payload.get("data") or {}


def compute_signature(raw_body: bytes, secret: str | None = None) -> str:
    secret = settings.PAYSTACK_SECRET_KEY if secret is None else secret
    return hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha512).hexdigest()


def verify_signature(raw_body: bytes, signature: str | None) -> bool:
    """Verify the `x-paystack-signature` HMAC-SHA512 over the raw request body."""
    if not signature or not settings.PAYSTACK_SECRET_KEY:
        return False
    expected = compute_signature(raw_body)
    return hmac.compare_digest(expected, signature.strip())
