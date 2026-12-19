"""Admin registration for students app."""
from django.contrib import admin

from .models import Student


@admin.register(Student)
class StudentAdmin(admin.ModelAdmin):
    list_display = ("id", "admission_no", "first_name", "last_name", "school_class", "status")
    list_filter = ("status", "school_class")
    search_fields = ("admission_no", "first_name", "last_name")
