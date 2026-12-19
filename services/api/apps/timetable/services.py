"""Write services for timetable entries with double-booking detection.

A teacher double-booked on the same day + period (+ term/session) in another
class raises ConflictError (409) with the conflicting entries in `data`.
"""
from datetime import time

from django.db import transaction
from rest_framework.exceptions import NotFound, ValidationError

from apps.classes.models import SchoolClass, Subject
from apps.teachers.models import Teacher
from config.exceptions import ConflictError

from . import selectors
from .models import TimetableEntry

# Default 40-minute periods with a mid-morning break after period 4.
PERIOD_TIMES = {
    1: (time(8, 0), time(8, 40)),
    2: (time(8, 40), time(9, 20)),
    3: (time(9, 20), time(10, 0)),
    4: (time(10, 0), time(10, 40)),
    5: (time(11, 0), time(11, 40)),
    6: (time(11, 40), time(12, 20)),
    7: (time(12, 20), time(13, 0)),
    8: (time(13, 0), time(13, 40)),
}


def _resolve_refs(data: dict) -> tuple[SchoolClass, Subject, Teacher]:
    errors: dict[str, list[str]] = {}
    school_class = SchoolClass.objects.filter(pk=data.get("class_id")).first()
    if school_class is None:
        errors["class_id"] = ["Class not found."]
    subject = Subject.objects.select_related("school_class").filter(pk=data.get("subject_id")).first()
    if subject is None:
        errors["subject_id"] = ["Subject not found."]
    teacher = Teacher.objects.select_related("user").filter(pk=data.get("teacher_id")).first()
    if teacher is None:
        errors["teacher_id"] = ["Teacher not found."]
    if errors:
        raise ValidationError(errors)
    return school_class, subject, teacher


def _resolve_times(period: int, start_time, end_time):
    default_start, default_end = PERIOD_TIMES.get(period, (time(8, 0), time(8, 40)))
    start = start_time or default_start
    end = end_time or default_end
    if end <= start:
        raise ValidationError({"end_time": ["End time must be after start time."]})
    return start, end


def _serialize_conflict(entry: TimetableEntry) -> dict:
    return {
        "id": entry.id,
        "class_id": entry.school_class_id,
        "class_name": entry.school_class.name,
        "subject_id": entry.subject_id,
        "subject_name": entry.subject.name,
        "teacher_id": entry.teacher_id,
        "teacher_name": entry.teacher.user.full_name,
        "day": entry.day,
        "period": entry.period,
        "start_time": entry.start_time.strftime("%H:%M"),
        "end_time": entry.end_time.strftime("%H:%M"),
        "term": entry.term,
        "session": entry.session,
    }


def _check_teacher_conflict(
    *,
    teacher: Teacher,
    day: str,
    period: int,
    term: str,
    session: str,
    school_class: SchoolClass,
    subject: Subject,
    exclude_entry_id: int | None = None,
) -> None:
    existing = selectors.find_teacher_conflicts(
        teacher_id=teacher.id,
        day=day,
        period=period,
        term=term,
        session=session,
        exclude_entry_id=exclude_entry_id,
    )
    conflicting = [
        entry for entry in existing if entry.school_class_id != school_class.id
    ] or existing
    if not conflicting:
        return
    conflict = conflicting[0]
    message = (
        f"Teacher double-booking: {teacher.user.full_name} is already scheduled for "
        f"{conflict.school_class.name} ({conflict.subject.name}) on {day} period {period}"
        f" ({term}, {session}). {subject.name} for {school_class.name} conflicts."
    )
    raise ConflictError(
        message,
        data={
            "type": "teacher_double_booked",
            "conflict": True,
            "teacher_id": teacher.id,
            "teacher_name": teacher.user.full_name,
            "day": day,
            "period": period,
            "term": term,
            "session": session,
            "requested": {
                "class_id": school_class.id,
                "class_name": school_class.name,
                "subject_id": subject.id,
                "subject_name": subject.name,
            },
            "conflicts": [_serialize_conflict(entry) for entry in conflicting],
        },
    )


