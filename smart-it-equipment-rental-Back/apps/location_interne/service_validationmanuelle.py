from django.utils import timezone
from django.core.mail import send_mail
from django.conf import settings
from .models import LocationInterne

# apps/location_interne/service_validationmanuelle.py




class ManualValidationService:

    @staticmethod
    def approve(location_request: LocationInterne, it_manager, comment: str = '') -> dict:
        if location_request.statut != 'pending':
            status_label = location_request.get_statut_display()

            return {
                'success': False,
                'error': f"Impossible d'approuver une demande '{status_label}'."
            }


        location_request.statut = 'approved'
        location_request.status = 'approved' # Sync for child table
        location_request.processed_by = it_manager
        location_request.processed_at = timezone.now()
        location_request.commentaire_refus = comment or ''
        location_request.save()

        ManualValidationService._notify_employee(location_request, 'approved', comment, it_manager)
        return {'success': True, 'message': "Demande approuvée avec succès."}

    @staticmethod
    def reject(location_request: LocationInterne, it_manager, comment: str) -> dict:
        if location_request.statut != 'pending':
            status_label = location_request.get_statut_display()

            return {
                'success': False,
                'error': f"Impossible de refuser une demande '{status_label}'."
            }

        if not comment or not comment.strip():
            return {
                'success': False,
                'error': "Le commentaire est obligatoire en cas de refus."
            }



        # ── Détecter si c'est un refus de prolongation ──────────────────
        prev_reason = location_request.rejection_reason or ''
        is_prolongation_refusal = (
            location_request.is_prolonged
            and location_request.original_end_date is not None
            and prev_reason.startswith('__prev_status__')
        )

        if is_prolongation_refusal:
            # Restaurer l'état d'avant la prolongation — la location n'est PAS détruite
            prev_status = prev_reason.replace('__prev_status__', '')
            location_request.statut = prev_status
            location_request.status = prev_status
            location_request.end_date = location_request.original_end_date
            location_request.is_prolonged = False
            location_request.original_end_date = None
            location_request.commentaire_refus = comment.strip()
            location_request.processed_by = it_manager
            location_request.processed_at = timezone.now()
            location_request.save()
            ManualValidationService._notify_employee(location_request, 'rejected', comment, it_manager)
            return {
                'success': True,
                'message': "Prolongation refusée. La location reste active avec sa date de fin d'origine."
            }

        # ── Refus standard d'une nouvelle demande ───────────────────────

        location_request.statut = 'rejected'
        location_request.status = 'rejected'
        location_request.processed_by = it_manager
        location_request.processed_at = timezone.now()
        location_request.commentaire_refus = comment.strip()
        location_request.save()

        ManualValidationService._notify_employee(location_request, 'rejected', comment, it_manager)
        return {'success': True, 'message': "Demande refusée."}

    @staticmethod
    def ask_info(location_request: LocationInterne, it_manager, comment: str) -> dict:
        if location_request.statut != 'pending':
            status_label = location_request.get_statut_display()

            return {
                'success': False,
                'error': f"Action impossible sur une demande '{status_label}'."
            }

        ManualValidationService._notify_employee(location_request, 'ask_info', comment, it_manager)
        return {
            'success': True,
            'message': "Message envoyé à l'employé. La demande reste en attente."
        }

    @staticmethod
    def _notify_employee(location_request, action, comment, it_manager):

        employee = location_request.employee
        equipment = location_request.equipment


        # ── Noms safe (sans get_full_name) ────────────────────────────────────
        def safe_name(user):
            first = getattr(user, 'first_name', '') or ''
            last = getattr(user, 'last_name', '') or ''
            name = f"{first} {last}".strip()
            return name if name else user.email

        it_name = safe_name(it_manager)
        emp_name = safe_name(employee)

        # ── Contenu selon l'action ────────────────────────────────────────────
        if action == 'approved':
            subject = f"[IT Park] ✅ Demande #{location_request.id} approuvée"
            titre = f"✅ Location approuvée — {equipment.nom}"
            body = (
                f"Bonjour {emp_name},\n\n"
                f"Votre demande de location a été approuvée par {it_name}.\n\n"
                f"Équipement : {equipment.nom}\n"
                f"Période    : {location_request.start_date} → {location_request.end_date}\n"
                f"Durée      : {location_request.duration_days} jour(s)\n"
                + (f"Commentaire : {comment}\n" if comment else "")
                + f"\nVous pouvez récupérer l'équipement à partir du {location_request.start_date}.\n\n"
                f"Cordialement,\nLe système IT Park"
            )

        elif action == 'rejected':
            subject = f"[IT Park] ❌ Demande #{location_request.id} refusée"
            titre = f"❌ Location refusée — {equipment.nom}"
            body = (
                f"Bonjour {emp_name},\n\n"
                f"Votre demande de location a été refusée par {it_name}.\n\n"
                f"Équipement : {equipment.nom}\n"
                f"Période    : {location_request.start_date} → {location_request.end_date}\n"
                f"Motif      : {comment}\n\n"
                f"Pour toute question, contactez votre responsable IT.\n\n"
                f"Cordialement,\nLe système IT Park"
            )

        else:  # ask_info
            subject = f"[IT Park] ℹ️ Informations requises — Demande #{location_request.id}"
            titre = f"ℹ️ Informations requises — {equipment.nom}"
            body = (
                f"Bonjour {emp_name},\n\n"
                f"Le responsable IT {it_name} souhaite des informations supplémentaires.\n\n"
                f"Équipement : {equipment.nom}\n"
                f"Période    : {location_request.start_date} → {location_request.end_date}\n"
                f"Message    : {comment}\n\n"
                f"Veuillez vous connecter à la plateforme pour répondre.\n\n"
                f"Cordialement,\nLe système IT Park"
            )

        # ── Notification In-App ───────────────────────────────────────────────
        try:
            from apps.notifications.models import (
                Notification, NotifType, NotifChannel, NotifStatus
            )

            Notification.objects.create(
                destinataire=employee,
                type_notif=NotifType.GENERAL,
                canal=NotifChannel.IN_APP,
                statut=NotifStatus.SENT,
                sent_at=timezone.now(),
                titre=titre,
                message=body,
                location_id=location_request.id,
                nom_equipement=equipment.nom,
                date_retour=location_request.end_date,
            )
        except Exception as e:
            print(f"[WARN] Notification in-app échouée: {e}")

        # ── Email ─────────────────────────────────────────────────────────────


        try:
            send_mail(
                subject=subject,
                message=body,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[employee.email],
                fail_silently=True,
            )
        except Exception as e:


            print(f"[ERROR] Notification employé: {e}")

