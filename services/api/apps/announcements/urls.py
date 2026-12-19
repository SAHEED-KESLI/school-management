"""URL patterns for announcements."""
from config.routing import api_route

from .views import AnnouncementDetailView, AnnouncementListCreateView

urlpatterns = [
    *api_route(
        "announcements/",
        AnnouncementListCreateView.as_view(),
        name="announcements-list",
    ),
    *api_route(
        "announcements/<int:pk>/",
        AnnouncementDetailView.as_view(),
        name="announcements-detail",
    ),
]
