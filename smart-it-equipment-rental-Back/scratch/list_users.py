import os
import sys
import django

sys.path.append(os.getcwd())
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.users.models import User
users = User.objects.all()
print(f"Total users: {users.count()}")
for u in users:
    print(f" - {u.email}")
