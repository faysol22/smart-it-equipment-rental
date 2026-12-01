from django.core.mail import send_mail
from django.conf import settings
from django.contrib.auth import get_user_model


from .models import LocationInterne


from apps.catalog.models import Equipement as Equipment

User = get_user_model()



class LocationInterneService:


    @staticmethod
    def check_date_conflicts(equipment_id: int, start_date, end_date, exclude_request_id=None):
        """Vérification conflit de dates en temps réel"""
        try:
            equipment = Equipment.objects.get(id=equipment_id)
        except Equipment.DoesNotExist:
            return {'is_available': False, 'error': "Équipement introuvable.", 'conflicts': []}

        if equipment.statut in ('MAINTENANCE', 'RESERVE'):
            return {
                'is_available': False,
                'error': f"Équipement '{equipment.get_statut_display()}' — non disponible.",
                'conflicts': []
            }

        conflict_qs = LocationInterne.objects.filter(
            equipment=equipment,
            statut__in=['pending', 'approved', 'auto_approved', 'active'],
            date_debut__lt=end_date,
            date_fin__gt=start_date,

        )

        if exclude_request_id:
            conflict_qs = conflict_qs.exclude(id=exclude_request_id)

        is_available = not conflict_qs.exists()

        return {
            'is_available': is_available,
            'equipment_name': equipment.nom,
            'equipment_status': equipment.statut,

            'conflicts': list(conflict_qs.values('id', 'date_debut', 'date_fin', 'statut', 'start_date', 'end_date')),
            'message': (
                "Équipement disponible." if is_available
                else f"{conflict_qs.count()} conflit(s) détecté(s)."
            )
        }

    @staticmethod
    def create_location_request(employee, equipment, start_date, end_date, justification=None):
        """

        Retourne (location_request, error, validation_result).
        """
        from .auto_validation import AutoValidationService

        # Vérifier disponibilité
        conflict_check = LocationInterneService.check_date_conflicts(

            equipment.id, start_date, end_date
        )
        if not conflict_check['is_available']:
            return None, conflict_check.get('error') or "Conflit de dates.", None

        # Créer la demande

        location_request = LocationInterne.objects.create(
            demandeur=employee,
            equipment=equipment,
            date_debut=start_date,   # parent table: location_interne_location
            date_fin=end_date,       # parent table: location_interne_location
            start_date=start_date,   # child table: location_interne_locationinterne (NOT NULL)
            end_date=end_date,       # child table: location_interne_locationinterne (NOT NULL)
            status='pending',        # child table: location_interne_locationinterne (NOT NULL)
            statut='pending',        # parent table: location_interne_location
            justification=justification or '',
        )

        # Validation automatique
        validation_result = AutoValidationService.process(location_request)

        # Notifier IT seulement si validation manuelle requise
        if validation_result.requires_manual:
            LocationInterneService.notify_it_manager_new_request(location_request)


        return location_request, None, validation_result

    @staticmethod
    def get_it_managers():
        return User.objects.filter(is_staff=True)

    @staticmethod
    def notify_it_manager_new_request(location_request: LocationInterne):
        """Notification au responsable IT (SCRUM-18)."""
        it_managers = LocationInterneService.get_it_managers()

        manager_emails = list(it_managers.values_list('email', flat=True))

        if not manager_emails:
            print(f"[WARN] Aucun responsable IT pour notifier demande #{location_request.id}")
            return

        try:
            score_info = f"{location_request.demandeur.score.score_total:.0f}/100"

        except Exception:
            score_info = "N/A"

        try:
            send_mail(
                subject=f"[PFE] ⚠️ Validation manuelle requise — Demande #{location_request.id}",
                message=f"""
Bonjour,

Une demande nécessite votre validation manuelle.

Demandeur  : {getattr(location_request.demandeur, 'get_full_name', lambda: None)() or location_request.demandeur.email}
Score      : {score_info}
Équipement : {location_request.equipment.nom}
Période    : {location_request.date_debut} → {location_request.date_fin}

Durée      : {location_request.duration_days} jour(s)
Justif.    : {location_request.justification or 'Aucune'}

Connectez-vous à la plateforme pour traiter cette demande.

Cordialement, Le système PFE
                """.strip(),
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=manager_emails,
                fail_silently=False,
            )
        except Exception as e:
            print(f"[ERROR] Email IT manager: {e}")

    @staticmethod
    def get_employee_requests(employee, status_filter=None):

        qs = LocationInterne.objects.filter(demandeur=employee).select_related('equipment')
        if status_filter:
            if isinstance(status_filter, list):
                qs = qs.filter(statut__in=status_filter)
            else:
                qs = qs.filter(statut=status_filter)

        return qs.order_by('-created_at')

    @staticmethod
    def get_pending_requests_for_it():
        return LocationInterne.objects.filter(
            statut='pending'
        ).select_related('demandeur', 'equipment').order_by('created_at')

    @staticmethod
    def get_available_equipments(start_date, end_date):
        occupied_ids = LocationInterne.objects.filter(
            statut__in=['pending', 'approved', 'auto_approved', 'active'],
            date_debut__lt=end_date,
            date_fin__gt=start_date,

        ).values_list('equipment_id', flat=True)

        return Equipment.objects.filter(
            statut='DISPONIBLE'
        ).exclude(id__in=occupied_ids).order_by('nom')


    @staticmethod
    def declare_return(location_request):
        """L'employé déclare avoir rendu le matériel."""
        if location_request.statut != 'active':
            return False, "Seules les locations en cours (actives) peuvent être déclarées comme rendues."

        location_request.statut = 'pending_return'
        location_request.status = 'pending_return' # Sync
        location_request.save(update_fields=['statut', 'status'])
        return True, "Retour déclaré. En attente de validation par le Responsable IT."

