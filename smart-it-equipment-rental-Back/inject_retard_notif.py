"""
Temporary diagnostic & injection script.
Run with: python manage.py shell < inject_retard_notif.py
"""
import django
import os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from django.contrib.auth import get_user_model
from apps.notifications.models import Notification, NotifChannel, NotifStatus, NotifType
from django.utils import timezone
from datetime import date
from apps.location_externe.models import LocationExterne
from apps.location_interne.models import LocationInterne

User = get_user_model()
today = date.today()

print(f"\n=== RETARDS EXTERNES ===")
overdue_ext = LocationExterne.objects.filter(
    statut__in=['ACTIVE', 'ACTIF', 'PAYEE', 'pending_return'],
    date_fin__lt=today,
).select_related('demandeur').prefetch_related('location_equipements__equipement')

print(f"  Total overdue external: {overdue_ext.count()}")
for loc in overdue_ext:
    jours = (today - loc.date_fin).days
    noms = ', '.join([le.equipement.nom for le in loc.location_equipements.all()]) or f'Location #{loc.id}'
    print(f"  -> #{loc.id} | {loc.demandeur.email} | {jours}j retard | {noms} | statut={loc.statut}")
    n = Notification.objects.create(
        destinataire=loc.demandeur,
        type_notif=NotifType.RETARD_J1,
        titre=f'🚨 RETARD CRITIQUE ({jours}j) — {noms}',
        message=(
            f'SITUATION CRITIQUE !\n\n'
            f'Votre location de "{noms}" est en retard de {jours} jour(s).\n'
            f'Date de retour prévue : {loc.date_fin}\n\n'
            f'Des pénalités financières sont appliquées pour chaque jour de retard. '
            f'Retournez l\'équipement IMMÉDIATEMENT pour limiter les frais.'
        ),
        canal=NotifChannel.IN_APP,
        statut=NotifStatus.SENT,
        sent_at=timezone.now(),
        location_id=loc.id,
        nom_equipement=noms[:255],
    )
    print(f"     Notification #{n.id} créée.")

print(f"\n=== RETARDS INTERNES ===")
overdue_int = LocationInterne.objects.filter(
    statut__in=['active', 'approved', 'auto_approved'],
    date_fin__lt=today,
).select_related('demandeur', 'equipment')

print(f"  Total overdue internal: {overdue_int.count()}")
for loc in overdue_int:
    jours = (today - loc.date_fin).days
    noms = loc.equipment.nom if loc.equipment else f'Location #{loc.id}'
    print(f"  -> #{loc.id} | {loc.demandeur.email} | {jours}j retard | {noms} | statut={loc.statut}")
    n = Notification.objects.create(
        destinataire=loc.demandeur,
        type_notif=NotifType.RETARD_J1,
        titre=f'🚨 RETARD CRITIQUE ({jours}j) — {noms}',
        message=(
            f'SITUATION CRITIQUE !\n\n'
            f'Vous êtes en retard de {jours} jour(s) pour le retour de "{noms}".\n'
            f'Date de retour prévue : {loc.date_fin}\n\n'
            f'Veuillez retourner l\'équipement IMMÉDIATEMENT.'
        ),
        canal=NotifChannel.IN_APP,
        statut=NotifStatus.SENT,
        sent_at=timezone.now(),
        location_id=loc.id,
        nom_equipement=noms[:255],
    )
    print(f"     Notification #{n.id} créée.")

print("\n=== DONE ===")
