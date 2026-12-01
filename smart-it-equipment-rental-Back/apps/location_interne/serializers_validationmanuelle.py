from rest_framework import serializers
from .models import LocationInterne

from .serializers import EquipmentSerializer


class ManualValidationSerializer(serializers.Serializer):
    ACTION_CHOICES = ['approve', 'reject', 'ask_info']

    action = serializers.ChoiceField(
        choices=ACTION_CHOICES,
        error_messages={'invalid_choice': "Action invalide. Choisir: approve, reject, ask_info"}
    )
    comment = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=1000,
        help_text="Commentaire — obligatoire si action=reject"
    )

    def validate(self, attrs):
        action = attrs.get('action')
        comment = attrs.get('comment', '').strip()
        if action == 'reject' and not comment:
            raise serializers.ValidationError({
                'comment': "Le commentaire est obligatoire en cas de refus."
            })
        return attrs


class PendingRequestSerializer(serializers.ModelSerializer):
    equipment = EquipmentSerializer(read_only=True)

    employee_email = serializers.CharField(source='demandeur.email', read_only=True)
    employee_name = serializers.CharField(source='demandeur.get_full_name', read_only=True)
    duration_days = serializers.ReadOnlyField()
    status = serializers.CharField(source='statut', read_only=True)
    status_display = serializers.CharField(source='get_statut_display', read_only=True)
    employee_score = serializers.SerializerMethodField()
    employee_niveau = serializers.SerializerMethodField()
    employee_department = serializers.SerializerMethodField()
    start_date = serializers.DateField(source='date_debut', read_only=True)
    end_date = serializers.DateField(source='date_fin', read_only=True)

    class Meta:
        model = LocationInterne

        fields = [
            'id', 'employee_email', 'employee_name',
            'employee_score', 'employee_niveau', 'employee_department',
            'equipment',
            'start_date', 'end_date', 'duration_days',
            'justification', 'status', 'status_display',
            'created_at',
            'is_prolonged', 'original_end_date',
        ]

    def get_employee_score(self, obj):
        try:

            return obj.demandeur.score.score_total

        except Exception:
            return 70.0

    def get_employee_niveau(self, obj):
        try:

            return obj.demandeur.score.niveau


        except Exception:
            return 'bon'

    def get_employee_department(self, obj):
        try:

            return obj.demandeur.employe_profile.departement


        except Exception:
            return 'N/A'
