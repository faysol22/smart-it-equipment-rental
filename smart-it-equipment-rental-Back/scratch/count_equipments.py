import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.catalog.models import Equipement
print(f"Total equipments: {Equipement.objects.count()}")
