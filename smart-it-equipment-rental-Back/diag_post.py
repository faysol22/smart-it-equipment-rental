import os, sys, traceback, json
sys.path.insert(0, 'C:/Users/Faycel/pfe/backend')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
import django
django.setup()

from rest_framework.test import APIClient
from apps.users.models import User
from apps.catalog.models import Equipement
from rest_framework_simplejwt.tokens import RefreshToken

employee = User.objects.filter(role__name='EMPLOYEE').first()
if not employee: employee = User.objects.first()

client = APIClient(HTTP_HOST='localhost')
if employee:
    refresh = RefreshToken.for_user(employee)
    client.credentials(HTTP_AUTHORIZATION=f'Bearer {refresh.access_token}')

equipment = Equipement.objects.first()

payload = {
    'equipment': equipment.id if equipment else 1,
    'start_date': '2030-01-01',
    'end_date': '2030-01-05',
    'justification': 'test reservation'
}

print('Testing POST with equipment field')
try:
    resp = client.post('/api/locationinterne/requests/', data=payload, format='json')
    print('Status:', resp.status_code)
    if resp.status_code >= 400:
        print(resp.content.decode('utf-8'))
except Exception:
    traceback.print_exc()
