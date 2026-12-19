"""Admin registration for teachers app."""
from django.contrib import admin

from .models import Teacher


@admin.register(Teacher)
class TeacherAdmin(admin.ModelAdmin):
    list_display = ("id", "employee_id", "user", "is_class_teacher")
    exclude = ("salary",)  # salary is private - not editable in bulk admin list either
