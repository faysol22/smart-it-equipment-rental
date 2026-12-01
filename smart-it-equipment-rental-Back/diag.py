import os, sys
sys.path.insert(0, 'C:/Users/Faycel/pfe/backend')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')

import django
django.setup()

import importlib

tests = [
    ('location_interne.serializers', 'apps.location_interne.serializers', 'LocationInterneListSerializer'),
    ('location_interne.views', 'apps.location_interne.views', 'LocationInterneListCreateView'),
    ('auto_validation', 'apps.location_interne.auto_validation', 'AutoValidationService'),
    ('location_externe.serializers', 'apps.Location_Externe.serializers', 'LocationExterneListSer'),
    ('location_externe.views_admin', 'apps.Location_Externe.views_admin', 'AdminLocationExterneListView'),
]

for label, module, cls in tests:
    try:
        m = importlib.import_module(module)
        getattr(m, cls)
        print('OK  ' + label)
    except Exception as e:
        print('ERR ' + label + ': ' + str(e))

from django.db import connection
tables = connection.introspection.table_names()
for t in ['location_interne_location', 'location_interne_locationinterne', 'location_interne_employeescore']:
    status = 'EXISTS' if t in tables else 'MISSING'
    print('  ' + t + ': ' + status)
