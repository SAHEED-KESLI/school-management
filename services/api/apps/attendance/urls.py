"""URL patterns for attendance."""
from config.routing import api_route

from .views import AttendanceDetailView, AttendanceListCreateView

urlpatterns = [
    *api_route("attendance/", AttendanceListCreateView.as_view(), name="attendance-list"),
    *api_route("attendance/<int:pk>/", AttendanceDetailView.as_view(), name="attendance-detail"),
]
