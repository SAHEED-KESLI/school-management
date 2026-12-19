"""Admin registration for attendance app."""
from django.contrib import admin

from .models import Attendance


@admin.register(Attendance)
class AttendanceAdmin(admin.ModelAdmin):
    list_display = ("id", "student", "school_class", "date", "status", "marked_by")
    list_filter = ("status", "date", "school_class")
