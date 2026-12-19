"""Admin registration for users app."""
from django.contrib import admin

from .models import Parent, PasswordResetOTP, User


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ("id", "email", "role", "first_name", "last_name", "is_active")
    list_filter = ("role", "is_active")
    search_fields = ("email", "first_name", "last_name")


@admin.register(Parent)
class ParentAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "phone", "occupation")


@admin.register(PasswordResetOTP)
class PasswordResetOTPAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "expires_at", "used_at", "created_at")
