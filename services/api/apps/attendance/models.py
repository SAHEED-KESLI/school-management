"""Attendance records. Statuses ONLY: Present | Absent | Late | Excused."""
from django.conf import settings
from django.db import models
from django.db.models import Q


class Attendance(models.Model):
    STATUS_PRESENT = "Present"
    STATUS_ABSENT = "Absent"
    STATUS_LATE = "Late"
    STATUS_EXCUSED = "Excused"
    STATUS_CHOICES = [
        (STATUS_PRESENT, "Present"),
        (STATUS_ABSENT, "Absent"),
        (STATUS_LATE, "Late"),
        (STATUS_EXCUSED, "Excused"),
    ]

    student = models.ForeignKey(
        "students.Student", on_delete=models.CASCADE, related_name="attendance_records"
    )
    school_class = models.ForeignKey(
        "classes.SchoolClass", on_delete=models.CASCADE, related_name="attendance_records"
    )
    subject = models.ForeignKey(
        "classes.Subject",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="attendance_records",
    )
    date = models.DateField()
    status = models.CharField(max_length=10, choices=STATUS_CHOICES)
    marked_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="attendance_marked",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date", "student__first_name", "student__last_name"]
        constraints = [
            # UNIQUE(student, date, subject) - subject optional (nullable)
            models.UniqueConstraint(
                fields=["student", "date", "subject"],
                condition=Q(subject__isnull=False),
                name="uniq_attendance_student_date_subject",
            ),
            models.UniqueConstraint(
                fields=["student", "date"],
                condition=Q(subject__isnull=True),
                name="uniq_attendance_student_date_no_subject",
            ),
        ]
        indexes = [
            models.Index(fields=["school_class", "date"]),
            models.Index(fields=["student", "date"]),
        ]

    def __str__(self) -> str:
        return f"{self.student} - {self.date} - {self.status}"
