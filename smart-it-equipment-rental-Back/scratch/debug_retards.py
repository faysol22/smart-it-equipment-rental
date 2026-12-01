import os
import django
import sys
from datetime import date

# Set up Django
sys.path.append('d:/pfe_____main/pfe_final/pfe-BackFinal')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.location_externe.models import LocationExterne

today = date.today()
overdue = LocationExterne.objects.filter(date_fin__lt=today).exclude(statut__in=['TERMINEE', 'ANNULEE', 'REJETEE'])

print(f"Total overdue external rentals (excluding closed ones): {overdue.count()}")
for loc in overdue:
    print(f"ID: {loc.id} | Email: {loc.demandeur.email} | Statut: {loc.statut} | Fin: {loc.date_fin}")
