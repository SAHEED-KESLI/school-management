"""HTTP-only views for students. Role scoping enforced in selectors/services."""
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.views import APIView

from config.envelope import created, ok
from config.pagination import paginate
from config.permissions import IsAdmin, IsAnyRole

from . import selectors, services
from .models import Student
from .serializers import (
    StudentCreateSerializer,
    StudentDetailSerializer,
    StudentListSerializer,
    StudentUpdateSerializer,
)


def _int_or_none(value):
    try:
        return int(value) if value not in (None, "") else None
    except (TypeError, ValueError):
        return None


def _detail_payload(student: Student, *, include_unpublished: bool) -> dict:
    data = StudentDetailSerializer(student).data
    data["tabs"] = selectors.build_student_tabs(
        student, include_unpublished=include_unpublished
    )
    return data


class StudentListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAdmin()]
        return [IsAnyRole()]

    def get(self, request):
        queryset = selectors.get_students_queryset(
            request.user,
            search=request.query_params.get("search"),
            class_id=_int_or_none(request.query_params.get("class_id")),
            status=request.query_params.get("status") or None,
            parent_id=_int_or_none(request.query_params.get("parent_id")),
        )
        return paginate(
            request,
            queryset,
            StudentListSerializer,
            context={"request": request},
            message="Students retrieved.",
        )

    def post(self, request):
        serializer = StudentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        student, invitations = services.enroll_student(
            serializer.validated_data, actor=request.user
        )
        fresh = selectors.get_student_by_id(student.pk)
        data = _detail_payload(fresh, include_unpublished=True)
        if invitations:
            data = {**data, "invitations": invitations}
        return created(data, "Student enrolled successfully.")


class StudentDetailView(APIView):
    def get_permissions(self):
        if self.request.method in ("PATCH", "DELETE"):
            return [IsAdmin()]
        return [IsAnyRole()]

    def _resolve(self, request, pk: int) -> Student:
        student = selectors.get_student_for_user(request.user, pk)
        if student is not None:
            return student
        if Student.objects.filter(pk=pk).exists():
            raise PermissionDenied("You do not have access to this student.")
        raise NotFound("Student not found.")

    def get(self, request, pk: int):
        student = self._resolve(request, pk)
        include_unpublished = request.user.role in ("admin", "teacher")
        return ok(
            _detail_payload(student, include_unpublished=include_unpublished),
            "Student profile retrieved.",
        )

    def patch(self, request, pk: int):
        student = selectors.get_student_by_id(pk)
        if student is None:
            raise NotFound("Student not found.")
        serializer = StudentUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        services.update_student(student, serializer.validated_data)
        fresh = selectors.get_student_by_id(pk)
        return ok(
            _detail_payload(fresh, include_unpublished=True),
            "Student updated successfully.",
        )

    def delete(self, request, pk: int):
        student = selectors.get_student_by_id(pk)
        if student is None:
            raise NotFound("Student not found.")
        services.deactivate_student(student)
        fresh = selectors.get_student_by_id(pk)
        return ok(
            _detail_payload(fresh, include_unpublished=True),
            "Student deactivated.",
        )
