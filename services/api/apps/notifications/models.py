"""In-app notifications for every user."""
from django.conf import settings
from django.db import models


class Notification(models.Model):
    TYPE_GENERAL = "general"
    TYPE_PAYMENT = "payment"
    TYPE_RESULTS = "results"
    TYPE_ATTENDANCE = "attendance"
    TYPE_ANNOUNCEMENT = "announcement"
    TYPE_CHOICES = [
        ("general", "General"),
        ("payment", "Payment"),
        ("results", "Results"),
        ("attendance", "Attendance"),
        ("announcement", "Announcement"),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications"
    )
    title = models.CharField(max_length=200)
    body = models.TextField()
    is_read = models.BooleanField(default=False)
    type = models.CharField(max_length=20, choices=TYPE_CHOICES, default="general")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["user", "is_read"])]

    def __str__(self) -> str:
        return f"{self.user.email}: {self.title}"
