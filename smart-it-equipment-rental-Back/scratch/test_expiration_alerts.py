
import os
import django
import sys
from datetime import date, timedelta
from django.utils import timezone

# Setup Django
sys.path.append(os.getcwd())
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.notifications.tasks import (
    task_expiration_48h, 
    task_expiration_24h, 
    task_expiration_jour_j
)
from apps.location_interne.models import LocationInterne
from apps.location_externe.models import LocationExterne
from apps.catalog.models import Equipement
from django.contrib.auth import get_user_model
from apps.notifications.models import Notification, NotifChannel

User = get_user_model()

def test_alerts():
    print("Debut du test des alertes d'expiration...")
    
    # 1. Préparation des données de test
    user, _ = User.objects.get_or_create(
        email="test_alertes@itpark.tn",
        defaults={'nom': 'Alertes', 'prenom': 'Test', 'actif': True}
    )
    
    equip, _ = Equipement.objects.get_or_create(
        nom="Laptop Test Alertes",
        defaults={'valeurRemplacement': 1500, 'prix': 50.0}
    )
    
    today = date.today()
    
    LocationInterne.objects.filter(demandeur=user).delete()
    
    loc_48h = LocationInterne.objects.create(
        demandeur=user,
        equipment=equip,
        date_debut=today - timedelta(days=5),
        date_fin=today + timedelta(days=2),
        start_date=today - timedelta(days=5),
        end_date=today + timedelta(days=2),
        statut='approved'
    )
    print(f"Location 48h creee (ID: {loc_48h.id})")
    
    loc_24h = LocationInterne.objects.create(
        demandeur=user,
        equipment=equip,
        date_debut=today - timedelta(days=6),
        date_fin=today + timedelta(days=1),
        start_date=today - timedelta(days=6),
        end_date=today + timedelta(days=1),
        statut='approved'
    )
    print(f"Location 24h creee (ID: {loc_24h.id})")
    
    loc_j0 = LocationInterne.objects.create(
        demandeur=user,
        equipment=equip,
        date_debut=today - timedelta(days=7),
        date_fin=today,
        start_date=today - timedelta(days=7),
        end_date=today,
        statut='approved'
    )
    print(f"Location Jour J creee (ID: {loc_j0.id})")
    
    print("\nExecution de task_expiration_48h...")
    count_48h = task_expiration_48h()
    print(f"Notifications envoyees : {count_48h}")
    
    print("\nExecution de task_expiration_24h...")
    count_24h = task_expiration_24h()
    print(f"Notifications envoyees : {count_24h}")
    
    print("\nExecution de task_expiration_jour_j...")
    count_j0 = task_expiration_jour_j()
    print(f"Notifications envoyees : {count_j0}")
    
    print("\nVerification des notifications generees...")
    notifs = Notification.objects.filter(destinataire=user).order_by('-created_at')
    
    if notifs.exists():
        print(f"{notifs.count()} notifications trouvees pour l'utilisateur.")
        for n in notifs:
            print(f"  - [{n.canal}] {n.titre}")
            print(f"    Message: {n.message[:100]}...")
            if "google.com/maps" in n.message:
                print("    Lien Google Maps present !")
    else:
        print("Aucune notification trouvee.")

if __name__ == "__main__":
    test_alerts()
