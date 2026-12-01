import sys
import os
import django

sys.path.append(os.getcwd())
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.scoring.models import Badge

badges_data = [
    {
        'nom': 'ponctuel',
        'icone': 'Clock',
        'description': 'Récompensé pour la régularité des retours à temps.',
        'conditions': 'Avoir un score de délais supérieur à 38/40.'
    },
    {
        'nom': 'responsable',
        'icone': 'ShieldCheck',
        'description': 'Récompensé pour le soin apporté aux équipements.',
        'conditions': 'Avoir un score d\'état de restitution de 30/30.'
    },
    {
        'nom': 'fidele',
        'icone': 'Award',
        'description': 'Récompensé pour l\'utilisation fréquente et fiable du service.',
        'conditions': 'Avoir un score de fréquence supérieur à 18/20.'
    }
]

for b_data in badges_data:
    badge, created = Badge.objects.get_or_create(nom=b_data['nom'])
    badge.icone = b_data['icone']
    badge.description = b_data['description']
    badge.conditions = b_data['conditions']
    badge.save()
    if created:
        print(f"Badge '{badge.nom}' créé.")
    else:
        print(f"Badge '{badge.nom}' mis à jour.")
