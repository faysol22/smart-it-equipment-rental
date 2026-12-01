import os
import django
from datetime import timedelta
from django.utils import timezone

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.users.models import User
from apps.location_externe.models import LocationExterne, LocationExterneEquipement
from apps.catalog.models import Equipement, Categorie
from apps.location_externe.services import PenaliteService

# 1. Obtenir le client
client = User.objects.filter(email='faycelbkh25@gmail.com').first()
if not client:
    print("Client introuvable !")
    exit(1)

# 2. Obtenir ou créer un équipement
equipement = Equipement.objects.first()
if not equipement:
    cat = Categorie.objects.create(nom="Test Category")
    equipement = Equipement.objects.create(nom="Laptop Test", categorie=cat, tarifJournalier=100)

# 3. Créer une location en retard (date_fin = il y a 3 jours)
now = timezone.now()
date_debut = now - timedelta(days=10)
date_fin = now - timedelta(days=3)

from decimal import Decimal
location = LocationExterne.objects.create(
    demandeur=client,
    date_debut=date_debut,
    date_fin=date_fin,
    statut='VALIDEE',
    contrat_signe=True,
    montant_ht=Decimal('500.00'),
    montant_ttc=Decimal('600.00')
)
LocationExterneEquipement.objects.create(
    location=location,
    equipement=equipement,
    quantite=1,
    prix_unitaire_jour=100
)
print(f"Location externe en retard créée : #{location.id}")

# 4. Générer une pénalité de retard (3 jours)
penalite = PenaliteService.creer_penalite_retard(location, jours_retard=3, taux_pct=5.0)
print(f"Pénalité de retard créée : #{penalite.id} avec statut {penalite.statut} pour {penalite.montant} DT")

print("Test prêt ! Vous pouvez vous connecter avec faycelbkh25@gmail.com pour contester cette pénalité.")
