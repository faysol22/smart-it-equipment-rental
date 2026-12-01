import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.users.models import User, Role, Administrateur, ResponsableIT, TechnicienMaintenance, Employe, Client

roles_data = [
    ("admin", "admin@itpark.dz"),
    ("responsable_it", "it.manager@itpark.dz"),
    ("technicien", "tech@itpark.dz"),
    ("employee", "employee@itpark.dz"),
    ("client", "client@techcorp.dz"),
]

for role_name, email in roles_data:
    role, _ = Role.objects.get_or_create(name=role_name)
    user = User.objects.filter(email=email).first()
    if not user:
        user = User.objects.create_user(
            email=email,
            password="Test12345!",
        )
    user.role = role
    user.actif = True
    user.email_verified = True
    user.save()

    if role_name == "admin":
        Administrateur.objects.get_or_create(user=user)
    elif role_name == "responsable_it":
        ResponsableIT.objects.get_or_create(user=user, defaults={'matricule': f"IT-{user.id}"})
    elif role_name == "technicien":
        TechnicienMaintenance.objects.get_or_create(user=user, defaults={'matricule': f"TECH-{user.id}"})
    elif role_name == "employee":
        Employe.objects.get_or_create(user=user, defaults={'matricule': f"EMP-{user.id}"})
    elif role_name == "client":
        Client.objects.get_or_create(user=user, defaults={'type_client': "entreprise", 'verifie': True})

print("Demo users created successfully.")