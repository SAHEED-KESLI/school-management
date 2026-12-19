"""Admin registration for classes app."""
from django.contrib import admin

from .models import ClassSubjectAssignment, SchoolClass, Subject


@admin.register(SchoolClass)
class SchoolClassAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "level", "arm", "class_teacher", "capacity")


@admin.register(Subject)
class SubjectAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "code", "school_class")


@admin.register(ClassSubjectAssignment)
class ClassSubjectAssignmentAdmin(admin.ModelAdmin):
    list_display = ("id", "school_class", "subject", "teacher")
