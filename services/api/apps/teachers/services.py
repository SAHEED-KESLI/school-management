"""Write services for teachers (admin creates/updates, private salary)."""
from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.classes.models import ClassSubjectAssignment, SchoolClass, Subject
from apps.users.models import User

from .models import Teacher


def _next_employee_id() -> str:
    sequence = Teacher.objects.count() + 1
    while Teacher.objects.filter(employee_id=f"TCH-{sequence:03d}").exists():
        sequence += 1
    return f"TCH-{sequence:03d}"


def _resolve_class(class_teacher_id):
    school_class = SchoolClass.objects.filter(pk=class_teacher_id).first()
    if school_class is None:
        raise ValidationError({"class_teacher_id": ["Class not found."]})
    return school_class


@transaction.atomic
def create_teacher(data: dict, *, actor=None) -> tuple[Teacher, dict | None]:
    """Create a teacher account (pending profile setup) + email a setup invitation.

    Email is the source of truth: the account is created in a `pending` state
    with no usable password. The teacher receives an invitation link to set up
    their profile and choose a password. Returns (teacher, invitation_data).
    """
    employee_id = (data.get("employee_id") or "").strip() or _next_employee_id()
    if Teacher.objects.filter(employee_id__iexact=employee_id).exists():
        raise ValidationError({"employee_id": ["A teacher with this employee ID already exists."]})

    school_class = None
    if data.get("class_teacher_id"):
        school_class = _resolve_class(data["class_teacher_id"])

    user = User.objects.create_user(
        email=data["email"].strip().lower(),
        password=None,
        role="teacher",
        first_name=data["first_name"].strip(),
        last_name=data["last_name"].strip(),
        phone=data.get("phone", "") or "",
        status=User.STATUS_PENDING,
    )
    teacher = Teacher.objects.create(
        user=user,
        employee_id=employee_id,
        salary=data.get("salary"),
        is_class_teacher=bool(school_class) or bool(data.get("is_class_teacher")),
    )

    subject_ids = data.get("subject_ids") or []
    subjects = list(Subject.objects.filter(id__in=subject_ids))
    teacher.subjects.set(subjects)

    if school_class is not None:
        school_class.class_teacher = teacher
        school_class.save(update_fields=["class_teacher"])
        for subject in subjects:
            ClassSubjectAssignment.objects.get_or_create(
                school_class=school_class, subject=subject, teacher=teacher
            )

    invitation = None
    if actor is not None:
        from apps.users.services import send_profile_setup_invitation

        invitation = send_profile_setup_invitation(actor, user)

    return teacher, invitation


@transaction.atomic
def update_teacher(teacher: Teacher, data: dict) -> Teacher:
    user = teacher.user

    if "email" in data and data["email"]:
        email = data["email"].strip().lower()
        if User.objects.filter(email__iexact=email).exclude(pk=user.pk).exists():
            raise ValidationError({"email": ["A user with this email already exists."]})
        user.email = email
    if "first_name" in data and data["first_name"] is not None:
        user.first_name = data["first_name"].strip()
    if "last_name" in data and data["last_name"] is not None:
        user.last_name = data["last_name"].strip()
    if "phone" in data:
        user.phone = data["phone"] or ""
    user.save()

    if "salary" in data:
        teacher.salary = data["salary"]
    if "subject_ids" in data:
        subjects = list(Subject.objects.filter(id__in=data["subject_ids"] or []))
        teacher.subjects.set(subjects)
    teacher.save()

    if "class_teacher_id" in data:
        # Clear previous class-teacher assignments, then assign the new class.
        SchoolClass.objects.filter(class_teacher=teacher).update(class_teacher=None)
        new_class = None
        if data.get("class_teacher_id"):
            new_class = _resolve_class(data["class_teacher_id"])
            new_class.class_teacher = teacher
            new_class.save(update_fields=["class_teacher"])
            for subject in teacher.subjects.all():
                ClassSubjectAssignment.objects.get_or_create(
                    school_class=new_class, subject=subject, teacher=teacher
                )
        teacher.is_class_teacher = new_class is not None

    # Keep the flag consistent with actual assignments.
    if not teacher.is_class_teacher and teacher.classes_taught.exists():
        teacher.is_class_teacher = True
    teacher.save(update_fields=["salary", "is_class_teacher"] if "class_teacher_id" in data else ["salary"])
    return teacher
