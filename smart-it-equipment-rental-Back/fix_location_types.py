import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.location_interne.models import Location

# Forcer le type basé sur l'existence des relations de sous-classe
count_int = Location.objects.filter(locationinterne__isnull=False).update(type_de_location='interne')
count_ext = Location.objects.filter(locationexterne__isnull=False).update(type_de_location='externe')

print(f"Mise à jour terminée :")
print(f"- {count_int} locations internes marquées")
print(f"- {count_ext} locations externes marquées")
