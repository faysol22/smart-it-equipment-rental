import os, django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.catalog.models import Equipement, Rapport
from apps.location_interne.models import LocationInterne
from apps.catalog.serializers import EquipementSerializer

print("=== REAL DATABASE STATS ===")
print(f"Total Equipements       : {Equipement.objects.count()}")
print(f"  DISPONIBLE            : {Equipement.objects.filter(statut='DISPONIBLE').count()}")
print(f"  EN LOCATION           : {Equipement.objects.filter(statut='EN LOCATION').count()}")
print(f"  MAINTENANCE           : {Equipement.objects.filter(statut='MAINTENANCE').count()}")
print(f"  HORS SERVICE          : {Equipement.objects.filter(statut='HORS SERVICE').count()}")
print()
print(f"Locations Internes total: {LocationInterne.objects.count()}")
print(f"  actives               : {LocationInterne.objects.filter(statut__in=['active','approved','auto_approved']).count()}")
print()
print(f"Rapports brouillon      : {Rapport.objects.filter(statut='brouillon').count()}")
print(f"Rapports soumis         : {Rapport.objects.filter(statut='soumis').count()}")
print(f"Rapports valides        : {Rapport.objects.filter(statut='valide').count()}")
print()

print("=== HEALTH SCORES (first 5 equipements) ===")
eqs = Equipement.objects.all()[:5]
for eq in eqs:
    s = EquipementSerializer(eq)
    hs = s.data.get('health_score') or {}
    print(f"  [{eq.id:3}] {eq.nom[:30]:30} | score={hs.get('score'):3} | badge={hs.get('badge'):6} | age={hs.get('age_jours'):5}j | rental={hs.get('rental_days'):4}j | cycles={hs.get('rental_cycles')}")
