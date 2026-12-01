import os
import django
import sys

# Add the project directory to sys.path
sys.path.append(os.getcwd())

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.users.models import User
from apps.users.serializers import UserSerializer

users = User.objects.all()
for user in users:
    print(f"Testing user: {user.email} (Role: {user.role})")
    try:
        serializer = UserSerializer(user)
        data = serializer.data
        print(f"  Success: {data['user_type']}")
    except Exception as e:
        print(f"  FAILED: {str(e)}")
        import traceback
        traceback.print_exc()
