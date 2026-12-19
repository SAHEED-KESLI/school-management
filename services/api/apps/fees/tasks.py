"""Celery tasks for fees: send_receipt_email."""
import logging

from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail

from .models import Payment
from .services import ensure_receipt

logger = logging.getLogger(__name__)


@shared_task(name="fees.send_receipt_email")
def send_receipt_email(payment_id: int) -> dict:
    """Email the verified payment receipt to the parent (generates PDF if needed)."""
    payment = (
        Payment.objects.select_related(
            "invoice__student__parent__user",
            "invoice__student__school_class",
            "invoice__fee_item",
        )
        .filter(pk=payment_id)
        .first()
    )
    if payment is None:
        logger.warning("send_receipt_email: payment %s not found", payment_id)
        return {"error": "Payment not found.", "payment_id": payment_id}
    if payment.status != Payment.STATUS_PAID:
        return {"skipped": True, "payment_id": payment_id, "reason": "Payment is not paid."}

    receipt_url = ensure_receipt(payment)
    invoice = payment.invoice
    student = invoice.student
    parent_user = student.parent.user if student.parent_id and student.parent else None
    emailed_to = None
    if parent_user and parent_user.email:
        emailed_to = parent_user.email
        try:
            send_mail(
                subject=f"Lighthouse Schools - Payment Receipt ({payment.reference})",
                message=(
                    f"Dear {parent_user.first_name},\n\n"
                    f"We confirm receipt of NGN {float(payment.amount):,.2f} for "
                    f"{student.full_name} ({invoice.fee_item.name}, {invoice.term}).\n"
                    f"Reference: {payment.reference}\n"
                    f"Receipt: {receipt_url}\n\n"
                    "Thank you,\nLighthouse Schools Bursary"
                ),
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[parent_user.email],
                fail_silently=True,
            )
        except Exception:  # pragma: no cover
            logger.exception("send_receipt_email: failed sending mail for payment %s", payment_id)

    return {
        "payment_id": payment.id,
        "reference": payment.reference,
        "receipt_url": receipt_url,
        "emailed_to": emailed_to,
    }
