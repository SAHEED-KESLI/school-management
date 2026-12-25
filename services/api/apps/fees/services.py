"""Write services for fees: fee items, invoice batches and Paystack payments.

Security rules:
- payments.reference is UNIQUE.
- A payment is NEVER marked paid before the Paystack webhook signature is verified.
- Receipt PDFs are stored as files under MEDIA_ROOT; only the URL is saved in DB.
"""
import logging
import re
import uuid
from datetime import timedelta
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError

from apps.grades.utils import normalize_term_session
from apps.notifications.models import Notification
from apps.students.models import Student
from apps.users.models import Parent

from .models import FeeItem, Invoice, Payment
from . import paystack

logger = logging.getLogger(__name__)


def _safe(value: str) -> str:
    return re.sub(r"[^A-Za-z0-9_-]+", "_", value.strip()) or "receipt"


# ---------------------------------------------------------------------------
# Fee items
# ---------------------------------------------------------------------------
@transaction.atomic
def create_fee_item(data: dict) -> FeeItem:
    from apps.classes.models import SchoolClass

    school_class = SchoolClass.objects.filter(pk=data["class_id"]).first()
    if school_class is None:
        raise ValidationError({"class_id": ["Class not found."]})
    return FeeItem.objects.create(
        name=data["name"].strip(),
        amount=data["amount"],
        term=data["term"].strip(),
        session=(data.get("session") or "2025/2026").strip(),
        school_class=school_class,
    )


# ---------------------------------------------------------------------------
# Invoice batch generation
# ---------------------------------------------------------------------------
@transaction.atomic
def generate_term_invoices(actor, data: dict) -> dict:
    """Generate invoices for every active student in a class for the term's fee items."""
    if actor.role != "admin":
        raise PermissionDenied("Only admins can generate invoices.")
    from apps.classes.models import SchoolClass

    term, session = normalize_term_session(data.get("term"), data.get("session"))
    if not term:
        raise ValidationError({"term": ["This field is required."]})

    school_class = SchoolClass.objects.filter(pk=data["class_id"]).first()
    if school_class is None:
        raise ValidationError({"class_id": ["Class not found."]})

    fee_items = FeeItem.objects.filter(school_class=school_class, term__iexact=term)
    if session:
        fee_items = fee_items.filter(session__iexact=session)
    fee_items = list(fee_items.order_by("id"))
    if not fee_items:
        raise ValidationError(
            {"fee_items": [f"No fee items configured for {school_class.name} {term}."]}
        )

    students = list(
        Student.objects.filter(school_class=school_class, status="active").order_by("id")
    )
    if not students:
        raise ValidationError(
            {"students": [f"No active students in {school_class.name}."]}
        )

    due_date = data.get("due_date") or (timezone.localdate() + timedelta(days=30))
    created_invoices: list[Invoice] = []
    skipped = 0

    for student in students:
        for fee_item in fee_items:
            invoice, was_created = Invoice.objects.get_or_create(
                student=student,
                term=term,
                fee_item=fee_item,
                defaults={
                    "session": fee_item.session or session,
                    "total": fee_item.amount,
                    "amount_paid": Decimal("0.00"),
                    "status": Invoice.STATUS_PENDING,
                    "due_date": due_date,
                },
            )
            if was_created:
                created_invoices.append(invoice)
            else:
                skipped += 1

    return {
        "created_count": len(created_invoices),
        "skipped_count": skipped,
        "class_id": school_class.id,
        "class_name": school_class.name,
        "term": term,
        "session": session,
        "due_date": due_date.isoformat(),
        "invoices": created_invoices,
    }


# ---------------------------------------------------------------------------
# Payment reminder
# ---------------------------------------------------------------------------
@transaction.atomic
def send_payment_reminder(actor, invoice: Invoice) -> dict:
    """Admin nudge: notify the student's parent about an outstanding invoice."""
    if actor.role != "admin":
        raise PermissionDenied("Only admins can send payment reminders.")
    student = invoice.student
    parent_user = (
        student.parent.user if student.parent_id and student.parent else None
    )
    if parent_user is not None:
        Notification.objects.create(
            user=parent_user,
            title="Fee payment reminder",
            body=(
                f"Reminder: {invoice.term} fee of NGN {float(invoice.balance):,.2f} "
                f"for {student.full_name} is due on {invoice.due_date:%d %b %Y}. "
                f"Please make payment via the parent portal."
            ),
            type=Notification.TYPE_PAYMENT,
            is_read=False,
        )
    return {
        "sent": True,
        "invoice_id": invoice.id,
        "notified": parent_user is not None,
    }


# ---------------------------------------------------------------------------
# Paystack payment initialization
# ---------------------------------------------------------------------------
def _generate_unique_reference() -> str:
    while True:
        reference = f"LHS-{uuid.uuid4().hex[:14].upper()}"
        if not Payment.objects.filter(reference=reference).exists():
            return reference


