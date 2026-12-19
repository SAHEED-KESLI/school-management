"""URL patterns for grades."""
from config.routing import api_route

from .views import (
    GradeBulkSubmitView,
    GradeDetailView,
    GradeListCreateView,
    GradePublishView,
    GradeSubmitView,
)

urlpatterns = [
    *api_route("grades/publish/", GradePublishView.as_view(), name="grades-publish"),
    *api_route("grades/submit/", GradeBulkSubmitView.as_view(), name="grades-submit-bulk"),
    *api_route("grades/", GradeListCreateView.as_view(), name="grades-list"),
    *api_route("grades/<int:pk>/submit/", GradeSubmitView.as_view(), name="grades-submit"),
    *api_route("grades/<int:pk>/", GradeDetailView.as_view(), name="grades-detail"),
]
