"""Serializers for notifications."""
from rest_framework import serializers

from .models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    kind = serializers.CharField(source="type", read_only=True)
    read = serializers.BooleanField(source="is_read", read_only=True)
    user_id = serializers.IntegerField(read_only=True)
    type_label = serializers.CharField(source="get_type_display", read_only=True)

    class Meta:
        model = Notification
        fields = [
            "id",
            "user_id",
            "title",
            "body",
            "type",
            "type_label",
            "kind",
            "is_read",
            "read",
            "created_at",
        ]


class NotificationUpdateSerializer(serializers.Serializer):
    is_read = serializers.BooleanField()
