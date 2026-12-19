"""Teacher profile. salary is PRIVATE - never exposed in list APIs."""
from django.conf import settings
from django.db import models


class Teacher(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        limit_choices_to={"role": "teacher"},
        related_name="teacher_profile",
    )
    employee_id = models.CharField(max_length=20, unique=True)
    # PRIVATE: never returned by GET /api/v1/teachers/ list. Only /teachers/me/ (self).
    salary = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    subjects = models.ManyToManyField(
        "classes.Subject", blank=True, related_name="teachers"
    )
    is_class_teacher = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]

    def __str__(self) -> str:
        return f"{self.employee_id} - {self.user.full_name}"
