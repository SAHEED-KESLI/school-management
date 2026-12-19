"""Read selectors for attendance (role-scoped)."""
from apps.classes.selectors import get_teacher_class_ids, get_teacher_profile
from apps.users.models import Parent

from .models import Attendance


def get_attendance_queryset(
    user,
    *,
    class_id: int | None = None,
    date=None,
    student_id: int | None = None,
    status: str | None = None,
    subject_id: int | None = None,
    from_date=None,
    to_date=None,
):
    qs = Attendance.objects.select_related(
        "student", "school_class", "subject", "marked_by"
    ).order_by("-date", "student__first_name", "student__last_name", "id")

    role = getattr(user, "role", None)
    if role == "admin":
        pass
    elif role == "teacher":
        teacher = get_teacher_profile(user)
        class_ids = get_teacher_class_ids(teacher) if teacher else []
        qs = qs.filter(school_class_id__in=class_ids) if class_ids else qs.none()
    elif role == "parent":
        parent = Parent.objects.filter(user=user).first()
        qs = qs.filter(student__parent=parent) if parent else qs.none()
    elif role == "student":
        qs = qs.filter(student__user=user)
    else:
        qs = qs.none()

    if class_id:
        qs = qs.filter(school_class_id=class_id)
    if date:
        qs = qs.filter(date=date)
    if student_id:
        qs = qs.filter(student_id=student_id)
    if status:
        qs = qs.filter(status=status)
    if subject_id:
        qs = qs.filter(subject_id=subject_id)
    if from_date:
        qs = qs.filter(date__gte=from_date)
    if to_date:
        qs = qs.filter(date__lte=to_date)
    return qs


def get_attendance_by_id(attendance_id: int) -> Attendance | None:
    return (
        Attendance.objects.select_related("student", "school_class", "subject", "marked_by")
        .filter(pk=attendance_id)
        .first()
    )
