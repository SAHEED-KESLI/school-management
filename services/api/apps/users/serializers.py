"""Serializers for auth, current user profile and admin user management."""
import re

from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import ApprovalRequest, Invitation, Parent, School, User


class UserAuthSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    school_id = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "role",
            "first_name",
            "last_name",
            "full_name",
            "status",
            "school_id",
        ]

    def get_school_id(self, obj: User):
        return obj.school_id


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)


class RefreshSerializer(serializers.Serializer):
    refresh = serializers.CharField(write_only=True)


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()


class ResetPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()
    otp = serializers.CharField(min_length=6, max_length=6)
    password = serializers.CharField(write_only=True, min_length=8, trim_whitespace=False)

    def validate_otp(self, value: str) -> str:
        value = value.strip()
        if not re.fullmatch(r"\d{6}", value):
            raise serializers.ValidationError("OTP must be exactly 6 digits.")
        return value


class UserMeSerializer(serializers.ModelSerializer):
    """Current user profile including role-specific fields.

    Teacher salary is included ONLY here (own profile) and on /teachers/me/.
    """

    full_name = serializers.CharField(read_only=True)
    school_id = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "role",
            "first_name",
            "last_name",
            "full_name",
            "phone",
            "status",
            "school_id",
            "is_active",
            "date_joined",
        ]

    def get_school_id(self, obj: User):
        return obj.school_id

    def to_representation(self, instance: User):
        from apps.users.selectors import get_parent_for_user

        data = super().to_representation(instance)

        if instance.role == "teacher":
            from apps.teachers.models import Teacher

            teacher = (
                Teacher.objects.filter(user=instance)
                .prefetch_related("subjects", "classes_taught")
                .first()
            )
            if teacher:
                subjects = list(teacher.subjects.all())
                classes = list(teacher.classes_taught.all())
                data.update(
                    {
                        "teacher_id": teacher.id,
                        "employee_id": teacher.employee_id,
                        # Own salary - the only place a teacher can see it besides /teachers/me/
                        "salary": str(teacher.salary) if teacher.salary is not None else None,
                        "subject_ids": [s.id for s in subjects],
                        "subjects": [{"id": s.id, "name": s.name, "code": s.code} for s in subjects],
                        "class_teacher_id": classes[0].id if classes else None,
                        "class_teacher_of": [{"id": c.id, "name": c.name} for c in classes],
                        "is_class_teacher": teacher.is_class_teacher,
                    }
                )
        elif instance.role == "parent":
            parent = get_parent_for_user(instance)
            if parent:
                children = list(parent.children.select_related("school_class").all())
                data.update(
                    {
                        "parent_id": parent.id,
                        "phone": parent.phone or instance.phone,
                        "occupation": parent.occupation,
                        "child_ids": [child.id for child in children],
                        "children": [
                            {
                                "id": child.id,
                                "full_name": child.full_name,
                                "admission_no": child.admission_no,
                                "class_id": child.school_class_id,
                                "class_name": child.school_class.name if child.school_class else None,
                                "status": child.status,
                            }
                            for child in children
                        ],
                    }
                )
        elif instance.role == "student":
            from apps.students.models import Student

            student = (
                Student.objects.filter(user=instance)
                .select_related("school_class", "parent__user")
                .first()
            )
            if student:
                parent = student.parent
                data.update(
                    {
                        "student_id": student.id,
                        "admission_no": student.admission_no,
                        "first_name": student.first_name,
                        "last_name": student.last_name,
                        "full_name": student.full_name,
                        "class_id": student.school_class_id,
                        "class_name": student.school_class.name if student.school_class else None,
                        "date_of_birth": student.date_of_birth.isoformat() if student.date_of_birth else None,
                        "parent_name": parent.user.full_name if parent else None,
                        "child_ids": [],
                    }
                )
        return data


class UserAdminSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "role",
            "first_name",
            "last_name",
            "full_name",
            "phone",
            "is_active",
            "is_staff",
            "date_joined",
        ]
        read_only_fields = fields


class UserAdminUpdateSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=100, required=False)
    last_name = serializers.CharField(max_length=100, required=False)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    is_active = serializers.BooleanField(required=False)


# ---------------------------------------------------------------------------
# Onboarding: self-registration / enrollment, invitations, approvals, schools
# ---------------------------------------------------------------------------


class RegisterSerializer(serializers.Serializer):
    fullName = serializers.CharField(max_length=200)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8, trim_whitespace=False)
    role = serializers.ChoiceField(choices=["parent", "student"])


class EnrollSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=["parent", "student"])
    schoolId = serializers.CharField()
    email = serializers.EmailField()
    fullName = serializers.CharField(max_length=200, required=False, allow_blank=True)


class InviteCreateSerializer(serializers.Serializer):
    email = serializers.EmailField()
    role = serializers.ChoiceField(choices=["teacher", "parent", "student"])
    schoolId = serializers.CharField(required=False, allow_blank=True, allow_null=True)


class InvitationAcceptSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True, min_length=8, trim_whitespace=False)
    first_name = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")
    last_name = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True, default="")


class ApproveRequestSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=["parent", "student"])


class RejectRequestSerializer(serializers.Serializer):
    reason = serializers.CharField(required=False, allow_blank=True)


class CreateSchoolSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=200)
    location = serializers.CharField(max_length=200, required=False, allow_blank=True)
