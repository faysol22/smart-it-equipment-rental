from django.core.mail import send_mail
from django.conf import settings

from .models import LocationInterne

from .auto_validation import AutoValidationService


class ProlongationService:

    @staticmethod
    def check_prolongation_availability(location_request: LocationInterne, new_end_date) -> dict:

        """
        Vérifie si la période étendue est disponible
        Cherche des conflits entre l'ancienne date fin et la nouvelle.
        """
        # Chercher conflits sur la période d'extension uniquement
        conflicts = LocationInterne.objects.filter(
            equipment=location_request.equipment,
            statut__in=['pending', 'approved', 'auto_approved', 'active'],
            date_debut__lt=new_end_date,
            date_fin__gt=location_request.date_fin,

        ).exclude(id=location_request.id)

        is_available = not conflicts.exists()

        return {
            'is_available': is_available,
            'conflicts': list(conflicts.values('id', 'start_date', 'end_date', 'status')),
            'message': (
                "Période étendue disponible."
                if is_available
                else f"{conflicts.count()} conflit(s) sur la période d'extension."
            )
        }

    @classmethod
    def request_prolongation(cls, location_request: LocationInterne, new_end_date) -> dict:

        """
        Traite une demande de prolongation.
        Applique les mêmes règles que la demande initiale
        """
        # 1. Vérifier disponibilité
        availability = cls.check_prolongation_availability(location_request, new_end_date)
        if not availability['is_available']:
            return {
                'success': False,
                'error': availability['message'],
                'conflicts': availability['conflicts']
            }

        # 2. Sauvegarder ancienne date fin
        old_end_date = location_request.date_fin

        # 3. Modifier temporairement pour évaluer avec nouvelles dates
        location_request.date_fin = new_end_date


        # 4. Appliquer mêmes règles validation
        validation_result = AutoValidationService.evaluate(location_request)

        if validation_result.is_blocked:
            # Remettre ancienne date — prolongation bloquée
            location_request.date_fin = old_end_date

            return {
                'success': False,
                'error': f"Prolongation bloquée — {validation_result.reason}",
                'validation_decision': validation_result.decision
            }

        elif validation_result.is_auto_approved:
            # ── Approuver automatiquement ──────────────────────────────────
            location_request.date_fin = new_end_date

            location_request.is_prolonged = True
            location_request.original_end_date = old_end_date
            location_request.save(update_fields=[
                'date_fin', 'is_prolonged', 'original_end_date'
            ])
            cls._notify_employee_prolongation(
                location_request, old_end_date, new_end_date,
                'approved', validation_result
            )

            return {
                'success': True,
                'message': "✅ Prolongation approuvée automatiquement.",
                'old_end_date': str(old_end_date),
                'new_end_date': str(new_end_date),
                'validation_decision': 'auto_approved',
                'reason': validation_result.reason
            }

        else:
            # ── Validation manuelle requise ────────────────────────────────


            # Sauvegarder le statut actif pour le restaurer en cas de refus
            location_request.commentaire_refus = f"__prev_status__{location_request.statut}"

            location_request.date_fin = new_end_date
            location_request.statut = 'pending'
            location_request.is_prolonged = True
            location_request.original_end_date = old_end_date
            location_request.save(update_fields=[
                'date_fin', 'statut', 'is_prolonged', 'original_end_date',
                'commentaire_refus'
            ])
            # Notifier IT
            cls._notify_it_prolongation(location_request, old_end_date, new_end_date)

            # Notifier employé
            cls._notify_employee_prolongation(
                location_request, old_end_date, new_end_date,
                'pending', validation_result
            )

            return {
                'success': True,
                'message': "⏳ Prolongation soumise — en attente de validation manuelle.",
                'old_end_date': str(old_end_date),
                'new_end_date': str(new_end_date),
                'validation_decision': 'pending',
                'reason': validation_result.reason
            }

    @staticmethod
    def _notify_employee_prolongation(location_request, old_end_date, new_end_date, decision, result):
        """Notifie l'employé du résultat de sa demande de prolongation."""
        employee = location_request.demandeur

        if decision == 'approved':
            subject = f"[PFE] ✅ Prolongation #{location_request.id} approuvée"
            body = f"""Bonjour {employee.get_full_name() or employee.email},


Votre demande de prolongation a été approuvée automatiquement.

Équipement     : {location_request.equipment.nom}
Ancienne fin   : {old_end_date}
Nouvelle fin   : {new_end_date}
Score          : {result.score:.0f}/100 ({result.niveau})

Cordialement, Le système PFE"""

        else:
            subject = f"[PFE] ⏳ Prolongation #{location_request.id} — en attente"
            body = f"""Bonjour {employee.get_full_name() or employee.email},


Votre demande de prolongation est en attente de validation manuelle.

Équipement     : {location_request.equipment.nom}
Ancienne fin   : {old_end_date}
Nouvelle fin   : {new_end_date}
Motif          : {result.reason}

Cordialement, Le système PFE"""

        try:
            send_mail(
                subject=subject,
                message=body,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[employee.email],

                fail_silently=True,
            )
        except Exception as e:
            print(f"[ERROR] Notification prolongation: {e}")

    @staticmethod
    def _notify_it_prolongation(location_request, old_end_date, new_end_date):
        """Notifie le responsable IT d'une prolongation manuelle."""
        from django.contrib.auth import get_user_model
        User = get_user_model()

        it_managers = User.objects.filter(is_staff=True)
        emails = list(it_managers.values_list('email', flat=True))

        if not emails:
            return

        try:
            score_info = f"{location_request.demandeur.score.score_total:.0f}/100"

        except Exception:
            score_info = "N/A"

        try:
            send_mail(
                subject=f"[PFE] ⚠️ Prolongation manuelle — Demande #{location_request.id}",
                message=f"""Bonjour,

Une demande de prolongation nécessite votre validation.

Demandeur    : {location_request.demandeur.email}

Score        : {score_info}
Équipement   : {location_request.equipment.nom}
Ancienne fin : {old_end_date}
Nouvelle fin : {new_end_date}

Connectez-vous à la plateforme pour traiter cette demande.

Cordialement, Le système PFE""",
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=emails,
                fail_silently=True,
            )
        except Exception as e:
            print(f"[ERROR] Notification IT prolongation: {e}")

