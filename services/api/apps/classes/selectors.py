"""Read selectors for classes, subjects and assignments."""
from django.db.models import Count, Q, Prefetch

from .models import ClassSubjectAssignment, SchoolClass, Subject


def get_teacher_profile(user):
    from apps.teachers.models import Teacher

    return Teacher.objects.select_related("user").filter(user=user).first()


def get_teacher_class_ids(teacher) -> list[int]:
    """Every class a teacher touches: class teacher, subject assignment or timetable."""
    from apps.timetable.models import TimetableEntry

    if teacher is None:
        return []
    ids = set(
        SchoolClass.objects.filter(class_teacher=teacher).values_list("id", flat=True)
    )
    ids.update(
        ClassSubjectAssignment.objects.filter(teacher=teacher).values_list(
            "school_class_id", flat=True
        )
    )
    ids.update(
        TimetableEntry.objects.filter(teacher=teacher).values_list(
            "school_class_id", flat=True
        )
    )
    return sorted(ids)


def teacher_can_access_class(teacher, class_id: int) -> bool:
    return int(class_id) in get_teacher_class_ids(teacher)


def teacher_subject_ids(teacher) -> set[int]:
    if teacher is None:
        return set()
    ids = set(teacher.subjects.values_list("id", flat=True))
    ids.update(
        ClassSubjectAssignment.objects.filter(teacher=teacher).values_list(
            "subject_id", flat=True
        )
    )
    return ids


def teacher_can_grade(teacher, subject_id: int, class_id: int | None = None) -> bool:
    if teacher is None:
        return False
    if int(subject_id) not in teacher_subject_ids(teacher):
        return False
    if class_id is not None and not teacher_can_access_class(teacher, class_id):
        return False
    return True


def _base_classes_queryset():
    return (
        SchoolClass.objects.select_related("class_teacher__user")
        .prefetch_related(
            Prefetch(
                "subject_assignments",
                queryset=ClassSubjectAssignment.objects.select_related(
                    "subject", "teacher__user"
                ).order_by("subject__name", "id"),
            )
        )
        .annotate(
            student_count=Count(
                "students", filter=Q(students__status="active"), distinct=True
            )
        )
        .order_by("name")
    )


def get_classes_queryset(user, *, search: str | None = None, level: str | None = None):
    qs = _base_classes_queryset()
    role = getattr(user, "role", None)

    if role == "admin":
        pass
    elif role == "teacher":
        teacher = get_teacher_profile(user)
        qs = qs.filter(id__in=get_teacher_class_ids(teacher)) if teacher else qs.none()
    elif role == "parent":
        qs = qs.filter(students__parent__user=user).distinct()
    elif role == "student":
        qs = qs.filter(students__user=user).distinct()
    else:
        qs = qs.none()

    if search:
        qs = qs.filter(Q(name__icontains=search) | Q(level__icontains=search))
    if level:
        qs = qs.filter(level__iexact=level)
    return qs


def get_class_by_id(class_id: int) -> SchoolClass | None:
    return _base_classes_queryset().filter(pk=class_id).first()


def get_class_for_user(user, class_id: int) -> SchoolClass | None:
    return get_classes_queryset(user).filter(pk=class_id).first()


def get_subjects_queryset(user, *, class_id: int | None = None, search: str | None = None):
    qs = Subject.objects.select_related("school_class").order_by("name")
    role = getattr(user, "role", None)
    if role == "admin":
        pass
    elif role == "teacher":
        teacher = get_teacher_profile(user)
        if not teacher:
            return qs.none()
        class_ids = get_teacher_class_ids(teacher)
        subject_ids = teacher_subject_ids(teacher)
        qs = qs.filter(
            Q(id__in=subject_ids) | Q(school_class_id__in=class_ids)
        ).distinct()
    else:
        qs = qs.none()
    if class_id:
        qs = qs.filter(Q(school_class_id=class_id) | Q(class_assignments__school_class_id=class_id)).distinct()
    if search:
        qs = qs.filter(Q(name__icontains=search) | Q(code__icontains=search))
    return qs


def get_assignments_queryset(user, *, class_id: int | None = None, teacher_id: int | None = None, subject_id: int | None = None):
    qs = ClassSubjectAssignment.objects.select_related(
        "school_class", "subject", "teacher__user"
    ).order_by("-id")
    role = getattr(user, "role", None)
    if role == "admin":
        pass
    elif role == "teacher":
        teacher = get_teacher_profile(user)
        if not teacher:
            return qs.none()
        qs = qs.filter(teacher=teacher)
    else:
        qs = qs.none()
    if class_id:
        qs = qs.filter(school_class_id=class_id)
    if teacher_id:
        qs = qs.filter(teacher_id=teacher_id)
    if subject_id:
        qs = qs.filter(subject_id=subject_id)
    return qs
