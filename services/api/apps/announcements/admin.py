"""Admin registration for announcements app."""
from django.contrib import admin

from .models import Announcement


@admin.register(Announcement)
class AnnouncementAdmin(admin.ModelAdmin):
    list_display = ("id", "title", "audience", "target_class", "recipient_count", "created_by", "created_at")
    list_filter = ("audience",)
