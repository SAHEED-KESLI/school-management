"""Write services for grades.

Rules:
- CA1(20) + CA2(20) + Exam(60) = Total(100) -> Grade(A-F) -> Position (auto, backend).
- Lifecycle: draft -> submitted -> published -> locked.
- Once locked (or published), a teacher CANNOT edit -> 403.
"""
from decimal import Decimal

from django.db import transaction
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError

from apps.classes.models import ClassSubjectAssignment, SchoolClass, Subject
from apps.classes.selectors import (
    get_teacher_class_ids,
    get_teacher_profile,
    teacher_can_grade,
)
from apps.students.models import Student
from apps.teachers.models import Teacher

from .models import Grade
from .selectors import get_grade_by_id
from .utils import normalize_term_session

LOCKED_STATUSES = (Grade.STATUS_PUBLISHED, Grade.STATUS_LOCKED)


def _resolve_student(student_id: int) -> Student:
    student = (
        Student.objects.select_related("school_class").filter(pk=student_id).first()
    )
    if student is None:
        raise ValidationError({"student_id": ["Student not found."]})
    return student


def _resolve_subject(subject_id: int) -> Subject:
    subject = Subject.objects.filter(pk=subject_id).first()
    if subject is None:
        raise ValidationError({"subject_id": ["Subject not found."]})
    return subject


def _resolve_teacher_for_actor(actor, student: Student, subject: Subject, requested_teacher_id=None) -> Teacher:
    if actor.role == "teacher":
        teacher = get_teacher_profile(actor)
        if teacher is None:
            raise PermissionDenied("Teacher profile not found for this account.")
        if not teacher_can_grade(teacher, subject.id, student.school_class_id):
            raise PermissionDenied(
                "You can only enter grades for subjects and classes assigned to you."
            )
        return teacher

    if actor.role == "admin":
        if requested_teacher_id:
            teacher = Teacher.objects.filter(pk=requested_teacher_id).first()
            if teacher is None:
                raise ValidationError({"teacher_id": ["Teacher not found."]})
            return teacher
        # Resolve a sensible default teacher: class-subject assignment -> class teacher -> subject teacher
        assignment = (
            ClassSubjectAssignment.objects.select_related("teacher")
            .filter(school_class_id=student.school_class_id, subject=subject)
            .order_by("id")
            .first()
        )
        if assignment:
            return assignment.teacher
        if student.school_class_id and student.school_class and student.school_class.class_teacher_id:
            return student.school_class.class_teacher
        teacher = Teacher.objects.filter(subjects=subject).order_by("id").first()
        if teacher:
            return teacher
        raise ValidationError({"teacher_id": ["A teacher is required for this grade entry."]})

    raise PermissionDenied("You do not have permission to perform this action.")


def recalculate_positions(subject_id: int, term: str, session: str, class_id: int | None) -> None:
    """Auto-compute subject position within a class for (subject, term, session).

    Competition ranking: tied totals share a position (1, 2, 2, 4).
    """
    if not class_id:
        return
    grades = list(
        Grade.objects.filter(
            subject_id=subject_id,
            term=term,
            session=session,
            student__school_class_id=class_id,
        ).order_by("-total", "id")
    )
    to_update: list[Grade] = []
    rank = 0
    previous_total = None
    for index, grade in enumerate(grades, start=1):
        total = grade.total
        if previous_total is None or total != previous_total:
            rank = index
            previous_total = total
        if grade.position != rank:
            grade.position = rank
            to_update.append(grade)
    if to_update:
        Grade.objects.bulk_update(to_update, ["position"])


