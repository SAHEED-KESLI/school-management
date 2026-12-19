"""Read selectors for timetable entries and teacher double-booking conflicts."""
from collections import defaultdict

from apps.classes.selectors import get_teacher_profile
from apps.users.models import Parent

from .models import TimetableEntry


def _base_queryset():
    return TimetableEntry.objects.select_related(
        "school_class", "subject", "teacher__user"
    ).order_by("day", "period", "school_class__name", "id")


def get_timetable_queryset(
    user,
    *,
    class_id: int | None = None,
    teacher_id: int | None = None,
    day: str | None = None,
    period: int | None = None,
    term: str | None = None,
    session: str | None = None,
):
    qs = _base_queryset()
    role = getattr(user, "role", None)

    if role == "admin":
        pass
    elif role == "teacher":
        teacher = get_teacher_profile(user)
        if teacher is None:
            return qs.none()
        if teacher_id and int(teacher_id) != teacher.id:
            # Teachers cannot browse another teacher's schedule.
            return qs.none()
        qs = qs.filter(teacher=teacher)
    elif role == "parent":
        parent = Parent.objects.filter(user=user).first()
        if parent is None:
            return qs.none()
        qs = qs.filter(school_class__students__parent=parent).distinct()
    elif role == "student":
        qs = qs.filter(school_class__students__user=user).distinct()
    else:
        return qs.none()

    if class_id:
        qs = qs.filter(school_class_id=class_id)
    if teacher_id and role in ("admin", "parent", "student"):
        qs = qs.filter(teacher_id=teacher_id)
    if day:
        qs = qs.filter(day=day)
    if period:
        qs = qs.filter(period=period)
    if term:
        qs = qs.filter(term__iexact=term)
    if session:
        qs = qs.filter(session__iexact=session)
    return qs


def get_entry_by_id(entry_id: int) -> TimetableEntry | None:
    return _base_queryset().filter(pk=entry_id).first()


def find_teacher_conflicts(
    *,
    teacher_id: int,
    day: str,
    period: int,
    term: str,
    session: str,
    exclude_entry_id: int | None = None,
) -> list[TimetableEntry]:
    qs = _base_queryset().filter(
        teacher_id=teacher_id,
        day=day,
        period=period,
        term__iexact=term,
        session__iexact=session,
    )
    if exclude_entry_id is not None:
        qs = qs.exclude(pk=exclude_entry_id)
    return list(qs)


def find_class_slot_entry(
    *,
    class_id: int,
    day: str,
    period: int,
    term: str,
    session: str,
    exclude_entry_id: int | None = None,
) -> TimetableEntry | None:
    qs = _base_queryset().filter(
        school_class_id=class_id,
        day=day,
        period=period,
        term__iexact=term,
        session__iexact=session,
    )
    if exclude_entry_id is not None:
        qs = qs.exclude(pk=exclude_entry_id)
    return qs.first()


def _serialize_conflict_entry(entry: TimetableEntry) -> dict:
    return {
        "id": entry.id,
        "class_id": entry.school_class_id,
        "class_name": entry.school_class.name,
        "subject_id": entry.subject_id,
        "subject_name": entry.subject.name,
        "subject_code": entry.subject.code,
        "teacher_id": entry.teacher_id,
        "teacher_name": entry.teacher.user.full_name,
        "day": entry.day,
        "period": entry.period,
        "start_time": entry.start_time.strftime("%H:%M") if entry.start_time else None,
        "end_time": entry.end_time.strftime("%H:%M") if entry.end_time else None,
        "term": entry.term,
        "session": entry.session,
    }


def get_conflicts(
    *,
    term: str | None = None,
    session: str | None = None,
    teacher_id: int | None = None,
    day: str | None = None,
) -> list[dict]:
    """Group timetable entries by teacher/day/period/term/session; >1 = conflict."""
    qs = _base_queryset()
    if term:
        qs = qs.filter(term__iexact=term)
    if session:
        qs = qs.filter(session__iexact=session)
    if teacher_id:
        qs = qs.filter(teacher_id=teacher_id)
    if day:
        qs = qs.filter(day=day)

    groups: dict[tuple, list[TimetableEntry]] = defaultdict(list)
    for entry in qs:
        key = (entry.teacher_id, entry.day, entry.period, entry.term.lower(), entry.session.lower())
        groups[key].append(entry)

    conflicts: list[dict] = []
    for (_teacher_id, _day, _period, _term, _session), entries in groups.items():
        if len(entries) < 2:
            continue
        classes = {entry.school_class_id for entry in entries}
        if len(classes) < 2:
            # Same class can never be double-booked for the teacher in one slot.
            continue
        first = entries[0]
        conflicts.append(
            {
                "type": "teacher_double_booked",
                "severity": "warning",
                "message": (
                    f"{first.teacher.user.full_name} is double-booked on "
                    f"{first.day} period {first.period}: "
                    + ", ".join(entry.school_class.name for entry in entries)
                    + "."
                ),
                "teacher_id": first.teacher_id,
                "teacher_name": first.teacher.user.full_name,
                "day": first.day,
                "period": first.period,
                "term": first.term,
                "session": first.session,
                "conflicting_classes": [entry.school_class.name for entry in entries],
                "entries": [_serialize_conflict_entry(entry) for entry in entries],
            }
        )
    conflicts.sort(key=lambda item: (item["day"], item["period"], item["teacher_id"]))
    return conflicts
