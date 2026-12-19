"""Serializers for announcements."""
from rest_framework import serializers

from .models import Announcement

AUDIENCE_ALIASES = {
    "whole_school": Announcement.AUDIENCE_WHOLE_SCHOOL,
    "whole-school": Announcement.AUDIENCE_WHOLE_SCHOOL,
    "whole school": Announcement.AUDIENCE_WHOLE_SCHOOL,
    "all": Announcement.AUDIENCE_WHOLE_SCHOOL,
    "all parents": Announcement.AUDIENCE_PARENTS_ONLY,
    "parents": Announcement.AUDIENCE_PARENTS_ONLY,
    "parents_only": Announcement.AUDIENCE_PARENTS_ONLY,
    "parents-only": Announcement.AUDIENCE_PARENTS_ONLY,
    "specific_class": Announcement.AUDIENCE_SPECIFIC_CLASS,
    "specific-class": Announcement.AUDIENCE_SPECIFIC_CLASS,
    "specific class": Announcement.AUDIENCE_SPECIFIC_CLASS,
    "class": Announcement.AUDIENCE_SPECIFIC_CLASS,
}


def _normalize_camel(data):
    """Map camelCase aliases (e.g. audienceType) to snake_case field names."""
    if not hasattr(data, "items"):
        return data
    aliases = {
        "audienceType": "audience_type",
        "classId": "class_id",
        "className": "class_name",
        "targetClassId": "target_class_id",
    }
    normalized = {}
    for key, value in data.items():
        normalized[aliases.get(key, key)] = value
    return normalized


def _resolve_audience(raw_audience):
    key = str(raw_audience or "").strip().lower()
    return AUDIENCE_ALIASES.get(key)


class AnnouncementSerializer(serializers.ModelSerializer):
    class_id = serializers.IntegerField(source="target_class_id", read_only=True)
    class_name = serializers.SerializerMethodField()
    audience_label = serializers.CharField(source="get_audience_display", read_only=True)
    created_by_id = serializers.IntegerField(read_only=True)
    created_by_name = serializers.CharField(source="created_by.full_name", read_only=True)
    recipients = serializers.IntegerField(source="recipient_count", read_only=True)
    delivered = serializers.IntegerField(source="recipient_count", read_only=True)
    sent_at = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = Announcement
        fields = [
            "id",
            "title",
            "body",
            "audience",
            "audience_label",
            "class_id",
            "class_name",
            "recipient_count",
            "recipients",
            "delivered",
            "created_by_id",
            "created_by_name",
            "created_at",
            "sent_at",
        ]

    def get_class_name(self, obj: Announcement):
        return obj.target_class.name if obj.target_class_id and obj.target_class else None


class AnnouncementCreateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=200)
    body = serializers.CharField()
    audience = serializers.CharField(required=False, allow_blank=True)
    audience_type = serializers.CharField(required=False, allow_blank=True, write_only=True)
    class_id = serializers.IntegerField(required=False, allow_null=True)
    target_class_id = serializers.IntegerField(required=False, allow_null=True, write_only=True)
    class_name = serializers.CharField(
        max_length=20, required=False, allow_blank=True, write_only=True
    )

    def to_internal_value(self, data):
        return super().to_internal_value(_normalize_camel(data))

    def validate_title(self, value: str) -> str:
        value = (value or "").strip()
        if not value:
            raise serializers.ValidationError("Title cannot be blank.")
        return value

    def validate_body(self, value: str) -> str:
        value = (value or "").strip()
        if not value:
            raise serializers.ValidationError("Body cannot be blank.")
        return value

    def validate(self, attrs: dict) -> dict:
        raw_audience = attrs.get("audience") or attrs.get("audience_type") or ""
        audience = _resolve_audience(raw_audience)
        if audience is None:
            raise serializers.ValidationError(
                {
                    "audience": [
                        "Audience must be one of: whole_school, parents_only, specific_class."
                    ]
                }
            )
        attrs["audience"] = audience

        class_id = attrs.get("class_id")
        if class_id is None:
            class_id = attrs.get("target_class_id")
        class_name = (attrs.get("class_name") or "").strip()
        attrs["class_id"] = class_id
        attrs["class_name"] = class_name

        if audience == Announcement.AUDIENCE_SPECIFIC_CLASS:
            if class_id is None and not class_name:
                raise serializers.ValidationError(
                    {"class_id": ["class_id is required when audience is specific_class."]}
                )
        else:
            # Non-class audiences ignore any stray class reference.
            attrs["class_id"] = None
            attrs["class_name"] = ""
        return attrs


class AnnouncementUpdateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=200, required=False)
    body = serializers.CharField(required=False)
    audience = serializers.CharField(required=False, allow_blank=True)
    audience_type = serializers.CharField(required=False, allow_blank=True, write_only=True)
    class_id = serializers.IntegerField(required=False, allow_null=True)
    target_class_id = serializers.IntegerField(required=False, allow_null=True, write_only=True)
    class_name = serializers.CharField(
        max_length=20, required=False, allow_blank=True, write_only=True
    )

    def to_internal_value(self, data):
        return super().to_internal_value(_normalize_camel(data))

    def validate(self, attrs: dict) -> dict:
        if "audience" in attrs or "audience_type" in attrs:
            raw_audience = attrs.get("audience") or attrs.get("audience_type") or ""
            audience = _resolve_audience(raw_audience)
            if audience is None:
                raise serializers.ValidationError(
                    {
                        "audience": [
                            "Audience must be one of: whole_school, parents_only, specific_class."
                        ]
                    }
                )
            attrs["audience"] = audience
        if "target_class_id" in attrs and "class_id" not in attrs:
            attrs["class_id"] = attrs.get("target_class_id")
        if "class_name" in attrs:
            attrs["class_name"] = (attrs.get("class_name") or "").strip()
        return attrs
