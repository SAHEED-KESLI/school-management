"""HTTP-only views for classes, subjects and class-subject assignments."""
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.views import APIView

from config.envelope import created, ok
from config.pagination import paginate
from config.permissions import IsAdmin, IsAdminOrTeacher

from . import selectors, services
from .serializers import (
    ClassCreateSerializer,
    ClassSubjectAssignmentCreateSerializer,
    ClassSubjectAssignmentSerializer,
    ClassUpdateSerializer,
    SchoolClassSerializer,
    SubjectCreateSerializer,
    SubjectSerializer,
)


class ClassListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAdmin()]
        return [IsAdminOrTeacher()]

    def get(self, request):
        queryset = selectors.get_classes_queryset(
            request.user,
            search=request.query_params.get("search"),
            level=request.query_params.get("level"),
        )
        return paginate(
            request,
            queryset,
            SchoolClassSerializer,
            context={"request": request},
            message="Classes retrieved.",
        )

    def post(self, request):
        serializer = ClassCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        school_class = services.create_class(serializer.validated_data)
        fresh = selectors.get_class_by_id(school_class.pk)
        return created(SchoolClassSerializer(fresh).data, "Class created successfully.")


class ClassDetailView(APIView):
    def get_permissions(self):
        if self.request.method == "PATCH":
            return [IsAdmin()]
        return [IsAdminOrTeacher()]

    def _get_class(self, request, pk: int):
        school_class = selectors.get_class_for_user(request.user, pk)
        if school_class is not None:
            return school_class
        if selectors.get_class_by_id(pk) is not None:
            raise PermissionDenied("You can only access your own classes.")
        raise NotFound("Class not found.")

    def get(self, request, pk: int):
        school_class = self._get_class(request, pk)
        return ok(SchoolClassSerializer(school_class).data, "Class retrieved.")

    def patch(self, request, pk: int):
        from .models import SchoolClass

        school_class = SchoolClass.objects.filter(pk=pk).first()
        if school_class is None:
            raise NotFound("Class not found.")
        serializer = ClassUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        services.update_class(school_class, serializer.validated_data)
        fresh = selectors.get_class_by_id(pk)
        return ok(SchoolClassSerializer(fresh).data, "Class updated successfully.")


class SubjectListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAdmin()]
        return [IsAdminOrTeacher()]

    def get(self, request):
        queryset = selectors.get_subjects_queryset(
            request.user,
            class_id=request.query_params.get("class_id") or None,
            search=request.query_params.get("search"),
        )
        return paginate(
            request,
            queryset,
            SubjectSerializer,
            context={"request": request},
            message="Subjects retrieved.",
        )

    def post(self, request):
        serializer = SubjectCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        subject = services.create_subject(serializer.validated_data)
        return created(SubjectSerializer(subject).data, "Subject created successfully.")


class ClassSubjectAssignmentListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAdmin()]
        return [IsAdminOrTeacher()]

    def get(self, request):
        queryset = selectors.get_assignments_queryset(
            request.user,
            class_id=request.query_params.get("class_id") or None,
            teacher_id=request.query_params.get("teacher_id") or None,
            subject_id=request.query_params.get("subject_id") or None,
        )
        return paginate(
            request,
            queryset,
            ClassSubjectAssignmentSerializer,
            context={"request": request},
            message="Class-subject assignments retrieved.",
        )

    def post(self, request):
        serializer = ClassSubjectAssignmentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        assignment, was_created = services.create_class_subject_assignment(
            serializer.validated_data
        )
        message = (
            "Subject assigned to class successfully."
            if was_created
            else "This assignment already exists."
        )
        return created(ClassSubjectAssignmentSerializer(assignment).data, message)
