"""Admin registration for timetable app."""
from django.contrib import admin

from .models import TimetableEntry


@admin.register(TimetableEntry)
class TimetableEntryAdmin(admin.ModelAdmin):
    list_display = ("id", "school_class", "day", "period", "subject", "teacher", "term", "session")
    list_filter = ("day", "term", "session", "school_class")
