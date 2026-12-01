import os
import django
import random
import uuid
from django.core.files.base import ContentFile
import base64

import sys
# Configuration de l'environnement Django
sys.path.append(os.getcwd())
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.catalog.models import Equipement, Categorie, EquipementPhoto

# Image blanche 1x1 pixel en base64 pour servir de placeholder
SMALL_GIF_DATA = b"R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"

CATEGORIES = [
    {"nom": "Informatique", "desc": "Ordinateurs, tablettes et accessoires"},
    {"nom": "Audiovisuel", "desc": "Caméras, micros et projecteurs"},
    {"nom": "Réseautage", "desc": "Routeurs, switches et câblage"},
    {"nom": "Impression", "desc": "Imprimantes et scanners"},
    {"nom": "Mobilier", "desc": "Bureaux, chaises ergonomiques"},
]

MARQUES = ["Apple", "Dell", "HP", "Lenovo", "Logitech", "Cisco", "Sony", "Canon", "Asus", "Microsoft"]

EQUIPMENT_TEMPLATES = [
    ("Laptop {brand} {model}", "Ordinateur portable haute performance pour usage professionnel."),
    ("Ecran {brand} {size}\"", "Moniteur avec une excellente précision des couleurs."),
    ("Clavier mécanique {brand}", "Clavier robuste pour une saisie rapide et confortable."),
    ("Souris sans fil {brand}", "Souris ergonomique avec capteur haute précision."),
    ("Webcam {brand} 4K", "Caméra ultra HD pour des visioconférences claires."),
    ("Casque {brand} Noise Cancelling", "Casque avec réduction de bruit active."),
    ("Imprimante {brand} LaserJet", "Imprimante rapide et économique."),
    ("Routeur {brand} WiFi 6", "Routeur haut débit pour une connexion stable."),
]

def seed_equipments(count=100):
    print(f"Démarrage du peuplement de {count} équipements...")
    
    # 1. Création/Récupération des catégories
    cat_objs = []
    for cat_data in CATEGORIES:
        cat, created = Categorie.objects.get_or_create(
            nom=cat_data["nom"],
            defaults={"description": cat_data["desc"]}
        )
        cat_objs.append(cat)
    
    # 2. Création des équipements
    for i in range(count):
        brand = random.choice(MARQUES)
        template_name, template_desc = random.choice(EQUIPMENT_TEMPLATES)
        
        model_suffix = random.randint(100, 9999)
        name = template_name.format(brand=brand, model=model_suffix, size=random.choice([24, 27, 32]))
        
        price = random.randint(5, 150)
        replacement_val = price * random.randint(10, 30)
        
        eq = Equipement.objects.create(
            nom=name,
            description=template_desc,
            marque=brand,
            modele=f"MOD-{model_suffix}",
            prix=price,
            valeurRemplacement=replacement_val,
            valeur_achat=replacement_val * 0.8,
            statut='DISPONIBLE',
            visibilite='BOTH',
            categorie=random.choice(cat_objs),
            dateAchat=timezone.now().date() - django.utils.timezone.timedelta(days=random.randint(0, 365))
        )
        
        # 3. Ajout d'une photo (placeholder)
        photo = EquipementPhoto(equipement=eq)
        photo.image.save(f"eq_{eq.id}.gif", ContentFile(SMALL_GIF_DATA), save=True)
        
        if (i + 1) % 10 == 0:
            print(f"Progress: {i + 1}/{count} équipements créés.")

    print("Terminé ! 100 équipements ont été ajoutés avec succès.")

if __name__ == "__main__":
    from django.utils import timezone
    seed_equipments(100)
