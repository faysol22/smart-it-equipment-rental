import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.catalog.models import Equipement
eq = Equipement.objects.exclude(photos__isnull=True).first()
if eq and eq.photos.exists():
    print(f"Photo object: {eq.photos.first().image}")
    print(f"Photo url: {eq.photos.first().image.url if hasattr(eq.photos.first().image, 'url') else 'No URL'}")
    print(f"Absolute path: {eq.photos.first().image.path}")
    print(f"File exists: {os.path.exists(eq.photos.first().image.path)}")
else:
    print("No photos found.")