def _upsert_grade(
    actor,
    *,
    student: Student,
    subject: Subject,
    term: str,
    session: str,
    ca1,
    ca2,
    exam,
    requested_teacher_id=None,
) -> tuple[Grade, int | None]:
    existing = (
        Grade.objects.select_related("student__school_class", "subject", "teacher__user")
        .filter(student=student, subject=subject, term=term, session=session)
        .first()
    )

    if existing is not None and existing.status in LOCKED_STATUSES:
        raise PermissionDenied("Results are locked and can no longer be edited.")

    if actor.role == "teacher":
        # Always validate teacher permission, even when a record already exists.
        _resolve_teacher_for_actor(actor, student, subject)
        teacher = existing.teacher if existing is not None else _resolve_teacher_for_actor(actor, student, subject)
    else:
        teacher = existing.teacher if existing is not None else _resolve_teacher_for_actor(
            actor, student, subject, requested_teacher_id
        )

    if existing is None:
        grade = Grade(
            student=student,
            subject=subject,
            teacher=teacher,
            term=term,
            session=session,
            ca1=Decimal(ca1),
            ca2=Decimal(ca2),
            exam=Decimal(exam),
            status=Grade.STATUS_DRAFT,
        )
        grade.save()
        return grade, student.school_class_id

    existing.ca1 = Decimal(ca1)
    existing.ca2 = Decimal(ca2)
    existing.exam = Decimal(exam)
    existing.teacher = teacher
    existing.save()
    return existing, student.school_class_id


@transaction.atomic
def save_single_grade(actor, data: dict, requested_teacher_id=None) -> Grade:
    term, session = normalize_term_session(data.get("term"), data.get("session"))
    if not term:
        raise ValidationError({"term": ["This field is required."]})
    student = _resolve_student(data["student_id"])
    subject = _resolve_subject(data["subject_id"])
    grade, class_id = _upsert_grade(
        actor,
        student=student,
        subject=subject,
        term=term,
        session=session,
        ca1=data["ca1"],
        ca2=data["ca2"],
        exam=data["exam"],
        requested_teacher_id=requested_teacher_id,
    )
    recalculate_positions(subject.id, term, session, class_id)
    return get_grade_by_id(grade.pk)


@transaction.atomic
def save_grade_sheet(actor, data: dict) -> list[Grade]:
    """Bulk save draft rows for a subject sheet (class + term)."""
    term, session = normalize_term_session(data.get("term"), data.get("session"))
    if not term:
        raise ValidationError({"term": ["This field is required."]})
    subject = _resolve_subject(data["subject_id"])
    records = data["records"]

    student_ids = [record["student_id"] for record in records]
    students = {
        student.id: student
        for student in Student.objects.select_related("school_class").filter(id__in=student_ids)
    }
    errors: dict[str, list[str]] = {}
    for record in records:
        if record["student_id"] not in students:
            errors.setdefault("records", []).append(
                f"Student {record['student_id']} not found."
            )
    if errors:
        raise ValidationError(errors)

    class_ids = {students[record["student_id"]].school_class_id for record in records}
    class_id = data.get("class_id") or next(iter(class_ids), None)
    if class_id is None:
        raise ValidationError({"class_id": ["This field is required."]})
    if not SchoolClass.objects.filter(pk=class_id).exists():
        raise ValidationError({"class_id": ["Class not found."]})
    if any(student.school_class_id != class_id for student in students.values()):
        raise ValidationError({"records": ["All students must belong to the selected class."]})

    if actor.role == "teacher":
        teacher = get_teacher_profile(actor)
        if teacher is None or not teacher_can_grade(teacher, subject.id, class_id):
            raise PermissionDenied(
                "You can only enter grades for subjects and classes assigned to you."
            )
    elif actor.role != "admin":
        raise PermissionDenied("You do not have permission to perform this action.")

    grade_ids: list[int] = []
    for record in records:
        grade, _class_id = _upsert_grade(
            actor,
            student=students[record["student_id"]],
            subject=subject,
            term=term,
            session=session,
            ca1=record["ca1"],
            ca2=record["ca2"],
            exam=record["exam"],
        )
        grade_ids.append(grade.pk)

    recalculate_positions(subject.id, term, session, class_id)
    return list(
        Grade.objects.select_related("student__school_class", "subject", "teacher__user")
        .filter(pk__in=grade_ids)
        .order_by("position", "id")
    )


