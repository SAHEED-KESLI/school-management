"""URL patterns for classes, subjects and class-subject assignments."""
from config.routing import api_route

from .views import (
    ClassDetailView,
    ClassListCreateView,
    ClassSubjectAssignmentListCreateView,
    SubjectListCreateView,
)

urlpatterns = [
    *api_route("classes/", ClassListCreateView.as_view(), name="classes-list"),
    *api_route("classes/<int:pk>/", ClassDetailView.as_view(), name="classes-detail"),
    *api_route("subjects/", SubjectListCreateView.as_view(), name="subjects-list"),
    *api_route(
        "class-subjects/",
        ClassSubjectAssignmentListCreateView.as_view(),
        name="class-subjects-list",
    ),
]