def initialize_payment(user, data: dict) -> dict:
    """Parent initiates a Paystack payment for an invoice (status stays pending)."""
    parent = Parent.objects.select_related("user").filter(user=user).first()
    if parent is None:
        raise PermissionDenied("Parent profile not found for this account.")

    invoice = (
        Invoice.objects.select_related("student__parent", "fee_item")
        .filter(pk=data["invoice_id"])
        .first()
    )
    if invoice is None:
        raise ValidationError({"invoice_id": ["Invoice not found."]})
    if invoice.student.parent_id != parent.id:
        raise PermissionDenied("You can only pay invoices for your own children.")

    outstanding = invoice.balance
    if outstanding <= 0:
        raise ValidationError({"invoice_id": ["This invoice has already been paid in full."]})

    requested_amount = data.get("amount")
    if requested_amount is not None:
        amount = Decimal(requested_amount)
        if amount <= 0 or amount > outstanding:
            raise ValidationError(
                {"amount": [f"Amount must be greater than 0 and at most {outstanding}."]}
            )
    else:
        amount = outstanding

    reference = _generate_unique_reference()
    payment = Payment.objects.create(
        invoice=invoice,
        reference=reference,
        amount=amount,
        channel="paystack",
        status=Payment.STATUS_PENDING,
    )

    try:
        result = paystack.initialize_transaction(
            email=user.email,
            amount_kobo=int((amount * Decimal("100")).quantize(Decimal("1"))),
            reference=reference,
            callback_url=settings.PAYSTACK_CALLBACK_URL,
            metadata={
                "invoice_id": invoice.id,
                "payment_id": payment.id,
                "student_id": invoice.student_id,
            },
        )
    except Exception:
        payment.status = Payment.STATUS_FAILED
        payment.save(update_fields=["status"])
        raise

    return {
        "payment": payment,
        "invoice": invoice,
        "reference": result.get("reference") or reference,
        "authorization_url": result.get("authorization_url"),
        "access_code": result.get("access_code"),
        "amount": amount,
    }


# ---------------------------------------------------------------------------
# Receipt PDF (file on disk, URL in DB)
# ---------------------------------------------------------------------------
def generate_receipt_pdf(payment: Payment, invoice: Invoice | None = None) -> str:
    """Render a receipt PDF for a paid payment and return its media URL."""
    invoice = invoice or Invoice.objects.select_related(
        "student__school_class", "student__parent__user", "fee_item"
    ).get(pk=payment.invoice_id)
    student = invoice.student
    paid_at = payment.paid_at or timezone.now()

    folder = Path(settings.MEDIA_ROOT) / "receipts"
    folder.mkdir(parents=True, exist_ok=True)
    filename = f"receipt_{_safe(payment.reference)}.pdf"
    file_path = folder / filename

    pdf = canvas.Canvas(str(file_path), pagesize=A4)
    _width, height = A4
    pdf.setTitle(f"Payment Receipt - {payment.reference}")
    pdf.setFont("Helvetica-Bold", 16)
    pdf.drawString(48, height - 64, "LIGHTHOUSE SCHOOLS")
    pdf.setFont("Helvetica", 10)
    pdf.drawString(48, height - 80, "Official Payment Receipt")

    rows = [
        ("Receipt No.", payment.reference),
        ("Date", paid_at.strftime("%d %b %Y %H:%M")),
        ("Student", student.full_name),
        ("Admission No.", student.admission_no),
        ("Class", student.school_class.name if student.school_class else "-"),
        ("Fee Item", invoice.fee_item.name),
        ("Term", f"{invoice.session} {invoice.term}".strip()),
        ("Amount Paid", f"NGN {float(payment.amount):,.2f}"),
        ("Channel", payment.channel.title()),
        ("Invoice Status", invoice.status.title()),
        ("Outstanding Balance", f"NGN {float(invoice.balance):,.2f}"),
        ("Status", "VERIFIED / PAID"),
    ]
    y = height - 122
    for label, value in rows:
        pdf.setFont("Helvetica-Bold", 10)
        pdf.drawString(48, y, f"{label}:")
        pdf.setFont("Helvetica", 10)
        pdf.drawString(200, y, str(value))
        y -= 20

    pdf.setFont("Helvetica-Oblique", 9)
    pdf.drawString(48, y - 16, "This receipt is issued after Paystack webhook verification.")
    pdf.showPage()
    pdf.save()

    return f"{settings.MEDIA_URL}receipts/{filename}"


def ensure_receipt(payment: Payment) -> str:
    if payment.status != Payment.STATUS_PAID:
        raise ValidationError({"payment": ["Receipt is only available for paid payments."]})
    file_path = Path(settings.MEDIA_ROOT) / "receipts" / f"receipt_{_safe(payment.reference)}.pdf"
    if payment.receipt_url and file_path.exists():
        return payment.receipt_url
    url = generate_receipt_pdf(payment)
    payment.receipt_url = url
    payment.save(update_fields=["receipt_url"])
    return url


