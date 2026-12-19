"""Read selectors for announcements (audience-filtered) and recipient resolution."""
from django.db.models import Q

from apps.classes.models import SchoolClass
from apps.classes.selectors import get_teacher_class_ids, get_teacher_profile
from apps.users.models import Parent, User

from .models import Announcement


def get_announcements_queryset(user):
    qs = Announcement.objects.select_related(
        "target_class", "created_by"
    ).order_by("-created_at", "-id")
    role = getattr(user, "role", None)

    if role == "admin":
        return qs
    if role == "teacher":
        teacher = get_teacher_profile(user)
        class_ids = get_teacher_class_ids(teacher) if teacher else []
        return qs.filter(
            Q(audience=Announcement.AUDIENCE_WHOLE_SCHOOL)
            | Q(created_by=user)
            | Q(audience=Announcement.AUDIENCE_SPECIFIC_CLASS, target_class_id__in=class_ids)
        ).distinct()
    if role == "parent":
        parent = Parent.objects.filter(user=user).first()
        class_ids = (
            list(
                parent.children.values_list("school_class_id", flat=True)
                if parent
                else []
            )
            if parent
            else []
        )
        return qs.filter(
            Q(audience__in=[
                Announcement.AUDIENCE_WHOLE_SCHOOL,
                Announcement.AUDIENCE_PARENTS_ONLY,
            ])
            | Q(audience=Announcement.AUDIENCE_SPECIFIC_CLASS, target_class_id__in=class_ids)
        ).distinct()
    if role == "student":
        class_ids = list(
            SchoolClass.objects.filter(students__user=user).values_list("id", flat=True)
        )
        return qs.filter(
            Q(audience=Announcement.AUDIENCE_WHOLE_SCHOOL)
            | Q(audience=Announcement.AUDIENCE_SPECIFIC_CLASS, target_class_id__in=class_ids)
        ).distinct()
    return qs.none()


def get_announcement_by_id(announcement_id: int) -> Announcement | None:
    return (
        Announcement.objects.select_related("target_class", "created_by")
        .filter(pk=announcement_id)
        .first()
    )


def resolve_announcement_recipients(audience: str, target_class: SchoolClass | None = None):
    """Return the active User queryset that should receive an announcement.

    - whole_school: every active user.
    - parents_only: every active parent user.
    - specific_class: active students in the class + their linked parents (deduped).
    """
    active = User.objects.filter(is_active=True)
    if audience == Announcement.AUDIENCE_WHOLE_SCHOOL:
        return active.order_by("id")
    if audience == Announcement.AUDIENCE_PARENTS_ONLY:
        return active.filter(role="parent").order_by("id")
    if audience == Announcement.AUDIENCE_SPECIFIC_CLASS:
        if target_class is None:
            return User.objects.none()
        student_user_ids = User.objects.filter(
            is_active=True,
            role="student",
            student_profile__school_class=target_class,
            student_profile__status="active",
        ).values_list("id", flat=True)
        parent_user_ids = User.objects.filter(
            is_active=True,
            role="parent",
            parent_profile__children__school_class=target_class,
            parent_profile__children__status="active",
        ).values_list("id", flat=True)
        return active.filter(Q(id__in=student_user_ids) | Q(id__in=parent_user_ids)).distinct().order_by("id")
    return User.objects.none()
