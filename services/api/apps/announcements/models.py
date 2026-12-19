"""Announcements with audience targeting and auto recipient_count."""
from django.conf import settings
from django.db import models


class Announcement(models.Model):
    AUDIENCE_WHOLE_SCHOOL = "whole_school"
    AUDIENCE_PARENTS_ONLY = "parents_only"
    AUDIENCE_SPECIFIC_CLASS = "specific_class"
    AUDIENCE_CHOICES = [
        ("whole_school", "Whole School"),
        ("parents_only", "Parents Only"),
        ("specific_class", "Specific Class"),
    ]

    title = models.CharField(max_length=200)
    body = models.TextField()
    audience = models.CharField(max_length=20, choices=AUDIENCE_CHOICES)
    target_class = models.ForeignKey(
        "classes.SchoolClass",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="announcements",
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="announcements"
    )
    recipient_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return f"{self.title} ({self.audience})"
