"""URL patterns for timetable."""
from config.routing import api_route

from .views import TimetableConflictListView, TimetableDetailView, TimetableListCreateView

urlpatterns = [
    *api_route(
        "timetable/conflicts/",
        TimetableConflictListView.as_view(),
        name="timetable-conflicts",
    ),
    *api_route("timetable/", TimetableListCreateView.as_view(), name="timetable-list"),
    *api_route("timetable/<int:pk>/", TimetableDetailView.as_view(), name="timetable-detail"),
]
