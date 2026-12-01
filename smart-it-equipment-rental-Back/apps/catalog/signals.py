# apps/catalog/signals.py

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db.models.signals import post_delete, post_save, pre_save
from django.dispatch import receiver

from .models import Equipement



# Palette couleurs — cohérente avec CreneauReservationSerializer
PALETTE_COULEURS = {
    'pending':       '#EF9F27',
    'approved':      '#D85A30',
    'auto_approved': '#E24B4A',
    'active':        '#D85A30',
}


# ─────────────────────────────────────────────────────────────────────────────
# HELPER
# ─────────────────────────────────────────────────────────────────────────────

def _broadcast(group: str, event_type: str, payload: dict):
    """Envoie un événement à un groupe. Ne plante jamais."""
    channel_layer = get_channel_layer()   # ✅ lazy — appelé seulement quand besoin

    if channel_layer is None:
        return
    try:
        async_to_sync(channel_layer.group_send)(
            group,
            {'type': event_type, 'payload': payload}
        )
    except Exception as e:
        import logging
        logging.getLogger('equipements.signals').warning(
            f"Broadcast WS échoué (group={group}, type={event_type}): {e}"
        )


def _broadcast_equip(equip_id: int, event_type: str, payload: dict):
    """Broadcast vers le groupe spécifique ET vers le canal global IT."""
    _broadcast(f"equip_{equip_id}", event_type, payload)
    _broadcast("equip_all",         event_type, payload)


# ─────────────────────────────────────────────────────────────────────────────
# SIGNALS SUR EQUIPEMENT
# ─────────────────────────────────────────────────────────────────────────────

@receiver(pre_save, sender=Equipement)
def equipement_pre_save(sender, instance, **kwargs):
    """Mémorise l'ancien statut AVANT la sauvegarde."""
    if instance.pk:
        try:
            instance._ancien_statut = Equipement.objects.get(pk=instance.pk).statut
        except Equipement.DoesNotExist:
            instance._ancien_statut = None
    else:
        instance._ancien_statut = None


@receiver(post_save, sender=Equipement)
def equipement_post_save(sender, instance, created, **kwargs):
    """Si le statut a changé → broadcast statut_change."""
    if created:
        return

    ancien = getattr(instance, '_ancien_statut', None)
    if ancien != instance.statut:
        _broadcast_equip(
            instance.pk,
            'statut_change',
            {
                'equipement_id':  instance.pk,
                'nom':            instance.nom,
                'ancien_statut':  ancien,
                'nouveau_statut': instance.statut,
            }
        )


# ─────────────────────────────────────────────────────────────────────────────
# SIGNALS SUR LOCATIONREQUEST
# ─────────────────────────────────────────────────────────────────────────────

