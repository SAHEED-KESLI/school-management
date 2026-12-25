"""Serializers for teachers. Salary is NEVER part of the list serializer."""
from rest_framework import serializers

from .models import Teacher


class SubjectBriefSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    name = serializers.CharField(read_only=True)
    code = serializers.CharField(read_only=True)


class TeacherListSerializer(serializers.ModelSerializer):
    """Directory serializer - deliberately has NO salary field."""

    user_id = serializers.IntegerField(read_only=True)
    full_name = serializers.CharField(source="user.full_name", read_only=True)
    first_name = serializers.CharField(source="user.first_name", read_only=True)
    last_name = serializers.CharField(source="user.last_name", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    phone = serializers.CharField(source="user.phone", read_only=True)
    subjects = SubjectBriefSerializer(many=True, read_only=True)
    subject_ids = serializers.SerializerMethodField()
    class_teacher_id = serializers.SerializerMethodField()
    class_teacher_of = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()

    class Meta:
        model = Teacher
        fields = [
            "id",
            "user_id",
            "employee_id",
            "full_name",
            "first_name",
            "last_name",
            "email",
            "phone",
            "subjects",
            "subject_ids",
            "class_teacher_id",
            "class_teacher_of",
            "is_class_teacher",
            "status",
            "created_at",
        ]
        # NOTE: "salary" is intentionally absent. Do not add it here.

    def get_subject_ids(self, obj: Teacher) -> list[int]:
        return [subject.id for subject in obj.subjects.all()]

    def _primary_class(self, obj: Teacher):
        classes = list(obj.classes_taught.all())
        return classes[0] if classes else None

    def get_class_teacher_id(self, obj: Teacher):
        primary = self._primary_class(obj)
        return primary.id if primary else None

    def get_class_teacher_of(self, obj: Teacher):
        primary = self._primary_class(obj)
        return primary.name if primary else None

    def get_status(self, obj: Teacher) -> str:
        if obj.user.status == "pending":
            return "Pending setup"
        return "Active" if obj.user.is_active else "Inactive"


class TeacherSelfSerializer(TeacherListSerializer):
    """Own profile for a teacher - the ONLY teacher serializer with salary."""

    salary = serializers.DecimalField(
        max_digits=12, decimal_places=2, allow_null=True, read_only=True
    )

    class Meta(TeacherListSerializer.Meta):
        fields = [*TeacherListSerializer.Meta.fields, "salary"]


class TeacherCreateSerializer(serializers.Serializer):
    email = serializers.EmailField()
    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True, default="")
    password = serializers.CharField(
        min_length=8, required=False, write_only=True, trim_whitespace=False
    )
    employee_id = serializers.CharField(max_length=20, required=False, allow_blank=True)
    salary = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=0, required=False, allow_null=True
    )
    subject_ids = serializers.ListField(
        child=serializers.IntegerField(), required=False, allow_empty=True, default=list
    )
    class_teacher_id = serializers.IntegerField(required=False, allow_null=True)
    is_class_teacher = serializers.BooleanField(required=False, default=False)

    def validate_email(self, value: str) -> str:
        value = value.strip().lower()
        from apps.users.models import User

        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def validate_employee_id(self, value: str) -> str:
        value = value.strip()
        if value and Teacher.objects.filter(employee_id__iexact=value).exists():
            raise serializers.ValidationError("A teacher with this employee ID already exists.")
        return value

    def validate_subject_ids(self, value: list[int]) -> list[int]:
        if not value:
            return []
        from apps.classes.models import Subject

        existing = set(Subject.objects.filter(id__in=value).values_list("id", flat=True))
        missing = [subject_id for subject_id in value if subject_id not in existing]
        if missing:
            raise serializers.ValidationError(f"Unknown subject ids: {missing}.")
        return list(dict.fromkeys(value))


class TeacherUpdateSerializer(serializers.Serializer):
    email = serializers.EmailField(required=False)
    first_name = serializers.CharField(max_length=100, required=False)
    last_name = serializers.CharField(max_length=100, required=False)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    salary = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=0, required=False, allow_null=True
    )
    subject_ids = serializers.ListField(
        child=serializers.IntegerField(), required=False, allow_empty=True
    )
    class_teacher_id = serializers.IntegerField(required=False, allow_null=True)

    def validate_subject_ids(self, value: list[int]) -> list[int]:
        if not value:
            return []
        from apps.classes.models import Subject

        existing = set(Subject.objects.filter(id__in=value).values_list("id", flat=True))
        missing = [subject_id for subject_id in value if subject_id not in existing]
        if missing:
            raise serializers.ValidationError(f"Unknown subject ids: {missing}.")
        return list(dict.fromkeys(value))
