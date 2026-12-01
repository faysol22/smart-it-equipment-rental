import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.users.models import User
from rest_framework_simplejwt.tokens import RefreshToken

try:
    user = User.objects.get(email='admin@itpark.dz')
    print(f"User: {user.email}")
    print(f"is_active: {user.is_active}")
    print(f"actif: {user.actif}")
    
    refresh = RefreshToken.for_user(user)
    print(f"Token generated successfully: {str(refresh.access_token)[:20]}...")
except Exception as e:
    print(f"Error: {e}")