import os
import sys
import django

sys.path.append(os.getcwd())
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from rest_framework.test import APIRequestFactory, force_authenticate
from apps.users.views import AdminEmployeeCreateView
from apps.users.models import User

# Create a test user to act as the admin
admin_user, _ = User.objects.get_or_create(email='test_superadmin@test.com', defaults={'is_staff': True, 'is_superuser': True})

factory = APIRequestFactory()
request = factory.post('/api/users/admin/employees/', {
    'nom': 'Test',
    'prenom': 'Employee',
    'email': 'new_employee_501@test.com',
    'password': 'StrongPassword123!',
    'telephone': '',
    'adresse': '',
    'matricule': 'TEST-501',
    'departement': 'IT',
    'role_name': 'employee'
}, format='json')
force_authenticate(request, user=admin_user)

view = AdminEmployeeCreateView.as_view()
try:
    response = view(request)
    print(f"STATUS: {response.status_code}")
    print(f"DATA: {response.data}")
except Exception as e:
    import traceback
    print("EXCEPTION CAUGHT!")
    traceback.print_exc()
