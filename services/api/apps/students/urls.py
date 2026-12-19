"""URL patterns for students."""
from config.routing import api_route

from .views import StudentDetailView, StudentListCreateView

urlpatterns = [
    *api_route("students/", StudentListCreateView.as_view(), name="students-list"),
    *api_route("students/<int:pk>/", StudentDetailView.as_view(), name="students-detail"),
]
