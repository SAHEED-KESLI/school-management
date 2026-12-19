"""Serializers for grade reads, draft saves, edits, submission and publish."""
from rest_framework import serializers

from .models import Grade


class GradeSerializer(serializers.ModelSerializer):
    student_id = serializers.IntegerField(read_only=True)
    student_name = serializers.CharField(source="student.full_name", read_only=True)
    admission_no = serializers.CharField(source="student.admission_no", read_only=True)
    class_id = serializers.SerializerMethodField()
    class_name = serializers.SerializerMethodField()
    subject_id = serializers.IntegerField(read_only=True)
    subject_name = serializers.CharField(source="subject.name", read_only=True)
    subject_code = serializers.CharField(source="subject.code", read_only=True)
    teacher_id = serializers.IntegerField(read_only=True)
    teacher_name = serializers.CharField(source="teacher.user.full_name", read_only=True)
    term_label = serializers.CharField(read_only=True)

    class Meta:
        model = Grade
        fields = [
            "id",
            "student_id",
            "student_name",
            "admission_no",
            "class_id",
            "class_name",
            "subject_id",
            "subject_name",
            "subject_code",
            "teacher_id",
            "teacher_name",
            "term",
            "session",
            "term_label",
            "ca1",
            "ca2",
            "exam",
            "total",
            "grade",
            "position",
            "status",
            "created_at",
            "updated_at",
        ]

    def get_class_id(self, obj: Grade):
        return obj.student.school_class_id if obj.student_id and obj.student else None

    def get_class_name(self, obj: Grade):
        student = obj.student
        if student and student.school_class_id and student.school_class:
            return student.school_class.name
        return None


class GradeSingleSaveSerializer(serializers.Serializer):
    student_id = serializers.IntegerField()
    subject_id = serializers.IntegerField()
    term = serializers.CharField(max_length=50)
    session = serializers.CharField(max_length=20, required=False, allow_blank=True, default="")
    ca1 = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=0, max_value=20)
    ca2 = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=0, max_value=20)
    exam = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=0, max_value=60)


class GradeRecordInputSerializer(serializers.Serializer):
    student_id = serializers.IntegerField()
    ca1 = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=0, max_value=20)
    ca2 = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=0, max_value=20)
    exam = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=0, max_value=60)


class GradeBulkSaveSerializer(serializers.Serializer):
    subject_id = serializers.IntegerField()
    class_id = serializers.IntegerField(required=False, allow_null=True)
    term = serializers.CharField(max_length=50)
    session = serializers.CharField(max_length=20, required=False, allow_blank=True, default="")
    records = GradeRecordInputSerializer(many=True, allow_empty=False)


class GradePatchSerializer(serializers.Serializer):
    ca1 = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=0, max_value=20, required=False)
    ca2 = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=0, max_value=20, required=False)
    exam = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=0, max_value=60, required=False)


class GradeBulkSubmitSerializer(serializers.Serializer):
    subject_id = serializers.IntegerField()
    class_id = serializers.IntegerField(required=False, allow_null=True)
    term = serializers.CharField(max_length=50)
    session = serializers.CharField(max_length=20, required=False, allow_blank=True, default="")


class GradePublishSerializer(serializers.Serializer):
    term = serializers.CharField(max_length=50)
    session = serializers.CharField(max_length=20, required=False, allow_blank=True, default="")
    class_id = serializers.IntegerField(required=False, allow_null=True)
    subject_id = serializers.IntegerField(required=False, allow_null=True)
