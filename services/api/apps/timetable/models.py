"""Weekly timetable entries with teacher double-booking detection."""
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class TimetableEntry(models.Model):
    DAY_CHOICES = [
        ("Mon", "Mon"),
        ("Tue", "Tue"),
        ("Wed", "Wed"),
        ("Thu", "Thu"),
        ("Fri", "Fri"),
    ]

    school_class = models.ForeignKey(
        "classes.SchoolClass", on_delete=models.CASCADE, related_name="timetable_entries"
    )
    subject = models.ForeignKey(
        "classes.Subject", on_delete=models.CASCADE, related_name="timetable_entries"
    )
    teacher = models.ForeignKey(
        "teachers.Teacher", on_delete=models.CASCADE, related_name="timetable_entries"
    )
    day = models.CharField(max_length=3, choices=DAY_CHOICES)
    period = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(8)]
    )
    start_time = models.TimeField()
    end_time = models.TimeField()
    term = models.CharField(max_length=50, default="Term 1")
    session = models.CharField(max_length=20, default="2025/2026")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["day", "period", "id"]
        unique_together = [("school_class", "day", "period", "term", "session")]

    def __str__(self) -> str:
        return f"{self.school_class} - {self.day} P{self.period} - {self.subject} ({self.teacher})"
