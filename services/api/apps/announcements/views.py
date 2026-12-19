"""HTTP-only views for announcements."""
from rest_framework.exceptions import NotFound
from rest_framework.views import APIView

from config.envelope import created, ok
from config.pagination import paginate
from config.permissions import IsAdmin, IsAdminOrTeacher, IsAnyRole

from . import selectors, services
from .models import Announcement
from .serializers import (
    AnnouncementCreateSerializer,
    AnnouncementSerializer,
    AnnouncementUpdateSerializer,
)


class AnnouncementListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAdminOrTeacher()]
        return [IsAnyRole()]

    def get(self, request):
        queryset = selectors.get_announcements_queryset(request.user)
        return paginate(
            request,
            queryset,
            AnnouncementSerializer,
            context={"request": request},
            message="Announcements retrieved.",
        )

    def post(self, request):
        serializer = AnnouncementCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        announcement = services.publish_announcement(request.user, dict(serializer.validated_data))
        fresh = selectors.get_announcement_by_id(announcement.pk)
        return created(
            AnnouncementSerializer(fresh).data,
            f"Announcement published to {fresh.recipient_count} recipient(s).",
        )


class AnnouncementDetailView(APIView):
    """PATCH / DELETE - Admin only."""

    permission_classes = [IsAdmin]

    def _get(self, pk: int) -> Announcement:
        announcement = selectors.get_announcement_by_id(pk)
        if announcement is None:
            raise NotFound("Announcement not found.")
        return announcement

    def get(self, request, pk: int):
        return ok(AnnouncementSerializer(self._get(pk)).data, message="Announcement retrieved.")

    def patch(self, request, pk: int):
        announcement = self._get(pk)
        serializer = AnnouncementUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        announcement = services.update_announcement(announcement, dict(serializer.validated_data))
        fresh = selectors.get_announcement_by_id(announcement.pk)
        return ok(AnnouncementSerializer(fresh).data, "Announcement updated successfully.")

    def delete(self, request, pk: int):
        announcement = self._get(pk)
        services.delete_announcement(announcement)
        return ok(None, "Announcement deleted successfully.")
