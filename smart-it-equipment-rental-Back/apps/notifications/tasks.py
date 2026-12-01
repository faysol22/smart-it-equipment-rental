
# apps/notifications/tasks.py
"""
Sprint 11 — Tâches Celery Beat
  SCRUM-57 : Alertes expiration location  (48h / 24h / Jour J)
  SCRUM-58 : Alertes retard retour        (J+1 / J+3 / J+7 escalade)
  SCRUM-59 : Notifications technicien     (déclenchées à la demande)
"""
from __future__ import annotations

import logging
from datetime import date, timedelta

from celery import shared_task
from django.contrib.auth import get_user_model
from django.core.mail import send_mail, EmailMultiAlternatives
from django.template.loader import render_to_string
from django.utils import timezone
from django.utils.html import strip_tags
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer

from .models import Notification, NotifChannel, NotifStatus, NotifType

logger = logging.getLogger(__name__)
User = get_user_model()


# HELPERS INTERNES

def _notifier(destinataire, type_notif: str, titre: str, message: str,
              canal: str = NotifChannel.IN_APP, **ctx):
    """Crée la notification en BDD + déclenche le canal."""
    notif = Notification.objects.create(
        destinataire=destinataire,
        type_notif=type_notif,
        titre=titre,
        message=message,
        canal=canal,
        statut=NotifStatus.SENT,
        sent_at=timezone.now(),
        **ctx,
    )
    
    # 1. Envoi Temps Réel (WebSocket)
    channel_layer = get_channel_layer()
    if channel_layer:
        group_name = f"notifications_user_{destinataire.id}"
        async_to_sync(channel_layer.group_send)(
            group_name,
            {
                "type": "notification_message",
                "data": {
                    "type": "new_notification",
                    "notification": {
                        "id": notif.id,
                        "title": notif.titre,
                        "message": notif.message,
                        "type": notif.type_notif,
                        "createdAt": notif.created_at.isoformat(),
                        "read": False,
                    }
                }
            }
        )

    # 2. Canaux externes
    if canal == NotifChannel.EMAIL and destinataire.email:
        _envoyer_email(destinataire.email, titre, message, notif)
    elif canal == NotifChannel.SMS:
        _envoyer_sms(destinataire, message, notif)
    elif canal == NotifChannel.PUSH:
        # Placeholder pour Firebase Cloud Messaging ou autre
        logger.info("[PUSH STUB] → %s : %s", destinataire.email, titre)
        
    return notif


def _envoyer_email(to_email: str, sujet: str, corps: str, notif: Notification):
    try:
        send_mail(
            subject=sujet,
            message=corps,
            from_email="noreply@gestion-equipement.tn",
            recipient_list=[to_email],
            fail_silently=False,
        )
        notif.statut = NotifStatus.DELIVERED
        notif.save(update_fields=["statut"])
    except Exception as exc:
        logger.error("Email failed [notif=%s]: %s", notif.id, exc)
        notif.statut = NotifStatus.FAILED
        notif.error_message = str(exc)
        notif.save(update_fields=["statut", "error_message"])


def _envoyer_sms(user, message: str, notif: Notification):
    """Stub SMS — brancher Twilio / Vonage ici."""
    phone = getattr(user, "telephone", None)
    logger.info("[SMS STUB] → %s : %s", phone or "N/A", message)
    notif.statut = NotifStatus.DELIVERED
    notif.save(update_fields=["statut"])


def _locations_expirant_dans(jours: int):
    """Locations (Interne & Externe) dont end_date = aujourd'hui + `jours`."""
    try:
        from apps.location_interne.models import LocationInterne
        from apps.location_externe.models import LocationExterne
        cible = date.today() + timedelta(days=jours)
        
        internes = list(LocationInterne.objects.filter(
            statut__in=["active", "approved", "auto_approved"],
            date_fin=cible,
        ).select_related("demandeur", "equipment"))
        
        externes = list(LocationExterne.objects.filter(
            statut__in=["ACTIVE", "PAYEE"],
            date_fin=cible,
        ).select_related("demandeur").prefetch_related("equipements"))
        
        return internes + externes
    except Exception as exc:
        logger.error("_locations_expirant_dans(%d) error: %s", jours, exc)
        return []


