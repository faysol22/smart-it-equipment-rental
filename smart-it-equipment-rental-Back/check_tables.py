import os, django
os.environ['DJANGO_SETTINGS_MODULE'] = 'config.settings'
django.setup()

from django.db import connection

with connection.cursor() as cursor:
    cursor.execute("""
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name LIKE 'users_%'
        ORDER BY table_name;
    """)
    tables = cursor.fetchall()
    print('Existing users_* tables:')
    for t in tables:
        print(' -', t[0])