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

from .models import ApprovalRequest, Invitation, Parent, PasswordResetOTP, School, User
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
    if getattr(user, "status", User.STATUS_ACTIVE) == User.STATUS_REJECTED:
        raise AuthenticationFailed(
            "Your enrollment request was rejected. Please contact the school administrator."
        )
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


# ---------------------------------------------------------------------------
# Email helper + onboarding: self-registration, invitations, approvals, schools
# ---------------------------------------------------------------------------


def _safe_send_mail(subject: str, message: str, recipient: str) -> bool:
    """Send an email; never raise so a mail outage can't break onboarding."""
    try:
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[recipient],
            fail_silently=False,
        )
        return True
    except Exception:
        logger.exception("Failed to send email to %s", recipient)
        return False


def _default_active_school() -> School | None:
    return School.objects.filter(status=School.STATUS_ACTIVE).order_by("id").first()


def _resolve_school(school_id=None, actor: User | None = None) -> School:
    if school_id not in (None, ""):
        try:
            pk = int(str(school_id).strip())
        except (TypeError, ValueError):
            raise ValidationError({"schoolId": ["Invalid school."]})
        school = School.objects.filter(pk=pk).first()
        if school is None:
            raise ValidationError({"schoolId": ["School not found."]})
        return school
    if actor is not None and actor.school_id:
        return actor.school
    school = _default_active_school()
    if school is None:
        raise ValidationError({"schoolId": ["No school is available yet. Create a school first."]})
    return school


def serialize_school(school: School) -> dict:
    return {
        "id": str(school.id),
        "name": school.name,
        "location": school.location,
        "status": school.status,
        "adminCount": school.users.filter(role="admin").count(),
        "createdAt": school.created_at.isoformat(),
    }


def serialize_invitation(inv: Invitation) -> dict:
    status = inv.status
    if status == Invitation.STATUS_PENDING and inv.is_expired:
        status = Invitation.STATUS_EXPIRED
    return {
        "id": str(inv.id),
        "email": inv.email,
        "role": inv.role,
        "schoolId": str(inv.school_id) if inv.school_id else "",
        "status": status,
        "createdAt": inv.created_at.isoformat(),
        "acceptedAt": inv.accepted_at.isoformat() if inv.accepted_at else None,
        "acceptedByName": inv.accepted_by.full_name if inv.accepted_by else None,
        "userId": str(inv.user_id) if inv.user_id else "",
    }


def serialize_approval(req: ApprovalRequest) -> dict:
    user = req.user
    return {
        "id": str(req.id),
        "fullName": user.full_name,
        "email": user.email,
        "role": req.requested_role,
        "schoolId": str(req.school_id) if req.school_id else "",
        "schoolName": req.school.name if req.school else "",
        "status": req.status,
        "requestedAt": req.created_at.isoformat(),
    }


@transaction.atomic
def register_pending_user(validated_data: dict) -> tuple[User, dict]:
    """Create a pending parent/student account + approval request from /auth/register."""
    email = validated_data["email"].strip().lower()
    if get_user_by_email(email):
        raise ValidationError({"email": ["An account with this email already exists."]})

    full_name = validated_data["fullName"].strip()
    parts = full_name.split(None, 1)
    first_name = parts[0] if parts else ""
    last_name = parts[1] if len(parts) > 1 else ""
    role = validated_data["role"]
    password = validated_data["password"]

    probe = User(email=email, role=role, first_name=first_name, last_name=last_name)
    try:
        validate_password(password, user=probe)
    except DjangoValidationError as exc:
        raise ValidationError({"password": list(exc.messages)}) from exc

    school = _default_active_school()
    user = User(
        email=email,
        role=role,
        first_name=first_name,
        last_name=last_name,
        status=User.STATUS_PENDING,
        school=school,
        is_active=True,
    )
    user.set_password(password)
    user.save()
    ApprovalRequest.objects.create(user=user, school=school, requested_role=role)

    _safe_send_mail(
        "Lighthouse Schools - Enrollment request received",
        (
            f"Hello {first_name or email},\n\n"
            f"Your request to join {school.name if school else 'Lighthouse Schools'} as a {role} "
            "has been received and is awaiting admin approval.\n"
            "You will receive another email once your account is approved."
        ),
        email,
    )
    return user, issue_tokens_for_user(user)


