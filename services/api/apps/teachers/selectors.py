"""Read selectors for teachers. Salary is only loaded/shaped where allowed."""
from django.db.models import Prefetch, Q

from apps.classes.models import ClassSubjectAssignment, SchoolClass

from .models import Teacher


def _base_teachers_queryset():
    return (
        Teacher.objects.select_related("user")
        .prefetch_related(
            "subjects",
            Prefetch("classes_taught", queryset=SchoolClass.objects.order_by("name")),
            Prefetch(
                "subject_assignments",
                queryset=ClassSubjectAssignment.objects.select_related(
                    "school_class", "subject"
                ),
            ),
        )
        .order_by("id")
    )


def get_teachers_queryset(
    user,
    *,
    search: str | None = None,
    class_id: int | None = None,
    subject_id: int | None = None,
):
    qs = _base_teachers_queryset()
    role = getattr(user, "role", None)
    if role == "admin":
        pass
    elif role == "teacher":
        # A teacher can only see themselves in the directory (no salary anyway).
        qs = qs.filter(user=user)
    else:
        qs = qs.none()

    if search:
        qs = qs.filter(
            Q(user__first_name__icontains=search)
            | Q(user__last_name__icontains=search)
            | Q(user__email__icontains=search)
            | Q(employee_id__icontains=search)
        )
    if class_id:
        qs = qs.filter(
            Q(classes_taught__id=class_id) | Q(subject_assignments__school_class_id=class_id)
        )
    if subject_id:
        qs = qs.filter(subjects__id=subject_id)
    return qs.distinct()


def get_teacher_by_id(teacher_id: int) -> Teacher | None:
    return _base_teachers_queryset().filter(pk=teacher_id).first()


def get_teacher_for_user(user) -> Teacher | None:
    return _base_teachers_queryset().filter(user=user).first()
