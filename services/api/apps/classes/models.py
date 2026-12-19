"""School classes, subjects and the class-subject-teacher assignment matrix."""
from django.db import models


class SchoolClass(models.Model):
    name = models.CharField(max_length=20, unique=True)  # e.g. "JSS 2A", "SS1A"
    level = models.CharField(max_length=20)  # e.g. "JSS 2", "SS 1"
    arm = models.CharField(max_length=5)  # e.g. "A", "B"
    class_teacher = models.ForeignKey(
        "teachers.Teacher",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="classes_taught",
    )
    capacity = models.PositiveIntegerField(default=40)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        unique_together = [("level", "arm")]

    def __str__(self) -> str:
        return self.name


class Subject(models.Model):
    name = models.CharField(max_length=100)  # e.g. "Mathematics"
    code = models.CharField(max_length=20, unique=True)  # e.g. "MTH101"
    school_class = models.ForeignKey(
        SchoolClass,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="subjects",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return f"{self.name} ({self.code})"


class ClassSubjectAssignment(models.Model):
    school_class = models.ForeignKey(
        SchoolClass, on_delete=models.CASCADE, related_name="subject_assignments"
    )
    subject = models.ForeignKey(
        Subject, on_delete=models.CASCADE, related_name="class_assignments"
    )
    teacher = models.ForeignKey(
        "teachers.Teacher", on_delete=models.CASCADE, related_name="subject_assignments"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["school_class__name", "subject__name"]
        unique_together = [("school_class", "subject", "teacher")]

    def __str__(self) -> str:
        return f"{self.school_class} - {self.subject} ({self.teacher})"