def _locations_en_retard_depuis(jours: int):
    """Locations dont end_date était il y a exactement `jours`."""
    try:
        from apps.location_interne.models import LocationInterne
        from apps.location_externe.models import LocationExterne
        cible = date.today() - timedelta(days=jours)
        
        internes = list(LocationInterne.objects.filter(
            statut__in=["active", "approved", "auto_approved"],
            date_fin=cible,
        ).select_related("demandeur", "equipment"))
        
        externes = list(LocationExterne.objects.filter(
            statut__in=["ACTIVE", "PAYEE"],
            date_fin=cible,
        ).select_related("demandeur").prefetch_related("equipements"))
        
        return internes + externes
    except Exception as exc:
        logger.error("_locations_en_retard_depuis(%d) error: %s", jours, exc)
        return []


def _get_loc_label(loc):
    """Extrait le nom de l'équipement (ou liste) pour une location."""
    if hasattr(loc, 'equipment'):
        return loc.equipment.nom
    if hasattr(loc, 'equipements'):
        noms = [e.nom for e in loc.equipements.all()]
        return ", ".join(noms) if noms else f"Commande #{loc.id}"
    return f"Location #{loc.id}"


def _get_responsables_it():
    return User.objects.filter(role__name="responsable_it", actif=True)


def _get_managers():
    """Ici = admins. Adapter si un rôle 'manager' existe."""
    return User.objects.filter(role__name__in=["admin", "responsable_it"], actif=True)


# SCRUM-57 : ALERTES EXPIRATION LOCATION

@shared_task(name="notifications.expiration_48h")
def task_expiration_48h():
    """Alertes 48h avant la date de retour — Email + In-App + PUSH."""
    locations = _locations_expirant_dans(2)
    total = 0
    maps_url = "https://www.google.com/maps/search/?api=1&query=IT+PARK+Gestion"
    for loc in locations:
        user = loc.demandeur
        equip = _get_loc_label(loc)
        localisation = "Département IT / Bureau de gestion"
        
        titre = f"Rappel : Votre location de {equip} expire dans 48h"
        msg = (
            f"Bonjour {user.get_full_name() or user.email},\n\n"
            f"Ceci est un rappel automatique concernant votre location.\n\n"
            f"• Équipement : {equip}\n"
            f"• Date de retour : {loc.date_fin}\n"
            f"• Lieu de retour : {localisation}\n"
            f"• Lien Google Maps : {maps_url}\n\n"
            f"Merci de prendre vos dispositions pour restituer le matériel à temps."
        )
        ctx = dict(
            location_id=loc.id,
            nom_equipement=equip,
            date_retour=loc.date_fin,
            nom_localisation=localisation
        )
        _notifier(user, NotifType.EXPIRATION_48H, titre, msg, NotifChannel.IN_APP, **ctx)
        _notifier(user, NotifType.EXPIRATION_48H, titre, msg, NotifChannel.EMAIL, **ctx)
        _notifier(user, NotifType.EXPIRATION_48H, titre, msg, NotifChannel.PUSH, **ctx)
        total += 1
    logger.info("[SCRUM-57] expiration_48h : %d notifications envoyées", total)
    return total


