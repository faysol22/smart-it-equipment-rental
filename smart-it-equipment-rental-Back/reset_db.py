import os, django
os.environ['DJANGO_SETTINGS_MODULE'] = 'config.settings'
django.setup()
from django.db import connection

with connection.cursor() as cursor:
    cursor.execute("""
        DROP SCHEMA public CASCADE;
        CREATE SCHEMA public;
    """)
    print('✅ Database reset successfully')