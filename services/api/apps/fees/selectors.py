"""Read selectors for fee items, invoices and payments (role-scoped)."""
from django.db.models import Q

from apps.grades.utils import normalize_term_session
from apps.users.models import Parent

from .models import FeeItem, Invoice, Payment


def get_fee_items_queryset(
    user,
    *,
    class_id: int | None = None,
    term: str | None = None,
    session: str | None = None,
    search: str | None = None,
):
    if getattr(user, "role", None) != "admin":
        return FeeItem.objects.none()
    qs = FeeItem.objects.select_related("school_class").order_by("id")
    if class_id:
        qs = qs.filter(school_class_id=class_id)
    if term:
        term, session = normalize_term_session(term, session)
        qs = qs.filter(term__iexact=term)
    if session:
        qs = qs.filter(session__iexact=session)
    if search:
        qs = qs.filter(name__icontains=search)
    return qs


def get_invoices_queryset(
    user,
    *,
    class_id: int | None = None,
    student_id: int | None = None,
    status: str | None = None,
    term: str | None = None,
    session: str | None = None,
    search: str | None = None,
):
    qs = (
        Invoice.objects.select_related(
            "student__school_class", "student__parent__user", "fee_item"
        )
        .order_by("-created_at", "-id")
    )
    role = getattr(user, "role", None)

    if role == "admin":
        pass
    elif role == "parent":
        parent = Parent.objects.filter(user=user).first()
        qs = qs.filter(student__parent=parent) if parent else qs.none()
    elif role == "student":
        qs = qs.filter(student__user=user)
    else:
        return qs.none()

    if class_id:
        qs = qs.filter(student__school_class_id=class_id)
    if student_id:
        qs = qs.filter(student_id=student_id)
    if status:
        qs = qs.filter(status=status)
    if term:
        term, session = normalize_term_session(term, session)
        qs = qs.filter(term__iexact=term)
    if session:
        qs = qs.filter(session__iexact=session)
    if search:
        qs = qs.filter(
            Q(student__first_name__icontains=search)
            | Q(student__last_name__icontains=search)
            | Q(student__admission_no__icontains=search)
            | Q(fee_item__name__icontains=search)
        )
    return qs


def get_invoice_by_id(invoice_id: int) -> Invoice | None:
    return (
        Invoice.objects.select_related(
            "student__school_class", "student__parent__user", "fee_item"
        )
        .prefetch_related("payments")
        .filter(pk=invoice_id)
        .first()
    )


def get_invoice_for_user(user, invoice_id: int) -> Invoice | None:
    return get_invoices_queryset(user).filter(pk=invoice_id).first()


def get_payments_queryset(
    user,
    *,
    status: str | None = None,
    invoice_id: int | None = None,
    student_id: int | None = None,
    reference: str | None = None,
):
    qs = (
        Payment.objects.select_related(
            "invoice__student__school_class",
            "invoice__student__parent__user",
            "invoice__fee_item",
        )
        .order_by("-created_at", "-id")
    )
    role = getattr(user, "role", None)

    if role == "admin":
        pass
    elif role == "parent":
        parent = Parent.objects.filter(user=user).first()
        qs = qs.filter(invoice__student__parent=parent) if parent else qs.none()
    elif role == "student":
        qs = qs.filter(invoice__student__user=user)
    else:
        return qs.none()

    if status:
        qs = qs.filter(status=status)
    if invoice_id:
        qs = qs.filter(invoice_id=invoice_id)
    if student_id:
        qs = qs.filter(invoice__student_id=student_id)
    if reference:
        qs = qs.filter(reference__iexact=reference)
    return qs


def get_payment_by_id(payment_id: int) -> Payment | None:
    return (
        Payment.objects.select_related(
            "invoice__student__school_class",
            "invoice__student__parent__user",
            "invoice__fee_item",
        )
        .filter(pk=payment_id)
        .first()
    )


def get_payment_for_user(user, payment_id: int) -> Payment | None:
    return get_payments_queryset(user).filter(pk=payment_id).first()