def _check_class_slot(
    *,
    school_class: SchoolClass,
    day: str,
    period: int,
    term: str,
    session: str,
    exclude_entry_id: int | None = None,
) -> None:
    existing = selectors.find_class_slot_entry(
        class_id=school_class.id,
        day=day,
        period=period,
        term=term,
        session=session,
        exclude_entry_id=exclude_entry_id,
    )
    if existing is None:
        return
    raise ConflictError(
        f"{school_class.name} already has {existing.subject.name} on {day} period {period}.",
        data={
            "type": "class_slot_occupied",
            "conflict": True,
            "day": day,
            "period": period,
            "term": term,
            "session": session,
            "conflicts": [_serialize_conflict(existing)],
        },
    )


def _validate_day_period(day: str, period: int) -> None:
    valid_days = {choice[0] for choice in TimetableEntry.DAY_CHOICES}
    if day not in valid_days:
        raise ValidationError({"day": [f"Day must be one of {sorted(valid_days)}."]})
    if not 1 <= int(period) <= 8:
        raise ValidationError({"period": ["Period must be between 1 and 8."]})


@transaction.atomic
def create_entry(data: dict) -> TimetableEntry:
    school_class, subject, teacher = _resolve_refs(data)
    day = data["day"]
    period = int(data["period"])
    term = data.get("term") or "Term 1"
    session = data.get("session") or "2025/2026"
    _validate_day_period(day, period)
    start, end = _resolve_times(period, data.get("start_time"), data.get("end_time"))

    _check_class_slot(
        school_class=school_class, day=day, period=period, term=term, session=session
    )
    _check_teacher_conflict(
        teacher=teacher,
        day=day,
        period=period,
        term=term,
        session=session,
        school_class=school_class,
        subject=subject,
    )

    return TimetableEntry.objects.create(
        school_class=school_class,
        subject=subject,
        teacher=teacher,
        day=day,
        period=period,
        start_time=start,
        end_time=end,
        term=term,
        session=session,
    )


@transaction.atomic
def update_entry(entry: TimetableEntry, data: dict) -> TimetableEntry:
    merged = {
        "class_id": data.get("class_id", entry.school_class_id),
        "subject_id": data.get("subject_id", entry.subject_id),
        "teacher_id": data.get("teacher_id", entry.teacher_id),
        "day": data.get("day", entry.day),
        "period": int(data.get("period", entry.period)),
        "term": (data.get("term") or entry.term).strip() or entry.term,
        "session": (data.get("session") or entry.session).strip() or entry.session,
    }
    school_class, subject, teacher = _resolve_refs(merged)
    _validate_day_period(merged["day"], merged["period"])

    if "start_time" in data or "end_time" in data or "period" in data:
        start, end = _resolve_times(
            merged["period"],
            data.get("start_time") if "start_time" in data else entry.start_time,
            data.get("end_time") if "end_time" in data else entry.end_time,
        )
    else:
        start, end = entry.start_time, entry.end_time

    _check_class_slot(
        school_class=school_class,
        day=merged["day"],
        period=merged["period"],
        term=merged["term"],
        session=merged["session"],
        exclude_entry_id=entry.pk,
    )
    _check_teacher_conflict(
        teacher=teacher,
        day=merged["day"],
        period=merged["period"],
        term=merged["term"],
        session=merged["session"],
        school_class=school_class,
        subject=subject,
        exclude_entry_id=entry.pk,
    )

    entry.school_class = school_class
    entry.subject = subject
    entry.teacher = teacher
    entry.day = merged["day"]
    entry.period = merged["period"]
    entry.term = merged["term"]
    entry.session = merged["session"]
    entry.start_time = start
    entry.end_time = end
    entry.save()
    return entry


@transaction.atomic
def save_entries(entries: list[dict]) -> list[TimetableEntry]:
    """Bulk upsert for the interactive period grid (atomic: all or nothing)."""
    saved: list[TimetableEntry] = []
    for payload in entries:
        entry_id = payload.pop("id", None)
        if entry_id is not None:
            entry = selectors.get_entry_by_id(entry_id)
            if entry is None:
                raise NotFound(f"Timetable entry {entry_id} not found.")
            saved.append(update_entry(entry, payload))
        else:
            saved.append(create_entry(payload))
    return saved
