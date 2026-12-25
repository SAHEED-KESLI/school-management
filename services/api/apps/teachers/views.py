"""HTTP-only views for teachers. Role checks + salary privacy enforced here."""
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.views import APIView

from config.envelope import created, ok
from config.pagination import paginate
from config.permissions import IsAdmin, IsAdminOrTeacher, IsAnyRole, IsTeacher

from . import selectors, services
from .serializers import (
    TeacherCreateSerializer,
    TeacherListSerializer,
    TeacherSelfSerializer,
    TeacherUpdateSerializer,
)


def _int_or_none(value):
    try:
        return int(value) if value not in (None, "") else None
    except (TypeError, ValueError):
        return None


class TeacherListCreateView(APIView):
    """GET /teachers/ - Admin: all without salary; Teacher: only self; others 403."""

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAdmin()]
        return [IsAdminOrTeacher()]

    def get(self, request):
        queryset = selectors.get_teachers_queryset(
            request.user,
            search=request.query_params.get("search"),
            class_id=_int_or_none(request.query_params.get("class_id")),
            subject_id=_int_or_none(request.query_params.get("subject_id")),
        )
        return paginate(
            request,
            queryset,
            TeacherListSerializer,  # NEVER includes salary
            context={"request": request},
            message="Teachers retrieved.",
        )

    def post(self, request):
        serializer = TeacherCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        teacher, invitation = services.create_teacher(
            serializer.validated_data, actor=request.user
        )
        fresh = selectors.get_teacher_by_id(teacher.pk)
        data = TeacherListSerializer(fresh).data
        if invitation:
            data = {**data, "invitation": invitation}
        return created(
            data,
            "Teacher added. A profile setup invitation has been emailed.",
        )


class TeacherMeView(APIView):
    """GET /teachers/me/ - Teacher sees own profile INCLUDING salary."""

    permission_classes = [IsTeacher]

    def get(self, request):
        teacher = selectors.get_teacher_for_user(request.user)
        if teacher is None:
            raise NotFound("Teacher profile not found for this account.")
        return ok(TeacherSelfSerializer(teacher).data, message="Profile retrieved.")


class TeacherSalaryView(APIView):
    """GET /teachers/<pk>/salary/ - Admin-only access to a teacher's private salary.

    Salary is never returned by the teacher list/detail serializers; it is only
    exposed here (admin) and on /teachers/me/ (the teacher themself).
    """

    permission_classes = [IsAdmin]

    def get(self, request, pk: int):
        teacher = selectors.get_teacher_by_id(pk)
        if teacher is None:
            raise NotFound("Teacher not found.")
        return ok(
            {
                "teacher_id": teacher.id,
                "salary": str(teacher.salary) if teacher.salary is not None else None,
            },
            message="Teacher salary retrieved.",
        )


class TeacherDetailView(APIView):
    """GET - Admin (no salary) or Teacher(self, salary). PATCH - Admin only."""

    def get_permissions(self):
        if self.request.method == "PATCH":
            return [IsAdmin()]
        return [IsAnyRole()]

    def _resolve_for_read(self, request, pk: int):
        if request.user.role == "admin":
            teacher = selectors.get_teacher_by_id(pk)
            if teacher is None:
                raise NotFound("Teacher not found.")
            return teacher, False
        if request.user.role == "teacher":
            own = selectors.get_teacher_for_user(request.user)
            if own is None:
                raise NotFound("Teacher profile not found for this account.")
            if own.pk != pk:
                raise PermissionDenied("Teachers can only view their own profile.")
            return own, True
        raise PermissionDenied("You do not have permission to perform this action.")

    def get(self, request, pk: int):
        teacher, is_self = self._resolve_for_read(request, pk)
        serializer_class = TeacherSelfSerializer if is_self else TeacherListSerializer
        return ok(serializer_class(teacher).data, message="Teacher retrieved.")

    def patch(self, request, pk: int):
        from .models import Teacher

        teacher = Teacher.objects.select_related("user").filter(pk=pk).first()
        if teacher is None:
            raise NotFound("Teacher not found.")
        serializer = TeacherUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        services.update_teacher(teacher, serializer.validated_data)
        fresh = selectors.get_teacher_by_id(pk)
        return ok(TeacherListSerializer(fresh).data, message="Teacher updated successfully.")
