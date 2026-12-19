"""Celery task for announcements: send_announcement."""
import logging

from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail

from . import selectors
from .models import Announcement

logger = logging.getLogger(__name__)


@shared_task(name="announcements.send_announcement")
def send_announcement(announcement_id: int) -> dict:
    """Deliver an announcement to its audience (email + logging).

    In-app Notification rows are created synchronously by the service so the API
    returns recipient_count immediately; this task handles the asynchronous
    delivery channel.
    """
    announcement = Announcement.objects.select_related("target_class").filter(
        pk=announcement_id
    ).first()
    if announcement is None:
        logger.warning("send_announcement: announcement %s not found", announcement_id)
        return {"error": "Announcement not found.", "announcement_id": announcement_id}

    recipients = selectors.resolve_announcement_recipients(
        announcement.audience, announcement.target_class
    )
    emails = list(recipients.exclude(email="").values_list("email", flat=True))
    sent = 0
    for email in emails:
        try:
            send_mail(
                subject=f"Lighthouse Schools: {announcement.title}",
                message=announcement.body,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[email],
                fail_silently=True,
            )
            sent += 1
        except Exception:  # pragma: no cover
            logger.exception(
                "send_announcement: failed to email %s for announcement %s",
                email,
                announcement_id,
            )

    logger.info(
        "send_announcement: delivered announcement %s to %s recipient(s)",
        announcement_id,
        sent,
    )
    return {
        "announcement_id": announcement.id,
        "recipient_count": announcement.recipient_count,
        "delivered": sent,
    }