@transaction.atomic
def enroll_request(validated_data: dict) -> dict:
    """Create a pending account + approval request from the public /enroll page."""
    email = validated_data["email"].strip().lower()
    school = _resolve_school(validated_data.get("schoolId"))
    if school.status != School.STATUS_ACTIVE:
        raise ValidationError({"schoolId": ["This school is not accepting enrollment."]})
    if get_user_by_email(email):
        raise ValidationError(
            {"email": ["An account with this email already exists. Please sign in."]}
        )

    full_name = (validated_data.get("fullName") or "").strip()
    if full_name:
        parts = full_name.split(None, 1)
        first_name = parts[0]
        last_name = parts[1] if len(parts) > 1 else ""
    else:
        first_name = email.split("@")[0].replace(".", " ").replace("_", " ").title()
        last_name = ""

    user = User(
        email=email,
        role=validated_data["role"],
        first_name=first_name,
        last_name=last_name,
        status=User.STATUS_PENDING,
        school=school,
        is_active=True,
    )
    user.set_unusable_password()
    user.save()
    req = ApprovalRequest.objects.create(
        user=user, school=school, requested_role=validated_data["role"]
    )
    _safe_send_mail(
        "Lighthouse Schools - Enrollment request received",
        (
            f"Hello {first_name or email},\n\n"
            f"Your request to join {school.name} as a {validated_data['role']} has been received "
            "and is awaiting approval from a school admin.\n"
            "You will receive an email once a decision is made."
        ),
        email,
    )
    return {"id": str(req.id), "status": "pending"}


def _issue_invitation(actor: User, *, email: str, role: str, school: School, user: User | None = None) -> dict:
    """Create an Invitation row (optionally linked to a pending user) + email the link."""
    token = secrets.token_urlsafe(32)
    expires_at = timezone.now() + timedelta(days=7)
    inv = Invitation.objects.create(
        email=email,
        role=role,
        school=school,
        token=token,
        invited_by=actor,
        user=user,
        expires_at=expires_at,
    )
    link = f"{settings.FRONTEND_URL}/invite/{token}"
    sent = _safe_send_mail(
        f"Set up your {role} profile on {school.name}",
        (
            "Hello,\n\n"
            f"{school.name} has added you to Lighthouse Schools as a {role}.\n\n"
            f"Set up your profile and create your password here:\n{link}\n\n"
            f"This link expires on {expires_at:%d %b %Y %H:%M} UTC.\n"
            "If you were not expecting this invitation, you can ignore this email."
        ),
        email,
    )
    data = serialize_invitation(inv)
    data.update({"token": token, "inviteUrl": link, "emailSent": sent})
    return data


@transaction.atomic
def create_invitation(actor: User, validated_data: dict) -> dict:
    email = validated_data["email"].strip().lower()
    role = validated_data["role"]
    if get_user_by_email(email):
        raise ValidationError({"email": ["A user with this email already exists."]})
    if Invitation.objects.filter(email=email, status=Invitation.STATUS_PENDING).exists():
        raise ValidationError({"email": ["An invitation for this email is already pending."]})
    school = _resolve_school(validated_data.get("schoolId"), actor=actor)
    if school.status != School.STATUS_ACTIVE:
        raise ValidationError({"schoolId": ["This school is inactive."]})
    return _issue_invitation(actor, email=email, role=role, school=school)


@transaction.atomic
def send_profile_setup_invitation(actor: User, user: User, school: School | None = None) -> dict:
    """Email a profile-setup link to a pre-created (pending) teacher/parent/student.

    The account already exists in a `pending` state (created by the admin when
    adding a teacher/student/parent). This invitation is the activation path:
    the recipient clicks the link, completes their profile and sets a password.
    """
    school = school or _resolve_school(None, actor=actor)
    return _issue_invitation(
        actor,
        email=user.email.strip().lower(),
        role=user.role,
        school=school,
        user=user,
    )


def list_invitations(school_id=None) -> list[dict]:
    qs = Invitation.objects.select_related("school").all()
    if school_id not in (None, ""):
        try:
            qs = qs.filter(school_id=int(str(school_id).strip()))
        except (TypeError, ValueError):
            return []
    # Flip expired pending invitations so the UI shows the right state.
    Invitation.objects.filter(
        status=Invitation.STATUS_PENDING, expires_at__lte=timezone.now()
    ).update(status=Invitation.STATUS_EXPIRED)
    return [serialize_invitation(inv) for inv in qs]


@transaction.atomic
def revoke_invitation(invitation_id: int) -> dict:
    inv = Invitation.objects.filter(pk=invitation_id).first()
    if inv is None:
        raise ValidationError({"detail": ["Invitation not found."]})
    if inv.status == Invitation.STATUS_PENDING:
        inv.status = Invitation.STATUS_REVOKED
        inv.save(update_fields=["status"])
    return {"revoked": True}


