"""Read selectors for notifications."""
from .models import Notification


def get_notifications_queryset(user, *, is_read: bool | None = None, type: str | None = None):
    qs = Notification.objects.filter(user=user).order_by("-created_at", "-id")
    if is_read is not None:
        qs = qs.filter(is_read=is_read)
    if type:
        qs = qs.filter(type=type)
    return qs


def get_notification_for_user(user, notification_id: int) -> Notification | None:
    return Notification.objects.filter(user=user, pk=notification_id).first()


def get_unread_count(user) -> int:
    return Notification.objects.filter(user=user, is_read=False).count()
