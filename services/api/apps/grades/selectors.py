"""Read selectors for grades (role-scoped)."""
from django.db.models import Q

from apps.classes.selectors import (
    get_teacher_class_ids,
    get_teacher_profile,
    teacher_subject_ids,
)
from apps.users.models import Parent

from .models import Grade
from .utils import normalize_term_session


def _base_grades_queryset():
    return Grade.objects.select_related(
        "student__school_class", "subject", "teacher__user"
    ).order_by("-updated_at", "-id")


def get_grades_queryset(
    user,
    *,
    class_id: int | None = None,
    subject_id: int | None = None,
    student_id: int | None = None,
    teacher_id: int | None = None,
    term: str | None = None,
    session: str | None = None,
    status: str | None = None,
):
    qs = _base_grades_queryset()
    role = getattr(user, "role", None)

    if role == "admin":
        pass
    elif role == "teacher":
        teacher = get_teacher_profile(user)
        if teacher is None:
            return qs.none()
        class_ids = get_teacher_class_ids(teacher)
        subject_ids = teacher_subject_ids(teacher)
        qs = qs.filter(
            Q(teacher=teacher)
            | Q(student__school_class_id__in=class_ids, subject_id__in=subject_ids)
        ).distinct()
    elif role == "parent":
        parent = Parent.objects.filter(user=user).first()
        if parent is None:
            return qs.none()
        qs = qs.filter(
            student__parent=parent,
            status__in=[Grade.STATUS_PUBLISHED, Grade.STATUS_LOCKED],
        )
    elif role == "student":
        qs = qs.filter(
            student__user=user,
            status__in=[Grade.STATUS_PUBLISHED, Grade.STATUS_LOCKED],
        )
    else:
        return qs.none()

    if class_id:
        qs = qs.filter(student__school_class_id=class_id)
    if subject_id:
        qs = qs.filter(subject_id=subject_id)
    if student_id:
        qs = qs.filter(student_id=student_id)
    if teacher_id:
        qs = qs.filter(teacher_id=teacher_id)
    if term:
        term, session = normalize_term_session(term, session)
        qs = qs.filter(term__iexact=term)
    if session:
        qs = qs.filter(session__iexact=session)
    if status:
        qs = qs.filter(status=status)
    return qs


def get_grade_by_id(grade_id: int) -> Grade | None:
    return _base_grades_queryset().filter(pk=grade_id).first()


def get_grade_for_user(user, grade_id: int) -> Grade | None:
    return get_grades_queryset(user).filter(pk=grade_id).first()