@shared_task(name="notifications.expiration_24h")
def task_expiration_24h():
    """Alertes 24h avant la date de retour — Email + In-App + PUSH."""
    locations = _locations_expirant_dans(1)
    total = 0
    maps_url = "https://www.google.com/maps/search/?api=1&query=IT+PARK+Gestion"
    for loc in locations:
        user = loc.demandeur
        equip = _get_loc_label(loc)
        localisation = "Département IT / Bureau de gestion"
        
        titre = f"J-1 : Retour de {equip} prévu demain"
        msg = (
            f"Bonjour {user.get_full_name() or user.email},\n\n"
            f"Votre location de « {equip} » se termine DEMAIN ({loc.date_fin}).\n\n"
            f"• Matériel : {equip}\n"
            f"• Échéance : {loc.date_fin}\n"
            f"• Localisation : {localisation}\n"
            f"• Itinéraire : {maps_url}\n\n"
            f"N'oubliez pas de charger l'équipement et de rassembler les accessoires."
        )
        ctx = dict(location_id=loc.id, nom_equipement=equip, date_retour=loc.date_fin, nom_localisation=localisation)
        _notifier(user, NotifType.EXPIRATION_24H, titre, msg, NotifChannel.IN_APP, **ctx)
        _notifier(user, NotifType.EXPIRATION_24H, titre, msg, NotifChannel.EMAIL, **ctx)
        _notifier(user, NotifType.EXPIRATION_24H, titre, msg, NotifChannel.PUSH, **ctx)
        total += 1
    logger.info("[SCRUM-57] expiration_24h : %d notifications envoyées", total)
    return total


@shared_task(name="notifications.expiration_jour_j")
def task_expiration_jour_j():
    """Alertes le jour J — Email + In-App + PUSH."""
    locations = _locations_expirant_dans(0)
    total = 0
    maps_url = "https://www.google.com/maps/search/?api=1&query=IT+PARK+Gestion"
    for loc in locations:
        user = loc.demandeur
        equip = _get_loc_label(loc)
        localisation = "Département IT / Bureau de gestion"
        
        titre = f"AUJOURD'HUI : Restitution de {equip}"
        msg = (
            f"C'est aujourd'hui ({loc.date_fin}) que vous devez rendre l'équipement « {equip} ».\n\n"
            f"• Lieu : {localisation}\n"
            f"• Itinéraire Maps : {maps_url}\n\n"
            f"Veuillez restituer le matériel avant la fermeture du bureau."
        )
        ctx = dict(location_id=loc.id, nom_equipement=equip, date_retour=loc.date_fin, nom_localisation=localisation)
        _notifier(user, NotifType.EXPIRATION_JOUR, titre, msg, NotifChannel.IN_APP, **ctx)
        _notifier(user, NotifType.EXPIRATION_JOUR, titre, msg, NotifChannel.EMAIL, **ctx)
        _notifier(user, NotifType.EXPIRATION_JOUR, titre, msg, NotifChannel.PUSH, **ctx)
        total += 1
    logger.info("[SCRUM-57] expiration_jour_j : %d notifications envoyées", total)
    return total


# SCRUM-58 : ALERTES RETARD RETOUR

@shared_task(name="notifications.retard_j1")
def task_retard_j1():
    """Retard Jour 1 → notification à l'employé + responsable IT."""
    locations = _locations_en_retard_depuis(1)
    total = 0
    for loc in locations:
        user = loc.demandeur
        equip = _get_loc_label(loc)

        # Notifier l'employé
        titre_emp = f"⚠️ Retard de retour — {equip}"
        msg_emp = (
            f"Bonjour,\n\n"
            f"Vous avez 1 jour de retard pour le retour de « {equip} ».\n"
            f"Date prévue : {loc.date_fin}. Veuillez retourner l'équipement immédiatement."
        )
        ctx = dict(location_id=loc.id, nom_equipement=equip, date_retour=loc.date_fin)
        _notifier(user, NotifType.RETARD_J1, titre_emp, msg_emp, NotifChannel.IN_APP, **ctx)
        _notifier(user, NotifType.RETARD_J1, titre_emp, msg_emp, NotifChannel.EMAIL, **ctx)

        # Notifier les responsables IT
        titre_it = f"📋 Retard J+1 signalé — {equip} ({user.email})"
        msg_it = (
            f"Le client/employé {user.email} n'a pas retourné « {equip} » "
            f"(devait être rendu le {loc.date_fin}). Retard : 1 jour."
        )
        for resp in _get_responsables_it():
            _notifier(resp, NotifType.RETARD_J1, titre_it, msg_it, NotifChannel.IN_APP, **ctx)

        total += 1
    logger.info("[SCRUM-58] retard_j1 : %d locations en retard", total)
    return total


