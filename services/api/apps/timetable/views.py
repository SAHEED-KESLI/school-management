"""HTTP-only views for timetable entries and conflict detection."""
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.views import APIView

from config.envelope import created, ok
from config.pagination import paginate
from config.permissions import IsAdmin, IsAnyRole

from . import selectors, services
from .models import TimetableEntry
from .serializers import (
    TimetableEntryInputSerializer,
    TimetableEntrySerializer,
    TimetableEntryUpdateSerializer,
)


def _int_or_none(value):
    try:
        return int(value) if value not in (None, "") else None
    except (TypeError, ValueError):
        return None


class TimetableListCreateView(APIView):
    """GET /timetable/ (all roles, scoped) + POST /timetable/ (Admin, single or bulk)."""

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAdmin()]
        return [IsAnyRole()]

    def get(self, request):
        params = request.query_params
        queryset = selectors.get_timetable_queryset(
            request.user,
            class_id=_int_or_none(params.get("class_id")),
            teacher_id=_int_or_none(params.get("teacher_id")),
            day=params.get("day") or None,
            period=_int_or_none(params.get("period")),
            term=params.get("term") or None,
            session=params.get("session") or None,
        )
        return paginate(
            request,
            queryset,
            TimetableEntrySerializer,
            context={"request": request},
            message="Timetable retrieved.",
        )

    def post(self, request):
        payload = request.data
        # Bulk grid save: raw list or {"entries"|"slots": [...]}
        if isinstance(payload, list):
            entries_payload = payload
        elif isinstance(payload, dict) and isinstance(
            payload.get("entries", payload.get("slots")), list
        ):
            entries_payload = payload.get("entries", payload.get("slots"))
            shared = {
                key: payload[key]
                for key in ("class_id", "term", "session")
                if key in payload
            }
            entries_payload = [{**shared, **item} for item in entries_payload]
        else:
            entries_payload = None

        if entries_payload is not None:
            serializer = TimetableEntryInputSerializer(data=entries_payload, many=True)
            serializer.is_valid(raise_exception=True)
            saved = services.save_entries([dict(item) for item in serializer.validated_data])
            fresh = [selectors.get_entry_by_id(entry.pk) for entry in saved]
            return created(
                {
                    "count": len(fresh),
                    "entries": TimetableEntrySerializer(fresh, many=True).data,
                },
                f"{len(fresh)} timetable entr{'y' if len(fresh) == 1 else 'ies'} saved.",
            )

        serializer = TimetableEntryInputSerializer(data=payload)
        serializer.is_valid(raise_exception=True)
        entry = services.create_entry(dict(serializer.validated_data))
        fresh = selectors.get_entry_by_id(entry.pk)
        return created(TimetableEntrySerializer(fresh).data, "Timetable entry saved.")


class TimetableConflictListView(APIView):
    """GET /timetable/conflicts/ - Admin only. Lists teacher double-bookings."""

    permission_classes = [IsAdmin]

    def get(self, request):
        params = request.query_params
        conflicts = selectors.get_conflicts(
            term=params.get("term") or None,
            session=params.get("session") or None,
            teacher_id=_int_or_none(params.get("teacher_id")),
            day=params.get("day") or None,
        )
        return ok(
            {"count": len(conflicts), "conflicts": conflicts},
            message=(
                f"{len(conflicts)} timetable conflict(s) found."
                if conflicts
                else "No timetable conflicts found."
            ),
        )


class TimetableDetailView(APIView):
    """PATCH /timetable/<id>/ - Admin only."""

    permission_classes = [IsAdmin]

    def patch(self, request, pk: int):
        entry = selectors.get_entry_by_id(pk)
        if entry is None:
            raise NotFound("Timetable entry not found.")
        serializer = TimetableEntryUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        entry = services.update_entry(entry, dict(serializer.validated_data))
        fresh = selectors.get_entry_by_id(entry.pk)
        return ok(TimetableEntrySerializer(fresh).data, "Timetable entry updated.")
