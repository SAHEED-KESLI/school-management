"""Write services for classes, subjects and class-subject assignments."""
from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.teachers.models import Teacher

from .models import ClassSubjectAssignment, SchoolClass, Subject


def _resolve_teacher(teacher_id) -> Teacher | None:
    if teacher_id in (None, ""):
        return None
    teacher = Teacher.objects.filter(pk=teacher_id).first()
    if teacher is None:
        raise ValidationError({"class_teacher_id": ["Teacher not found."]})
    return teacher


def _sync_class_teacher_flag(teacher: Teacher | None) -> None:
    if teacher is None:
        return
    teacher.is_class_teacher = teacher.classes_taught.exists()
    teacher.save(update_fields=["is_class_teacher"])


@transaction.atomic
def create_class(data: dict) -> SchoolClass:
    name = data["name"].strip()
    level = data["level"].strip()
    arm = data["arm"].strip().upper()

    errors = {}
    if SchoolClass.objects.filter(name__iexact=name).exists():
        errors["name"] = ["A class with this name already exists."]
    if SchoolClass.objects.filter(level__iexact=level, arm__iexact=arm).exists():
        errors["arm"] = ["A class with this level and arm already exists."]
    if errors:
        raise ValidationError(errors)

    teacher = _resolve_teacher(data.get("class_teacher_id"))
    school_class = SchoolClass.objects.create(
        name=name,
        level=level,
        arm=arm,
        capacity=data.get("capacity") or 40,
        class_teacher=teacher,
    )
    _sync_class_teacher_flag(teacher)
    return school_class


@transaction.atomic
def update_class(school_class: SchoolClass, data: dict) -> SchoolClass:
    previous_teacher = school_class.class_teacher

    for field in ("name", "level", "arm", "capacity"):
        if field in data and data[field] is not None:
            value = data[field]
            setattr(school_class, field, value.strip() if isinstance(value, str) else value)

    new_teacher = previous_teacher
    if "class_teacher_id" in data:
        new_teacher = _resolve_teacher(data.get("class_teacher_id"))
        school_class.class_teacher = new_teacher

    school_class.save()
    _sync_class_teacher_flag(previous_teacher)
    if new_teacher and new_teacher.pk != getattr(previous_teacher, "pk", None):
        _sync_class_teacher_flag(new_teacher)
    return school_class


@transaction.atomic
def create_subject(data: dict) -> Subject:
    name = data["name"].strip()
    code = data["code"].strip().upper()
    errors = {}
    if Subject.objects.filter(code__iexact=code).exists():
        errors["code"] = ["A subject with this code already exists."]
    school_class = None
    if data.get("class_id"):
        school_class = SchoolClass.objects.filter(pk=data["class_id"]).first()
        if school_class is None:
            errors["class_id"] = ["Class not found."]
    if errors:
        raise ValidationError(errors)
    return Subject.objects.create(name=name, code=code, school_class=school_class)


@transaction.atomic
def create_class_subject_assignment(data: dict) -> tuple[ClassSubjectAssignment, bool]:
    errors = {}
    school_class = SchoolClass.objects.filter(pk=data.get("class_id")).first()
    if school_class is None:
        errors["class_id"] = ["Class not found."]
    subject = Subject.objects.filter(pk=data.get("subject_id")).first()
    if subject is None:
        errors["subject_id"] = ["Subject not found."]
    teacher = Teacher.objects.filter(pk=data.get("teacher_id")).first()
    if teacher is None:
        errors["teacher_id"] = ["Teacher not found."]
    if errors:
        raise ValidationError(errors)

    assignment, created = ClassSubjectAssignment.objects.get_or_create(
        school_class=school_class, subject=subject, teacher=teacher
    )
    teacher.subjects.add(subject)
    return assignment, created