@shared_task(name="notifications.retard_j3")
def task_retard_j3():
    """Retard Jour 3 → escalade Responsable IT."""
    locations = _locations_en_retard_depuis(3)
    total = 0
    for loc in locations:
        user = loc.demandeur
        equip = _get_loc_label(loc)
        ctx = dict(location_id=loc.id, nom_equipement=equip, date_retour=loc.date_fin)

        titre = f"🔴 ESCALADE J+3 — Retard {equip} ({user.email})"
        msg = (
            f"ESCALADE — 3 jours de retard.\n\n"
            f"Client/Employé : {user.email}\n"
            f"Équipement : {equip}\n"
            f"Date prévue : {loc.date_fin}\n\n"
            f"Action requise : contacter l'employé et déclencher la procédure de récupération."
        )
        for resp in _get_responsables_it():
            _notifier(resp, NotifType.RETARD_J3, titre, msg, NotifChannel.IN_APP, **ctx)
            _notifier(resp, NotifType.RETARD_J3, titre, msg, NotifChannel.EMAIL, **ctx)

        # Aussi notifier l'employé
        _notifier(
            user, NotifType.RETARD_J3,
            f" Retard 3 jours — {equip}",
            "Votre retard atteint 3 jours. Une escalade a été déclenchée auprès du responsable IT.",
            NotifChannel.IN_APP, **ctx
        )
        total += 1
    logger.info("[SCRUM-58] retard_j3 : %d escalades IT", total)
    return total


@shared_task(name="notifications.retard_j7")
def task_retard_j7():
    """Retard Jour 7 → escalade Manager."""
    locations = _locations_en_retard_depuis(7)
    total = 0
    for loc in locations:
        user = loc.demandeur
        equip = _get_loc_label(loc)
        ctx = dict(location_id=loc.id, nom_equipement=equip, date_retour=loc.date_fin)

        titre = f"🚨 ESCALADE MANAGER J+7 — {equip} ({user.email})"
        msg = (
            f"ESCALADE CRITIQUE — 7 jours de retard.\n\n"
            f"Employé : {user.email}\n"
            f"Équipement : {equip} (valeur : {loc.equipment.valeurRemplacement} DT)\n"
            f"Date prévue : {loc.date_fin}\n\n"
            f"Action requise : intervention managériale immédiate."
        )
        for mgr in _get_managers():
            _notifier(mgr, NotifType.RETARD_J7, titre, msg, NotifChannel.IN_APP, **ctx)
            _notifier(mgr, NotifType.RETARD_J7, titre, msg, NotifChannel.EMAIL, **ctx)

        total += 1
    logger.info("[SCRUM-58] retard_j7 : %d escalades Manager", total)
    return total


# SCRUM-59 : NOTIFICATIONS TECHNICIEN

def notifier_technicien_retour(location_id: int, nom_equipement: str,
                               date_retour_reel, etat: str):
    """
    Appelé depuis location_interne/views.py après la validation du retour.
    Alerte tous les techniciens disponibles.
    """
    try:
        from apps.users.models import TechnicienMaintenance
        techs = TechnicienMaintenance.objects.filter(
            disponible=True
        ).select_related("user")

        titre = f"🔧 Équipement retourné — diagnostic requis : {nom_equipement}"
        msg = (
            f"L'équipement « {nom_equipement} » a été retourné (état : {etat}).\n"
            f"Un diagnostic est requis avant remise en service.\n"
            f"Référence location : #{location_id}"
        )
        ctx = dict(location_id=location_id, nom_equipement=nom_equipement)
        for tech in techs:
            _notifier(tech.user, NotifType.TECH_RETOUR, titre, msg,
                      NotifChannel.IN_APP, **ctx)
        logger.info("[SCRUM-59] retour notifié à %d techniciens", techs.count())
    except Exception as exc:
        logger.error("notifier_technicien_retour error: %s", exc)


