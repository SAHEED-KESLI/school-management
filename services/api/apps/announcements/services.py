"""Write services for announcements (audience resolution + recipient_count)."""
import logging

from django.db import transaction
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.classes.models import SchoolClass
from apps.classes.selectors import get_teacher_profile, teacher_can_access_class
from apps.notifications.models import Notification

from . import selectors
from .models import Announcement

logger = logging.getLogger(__name__)


def _resolve_target_class(data: dict) -> SchoolClass | None:
    class_id = data.get("class_id")
    class_name = (data.get("class_name") or "").strip()
    if class_id is not None:
        school_class = SchoolClass.objects.filter(pk=class_id).first()
        if school_class is None:
            raise ValidationError({"class_id": ["Class not found."]})
        return school_class
    if class_name:
        school_class = SchoolClass.objects.filter(name__iexact=class_name).first()
        if school_class is None:
            raise ValidationError({"class_name": [f"Class '{class_name}' not found."]})
        return school_class
    return None


def _ensure_can_publish(actor, audience: str, target_class: SchoolClass | None) -> None:
    if actor.role == "admin":
        return
    if actor.role == "teacher":
        if audience != Announcement.AUDIENCE_SPECIFIC_CLASS or target_class is None:
            raise PermissionDenied(
                "Teachers can only publish announcements to a specific class they teach."
            )
        teacher = get_teacher_profile(actor)
        if teacher is None or not teacher_can_access_class(teacher, target_class.id):
            raise PermissionDenied(
                "Teachers can only publish announcements to their own classes."
            )
        return
    raise PermissionDenied("You do not have permission to publish announcements.")


def _queue_announcement_task(announcement_id: int) -> None:
    try:
        from .tasks import send_announcement

        send_announcement.delay(announcement_id)
    except Exception:  # pragma: no cover - broker connectivity must not break API
        logger.exception("Could not queue send_announcement for announcement %s", announcement_id)


def compute_recipient_count(audience: str, target_class: SchoolClass | None) -> int:
    return selectors.resolve_announcement_recipients(audience, target_class).count()


@transaction.atomic
def publish_announcement(actor, data: dict) -> Announcement:
    audience = data["audience"]
    target_class = None
    if audience == Announcement.AUDIENCE_SPECIFIC_CLASS:
        target_class = _resolve_target_class(data)
        if target_class is None:
            raise ValidationError(
                {"class_id": ["class_id is required when audience is specific_class."]}
            )
    _ensure_can_publish(actor, audience, target_class)

    recipients = list(
        selectors.resolve_announcement_recipients(audience, target_class).values_list(
            "id", flat=True
        )
    )
    announcement = Announcement.objects.create(
        title=data["title"].strip(),
        body=data["body"].strip(),
        audience=audience,
        target_class=target_class,
        created_by=actor,
        recipient_count=len(recipients),
    )

    if recipients:
        Notification.objects.bulk_create(
            [
                Notification(
                    user_id=user_id,
                    title=announcement.title,
                    body=announcement.body,
                    type=Notification.TYPE_ANNOUNCEMENT,
                    is_read=False,
                )
                for user_id in recipients
            ]
        )

    _queue_announcement_task(announcement.id)
    return announcement


@transaction.atomic
def update_announcement(announcement: Announcement, data: dict) -> Announcement:
    new_audience = data.get("audience", announcement.audience)
    audience_changed = new_audience != announcement.audience

    if "title" in data and data["title"] is not None:
        announcement.title = data["title"].strip()
    if "body" in data and data["body"] is not None:
        announcement.body = data["body"].strip()

    class_touched = "class_id" in data or "class_name" in data
    if audience_changed or (class_touched and new_audience == Announcement.AUDIENCE_SPECIFIC_CLASS):
        announcement.audience = new_audience
        if new_audience == Announcement.AUDIENCE_SPECIFIC_CLASS:
            target = _resolve_target_class(
                {
                    "class_id": data.get("class_id", announcement.target_class_id),
                    "class_name": data.get("class_name", ""),
                }
            )
            if target is None:
                raise ValidationError(
                    {"class_id": ["class_id is required when audience is specific_class."]}
                )
            announcement.target_class = target
        else:
            announcement.target_class = None
        announcement.recipient_count = compute_recipient_count(
            announcement.audience, announcement.target_class
        )
    announcement.save()
    return announcement


@transaction.atomic
def delete_announcement(announcement: Announcement) -> None:
    announcement.delete()
