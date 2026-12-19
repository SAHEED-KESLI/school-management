"""Serializers for fee items, invoices and payments."""
from rest_framework import serializers

from .models import FeeItem, Invoice, Payment


class FeeItemSerializer(serializers.ModelSerializer):
    class_id = serializers.IntegerField(source="school_class_id", read_only=True)
    class_name = serializers.CharField(source="school_class.name", read_only=True)

    class Meta:
        model = FeeItem
        fields = ["id", "name", "amount", "term", "session", "class_id", "class_name", "created_at"]


class FeeItemCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=100)
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=0)
    term = serializers.CharField(max_length=50)
    session = serializers.CharField(max_length=20, required=False, allow_blank=True, default="2025/2026")
    class_id = serializers.IntegerField()


class PaymentSerializer(serializers.ModelSerializer):
    invoice_id = serializers.IntegerField(read_only=True)
    student_id = serializers.SerializerMethodField()
    student_name = serializers.SerializerMethodField()
    class_id = serializers.SerializerMethodField()
    class_name = serializers.SerializerMethodField()
    receipt_url = serializers.SerializerMethodField()

    class Meta:
        model = Payment
        fields = [
            "id",
            "reference",
            "invoice_id",
            "student_id",
            "student_name",
            "class_id",
            "class_name",
            "amount",
            "channel",
            "status",
            "receipt_url",
            "paid_at",
            "created_at",
        ]

    def get_student_id(self, obj: Payment):
        return obj.invoice.student_id if obj.invoice_id and obj.invoice else None

    def get_student_name(self, obj: Payment):
        invoice = obj.invoice if obj.invoice_id else None
        return invoice.student.full_name if invoice and invoice.student else None

    def get_class_id(self, obj: Payment):
        invoice = obj.invoice if obj.invoice_id else None
        return invoice.student.school_class_id if invoice and invoice.student else None

    def get_class_name(self, obj: Payment):
        invoice = obj.invoice if obj.invoice_id else None
        student = invoice.student if invoice else None
        if student and student.school_class_id and student.school_class:
            return student.school_class.name
        return None

    def get_receipt_url(self, obj: Payment):
        url = obj.receipt_url or None
        request = self.context.get("request")
        if url and request is not None and url.startswith("/"):
            return request.build_absolute_uri(url)
        return url


class InvoiceSerializer(serializers.ModelSerializer):
    student_id = serializers.IntegerField(read_only=True)
    student_name = serializers.CharField(source="student.full_name", read_only=True)
    admission_no = serializers.CharField(source="student.admission_no", read_only=True)
    class_id = serializers.SerializerMethodField()
    class_name = serializers.SerializerMethodField()
    fee_item_id = serializers.IntegerField(read_only=True)
    fee_item_name = serializers.CharField(source="fee_item.name", read_only=True)
    amount = serializers.DecimalField(
        source="total", max_digits=12, decimal_places=2, read_only=True
    )
    balance = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = Invoice
        fields = [
            "id",
            "student_id",
            "student_name",
            "admission_no",
            "class_id",
            "class_name",
            "fee_item_id",
            "fee_item_name",
            "term",
            "session",
            "total",
            "amount",
            "amount_paid",
            "balance",
            "status",
            "due_date",
            "created_at",
            "updated_at",
        ]

    def get_class_id(self, obj: Invoice):
        return obj.student.school_class_id if obj.student_id and obj.student else None

    def get_class_name(self, obj: Invoice):
        student = obj.student
        if student and student.school_class_id and student.school_class:
            return student.school_class.name
        return None


class InvoiceDetailSerializer(InvoiceSerializer):
    payments = PaymentSerializer(many=True, read_only=True)

    class Meta(InvoiceSerializer.Meta):
        fields = [*InvoiceSerializer.Meta.fields, "payments"]


class InvoiceGenerateSerializer(serializers.Serializer):
    """POST /fees/invoices/ - generate term invoices for a class (batch)."""

    class_id = serializers.IntegerField()
    term = serializers.CharField(max_length=50)
    session = serializers.CharField(max_length=20, required=False, allow_blank=True, default="")
    due_date = serializers.DateField(required=False, allow_null=True)


class PaymentInitiateSerializer(serializers.Serializer):
    invoice_id = serializers.IntegerField()
    amount = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=0, required=False, allow_null=True
    )
