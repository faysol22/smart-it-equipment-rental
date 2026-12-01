# apps/notifications/serializers.py
from rest_framework import serializers
from .models import Notification, NotificationPreference


class NotificationSerializer(serializers.ModelSerializer):
    type_label = serializers.CharField(source="get_type_notif_display", read_only=True)
    canal_label = serializers.CharField(source="get_canal_display", read_only=True)
    statut_label = serializers.CharField(source="get_statut_display", read_only=True)
    destinataire_email = serializers.EmailField(
        source="destinataire.email", read_only=True
    )
    destinataire_nom = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = [
            "id",
            "destinataire", "destinataire_email", "destinataire_nom",
            "titre", "message",
            "type_notif", "type_label",
            "canal", "canal_label",
            "statut", "statut_label",
            "location_id", "nom_equipement", "date_retour", "nom_localisation",
            "is_read",
            "created_at", "sent_at", "read_at",
        ]
        read_only_fields = ["created_at", "sent_at", "read_at", "is_read"]

    def get_destinataire_nom(self, obj):
        u = obj.destinataire
        first = getattr(u, 'first_name', '') or getattr(u, 'firstName', '') or ''
        last = getattr(u, 'last_name', '') or getattr(u, 'lastName', '') or ''
        return f"{first} {last}".strip() or u.email


class NotificationPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = NotificationPreference
        fields = [
            "email_enabled", "push_enabled", "sms_enabled",
            "alertes_expiration", "alertes_retard", "alertes_tech",
        ]


class MarkReadSerializer(serializers.Serializer):
    notification_ids = serializers.ListField(
        child=serializers.IntegerField(), required=False, default=list
    )
    mark_all = serializers.BooleanField(default=False)


class NotifStatsSerializer(serializers.Serializer):
    """Pour SCRUM-60 : stats historique admin."""
    total = serializers.IntegerField()
    non_lues = serializers.IntegerField()
    envoyees = serializers.IntegerField()
    livrees = serializers.IntegerField()
    echouees = serializers.IntegerField()
    par_type = serializers.DictField()
    par_canal = serializers.DictField()
