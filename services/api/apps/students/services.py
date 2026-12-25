"""Write services for students: enroll (3 steps), update, deactivate."""
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.classes.models import SchoolClass
from apps.users.models import Parent, User

from .models import Student


def _next_admission_no() -> str:
    year = timezone.now().year
    sequence = Student.objects.count() + 1
    while True:
        candidate = f"LHS-{year}-{sequence:04d}"
        if not Student.objects.filter(admission_no__iexact=candidate).exists():
            return candidate
        sequence += 1


def _resolve_class(class_id):
    school_class = SchoolClass.objects.filter(pk=class_id).first()
    if school_class is None:
        raise ValidationError({"class_id": ["Class not found."]})
    return school_class


def _resolve_or_create_parent(parent_id, parent_data, student_last_name: str = "", actor=None) -> tuple[Parent | None, dict | None]:
    if parent_id:
        parent = Parent.objects.select_related("user").filter(pk=parent_id).first()
        if parent is None:
            raise ValidationError({"parent_id": ["Parent not found."]})
        return parent, None

    if not parent_data:
        return None, None

    email = parent_data["email"].strip().lower()
    user = User.objects.filter(email__iexact=email).first()
    if user is not None:
        if user.role != "parent":
            raise ValidationError(
                {"parent": ["This email belongs to a non-parent account."]}
            )
        parent, _created = Parent.objects.get_or_create(
            user=user,
            defaults={
                "phone": parent_data.get("phone", "") or user.phone,
                "occupation": parent_data.get("occupation", ""),
            },
        )
        return parent, None

    first_name = (parent_data.get("first_name") or "").strip()
    last_name = (parent_data.get("last_name") or "").strip() or student_last_name
    if not first_name or not last_name:
        raise ValidationError(
            {
                "parent": [
                    "Parent first_name and last_name are required when creating a new parent."
                ]
            }
        )
    user = User.objects.create_user(
        email=email,
        password=None,
        role="parent",
        first_name=first_name,
        last_name=last_name,
        phone=parent_data.get("phone", "") or "",
        status=User.STATUS_PENDING,
    )
    parent = Parent.objects.create(
        user=user,
        phone=parent_data.get("phone", "") or "",
        occupation=parent_data.get("occupation", "") or "",
    )

    invitation = None
    if actor is not None:
        from apps.users.services import send_profile_setup_invitation

        invitation = send_profile_setup_invitation(actor, user)

    return parent, invitation


@transaction.atomic
def enroll_student(data: dict, *, actor=None) -> tuple[Student, dict]:
    school_class = _resolve_class(data["class_id"])
    parent, parent_invitation = _resolve_or_create_parent(
        data.get("parent_id"), data.get("parent"), data["last_name"], actor=actor
    )

    admission_no = (data.get("admission_no") or "").strip() or _next_admission_no()
    if Student.objects.filter(admission_no__iexact=admission_no).exists():
        raise ValidationError({"admission_no": ["A student with this admission number already exists."]})

    student_invitation = None
    user = None
    if data.get("email"):
        user = User.objects.create_user(
            email=data["email"].strip().lower(),
            password=None,
            role="student",
            first_name=data["first_name"].strip(),
            last_name=data["last_name"].strip(),
            status=User.STATUS_PENDING,
        )
        if actor is not None:
            from apps.users.services import send_profile_setup_invitation

            student_invitation = send_profile_setup_invitation(actor, user)

    student = Student.objects.create(
        user=user,
        admission_no=admission_no,
        first_name=data["first_name"].strip(),
        last_name=data["last_name"].strip(),
        school_class=school_class,
        parent=parent,
        date_of_birth=data.get("date_of_birth"),
        gender=data.get("gender") or "",
        medical_notes=data.get("medical_notes") or "",
        status="active",
    )

    invitations = {}
    if parent_invitation:
        invitations["parent"] = parent_invitation
    if student_invitation:
        invitations["student"] = student_invitation
    return student, invitations


@transaction.atomic
def update_student(student: Student, data: dict) -> Student:
    if "class_id" in data and data["class_id"] is not None:
        student.school_class = _resolve_class(data["class_id"])
    if "parent_id" in data:
        parent_id = data.get("parent_id")
        if parent_id:
            parent = Parent.objects.filter(pk=parent_id).first()
            if parent is None:
                raise ValidationError({"parent_id": ["Parent not found."]})
            student.parent = parent
        else:
            student.parent = None

    for field in ("first_name", "last_name", "date_of_birth", "gender", "medical_notes"):
        if field in data:
            value = data[field]
            if isinstance(value, str):
                value = value.strip() if field in ("first_name", "last_name") else value
            setattr(student, field, value)

    if "active" in data:
        student.status = "active" if data["active"] else "deactivated"
    elif "status" in data and data["status"] is not None:
        student.status = data["status"]

    student.save()

    if student.user_id and student.user:
        user = student.user
        user.first_name = student.first_name
        user.last_name = student.last_name
        user.is_active = student.status == "active"
        user.save(update_fields=["first_name", "last_name", "is_active"])
    return student


@transaction.atomic
def deactivate_student(student: Student) -> Student:
    student.status = "deactivated"
    student.save(update_fields=["status", "updated_at"])
    if student.user_id and student.user:
        User.objects.filter(pk=student.user_id).update(is_active=False)
    return student
