"""Serializers for students: list, detail, 3-step enroll input and updates."""
from decimal import Decimal

from rest_framework import serializers

from .models import Student


class ParentLinkSerializer(serializers.Serializer):
    """Inline parent link (step 3 of enrollment): existing email or new parent."""

    email = serializers.EmailField()
    first_name = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")
    last_name = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True, default="")
    occupation = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")


class StudentListSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    class_id = serializers.IntegerField(source="school_class_id", read_only=True)
    class_name = serializers.SerializerMethodField()
    parent_name = serializers.SerializerMethodField()
    parent_phone = serializers.SerializerMethodField()
    parent_email = serializers.SerializerMethodField()
    parent_status = serializers.SerializerMethodField()
    portal_status = serializers.SerializerMethodField()
    active = serializers.BooleanField(read_only=True)
    fee_billed = serializers.DecimalField(
        max_digits=12, decimal_places=2, read_only=True, default=Decimal("0.00")
    )
    fee_paid = serializers.DecimalField(
        max_digits=12, decimal_places=2, read_only=True, default=Decimal("0.00")
    )
    fee_balance = serializers.SerializerMethodField()
    fee_status = serializers.SerializerMethodField()
    present_days = serializers.IntegerField(read_only=True)
    absent_days = serializers.IntegerField(read_only=True)
    late_days = serializers.IntegerField(read_only=True)
    excused_days = serializers.IntegerField(read_only=True)
    attendance_rate = serializers.SerializerMethodField()
    average_score = serializers.DecimalField(max_digits=5, decimal_places=2, read_only=True)

    class Meta:
        model = Student
        fields = [
            "id",
            "user_id",
            "admission_no",
            "first_name",
            "last_name",
            "full_name",
            "gender",
            "date_of_birth",
            "school_class_id",
            "class_id",
            "class_name",
            "parent_id",
            "parent_name",
            "parent_phone",
            "parent_email",
            "parent_status",
            "portal_status",
            "status",
            "active",
            "medical_notes",
            "fee_billed",
            "fee_paid",
            "fee_balance",
            "fee_status",
            "present_days",
            "absent_days",
            "late_days",
            "excused_days",
            "attendance_rate",
            "average_score",
            "created_at",
        ]

    def get_class_name(self, obj: Student):
        return obj.school_class.name if obj.school_class_id and obj.school_class else None

    def get_attendance_rate(self, obj: Student) -> float:
        present = int(getattr(obj, "present_days", 0) or 0)
        late = int(getattr(obj, "late_days", 0) or 0)
        absent = int(getattr(obj, "absent_days", 0) or 0)
        excused = int(getattr(obj, "excused_days", 0) or 0)
        total = present + late + absent + excused
        attended = present + late
        return round((attended / total) * 100, 1) if total else 0.0

    def get_parent_name(self, obj: Student):
        return obj.parent.user.full_name if obj.parent_id and obj.parent else None

    def get_parent_phone(self, obj: Student):
        if not obj.parent_id or not obj.parent:
            return None
        return obj.parent.phone or obj.parent.user.phone

    def get_parent_email(self, obj: Student):
        return obj.parent.user.email if obj.parent_id and obj.parent else None

    def get_parent_status(self, obj: Student):
        if not obj.parent_id or not obj.parent:
            return None
        return obj.parent.user.status

    def get_portal_status(self, obj: Student):
        if not obj.user_id or not obj.user:
            return None
        return obj.user.status

    def _billed_paid(self, obj: Student):
        billed = getattr(obj, "fee_billed", None) or Decimal("0.00")
        paid = getattr(obj, "fee_paid", None) or Decimal("0.00")
        return billed, paid

    def get_fee_balance(self, obj: Student):
        billed, paid = self._billed_paid(obj)
        return max(billed - paid, Decimal("0.00"))

    def get_fee_status(self, obj: Student):
        billed, paid = self._billed_paid(obj)
        if billed <= 0:
            return "pending"
        if paid >= billed:
            return "paid"
        if paid > 0:
            return "partial"
        return "pending"


class StudentDetailSerializer(StudentListSerializer):
    parent = serializers.SerializerMethodField()

    class Meta(StudentListSerializer.Meta):
        fields = [*StudentListSerializer.Meta.fields, "parent"]

    def get_parent(self, obj: Student):
        if not obj.parent_id or not obj.parent:
            return None
        parent = obj.parent
        return {
            "id": parent.id,
            "full_name": parent.user.full_name,
            "email": parent.user.email,
            "phone": parent.phone or parent.user.phone,
            "occupation": parent.occupation,
        }


class StudentCreateSerializer(serializers.Serializer):
    """3-step enrollment payload: Bio + Class + Parent Link."""

    # Step 1 - Bio
    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100)
    date_of_birth = serializers.DateField(required=False, allow_null=True)
    gender = serializers.ChoiceField(
        choices=["Male", "Female"], required=False, allow_blank=True, default=""
    )
    medical_notes = serializers.CharField(required=False, allow_blank=True, default="")
    admission_no = serializers.CharField(max_length=30, required=False, allow_blank=True)

    # Step 2 - Class
    class_id = serializers.IntegerField()

    # Step 3 - Parent link (either existing parent_id or inline parent object)
    parent_id = serializers.IntegerField(required=False, allow_null=True)
    parent = ParentLinkSerializer(required=False, allow_null=True)

    # Optional student portal login account
    email = serializers.EmailField(required=False, allow_blank=False)
    password = serializers.CharField(
        min_length=8, required=False, write_only=True, trim_whitespace=False
    )

    def validate_email(self, value: str) -> str:
        from apps.users.models import User

        value = value.strip().lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value


class StudentUpdateSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=100, required=False)
    last_name = serializers.CharField(max_length=100, required=False)
    date_of_birth = serializers.DateField(required=False, allow_null=True)
    gender = serializers.ChoiceField(
        choices=["Male", "Female"], required=False, allow_blank=True
    )
    medical_notes = serializers.CharField(required=False, allow_blank=True)
    class_id = serializers.IntegerField(required=False)
    parent_id = serializers.IntegerField(required=False, allow_null=True)
    status = serializers.ChoiceField(choices=Student.STATUS_CHOICES, required=False)
    active = serializers.BooleanField(required=False, write_only=True)
