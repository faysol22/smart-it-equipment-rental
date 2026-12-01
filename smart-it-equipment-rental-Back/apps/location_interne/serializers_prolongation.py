from rest_framework import serializers
from django.utils import timezone
from .models import LocationInterne



class ProlongationSerializer(serializers.Serializer):
    """
        Serializer pour demander une prolongation
        L'employé envoie juste la nouvelle date de fin.
    """
    new_end_date = serializers.DateField()

    def validate_new_end_date(self, value):
        if value <= timezone.now().date():
            raise serializers.ValidationError(
                "La nouvelle date de fin doit être dans le futur."
            )
        return value

    def validate(self, attrs):
        location_request = self.context.get('location_request')
        new_end_date = attrs.get('new_end_date')

        if not location_request:
            raise serializers.ValidationError("Demande introuvable.")

        # Vérifier que la demande est active ou approuvée

        if location_request.status not in ('approved', 'auto_approved', 'active'):
            raise serializers.ValidationError(
                f"Impossible de prolonger une demande '{location_request.get_status_display()}'."
            )

        # Nouvelle date doit être après la date de fin actuelle
        if new_end_date <= location_request.end_date:
            raise serializers.ValidationError({
                'new_end_date': (
                    f"La nouvelle date de fin ({new_end_date}) doit être "
                    f"après la date actuelle ({location_request.end_date})."

                )
            })

        # Vérifier avant date fin
        today = timezone.now().date()

        if today > location_request.end_date:

            raise serializers.ValidationError(
                "La location est déjà expirée. Prolongation impossible."
            )

        return attrs


class ProlongationDetailSerializer(serializers.ModelSerializer):
    """Serializer pour afficher le résultat d'une prolongation."""
    equipment_nom = serializers.CharField(source='equipment.nom', read_only=True)

    status = serializers.CharField(source='statut', read_only=True)
    status_display = serializers.CharField(source='get_statut_display', read_only=True)
    duration_days = serializers.ReadOnlyField()
    employee_email = serializers.CharField(source='demandeur.email', read_only=True)
    start_date = serializers.DateField(source='date_debut', read_only=True)
    end_date = serializers.DateField(source='date_fin', read_only=True)

    class Meta:
        model = LocationInterne

        fields = [
            'id', 'employee_email', 'equipment_nom',
            'start_date', 'end_date', 'duration_days',
            'status', 'status_display',
            'created_at', 'updated_at'
        ]
