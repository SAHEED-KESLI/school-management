"""Write services for notifications."""
from django.db import transaction

from .models import Notification


@transaction.atomic
def mark_all_read(user) -> int:
    return Notification.objects.filter(user=user, is_read=False).update(is_read=True)


@transaction.atomic
def mark_read(user, notification: Notification) -> Notification:
    if not notification.is_read:
        notification.is_read = True
        notification.save(update_fields=["is_read"])
    return notification
