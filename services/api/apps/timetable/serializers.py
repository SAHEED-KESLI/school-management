"""Serializers for timetable entries."""
from rest_framework import serializers

from .models import TimetableEntry


class TimetableEntrySerializer(serializers.ModelSerializer):
    class_id = serializers.IntegerField(source="school_class_id", read_only=True)
    class_name = serializers.CharField(source="school_class.name", read_only=True)
    subject_id = serializers.IntegerField(read_only=True)
    subject_name = serializers.CharField(source="subject.name", read_only=True)
    subject_code = serializers.CharField(source="subject.code", read_only=True)
    teacher_id = serializers.IntegerField(read_only=True)
    teacher_name = serializers.CharField(source="teacher.user.full_name", read_only=True)
    start_time = serializers.TimeField(format="%H:%M", read_only=True)
    end_time = serializers.TimeField(format="%H:%M", read_only=True)

    class Meta:
        model = TimetableEntry
        fields = [
            "id",
            "class_id",
            "class_name",
            "subject_id",
            "subject_name",
            "subject_code",
            "teacher_id",
            "teacher_name",
            "day",
            "period",
            "start_time",
            "end_time",
            "term",
            "session",
            "created_at",
            "updated_at",
        ]


class TimetableEntryInputSerializer(serializers.Serializer):
    id = serializers.IntegerField(required=False)
    class_id = serializers.IntegerField()
    subject_id = serializers.IntegerField()
    teacher_id = serializers.IntegerField()
    day = serializers.ChoiceField(choices=TimetableEntry.DAY_CHOICES)
    period = serializers.IntegerField(min_value=1, max_value=8)
    start_time = serializers.TimeField(required=False, allow_null=True)
    end_time = serializers.TimeField(required=False, allow_null=True)
    term = serializers.CharField(max_length=50, required=False, default="Term 1")
    session = serializers.CharField(max_length=20, required=False, default="2025/2026")

    def validate_term(self, value: str) -> str:
        value = (value or "").strip()
        return value or "Term 1"

    def validate_session(self, value: str) -> str:
        value = (value or "").strip()
        return value or "2025/2026"


class TimetableEntryUpdateSerializer(serializers.Serializer):
    class_id = serializers.IntegerField(required=False)
    subject_id = serializers.IntegerField(required=False)
    teacher_id = serializers.IntegerField(required=False)
    day = serializers.ChoiceField(choices=TimetableEntry.DAY_CHOICES, required=False)
    period = serializers.IntegerField(min_value=1, max_value=8, required=False)
    start_time = serializers.TimeField(required=False, allow_null=True)
    end_time = serializers.TimeField(required=False, allow_null=True)
    term = serializers.CharField(max_length=50, required=False)
    session = serializers.CharField(max_length=20, required=False)
    id = serializers.IntegerField(required=False, write_only=True)
