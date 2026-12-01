"""
seed_client_rentals.py
Creates sample Location Externe records for the test client
and resets equipment to DISPONIBLE so the client can work normally.
Run: python seed_client_rentals.py
"""
import os
import sys
import django
from decimal import Decimal

# Ensure stdout uses utf-8 to avoid charmap encode errors on Windows
if sys.stdout.encoding.lower() != 'utf-8':
    sys.stdout.reconfigure(encoding='utf-8')

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from django.utils import timezone
from datetime import timedelta, date
from apps.users.models import User
from apps.catalog.models import Equipement
from apps.location_externe.models import (
    LocationExterne, LocationExterneEquipement,
    TarifDynamique, Facture
)

# -- 1. Get test client
client = User.objects.filter(email='client@techcorp.dz').first()
if not client:
    print("ERREUR: Client client@techcorp.dz introuvable. Lancez create_demo_users.py d'abord.")
    exit(1)
print(f"OK Client: {client.email} (role: {client.role})")

# -- 2. Reset all equipment to DISPONIBLE
updated = Equipement.objects.all().update(statut='DISPONIBLE')
print(f"OK Reset {updated} equipement(s) -> DISPONIBLE")

# -- 3. Get two equipments to attach
equipements = list(Equipement.objects.filter(visibilite__in=['CLIENT', 'BOTH'])[:2])
if not equipements:
    equipements = list(Equipement.objects.all()[:2])
if not equipements:
    print("ERREUR: Aucun equipement trouve. Creez-en via l'admin d'abord.")
    exit(1)
print(f"OK Equipements: {[e.nom for e in equipements]}")

# -- 4. Create sample rentals
today = timezone.now().date()

samples = [
    {
        'date_debut': today - timedelta(days=20),
        'date_fin':   today - timedelta(days=10),
        'statut':     'PAYEE',
        'frais_livraison': Decimal('50.00'),
        'paiement_methode': 'CB',
        'caution_statut': 'LIBERE',
        'contrat_signe': True,
        'equipements': [equipements[0]],
    },
    {
        'date_debut': today + timedelta(days=5),
        'date_fin':   today + timedelta(days=15),
        'statut':     'EN_ATTENTE_VALIDATION',
        'frais_livraison': Decimal('0.00'),
        'equipements': [equipements[0]],
    },
    {
        'date_debut': today + timedelta(days=20),
        'date_fin':   today + timedelta(days=30),
        'statut':     'VALIDEE',
        'frais_livraison': Decimal('30.00'),
        'equipements': [equipements[-1]],
        'contrat_signe': False,
    },
]

for i, s in enumerate(samples):
    eqs = s.pop('equipements')

    location = LocationExterne.objects.create(
        client=client,
        taux_tva=Decimal('2.00'),
        **s
    )

    total_ht = Decimal('0')
    duree = (location.date_fin - location.date_debut).days
    for eq in eqs:
        prix_jour = eq.prix or Decimal('100.00')
        sous_total = prix_jour * duree
        LocationExterneEquipement.objects.create(
            location=location,
            equipement=eq,
            quantite=1,
            prix_unitaire_jour=prix_jour,
            sous_total=sous_total,
        )
        total_ht += sous_total

    total_ht += location.frais_livraison
    tva     = total_ht * Decimal('0.02')
    ttc     = total_ht + tva
    caution = total_ht * Decimal('0.30')

    location.montant_ht      = total_ht.quantize(Decimal('0.01'))
    location.montant_tva     = tva.quantize(Decimal('0.01'))
    location.montant_ttc     = ttc.quantize(Decimal('0.01'))
    location.montant_caution = caution.quantize(Decimal('0.01'))

    if location.statut == 'PAYEE':
        location.date_paiement  = timezone.now() - timedelta(days=8)
        location.contrat_signe  = True
        location.date_signature = timezone.now() - timedelta(days=12)
        location.save()
        from apps.location_externe.services import FactureService
        FactureService.creer_facture(location)
    else:
        location.save()

    print(f"Location #{location.id} cree -> {location.statut} ({location.date_debut} -> {location.date_fin}) | TTC: {location.montant_ttc} EUR")

print("\nTermine! Connectez-vous en tant que client@techcorp.dz et allez dans Mes reservations.")