@transaction.atomic
def update_grade(actor, grade: Grade, data: dict) -> Grade:
    if grade.status in LOCKED_STATUSES:
        raise PermissionDenied("Results are locked and can no longer be edited.")
    if actor.role == "teacher":
        teacher = get_teacher_profile(actor)
        if teacher is None:
            raise PermissionDenied("Teacher profile not found for this account.")
        allowed = grade.teacher_id == teacher.id or teacher_can_grade(
            teacher, grade.subject_id, grade.student.school_class_id
        )
        if not allowed:
            raise PermissionDenied("You can only edit grades for your own subjects and classes.")
    elif actor.role != "admin":
        raise PermissionDenied("You do not have permission to perform this action.")

    for field in ("ca1", "ca2", "exam"):
        if field in data and data[field] is not None:
            setattr(grade, field, data[field])
    grade.save()
    recalculate_positions(
        grade.subject_id, grade.term, grade.session, grade.student.school_class_id
    )
    return get_grade_by_id(grade.pk)


@transaction.atomic
def submit_grade(actor, grade: Grade) -> Grade:
    teacher = get_teacher_profile(actor)
    if teacher is None or grade.teacher_id != teacher.id:
        raise PermissionDenied("You can only submit your own grade entries.")
    if grade.status in LOCKED_STATUSES:
        raise PermissionDenied("Locked results cannot be changed.")
    if grade.status == Grade.STATUS_SUBMITTED:
        return grade
    grade.status = Grade.STATUS_SUBMITTED
    grade.save(update_fields=["status", "updated_at"])
    return get_grade_by_id(grade.pk)


@transaction.atomic
def submit_grade_sheet(actor, data: dict) -> list[Grade]:
    """Submit all draft grades for a subject sheet (teacher's own entries)."""
    teacher = get_teacher_profile(actor)
    if teacher is None:
        raise PermissionDenied("Teacher profile not found for this account.")
    term, session = normalize_term_session(data.get("term"), data.get("session"))
    if not term:
        raise ValidationError({"term": ["This field is required."]})
    subject = _resolve_subject(data["subject_id"])

    qs = Grade.objects.filter(
        teacher=teacher,
        subject=subject,
        term=term,
        status=Grade.STATUS_DRAFT,
    )
    if session:
        qs = qs.filter(session=session)
    if data.get("class_id"):
        qs = qs.filter(student__school_class_id=data["class_id"])

    grade_ids = list(qs.values_list("id", flat=True))
    if grade_ids:
        Grade.objects.filter(id__in=grade_ids).update(status=Grade.STATUS_SUBMITTED)
    return list(
        Grade.objects.select_related("student__school_class", "subject", "teacher__user")
        .filter(id__in=grade_ids)
        .order_by("position", "id")
    )


@transaction.atomic
def publish_and_lock(actor, data: dict) -> dict:
    """Admin: Publish & Lock results for a term (optionally class/subject)."""
    if actor.role != "admin":
        raise PermissionDenied("Only admins can publish and lock results.")
    term, session = normalize_term_session(data.get("term"), data.get("session"))
    if not term:
        raise ValidationError({"term": ["This field is required."]})

    qs = Grade.objects.select_related("student__school_class", "subject", "teacher__user").filter(
        term__iexact=term
    )
    if session:
        qs = qs.filter(session__iexact=session)
    if data.get("class_id"):
        qs = qs.filter(student__school_class_id=data["class_id"])
    if data.get("subject_id"):
        qs = qs.filter(subject_id=data["subject_id"])

    grade_ids = list(qs.filter(~models_q_locked()).values_list("id", flat=True))
    if not grade_ids:
        return {"count": 0, "status": Grade.STATUS_LOCKED, "records": []}

    # Recalculate positions for every affected (subject, term, session, class) group.
    groups = (
        Grade.objects.filter(id__in=grade_ids)
        .values_list("subject_id", "term", "session", "student__school_class_id")
        .distinct()
    )
    for subject_id, group_term, group_session, class_id in groups:
        recalculate_positions(subject_id, group_term, group_session, class_id)

    Grade.objects.filter(id__in=grade_ids).update(status=Grade.STATUS_LOCKED)
    records = list(
        Grade.objects.select_related("student__school_class", "subject", "teacher__user")
        .filter(id__in=grade_ids)
        .order_by("student__school_class__name", "subject__name", "position", "id")
    )
    return {"count": len(records), "status": Grade.STATUS_LOCKED, "records": records}


def models_q_locked():
    from django.db.models import Q

    return Q(status=Grade.STATUS_LOCKED)
