import os
import sys
import django

sys.path.append(os.getcwd())
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from rest_framework.test import APIClient
from apps.users.models import User

# Create a test user to act as the admin
admin_user, _ = User.objects.get_or_create(email='test_superadmin@test.com', defaults={'is_staff': True, 'is_superuser': True})

client = APIClient(SERVER_NAME='localhost')
client.force_authenticate(user=admin_user)

response = client.post('/api/users/admin/employees/', {
    'nom': 'Test',
    'prenom': 'Employee',
    'email': 'new_employee_502@test.com', # This email was created in my previous test!
    'password': 'StrongPassword123!',
    'telephone': '',
    'adresse': '',
    'matricule': 'TEST-503',
    'departement': 'IT',
    'role_name': 'employee'
}, format='json')

print(f"STATUS: {response.status_code}")
try:
    print(f"DATA: {response.data}")
except AttributeError:
    print(f"CONTENT: {response.content}")
