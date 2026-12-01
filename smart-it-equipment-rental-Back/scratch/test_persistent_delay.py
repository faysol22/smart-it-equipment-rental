# scratch/test_persistent_delay.py
import os
import sys
import django
from datetime import date, timedelta
from decimal import Decimal

# Setup Django
sys.path.append('d:\\pfe_____main\\pfe_final\\pfe-BackFinal')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.location_externe.models import LocationExterne, Penalite
from apps.notifications.models import Notification
from django.contrib.auth import get_user_model
from django.core.management import call_command

User = get_user_model()

def test():
    # 1. Setup data
    client = User.objects.filter(is_staff=False).first()
    if not client:
        print("No client found")
        return
    
    manager = User.objects.filter(is_staff=True).first()
    if not manager:
        print("No manager found")
        return

    # Create a location that is late
    today = date.today()
    loc = LocationExterne.objects.create(
        demandeur=client,
        date_debut=today - timedelta(days=10),
        date_fin=today - timedelta(days=2), # 2 days late
        statut='ACTIVE',
        montant_ttc=Decimal('100.00'),
        montant_ht=Decimal('98.00')
    )

    # Create a PAID penalty
    Penalite.objects.create(
        location=loc,
        type_penalite='RETARD',
        jours_retard=1,
        montant=Decimal('10.00'),
        statut='SOLDEE'
    )

    print(f"Testing for Location #{loc.id} (already paid 1 day, now 2 days late)")

    # 2. Run the command
    call_command('traiter_retards')

    # 3. Verify results
    # Check new penalty
    new_penalties = Penalite.objects.filter(location=loc, type_penalite='RETARD', statut='EN_ATTENTE')
    if new_penalties.exists():
        p = new_penalties.first()
        print(f"✅ New penalty created: {p.jours_retard} days, amount={p.montant}")
    else:
        print("❌ No new penalty created")

    # Check client notification
    notif_client = Notification.objects.filter(destinataire=client, titre__icontains="PERSISTANT").order_by('-created_at').first()
    if notif_client:
        print(f"✅ Client notification found: {notif_client.titre}")
    else:
        print("❌ Client notification NOT found")

    # Check manager notification
    notif_mgr = Notification.objects.filter(destinataire=manager, titre__icontains="PERSISTANT").order_by('-created_at').first()
    if notif_mgr:
        print(f"✅ Manager notification found: {notif_mgr.titre}")
    else:
        print("❌ Manager notification NOT found")

if __name__ == "__main__":
    test()
