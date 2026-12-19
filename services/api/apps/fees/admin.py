"""Admin registration for fees app."""
from django.contrib import admin

from .models import FeeItem, Invoice, Payment


@admin.register(FeeItem)
class FeeItemAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "amount", "term", "session", "school_class")


@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = ("id", "student", "fee_item", "term", "total", "amount_paid", "status", "due_date")
    list_filter = ("status", "term")


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("id", "reference", "invoice", "amount", "channel", "status", "paid_at")
    list_filter = ("status", "channel")
    search_fields = ("reference",)
