from rest_framework import serializers
from django.utils import timezone
from .models import LocationInterne, EmployeeScore, ValidationRule

from apps.catalog.models import Equipement as Equipment


class EquipmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Equipment
        fields = ['id', 'nom', 'marque', 'modele', 'statut', 'description', 'prix']


class EquipmentAvailabilitySerializer(serializers.ModelSerializer):
    is_available = serializers.SerializerMethodField()
    conflicting_periods = serializers.SerializerMethodField()

    class Meta:
        model = Equipment
        fields = ['id', 'nom', 'marque', 'statut', 'is_available', 'conflicting_periods']

    def get_is_available(self, obj):
        start_date = self.context.get('start_date')
        end_date = self.context.get('end_date')
        conflicting = False
        if start_date and end_date:

            conflicting = LocationInterne.objects.filter(
                equipment=obj,
                statut__in=['pending', 'approved', 'auto_approved', 'active'],
                date_debut__lt=end_date,
                date_fin__gt=start_date,

            ).exists()
        return not conflicting and obj.statut in ('DISPONIBLE', 'EN_LOCATION')

    def get_conflicting_periods(self, obj):
        start_date = self.context.get('start_date')
        end_date = self.context.get('end_date')
        if not start_date or not end_date:
            return []

        return list(LocationInterne.objects.filter(
            equipment=obj,
            statut__in=['pending', 'approved', 'auto_approved', 'active'],
            date_debut__lt=end_date,
            date_fin__gt=start_date,
        ).values('date_debut', 'date_fin'))


class LocationRequestCreateSerializer(serializers.ModelSerializer):
    """Serializer pour créer une demande"""
    justification = serializers.CharField(required=False, allow_blank=True, allow_null=True)

    start_date = serializers.DateField(write_only=True)
    end_date   = serializers.DateField(write_only=True)

    class Meta:
        model = LocationInterne
        fields = ['equipment', 'start_date', 'end_date', 'justification']



    def validate_start_date(self, value):
        if value < timezone.now().date():
            raise serializers.ValidationError("La date de début ne peut pas être dans le passé.")
        return value

    def validate_end_date(self, value):
        if value < timezone.now().date():
            raise serializers.ValidationError("La date de fin ne peut pas être dans le passé.")
        return value

    def validate(self, attrs):
        start_date = attrs.get('start_date')
        end_date = attrs.get('end_date')
        equipment = attrs.get('equipment')

        if start_date and end_date:
            if end_date <= start_date:
                raise serializers.ValidationError({
                    'end_date': "La date de fin doit être après la date de début."
                })
            duration = (end_date - start_date).days
            if duration > 45:
                raise serializers.ValidationError({
                    'end_date': f"Durée maximale: 45 jours. Durée demandée: {duration} jours."
                })

        # Vérification conflit en temps réel
        if equipment and start_date and end_date:
            exclude_id = self.instance.id if self.instance else None

            conflicts = LocationInterne.objects.filter(
                equipment=equipment,
                statut__in=['pending', 'approved', 'auto_approved', 'active'],
                date_debut__lt=end_date,
                date_fin__gt=start_date,
            )
            if exclude_id:
                conflicts = conflicts.exclude(id=exclude_id)
            if conflicts.exists():
                info = [f"du {c.date_debut} au {c.date_fin}" for c in conflicts]
                raise serializers.ValidationError({
                    'equipment': (
                        f"Équipement non disponible. Conflits: {', '.join(info)}"
                    )
                })
        return attrs

    def create(self, validated_data):
        # Map start_date/end_date → date_debut/date_fin (actual DB fields)
        validated_data['date_debut'] = validated_data.pop('start_date')
        validated_data['date_fin']   = validated_data.pop('end_date')
        return LocationInterne.objects.create(
            demandeur=self.context['request'].user,
            **validated_data
        )


class LocationInterneDetailSerializer(serializers.ModelSerializer):
    equipment = EquipmentSerializer(read_only=True)
    employee_name = serializers.CharField(source='demandeur.get_full_name', read_only=True)
    employee_email = serializers.CharField(source='demandeur.email', read_only=True)
    processed_by_name = serializers.CharField(source='processed_by.get_full_name', read_only=True, allow_null=True)
    duration_days = serializers.ReadOnlyField()
    status = serializers.CharField(source='statut', read_only=True)
    status_display = serializers.CharField(source='get_statut_display', read_only=True)
    rejection_reason = serializers.CharField(source='commentaire_refus', read_only=True, allow_null=True)
    start_date = serializers.DateField(source='date_debut', read_only=True)
    end_date = serializers.DateField(source='date_fin', read_only=True)

    class Meta:
        model = LocationInterne

        fields = [
            'id', 'employee_name', 'employee_email', 'equipment',
            'start_date', 'end_date', 'justification',
            'status', 'status_display', 'duration_days',
            'processed_by_name', 'processed_at', 'rejection_reason',
            'created_at', 'updated_at',
            'is_prolonged', 'original_end_date',
        ]


class LocationInterneListSerializer(serializers.ModelSerializer):
    equipment = EquipmentSerializer(read_only=True)
    status = serializers.CharField(source='statut', read_only=True)
    status_display = serializers.CharField(source='get_statut_display', read_only=True)
    duration_days = serializers.ReadOnlyField()
    start_date = serializers.DateField(source='date_debut', read_only=True)
    end_date = serializers.DateField(source='date_fin', read_only=True)

    class Meta:
        model = LocationInterne

        fields = [
            'id', 'equipment', 'start_date', 'end_date',
            'status', 'status_display', 'duration_days', 'created_at', 'is_prolonged', 'original_end_date',
        ]


class DateConflictCheckSerializer(serializers.Serializer):
    equipment_id = serializers.IntegerField()
    start_date = serializers.DateField()
    end_date = serializers.DateField()
    exclude_request_id = serializers.IntegerField(required=False, allow_null=True)

    def validate(self, attrs):
        if attrs['end_date'] <= attrs['start_date']:
            raise serializers.ValidationError("La date de fin doit être après la date de début.")
        return attrs


class EmployeeScoreSerializer(serializers.ModelSerializer):
    niveau_display = serializers.CharField(source='get_niveau_display', read_only=True)
    employee_email = serializers.CharField(source='employee.email', read_only=True)

    class Meta:
        model = EmployeeScore
        fields = [
            'employee_email', 'score_total',
            'score_delais', 'score_restitution', 'score_frequence', 'score_communication',
            'niveau', 'niveau_display',
            'retours_a_temps', 'retours_anticipes',
            'retards_1j', 'retards_3j_plus',
            'incidents_declares', 'degradations_non_declarees',
            'last_calculated',
        ]
        read_only_fields = fields

class ValidationRuleSerializer(serializers.ModelSerializer):
    class Meta:
        model = ValidationRule
        fields = [
            'id', 'departement',
            'score_auto_approve_min', 'score_blocked_max',
            'duree_max_excellent', 'duree_max_bon', 'duree_max_moyen',
            'is_active', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def validate(self, attrs):
        if attrs.get('score_blocked_max', 50) >= attrs.get('score_auto_approve_min', 70):
            raise serializers.ValidationError(
                "Le score de blocage doit être inférieur au score d'approbation auto."
            )
        return attrs