def get_invitation_by_token(token: str) -> dict:
    inv = Invitation.objects.select_related("school").filter(token=token).first()
    error = ValidationError({"token": ["This invitation is invalid or has expired."]})
    if inv is None:
        raise error
    if inv.status == Invitation.STATUS_PENDING and inv.is_expired:
        inv.status = Invitation.STATUS_EXPIRED
        inv.save(update_fields=["status"])
    if inv.status != Invitation.STATUS_PENDING:
        raise error
    return {
        "email": inv.email,
        "role": inv.role,
        "schoolId": str(inv.school_id) if inv.school_id else "",
        "schoolName": inv.school.name if inv.school else "",
        "expiresAt": inv.expires_at.isoformat(),
    }


def _next_teacher_employee_id() -> str:
    from apps.teachers.models import Teacher

    sequence = Teacher.objects.count() + 1
    while Teacher.objects.filter(employee_id=f"TCH-{sequence:03d}").exists():
        sequence += 1
    return f"TCH-{sequence:03d}"


def _next_student_admission_no() -> str:
    from apps.students.models import Student

    year = timezone.now().year
    sequence = Student.objects.count() + 1
    while True:
        candidate = f"LHS-{year}-{sequence:04d}"
        if not Student.objects.filter(admission_no__iexact=candidate).exists():
            return candidate
        sequence += 1


def _ensure_role_profile(user: User) -> None:
    """Create the role-specific profile row if the invited user does not have one."""
    if user.role == "parent":
        Parent.objects.get_or_create(user=user, defaults={"phone": user.phone})
    elif user.role == "teacher":
        from apps.teachers.models import Teacher

        if not Teacher.objects.filter(user=user).exists():
            Teacher.objects.create(user=user, employee_id=_next_teacher_employee_id())
    elif user.role == "student":
        from apps.students.models import Student

        if not Student.objects.filter(user=user).exists():
            Student.objects.create(
                user=user,
                admission_no=_next_student_admission_no(),
                first_name=user.first_name,
                last_name=user.last_name,
            )


@transaction.atomic
def accept_invitation(
    token: str,
    password: str,
    *,
    first_name: str = "",
    last_name: str = "",
    phone: str = "",
) -> tuple[User, dict]:
    inv = Invitation.objects.select_related("school", "user").filter(token=token).first()
    error = ValidationError({"token": ["This invitation is invalid or has expired."]})
    if inv is None:
        raise error
    if inv.status == Invitation.STATUS_PENDING and inv.is_expired:
        inv.status = Invitation.STATUS_EXPIRED
        inv.save(update_fields=["status"])
    if inv.status != Invitation.STATUS_PENDING:
        raise error

    email = inv.email.strip().lower()

    # A pre-created pending account (admin added teacher/student/parent) is
    # activated in place. Otherwise we look up / create the account from email.
    user = inv.user if inv.user_id else get_user_by_email(email)
    if user is not None and user.role != inv.role:
        raise ValidationError(
            {"email": ["An account with this email already exists for another role."]}
        )

    first_name = (first_name or "").strip()
    last_name = (last_name or "").strip()
    phone = (phone or "").strip()
    if not first_name:
        first_name = email.split("@")[0].replace(".", " ").replace("_", " ").title()

    probe = User(email=email, role=inv.role, first_name=first_name, last_name=last_name)
    try:
        validate_password(password, user=probe)
    except DjangoValidationError as exc:
        raise ValidationError({"password": list(exc.messages)}) from exc

    if user is None:
        user = User(
            email=email,
            role=inv.role,
            first_name=first_name,
            last_name=last_name,
            phone=phone,
            status=User.STATUS_ACTIVE,
            school=inv.school,
            is_active=True,
        )
    else:
        user.first_name = first_name
        user.last_name = last_name
        if phone:
            user.phone = phone
        if user.school_id is None and inv.school_id:
            user.school = inv.school
        user.status = User.STATUS_ACTIVE
        user.is_active = True

    user.set_password(password)
    user.save()
    _ensure_role_profile(user)

    inv.status = Invitation.STATUS_ACCEPTED
    inv.accepted_at = timezone.now()
    inv.accepted_by = user
    inv.save(update_fields=["status", "accepted_at", "accepted_by"])
    return user, issue_tokens_for_user(user)


