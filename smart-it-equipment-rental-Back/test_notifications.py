
import os
import django
from datetime import date, timedelta

# Configuration Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.location_externe.models import LocationExterne
from apps.notifications.tasks import task_expiration_48h, task_expiration_24h, task_expiration_jour_j

def run_test():
    print("--- Démarrage du Test des Notifications ---")
    
    # 1. Préparer une location pour dans 48h (Test 48h)
    cible_48h = date.today() + timedelta(days=2)
    loc = LocationExterne.objects.first()
    if loc:
        print(f"Modification de la location #{loc.id} pour expiration le {cible_48h} (48h)...")
        loc.date_fin = cible_48h
        loc.statut = 'ACTIVE'
        loc.save()
        
        # 2. Lancer la tâche manuellement
        print("Lancement de task_expiration_48h...")
        count = task_expiration_48h()
        print(f"Succès : {count} notification(s) générée(s).")
    else:
        print("Aucune location trouvée pour le test.")

if __name__ == "__main__":
    run_test()
