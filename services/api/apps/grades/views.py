"""HTTP-only views for grades."""
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.views import APIView

from config.envelope import created, ok
from config.pagination import paginate
from config.permissions import IsAdmin, IsAdminOrTeacher, IsAnyRole, IsTeacher

from . import selectors, services
from .models import Grade
from .serializers import (
    GradeBulkSaveSerializer,
    GradeBulkSubmitSerializer,
    GradePatchSerializer,
    GradePublishSerializer,
    GradeSerializer,
    GradeSingleSaveSerializer,
)


def _int_or_none(value):
    try:
        return int(value) if value not in (None, "") else None
    except (TypeError, ValueError):
        return None


class GradeListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAdminOrTeacher()]
        return [IsAnyRole()]

    def get(self, request):
        params = request.query_params
        queryset = selectors.get_grades_queryset(
            request.user,
            class_id=_int_or_none(params.get("class_id")),
            subject_id=_int_or_none(params.get("subject_id")),
            student_id=_int_or_none(params.get("student_id")),
            teacher_id=_int_or_none(params.get("teacher_id")),
            term=params.get("term") or None,
            session=params.get("session") or None,
            status=params.get("status") or None,
        )
        return paginate(
            request,
            queryset,
            GradeSerializer,
            context={"request": request},
            message="Grades retrieved.",
        )

    def post(self, request):
        """Save draft grades - single row or bulk sheet (`records`)."""
        if isinstance(request.data, dict) and "records" in request.data:
            serializer = GradeBulkSaveSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            grades = services.save_grade_sheet(request.user, serializer.validated_data)
            return created(
                GradeSerializer(grades, many=True).data,
                "Grades saved as draft.",
            )
        serializer = GradeSingleSaveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        grade = services.save_single_grade(request.user, serializer.validated_data)
        return created(GradeSerializer(grade).data, "Grade saved as draft.")


class GradeDetailView(APIView):
    def get_permissions(self):
        if self.request.method == "PATCH":
            return [IsAdminOrTeacher()]
        return [IsAnyRole()]

    def _resolve(self, request, pk: int) -> Grade:
        grade = selectors.get_grade_for_user(request.user, pk)
        if grade is not None:
            return grade
        if Grade.objects.filter(pk=pk).exists():
            raise PermissionDenied("You do not have access to this grade.")
        raise NotFound("Grade not found.")

    def get(self, request, pk: int):
        grade = self._resolve(request, pk)
        return ok(GradeSerializer(grade).data, message="Grade retrieved.")

    def patch(self, request, pk: int):
        grade = Grade.objects.select_related(
            "student__school_class", "subject", "teacher__user"
        ).filter(pk=pk).first()
        if grade is None:
            raise NotFound("Grade not found.")
        serializer = GradePatchSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        grade = services.update_grade(request.user, grade, serializer.validated_data)
        return ok(GradeSerializer(grade).data, message="Grade updated successfully.")


class GradeSubmitView(APIView):
    """POST /grades/<id>/submit/ - draft -> submitted (own grade, teacher only)."""

    permission_classes = [IsTeacher]

    def post(self, request, pk: int):
        grade = Grade.objects.select_related(
            "student__school_class", "subject", "teacher__user"
        ).filter(pk=pk).first()
        if grade is None:
            raise NotFound("Grade not found.")
        grade = services.submit_grade(request.user, grade)
        return ok(GradeSerializer(grade).data, message="Grade submitted for approval.")


class GradeBulkSubmitView(APIView):
    """POST /grades/submit/ - submit a full subject sheet for approval."""

    permission_classes = [IsTeacher]

    def post(self, request):
        serializer = GradeBulkSubmitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        grades = services.submit_grade_sheet(request.user, serializer.validated_data)
        return ok(
            {"count": len(grades), "records": GradeSerializer(grades, many=True).data},
            message=f"{len(grades)} grade(s) submitted for approval.",
        )


class GradePublishView(APIView):
    """POST /grades/publish/ - Admin: Publish & Lock results."""

    permission_classes = [IsAdmin]

    def post(self, request):
        serializer = GradePublishSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = services.publish_and_lock(request.user, serializer.validated_data)
        data = {
            "count": result["count"],
            "status": result["status"],
            "records": GradeSerializer(result["records"], many=True).data,
        }
        message = (
            f"Results published and locked ({result['count']} grade records)."
            if result["count"]
            else "No unlocked grades found to publish."
        )
        return ok(data, message=message)
