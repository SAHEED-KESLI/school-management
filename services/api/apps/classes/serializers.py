"""Serializers for classes, subjects and class-subject assignments."""
from rest_framework import serializers

from .models import ClassSubjectAssignment, SchoolClass, Subject


class SchoolClassSerializer(serializers.ModelSerializer):
    class_teacher_id = serializers.IntegerField(read_only=True)
    class_teacher_name = serializers.SerializerMethodField()
    student_count = serializers.SerializerMethodField()
    subjects = serializers.SerializerMethodField()

    class Meta:
        model = SchoolClass
        fields = [
            "id",
            "name",
            "level",
            "arm",
            "capacity",
            "class_teacher_id",
            "class_teacher_name",
            "student_count",
            "subjects",
            "created_at",
        ]

    def get_class_teacher_name(self, obj: SchoolClass):
        return obj.class_teacher.user.full_name if obj.class_teacher_id and obj.class_teacher else None

    def get_student_count(self, obj: SchoolClass) -> int:
        annotated = getattr(obj, "student_count", None)
        if annotated is not None:
            return annotated
        return obj.students.filter(status="active").count()

    def get_subjects(self, obj: SchoolClass):
        assignments = list(obj.subject_assignments.all())
        return [
            {
                "subject_id": a.subject_id,
                "subject": a.subject.name,
                "code": a.subject.code,
                "teacher_id": a.teacher_id,
                "teacher_name": a.teacher.user.full_name,
            }
            for a in assignments
        ]


class ClassCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=20)
    level = serializers.CharField(max_length=20)
    arm = serializers.CharField(max_length=5)
    capacity = serializers.IntegerField(min_value=1, max_value=500, required=False, default=40)
    class_teacher_id = serializers.IntegerField(required=False, allow_null=True)


class ClassUpdateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=20, required=False)
    level = serializers.CharField(max_length=20, required=False)
    arm = serializers.CharField(max_length=5, required=False)
    capacity = serializers.IntegerField(min_value=1, max_value=500, required=False)
    class_teacher_id = serializers.IntegerField(required=False, allow_null=True)


class SubjectSerializer(serializers.ModelSerializer):
    class_id = serializers.IntegerField(source="school_class_id", read_only=True)
    class_name = serializers.SerializerMethodField()

    class Meta:
        model = Subject
        fields = ["id", "name", "code", "class_id", "class_name", "created_at"]

    def get_class_name(self, obj: Subject):
        return obj.school_class.name if obj.school_class_id and obj.school_class else None


class SubjectCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=100)
    code = serializers.CharField(max_length=20)
    class_id = serializers.IntegerField(required=False, allow_null=True)


class ClassSubjectAssignmentSerializer(serializers.ModelSerializer):
    class_id = serializers.IntegerField(source="school_class_id", read_only=True)
    class_name = serializers.CharField(source="school_class.name", read_only=True)
    subject_id = serializers.IntegerField(read_only=True)
    subject_name = serializers.CharField(source="subject.name", read_only=True)
    subject_code = serializers.CharField(source="subject.code", read_only=True)
    teacher_id = serializers.IntegerField(read_only=True)
    teacher_name = serializers.CharField(source="teacher.user.full_name", read_only=True)

    class Meta:
        model = ClassSubjectAssignment
        fields = [
            "id",
            "class_id",
            "class_name",
            "subject_id",
            "subject_name",
            "subject_code",
            "teacher_id",
            "teacher_name",
            "created_at",
        ]


class ClassSubjectAssignmentCreateSerializer(serializers.Serializer):
    class_id = serializers.IntegerField()
    subject_id = serializers.IntegerField()
    teacher_id = serializers.IntegerField()
