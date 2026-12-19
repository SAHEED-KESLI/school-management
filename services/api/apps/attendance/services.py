"""Write services for attendance. Statuses ONLY: Present | Absent | Late | Excused."""
from django.db import transaction
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.classes.models import SchoolClass, Subject
from apps.classes.selectors import get_teacher_profile, teacher_can_access_class
from apps.students.models import Student

from .models import Attendance


def _ensure_can_mark(actor, school_class: SchoolClass) -> None:
    if actor.role == "admin":
        return
    if actor.role == "teacher":
        teacher = get_teacher_profile(actor)
        if teacher is None or not teacher_can_access_class(teacher, school_class.id):
            raise PermissionDenied("You can only mark attendance for your own classes.")
        return
    raise PermissionDenied("Only teachers can submit attendance.")


@transaction.atomic
def submit_attendance(actor, data: dict) -> tuple[SchoolClass, list[Attendance]]:
    """Bulk upsert attendance records for a class on a date."""
    school_class = SchoolClass.objects.filter(pk=data["class_id"]).first()
    if school_class is None:
        raise ValidationError({"class_id": ["Class not found."]})
    _ensure_can_mark(actor, school_class)

    date = data["date"]
    records = data["records"]
    top_subject_id = data.get("subject_id")

    errors: dict[str, list[str]] = {}

    student_ids = {record["student_id"] for record in records}
    students = {student.id: student for student in Student.objects.filter(id__in=student_ids)}
    for record in records:
        student = students.get(record["student_id"])
        if student is None:
            errors.setdefault("records", []).append(
                f"Student {record['student_id']} not found."
            )
        elif student.school_class_id != school_class.id:
            errors.setdefault("records", []).append(
                f"{student.full_name} is not enrolled in {school_class.name}."
            )

    subject_ids = {sid for sid in [top_subject_id] if sid is not None}
    subject_ids.update(
        record["subject_id"]
        for record in records
        if record.get("subject_id") is not None
    )
    existing_subject_ids = set(
        Subject.objects.filter(id__in=subject_ids).values_list("id", flat=True)
    )
    missing_subject_ids = sorted(subject_ids - existing_subject_ids)
    if missing_subject_ids:
        errors.setdefault("subject_id", []).append(
            f"Unknown subject ids: {missing_subject_ids}."
        )

    if errors:
        raise ValidationError(errors)

    saved: list[Attendance] = []
    for record in records:
        if "subject_id" in record:
            subject_id = record["subject_id"]
        else:
            subject_id = top_subject_id
        attendance, _created = Attendance.objects.update_or_create(
            student_id=record["student_id"],
            date=date,
            subject_id=subject_id,
            defaults={
                "school_class": school_class,
                "status": record["status"],
                "marked_by": actor,
            },
        )
        saved.append(attendance)
    return school_class, saved


@transaction.atomic
def update_attendance(actor, attendance: Attendance, data: dict) -> Attendance:
    _ensure_can_mark(actor, attendance.school_class)
    if "status" in data and data["status"] is not None:
        attendance.status = data["status"]
    if "subject_id" in data:
        subject_id = data.get("subject_id")
        if subject_id is not None and not Subject.objects.filter(pk=subject_id).exists():
            raise ValidationError({"subject_id": ["Subject not found."]})
        attendance.subject_id = subject_id
    attendance.marked_by = actor
    attendance.save()
    return attendance
