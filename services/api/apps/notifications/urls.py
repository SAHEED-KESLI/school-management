"""URL patterns for notifications."""
from config.routing import api_route

from .views import (
    NotificationDetailView,
    NotificationListView,
    NotificationMarkAllReadView,
    NotificationMarkReadView,
    NotificationUnreadCountView,
)

urlpatterns = [
    *api_route(
        "notifications/mark-all-read/",
        NotificationMarkAllReadView.as_view(),
        name="notifications-mark-all-read",
    ),
    *api_route(
        "notifications/unread-count/",
        NotificationUnreadCountView.as_view(),
        name="notifications-unread-count",
    ),
    *api_route(
        "notifications/<int:pk>/read/",
        NotificationMarkReadView.as_view(),
        name="notifications-mark-read",
    ),
    *api_route(
        "notifications/<int:pk>/",
        NotificationDetailView.as_view(),
        name="notifications-detail",
    ),
    *api_route(
        "notifications/",
        NotificationListView.as_view(),
        name="notifications-list",
    ),
]
