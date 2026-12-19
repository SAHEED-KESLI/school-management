"""Grades. Lifecycle: draft -> submitted -> published -> locked."""
from decimal import Decimal

from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import Q

from .utils import CA1_MAX, CA2_MAX, EXAM_MAX, TOTAL_MAX, calculate_total, grade_for_total


class Grade(models.Model):
    STATUS_DRAFT = "draft"
    STATUS_SUBMITTED = "submitted"
    STATUS_PUBLISHED = "published"
    STATUS_LOCKED = "locked"
    STATUS_CHOICES = [
        ("draft", "Draft"),
        ("submitted", "Submitted"),
        ("published", "Published"),
        ("locked", "Locked"),
    ]
    GRADE_CHOICES = [
        ("A", "A"),
        ("B", "B"),
        ("C", "C"),
        ("D", "D"),
        ("E", "E"),
        ("F", "F"),
    ]

    student = models.ForeignKey(
        "students.Student", on_delete=models.CASCADE, related_name="grades"
    )
    subject = models.ForeignKey(
        "classes.Subject", on_delete=models.CASCADE, related_name="grades"
    )
    teacher = models.ForeignKey(
        "teachers.Teacher", on_delete=models.CASCADE, related_name="grades"
    )
    term = models.CharField(max_length=50)  # e.g. "Term 1" (or "2025/2026 Term 1")
    session = models.CharField(max_length=20, blank=True, default="")  # e.g. "2025/2026"

    ca1 = models.DecimalField(
        max_digits=5, decimal_places=2, default=Decimal("0"),
        validators=[MinValueValidator(0), MaxValueValidator(CA1_MAX)],
    )
    ca2 = models.DecimalField(
        max_digits=5, decimal_places=2, default=Decimal("0"),
        validators=[MinValueValidator(0), MaxValueValidator(CA2_MAX)],
    )
    exam = models.DecimalField(
        max_digits=5, decimal_places=2, default=Decimal("0"),
        validators=[MinValueValidator(0), MaxValueValidator(EXAM_MAX)],
    )
    total = models.DecimalField(
        max_digits=5, decimal_places=2, default=Decimal("0"),
        validators=[MinValueValidator(0), MaxValueValidator(TOTAL_MAX)],
        editable=False,
    )
    grade = models.CharField(max_length=2, choices=GRADE_CHOICES, blank=True, editable=False)
    position = models.PositiveIntegerField(null=True, blank=True)

    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default="draft")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]
        unique_together = [("student", "subject", "term", "session")]
        constraints = [
            models.CheckConstraint(condition=Q(ca1__gte=0, ca1__lte=20), name="grade_ca1_range"),
            models.CheckConstraint(condition=Q(ca2__gte=0, ca2__lte=20), name="grade_ca2_range"),
            models.CheckConstraint(condition=Q(exam__gte=0, exam__lte=60), name="grade_exam_range"),
        ]
        indexes = [
            models.Index(fields=["subject", "term", "session"]),
            models.Index(fields=["status"]),
        ]

    def save(self, *args, **kwargs):
        # Auto-calculate total (ca1 + ca2 + exam) and grade (A-F) on every save.
        self.total = calculate_total(self.ca1, self.ca2, self.exam)
        self.grade = grade_for_total(self.total)
        super().save(*args, **kwargs)

    @property
    def term_label(self) -> str:
        if self.session and self.session not in self.term:
            return f"{self.session} {self.term}"
        return self.term

    def __str__(self) -> str:
        return f"{self.student} - {self.subject} - {self.term} {self.session} ({self.total} {self.grade})"
