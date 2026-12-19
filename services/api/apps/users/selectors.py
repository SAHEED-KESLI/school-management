"""Read selectors for users, parents and OTPs (no writes)."""
from django.db.models import Q

from .models import Parent, PasswordResetOTP, User


def get_users_queryset(*, role: str | None = None, is_active: bool | None = None, search: str | None = None):
    qs = User.objects.all().order_by("id")
    if role:
        qs = qs.filter(role=role)
    if is_active is not None:
        qs = qs.filter(is_active=is_active)
    if search:
        qs = qs.filter(
            Q(email__icontains=search)
            | Q(first_name__icontains=search)
            | Q(last_name__icontains=search)
        )
    return qs


def get_user_by_id(user_id: int) -> User | None:
    return User.objects.filter(pk=user_id).first()


def get_user_by_email(email: str) -> User | None:
    if not email:
        return None
    return User.objects.filter(email__iexact=email.strip()).first()


def get_parent_for_user(user: User) -> Parent | None:
    return (
        Parent.objects.select_related("user")
        .prefetch_related("children__school_class")
        .filter(user=user)
        .first()
    )


def get_parent_by_id(parent_id: int) -> Parent | None:
    return Parent.objects.select_related("user").filter(pk=parent_id).first()


def get_parent_by_email(email: str) -> Parent | None:
    return (
        Parent.objects.select_related("user")
        .filter(user__email__iexact=email.strip())
        .first()
    )


def get_latest_otp(user: User) -> PasswordResetOTP | None:
    return (
        PasswordResetOTP.objects.filter(user=user, used_at__isnull=True)
        .order_by("-created_at")
        .first()
    )
