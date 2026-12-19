"""Serializers for attendance bulk submission and reads."""
from rest_framework import serializers

from .models import Attendance


class AttendanceSerializer(serializers.ModelSerializer):
    student_id = serializers.IntegerField(read_only=True)
    student_name = serializers.CharField(source="student.full_name", read_only=True)
    admission_no = serializers.CharField(source="student.admission_no", read_only=True)
    class_id = serializers.IntegerField(source="school_class_id", read_only=True)
    class_name = serializers.CharField(source="school_class.name", read_only=True)
    subject_id = serializers.IntegerField(read_only=True)
    subject_name = serializers.SerializerMethodField()
    marked_by_id = serializers.IntegerField(read_only=True)
    marked_by_name = serializers.CharField(source="marked_by.full_name", read_only=True)

    class Meta:
        model = Attendance
        fields = [
            "id",
            "student_id",
            "student_name",
            "admission_no",
            "class_id",
            "class_name",
            "subject_id",
            "subject_name",
            "date",
            "status",
            "marked_by_id",
            "marked_by_name",
            "created_at",
            "updated_at",
        ]

    def get_subject_name(self, obj: Attendance):
        return obj.subject.name if obj.subject_id and obj.subject else None


class AttendanceRecordInputSerializer(serializers.Serializer):
    student_id = serializers.IntegerField()
    status = serializers.ChoiceField(choices=Attendance.STATUS_CHOICES)
    subject_id = serializers.IntegerField(required=False, allow_null=True)


class AttendanceBulkInputSerializer(serializers.Serializer):
    """POST /attendance/ - bulk submit for class + date."""

    class_id = serializers.IntegerField()
    date = serializers.DateField()
    subject_id = serializers.IntegerField(required=False, allow_null=True)
    records = AttendanceRecordInputSerializer(many=True, allow_empty=False)


class AttendanceUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Attendance.STATUS_CHOICES)
    subject_id = serializers.IntegerField(required=False, allow_null=True)