def notifier_technicien_maintenance(equipement_id: int, nom_equipement: str,
                                    date_maintenance):
    """
    Appelé lors de la planification d'une maintenance (MaintenancePeriod).
    """
    try:
        from apps.users.models import TechnicienMaintenance
        techs = TechnicienMaintenance.objects.filter(
            disponible=True
        ).select_related("user")

        titre = f"🗓️ Maintenance planifiée — {nom_equipement}"
        msg = (
            f"Une maintenance est planifiée pour « {nom_equipement} ».\n"
            f"Date : {date_maintenance}\n"
            f"Veuillez préparer l'intervention."
        )
        for tech in techs:
            _notifier(tech.user, NotifType.TECH_MAINTENANCE, titre, msg,
                      NotifChannel.IN_APP, nom_equipement=nom_equipement)
        logger.info("[SCRUM-59] maintenance notifiée à %d techniciens", techs.count())
    except Exception as exc:
        logger.error("notifier_technicien_maintenance error: %s", exc)


@shared_task(name="notifications.check_maintenances_proches")
def task_check_maintenances_proches():
    """
    Beat quotidien : alerter les techniciens si une maintenance commence dans 48h.
    """
    try:
        from apps.catalog.models import MaintenancePeriod
        dans_48h = date.today() + timedelta(days=2)
        maintenances = MaintenancePeriod.objects.filter(
            date_debut=dans_48h
        ).select_related("equipement")

        for m in maintenances:
            notifier_technicien_maintenance(
                m.equipement.id, m.equipement.nom, m.date_debut
            )
        return maintenances.count()
    except Exception as exc:
        logger.error("task_check_maintenances_proches error: %s", exc)
        return 0

@shared_task(name="notifications.envoyer_confirmation_paiement")
def task_envoyer_confirmation_paiement(location_id):
    """
    Envoie un email de confirmation de paiement (reçu) au client.
    """
    try:
        from apps.location_externe.models import LocationExterne
        location = LocationExterne.objects.select_related('demandeur').prefetch_related(
            'location_equipements__equipement'
        ).get(id=location_id)
        
        user = location.demandeur
        if not user.email:
            logger.warning("Pas d'email pour l'utilisateur %s, abandon de la confirmation.", user.id)
            return False

        # Préparation du contexte
        items = location.location_equipements.all()
        facture = getattr(location, 'facture', None)
        
        # Calcul de la valeur de la remise pour l'affichage
        remise_valeur = 0
        if location.remise_appliquee > 0:
            # On recalcule grossièrement ou on récupère depuis le service si besoin
            # Ici on fait simple pour le template
            montant_base = sum(item.sous_total for item in items)
            remise_valeur = (montant_base * location.remise_appliquee / 100).quantize(location.montant_ht)

        context = {
            'location': location,
            'user': user,
            'items': items,
            'facture': facture,
            'remise_valeur': remise_valeur,
        }

        # Rendu du template
        html_content = render_to_string('emails/paiement_confirmation.html', context)
        text_content = strip_tags(html_content)

        # Envoi de l'email
        sujet = f"Reçu de votre commande #{facture.numero if facture else location.id}"
        email = EmailMultiAlternatives(
            subject=sujet,
            body=text_content,
            from_email="noreply@isolutions.tn",
            to=[user.email],
        )
        email.attach_alternative(html_content, "text/html")
        email.send()

        logger.info("Email de confirmation envoyé pour location #%s", location_id)
        return True

    except Exception as exc:
        logger.error("Erreur lors de l'envoi de la confirmation de paiement #%s: %s", location_id, exc)
        return False
