"""HTTP-only views for attendance."""
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.views import APIView

from config.envelope import ok
from config.pagination import paginate
from config.permissions import IsAdminOrTeacher, IsAnyRole

from . import selectors, services
from .models import Attendance
from .serializers import (
    AttendanceBulkInputSerializer,
    AttendanceSerializer,
    AttendanceUpdateSerializer,
)


def _int_or_none(value):
    try:
        return int(value) if value not in (None, "") else None
    except (TypeError, ValueError):
        return None


class AttendanceListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAdminOrTeacher()]
        return [IsAnyRole()]

    def get(self, request):
        params = request.query_params
        queryset = selectors.get_attendance_queryset(
            request.user,
            class_id=_int_or_none(params.get("class_id")),
            date=params.get("date") or None,
            student_id=_int_or_none(params.get("student_id")),
            status=params.get("status") or None,
            subject_id=_int_or_none(params.get("subject_id")),
            from_date=params.get("from") or None,
            to_date=params.get("to") or None,
        )
        return paginate(
            request,
            queryset,
            AttendanceSerializer,
            context={"request": request},
            message="Attendance retrieved.",
        )

    def post(self, request):
        serializer = AttendanceBulkInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        school_class, saved = services.submit_attendance(request.user, serializer.validated_data)
        return ok(
            {
                "class_id": school_class.id,
                "class_name": school_class.name,
                "date": serializer.validated_data["date"].isoformat(),
                "saved_count": len(saved),
                "records": AttendanceSerializer(saved, many=True).data,
            },
            message=f"Attendance saved for {school_class.name}.",
        )


class AttendanceDetailView(APIView):
    permission_classes = [IsAdminOrTeacher]

    def _resolve(self, request, pk: int) -> Attendance:
        attendance = selectors.get_attendance_queryset(request.user).filter(pk=pk).first()
        if attendance is not None:
            return attendance
        if Attendance.objects.filter(pk=pk).exists():
            raise PermissionDenied("You can only update attendance for your own classes.")
        raise NotFound("Attendance record not found.")

    def patch(self, request, pk: int):
        attendance = self._resolve(request, pk)
        serializer = AttendanceUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        attendance = services.update_attendance(request.user, attendance, serializer.validated_data)
        fresh = selectors.get_attendance_by_id(attendance.pk)
        return ok(AttendanceSerializer(fresh).data, message="Attendance updated.")
