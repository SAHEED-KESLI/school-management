"""HTTP-only views for notifications (always scoped to request.user)."""
from rest_framework.exceptions import NotFound
from rest_framework.views import APIView

from config.envelope import ok
from config.pagination import paginate
from config.permissions import IsAnyRole

from . import selectors, services
from .serializers import NotificationSerializer, NotificationUpdateSerializer


class NotificationListView(APIView):
    permission_classes = [IsAnyRole]

    def get(self, request):
        is_read_param = request.query_params.get("is_read")
        is_read = None
        if is_read_param is not None and is_read_param.strip() != "":
            is_read = is_read_param.strip().lower() in {"1", "true", "yes"}
        queryset = selectors.get_notifications_queryset(
            request.user,
            is_read=is_read,
            type=request.query_params.get("type") or None,
        )
        return paginate(
            request,
            queryset,
            NotificationSerializer,
            context={"request": request},
            message="Notifications retrieved.",
        )


class NotificationMarkAllReadView(APIView):
    """POST /notifications/mark-all-read/ - marks all own notifications read."""

    permission_classes = [IsAnyRole]

    def post(self, request):
        updated = services.mark_all_read(request.user)
        return ok(
            {"updated": updated, "unread_count": selectors.get_unread_count(request.user)},
            message=f"{updated} notification(s) marked as read.",
        )

    def patch(self, request):
        return self.post(request)


class NotificationDetailView(APIView):
    """PATCH /notifications/<id>/ - toggle read state on own notification."""

    permission_classes = [IsAnyRole]

    def _get(self, request, pk: int):
        notification = selectors.get_notification_for_user(request.user, pk)
        if notification is None:
            raise NotFound("Notification not found.")
        return notification

    def get(self, request, pk: int):
        return ok(
            NotificationSerializer(self._get(request, pk)).data,
            message="Notification retrieved.",
        )

    def patch(self, request, pk: int):
        notification = self._get(request, pk)
        serializer = NotificationUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if serializer.validated_data["is_read"]:
            notification = services.mark_read(request.user, notification)
        return ok(NotificationSerializer(notification).data, "Notification updated.")


class NotificationMarkReadView(APIView):
    """POST/PATCH /notifications/<id>/read/ - mark one notification read."""

    permission_classes = [IsAnyRole]

    def _mark(self, request, pk: int):
        notification = selectors.get_notification_for_user(request.user, pk)
        if notification is None:
            raise NotFound("Notification not found.")
        notification = services.mark_read(request.user, notification)
        return ok(
            NotificationSerializer(notification).data,
            "Notification marked as read.",
        )

    def post(self, request, pk: int):
        return self._mark(request, pk)

    def patch(self, request, pk: int):
        return self._mark(request, pk)


class NotificationUnreadCountView(APIView):
    permission_classes = [IsAnyRole]

    def get(self, request):
        return ok(
            {"unread_count": selectors.get_unread_count(request.user)},
            message="Unread count retrieved.",
        )
