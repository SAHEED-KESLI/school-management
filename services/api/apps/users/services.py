"""Auth + user write services (Qudra: services own all writes)."""
import logging
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import AuthenticationFailed, ValidationError
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from .models import PasswordResetOTP, User
from .selectors import get_latest_otp, get_user_by_email

logger = logging.getLogger(__name__)


def issue_tokens_for_user(user: User) -> dict:
    refresh = RefreshToken.for_user(user)
    return {"access": str(refresh.access_token), "refresh": str(refresh)}


def authenticate_and_issue_tokens(request, email: str, password: str) -> tuple[User, dict]:
    """Validate credentials and return (user, {access, refresh})."""
    email = (email or "").strip().lower()
    existing = get_user_by_email(email)
    if existing and existing.check_password(password) and not existing.is_active:
        raise AuthenticationFailed(
            "This account has been deactivated. Please contact the school administrator."
        )
    user = authenticate(request=request, username=email, password=password)
    if user is None or not user.is_active:
        raise AuthenticationFailed("Invalid email or password.")
    return user, issue_tokens_for_user(user)


def refresh_access_token(refresh_token: str) -> dict:
    try:
        token = RefreshToken(refresh_token)
        access = str(token.access_token)
    except TokenError as exc:  # invalid / expired refresh token
        raise AuthenticationFailed("Refresh token is invalid or expired.") from exc
    return {"access": access, "refresh": refresh_token}


def request_password_reset(email: str) -> tuple[PasswordResetOTP | None, str | None]:
    """Create a 6-digit OTP valid for 10 minutes and email it (console in dev).

    Returns (otp, code). If the email is unknown, returns (None, None) silently
    so the endpoint cannot be used to enumerate accounts.
    """
    user = get_user_by_email(email)
    if not user or not user.is_active:
        return None, None

    now = timezone.now()
    # Invalidate any earlier unused OTPs for this user.
    PasswordResetOTP.objects.filter(user=user, used_at__isnull=True).update(used_at=now)

    code = f"{secrets.randbelow(1_000_000):06d}"
    otp = PasswordResetOTP.objects.create(
        user=user,
        code=code,
        expires_at=now + timedelta(minutes=settings.OTP_EXPIRY_MINUTES),
    )

    try:
        send_mail(
            subject="Lighthouse Schools - Password Reset Code",
            message=(
                f"Hello {user.first_name},\n\n"
                f"Your password reset code is {code}.\n"
                f"It expires in {settings.OTP_EXPIRY_MINUTES} minutes.\n"
                "If you did not request this, you can ignore this email."
            ),
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=True,
        )
    except Exception:  # pragma: no cover - email failure must not leak details
        logger.exception("Failed to send password reset email to %s", user.email)
    return otp, code


@transaction.atomic
def reset_password(email: str, otp_code: str, new_password: str) -> User:
    user = get_user_by_email(email)
    validation_error = ValidationError({"otp": ["Invalid or expired reset code."]})
    if not user or not user.is_active:
        raise validation_error

    otp = get_latest_otp(user)
    now = timezone.now()
    if (
        otp is None
        or otp.used_at is not None
        or otp.expires_at <= now
        or otp.code != str(otp_code).strip()
    ):
        raise ValidationError({"otp": ["Invalid or expired reset code."]})

    try:
        validate_password(new_password, user=user)
    except DjangoValidationError as exc:
        raise ValidationError({"password": list(exc.messages)}) from exc

    user.set_password(new_password)
    user.save(update_fields=["password"])
    otp.used_at = now
    otp.save(update_fields=["used_at"])
    return user


def update_user(admin_user: User, target_user: User, validated_data: dict) -> User:
    for field in ("first_name", "last_name", "phone"):
        if field in validated_data:
            setattr(target_user, field, validated_data[field])
    if "is_active" in validated_data:
        if target_user.pk == admin_user.pk and not validated_data["is_active"]:
            raise ValidationError({"is_active": ["You cannot deactivate your own account."]})
        target_user.is_active = validated_data["is_active"]
    target_user.save()
    if not target_user.is_active and target_user.role == "student":
        from apps.students.models import Student

        Student.objects.filter(user=target_user).update(status="deactivated")
    return target_user


def deactivate_user(admin_user: User, target_user: User) -> User:
    if target_user.pk == admin_user.pk:
        raise ValidationError({"detail": ["You cannot deactivate your own account."]})
    target_user.is_active = False
    target_user.save(update_fields=["is_active"])
    if target_user.role == "student":
        from apps.students.models import Student

        Student.objects.filter(user=target_user).update(status="deactivated")
    if target_user.role == "teacher":
        from apps.teachers.models import Teacher

        teacher = Teacher.objects.filter(user=target_user).first()
        if teacher:
            teacher.save(update_fields=[])
    return target_user
