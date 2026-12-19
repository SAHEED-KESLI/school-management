"""Fee items, invoices and Paystack payments."""
from decimal import Decimal

from django.db import models


class FeeItem(models.Model):
    name = models.CharField(max_length=100)  # e.g. "Tuition Fee"
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    term = models.CharField(max_length=50)  # e.g. "Term 1"
    session = models.CharField(max_length=20, default="2025/2026")
    school_class = models.ForeignKey(
        "classes.SchoolClass", on_delete=models.CASCADE, related_name="fee_items"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]

    def __str__(self) -> str:
        return f"{self.name} - {self.school_class} - {self.term}"


class Invoice(models.Model):
    STATUS_PENDING = "pending"
    STATUS_PARTIAL = "partial"
    STATUS_PAID = "paid"
    STATUS_OVERDUE = "overdue"
    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("partial", "Partial"),
        ("paid", "Paid"),
        ("overdue", "Overdue"),
    ]

    student = models.ForeignKey(
        "students.Student", on_delete=models.CASCADE, related_name="invoices"
    )
    fee_item = models.ForeignKey(
        FeeItem, on_delete=models.PROTECT, related_name="invoices"
    )
    term = models.CharField(max_length=50)
    session = models.CharField(max_length=20, blank=True, default="")
    total = models.DecimalField(max_digits=12, decimal_places=2)
    amount_paid = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0"))
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default="pending")
    due_date = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["student", "term", "fee_item"],
                name="uniq_invoice_student_term_fee_item",
            ),
        ]

    @property
    def amount(self) -> Decimal:
        return self.total

    @property
    def balance(self) -> Decimal:
        return max(self.total - self.amount_paid, Decimal("0.00"))

    def __str__(self) -> str:
        return f"Invoice #{self.pk} - {self.student} - {self.term} - {self.status}"


class Payment(models.Model):
    STATUS_PENDING = "pending"
    STATUS_PAID = "paid"
    STATUS_FAILED = "failed"
    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("paid", "Paid"),
        ("failed", "Failed"),
    ]
    CHANNEL_CHOICES = [
        ("paystack", "Paystack"),
    ]

    invoice = models.ForeignKey(Invoice, on_delete=models.CASCADE, related_name="payments")
    reference = models.CharField(max_length=100, unique=True)  # Paystack reference - UNIQUE
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    channel = models.CharField(max_length=20, choices=CHANNEL_CHOICES, default="paystack")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending")
    receipt_url = models.CharField(max_length=500, blank=True)  # media key/URL only, never file
    paid_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return f"{self.reference} - {self.amount} - {self.status}"