def list_approval_requests(school_id=None) -> list[dict]:
    qs = ApprovalRequest.objects.select_related("user", "school").filter(
        status=ApprovalRequest.STATUS_PENDING
    )
    if school_id not in (None, ""):
        try:
            qs = qs.filter(school_id=int(str(school_id).strip()))
        except (TypeError, ValueError):
            return []
    return [serialize_approval(req) for req in qs]


@transaction.atomic
def approve_request(actor: User, request_id: int, role: str) -> dict:
    req = ApprovalRequest.objects.select_related("user", "school").filter(pk=request_id).first()
    if req is None:
        raise ValidationError({"detail": ["Approval request not found."]})
    if req.status != ApprovalRequest.STATUS_PENDING:
        raise ValidationError({"detail": ["This request has already been processed."]})

    user = req.user
    user.role = role
    user.status = User.STATUS_ACTIVE
    user.is_active = True
    if req.school and user.school_id is None:
        user.school = req.school
    user.save(update_fields=["role", "status", "is_active", "school"])
    if role == "parent":
        Parent.objects.get_or_create(user=user, defaults={"phone": user.phone})

    req.status = ApprovalRequest.STATUS_APPROVED
    req.decided_at = timezone.now()
    req.decided_by = actor
    req.save(update_fields=["status", "decided_at", "decided_by"])

    _safe_send_mail(
        "Lighthouse Schools - Account approved",
        (
            f"Hello {user.first_name or user.email},\n\n"
            f"Your {role} account has been approved. You can now sign in here:\n"
            f"{settings.FRONTEND_URL}/login"
        ),
        user.email,
    )
    return {"id": str(req.id), "status": "active"}


@transaction.atomic
def reject_request(actor: User, request_id: int, reason: str = "") -> dict:
    req = ApprovalRequest.objects.select_related("user", "school").filter(pk=request_id).first()
    if req is None:
        raise ValidationError({"detail": ["Approval request not found."]})
    if req.status != ApprovalRequest.STATUS_PENDING:
        raise ValidationError({"detail": ["This request has already been processed."]})

    req.status = ApprovalRequest.STATUS_REJECTED
    req.reason = reason or ""
    req.decided_at = timezone.now()
    req.decided_by = actor
    req.save(update_fields=["status", "reason", "decided_at", "decided_by"])

    user = req.user
    user.status = User.STATUS_REJECTED
    user.save(update_fields=["status"])

    reason_line = f"\nReason: {reason}" if reason else ""
    _safe_send_mail(
        "Lighthouse Schools - Enrollment request update",
        (
            f"Hello {user.first_name or user.email},\n\n"
            "Your enrollment request was not approved at this time."
            f"{reason_line}\n\nPlease contact the school administrator for more information."
        ),
        user.email,
    )
    return {"id": str(req.id), "status": "rejected"}


@transaction.atomic
def delete_approval_request(request_id: int) -> dict:
    """Permanently delete a pending/rejected enrollment request AND its user.

    This removes the user's email and any records owned by that user (approval
    requests, invitations sent/accepted, parent profile, etc.). Active accounts
    are never deleted this way.
    """
    req = ApprovalRequest.objects.select_related("user").filter(pk=request_id).first()
    if req is None:
        raise ValidationError({"detail": ["Approval request not found."]})
    user = req.user
    if user.status == User.STATUS_ACTIVE:
        raise ValidationError(
            {"detail": ["Cannot delete an active account. Reject or deactivate it first."]}
        )
    email = user.email
    user.delete()  # cascades the approval request(s) and owned records
    return {"deleted": True, "email": email}


def list_schools(active_only: bool = False) -> list[dict]:
    qs = School.objects.all().order_by("id")
    if active_only:
        qs = qs.filter(status=School.STATUS_ACTIVE)
    return [serialize_school(school) for school in qs]


@transaction.atomic
def create_school(validated_data: dict) -> dict:
    name = validated_data["name"].strip()
    if not name:
        raise ValidationError({"name": ["School name is required."]})
    if School.objects.filter(name__iexact=name).exists():
        raise ValidationError({"name": ["A school with this name already exists."]})
    school = School.objects.create(
        name=name, location=(validated_data.get("location") or "").strip()
    )
    return serialize_school(school)


@transaction.atomic
def deactivate_school(school_id: int) -> dict:
    school = School.objects.filter(pk=school_id).first()
    if school is None:
        raise ValidationError({"detail": ["School not found."]})
    school.status = School.STATUS_INACTIVE
    school.save(update_fields=["status"])
    return serialize_school(school)
