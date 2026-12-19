"""Admin registration for grades app."""
from django.contrib import admin

from .models import Grade


@admin.register(Grade)
class GradeAdmin(admin.ModelAdmin):
    list_display = ("id", "student", "subject", "term", "session", "total", "grade", "position", "status")
    list_filter = ("status", "term", "subject")
    search_fields = ("student__first_name", "student__last_name", "student__admission_no")
