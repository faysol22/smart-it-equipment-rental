import os
import sys
import django

# Add the project root to the Python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.catalog.models import Equipement

total = Equipement.objects.count()
with_photos = Equipement.objects.filter(photos__isnull=False).distinct().count()

print(f"Total Equipments: {total}")
print(f"Equipments with photos: {with_photos}")

# Let's print the first 10 equipments and whether they have photos
for eq in Equipement.objects.all()[:10]:
    has_photo = eq.photos.exists()
    photo_url = eq.photos.first().image.url if has_photo and hasattr(eq.photos.first(), 'image') and eq.photos.first().image else "None"
    print(f"- {eq.nom}: Has Photo = {has_photo}, URL = {photo_url}")