try:

    from apps.location_interne.models import LocationInterne

    @receiver(pre_save, sender=LocationInterne)

    def location_pre_save(sender, instance, **kwargs):
        """Mémorise l'ancien statut de la demande."""
        if instance.pk:
            try:
                instance._ancien_status = LocationInterne.objects.get(pk=instance.pk).statut
            except LocationInterne.DoesNotExist:

                instance._ancien_status = None
        else:
            instance._ancien_status = None

    @receiver(post_save, sender=LocationInterne)

    def location_post_save(sender, instance, created, **kwargs):
        """
        created                          → reservation_creee
        → cancelled / rejected           → reservation_annulee
        → approved / auto_approved       → reservation_creee
        → active / autres                → disponibilite_mise_a_jour
        """
        equip   = instance.equipment
        couleur = PALETTE_COULEURS.get(instance.statut, '#888780')


        payload_base = {
            'equipement_id':  equip.pk,
            'equipement_nom': equip.nom,
            'reservation_id': instance.pk,
            'start_date':     instance.start_date.isoformat(),
            'end_date':       instance.end_date.isoformat(),
            'status':         instance.statut,

        }

        if created:
            slot_type = (
                'LOCATION'
                if instance.statut in ('approved', 'auto_approved', 'active')

                else 'RESERVE'
            )
            _broadcast_equip(equip.pk, 'reservation_creee', {
                **payload_base,
                'slot_type': slot_type,
                'couleur':   couleur,
            })
            return

        ancien = getattr(instance, '_ancien_status', None)

        if ancien == instance.statut:
            return

        if instance.statut in ('cancelled', 'rejected'):
            _broadcast_equip(equip.pk, 'reservation_annulee', payload_base)

        elif instance.statut in ('approved', 'auto_approved'):

            _broadcast_equip(equip.pk, 'reservation_creee', {
                **payload_base,
                'slot_type': 'LOCATION',
                'couleur':   couleur,
            })

        else:
            _broadcast_equip(equip.pk, 'disponibilite_mise_a_jour', payload_base)

    @receiver(post_delete, sender=LocationInterne)

    def location_post_delete(sender, instance, **kwargs):
        """Suppression → libère le créneau."""
        try:
            equip = instance.equipment
            _broadcast_equip(equip.pk, 'reservation_annulee', {
                'equipement_id':  equip.pk,
                'equipement_nom': equip.nom,
                'reservation_id': instance.pk,
                'start_date':     instance.start_date.isoformat(),
                'end_date':       instance.end_date.isoformat(),
                'status':         'deleted',
            })
        except Exception:
            pass



    # ── NOUVEAU : Tracking IA (UC-2.4) ───────────────────────────────────────

    @receiver(post_save, sender=LocationInterne)
    def track_interaction_on_location(sender, instance, **kwargs):
        from .models import UserInteraction

        ancien = getattr(instance, '_ancien_status', None)

        if instance.status == "terminated" and ancien != "terminated":
            # New recommendation system (TF-IDF)
            UserInteraction.objects.create(
                user=instance.employee,
                equipment=instance.equipment,
                interaction_type='location',
            )

        elif (
            instance.status in ("approved", "auto_approved")
            and ancien not in ("approved", "auto_approved")
        ):
                
            UserInteraction.objects.create(
                user=instance.employee,
                equipment=instance.equipment,
                interaction_type='reservation',
            )


        # ✅ L'ancien système de cache a été supprimé pour laisser place à l'AI temps réel


except ImportError:
    pass



@receiver(post_save, sender=Equipement)
@receiver(post_delete, sender=Equipement)
def trigger_recommender_retrain_on_change(sender, instance, **kwargs):
    """
    Déclenche le ré-entraînement du modèle sémantique via Celery
    dès qu'un équipement est créé, modifié ou supprimé.
    """
    try:
        from .tasks import task_train_semantic_recommender
        
        # On utilise delay() pour que ça s'exécute en arrière-plan sans bloquer l'App
        task_train_semantic_recommender.delay()
    except Exception as e:
        import logging
        logging.getLogger('apps.catalog.signals').warning(
            f"Impossible de lancer le ré-entraînement sémantique (Celery/Redis down ?) : {e}"
        )



try:
    from .models import MaintenancePeriod

    @receiver(post_save, sender=MaintenancePeriod)
    def maintenance_post_save(sender, instance, created, **kwargs):
        """Nouvelle période de maintenance → recharge frontend."""
        equip = instance.equipement
        _broadcast_equip(equip.pk, 'disponibilite_mise_a_jour', {
            'equipement_id':  equip.pk,
            'equipement_nom': equip.nom,
            'raison':         'maintenance_planifiee',
            'date_debut':     instance.date_debut.isoformat(),
            'date_fin':       instance.date_fin.isoformat(),
        })

    @receiver(post_delete, sender=MaintenancePeriod)
    def maintenance_post_delete(sender, instance, **kwargs):
        """Période supprimée → créneau libéré."""
        try:
            equip = instance.equipement
            _broadcast_equip(equip.pk, 'disponibilite_mise_a_jour', {
                'equipement_id':  equip.pk,
                'equipement_nom': equip.nom,
                'raison':         'maintenance_supprimee',
            })
        except Exception:
            pass

except ImportError:
    pass