# ---------------------------------------------------------------------------
# Paystack webhook -> mark paid + receipt + notification + Celery email
# ---------------------------------------------------------------------------
def _mark_failed(payment: Payment) -> None:
    if payment.status != Payment.STATUS_PAID:
        payment.status = Payment.STATUS_FAILED
        payment.save(update_fields=["status"])


def process_paystack_webhook(payload: dict) -> dict:
    """Process a signature-verified Paystack webhook payload.

    ONLY here (after verification) is a payment marked paid. Idempotent.
    """
    event = payload.get("event")
    if event != "charge.success":
        return {"status": "ignored", "event": event}

    data = payload.get("data") or {}
    reference = data.get("reference")
    if not reference:
        raise ValidationError({"reference": ["Missing payment reference."]})

    payment = (
        Payment.objects.select_related(
            "invoice__student__parent__user",
            "invoice__student__school_class",
            "invoice__fee_item",
        )
        .filter(reference=reference)
        .first()
    )
    if payment is None:
        raise NotFound("Payment reference not found.")

    if payment.status == Payment.STATUS_PAID:
        return {
            "status": "already_paid",
            "reference": reference,
            "payment_id": payment.id,
            "invoice_id": payment.invoice_id,
        }

    expected_kobo = int((payment.amount * Decimal("100")).quantize(Decimal("1")))

    # Verify the reference with Paystack when a real key is configured.
    verification = paystack.verify_transaction(reference)
    if verification is not None:
        if verification.get("status") != "success" or verification.get("reference") != reference:
            _mark_failed(payment)
            raise ValidationError({"reference": ["Paystack verification failed for this payment."]})
        verified_amount = verification.get("amount")
        if verified_amount is not None and int(verified_amount) != expected_kobo:
            _mark_failed(payment)
            raise ValidationError({"amount": ["Verified amount does not match the payment amount."]})
    else:
        # Dev fallback: signed webhook + payload checks are the source of truth.
        if data.get("status") not in (None, "success"):
            _mark_failed(payment)
            raise ValidationError({"status": ["Payment was not successful."]})
        amount_kobo = data.get("amount")
        if amount_kobo is not None and int(amount_kobo) != expected_kobo:
            _mark_failed(payment)
            raise ValidationError({"amount": ["Webhook amount does not match the payment amount."]})

    with transaction.atomic():
        locked_payment = (
            Payment.objects.select_for_update(of=("self",))
            .select_related(
                "invoice__student__parent__user",
                "invoice__student__school_class",
                "invoice__fee_item",
            )
            .get(pk=payment.pk)
        )
        if locked_payment.status == Payment.STATUS_PAID:
            return {
                "status": "already_paid",
                "reference": reference,
                "payment_id": locked_payment.id,
                "invoice_id": locked_payment.invoice_id,
            }

        invoice = Invoice.objects.select_for_update().get(pk=locked_payment.invoice_id)
        now = timezone.now()

        locked_payment.status = Payment.STATUS_PAID
        locked_payment.paid_at = now
        locked_payment.receipt_url = generate_receipt_pdf(locked_payment, invoice=invoice)
        locked_payment.save(update_fields=["status", "paid_at", "receipt_url"])

        invoice.amount_paid = min(invoice.total, invoice.amount_paid + locked_payment.amount)
        if invoice.amount_paid >= invoice.total:
            invoice.status = Invoice.STATUS_PAID
        elif invoice.amount_paid > 0:
            invoice.status = Invoice.STATUS_PARTIAL
        invoice.save(update_fields=["amount_paid", "status", "updated_at"])

        student = locked_payment.invoice.student
        parent_user = (
            student.parent.user if student.parent_id and student.parent else None
        )
        if parent_user is not None:
            Notification.objects.create(
                user=parent_user,
                title="Payment confirmed",
                body=(
                    f"Payment of NGN {float(locked_payment.amount):,.2f} for "
                    f"{student.full_name} was confirmed. Reference: {locked_payment.reference}."
                ),
                type=Notification.TYPE_PAYMENT,
                is_read=False,
            )

    # Trigger Celery task for receipt email (never block/fail the webhook if broker is down).
    try:
        from .tasks import send_receipt_email

        send_receipt_email.delay(locked_payment.id)
    except Exception:  # pragma: no cover - broker connectivity
        logger.exception("Could not queue receipt email for payment %s", locked_payment.id)

    return {
        "status": "paid",
        "reference": reference,
        "payment_id": locked_payment.id,
        "invoice_id": invoice.id,
        "invoice_status": invoice.status,
        "amount_paid": invoice.amount_paid,
        "receipt_url": locked_payment.receipt_url,
    }
