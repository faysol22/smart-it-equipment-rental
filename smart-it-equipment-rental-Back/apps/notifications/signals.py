# apps/notifications/signals.py
from django.db.models.signals import pre_save, post_save
from django.dispatch import receiver
from django.utils import timezone

from apps.location_interne.models import LocationInterne
from apps.catalog.models import Rapport
from .models import Notification, NotifType, NotifChannel, NotifStatus
from .tasks import notifier_technicien_retour


# ═══════════════════════════════════════════════════════════
# SCRUM-57 / 58 : Changements de statut sur LocationRequest
# ═══════════════════════════════════════════════════════════

@receiver(pre_save, sender=LocationInterne)
def on_location_status_change(sender, instance, **kwargs):
    """Déclenche notifications selon changement de statut."""
    if not instance.pk:
        return

    try:
        ancien = LocationInterne.objects.get(pk=instance.pk)
    except LocationInterne.DoesNotExist:
        return

    # ── Retour validé → notifier techniciens ──────────────────
    if ancien.status != "returned" and instance.status == "returned":
        retours = instance.retours.last()
        etat = retours.etat if retours else "inconnu"
        notifier_technicien_retour(
            location_id=instance.id,
            nom_equipement=instance.equipment.nom,
            date_retour_reel=timezone.now().date(),
            etat=etat,
        )

    # ── Approbation → notifier l'employé ──────────────────────
    if ancien.status == "pending" and instance.status in ("approved", "auto_approved"):
        Notification.objects.create(
            destinataire=instance.employee,
            type_notif=NotifType.GENERAL,
            canal=NotifChannel.IN_APP,
            statut=NotifStatus.SENT,
            sent_at=timezone.now(),
            titre=f"✅ Location approuvée — {instance.equipment.nom}",
            message=(
                f"Votre demande de location pour « {instance.equipment.nom} » "
                f"a été approuvée.\n"
                f"Période : {instance.start_date} → {instance.end_date}"
            ),
            location_id=instance.id,
            nom_equipement=instance.equipment.nom,
            date_retour=instance.end_date,
        )

    # ── Rejet → notifier l'employé ────────────────────────────
    if ancien.status == "pending" and instance.status == "rejected":
        Notification.objects.create(
            destinataire=instance.employee,
            type_notif=NotifType.GENERAL,
            canal=NotifChannel.IN_APP,
            statut=NotifStatus.SENT,
            sent_at=timezone.now(),
            titre=f"❌ Location refusée — {instance.equipment.nom}",
            message=(
                f"Votre demande de location pour « {instance.equipment.nom} » "
                f"a été refusée.\n"
                f"Raison : {instance.rejection_reason or 'Non spécifiée'}"
            ),
            location_id=instance.id,
            nom_equipement=instance.equipment.nom,
        )


# ═══════════════════════════════════════════════════════════
# SCRUM-59 : Nouveau rapport → notifier techniciens
# ═══════════════════════════════════════════════════════════

@receiver(post_save, sender=Rapport)
def on_rapport_created(sender, instance, created, **kwargs):
    """Notifier les techniciens disponibles quand un nouveau rapport est créé."""
    if not created:
        return

    try:
        from apps.users.models import TechnicienMaintenance

        try:
            nom_equip = instance.retour.location.equipment.nom
        except Exception:
            nom_equip = "Équipement"

        techs = TechnicienMaintenance.objects.filter(
            disponible=True
        ).select_related("user")

        count = 0
        for tech in techs:
            Notification.objects.create(
                destinataire=tech.user,
                type_notif=NotifType.TECH_CONTROLE,
                canal=NotifChannel.IN_APP,
                statut=NotifStatus.SENT,
                sent_at=timezone.now(),
                titre=f"🔍 Nouveau contrôle à effectuer — {nom_equip}",
                message=(
                    f"Un nouveau rapport de contrôle a été créé.\n"
                    f"Équipement : {nom_equip}\n"
                    f"Statut rapport : {instance.get_statut_display()}"
                ),
                nom_equipement=nom_equip,
            )
            count += 1
        print(f"[SCRUM-59] {count} techniciens notifiés pour rapport #{instance.id}")

    except Exception as e:
        print(f"[WARN] Signal on_rapport_created: {e}")

# ═══════════════════════════════════════════════════════════
# WEBSOCKET REAL-TIME BROADCAST
# ═══════════════════════════════════════════════════════════

@receiver(post_save, sender=Notification)
def broadcast_notification_ws(sender, instance, created, **kwargs):
    """
    Diffuse la notification en temps réel au client connecté via WebSockets.
    """
    if created:
        from channels.layers import get_channel_layer
        from asgiref.sync import async_to_sync
        
        channel_layer = get_channel_layer()
        if channel_layer:
            group_name = f"notifications_user_{instance.destinataire.id}"
            
            notif_data = {
                "id": instance.id,
                "titre": instance.titre,
                "message": instance.message,
                "type_notif": instance.type_notif,
                "canal": instance.canal,
                "statut": instance.statut,
                "created_at": instance.created_at.isoformat() if instance.created_at else None,
                "is_read": False,
                "is_archived": False
            }
            
            # Send notification object
            async_to_sync(channel_layer.group_send)(
                group_name,
                {
                    "type": "notification_message",
                    "data": {
                        "type": "NEW_NOTIFICATION",
                        "notification": notif_data
                    }
                }
            )
            
            # Send updated unread count
            count = Notification.non_lues_count(instance.destinataire)
            async_to_sync(channel_layer.group_send)(
                group_name,
                {
                    "type": "notification_message",
                    "data": {
                        "type": "unread_count",
                        "count": count
                    }
                }
            )
