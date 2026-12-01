
import os
import django
import random
from django.core.files import File
from datetime import date, timedelta
from django.db import transaction

# Configuration de Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.catalog.models import Categorie, Equipement, EquipementPhoto
from django.db.models.signals import post_save, pre_save, post_delete

def seed_data():
    print("Début du seeding (mode rapide - bulk)...")

    # 1. Création des Catégories
    categories_data = [
        {"nom": "Ordinateurs Portables", "desc": "Laptops de dernière génération"},
        {"nom": "Moniteurs", "desc": "Écrans haute résolution"},
        {"nom": "Équipements Réseau", "desc": "Switchs, routeurs et câblage"},
        {"nom": "Tablettes", "desc": "Tablettes tactiles professionnelles"},
        {"nom": "Accessoires", "desc": "Claviers, souris, stations d'accueil"},
        {"nom": "Stockage", "desc": "Disques durs et SSD"},
        {"nom": "Audiovisuel", "desc": "Projecteurs et systèmes audio"},
        {"nom": "Imprimantes", "desc": "Imprimantes laser et scanners"},
    ]

    categories = []
    for cat_info in categories_data:
        cat, created = Categorie.objects.get_or_create(
            nom=cat_info["nom"],
            defaults={
                'slug': cat_info["nom"].lower().replace(' ', '-'),
                'description': cat_info["desc"]
            }
        )
        categories.append(cat)
        print(f"Catégorie OK: {cat.nom}")

    # 2. Génération des équipements (Bulk)
    brands = ["Apple", "Dell", "HP", "Lenovo", "Cisco", "Logitech", "Samsung", "LG", "Sony", "TP-Link"]
    models_suffix = ["Pro", "Elite", "Ultra", "Max", "Plus", "X", "Alpha", "Prime"]
    tags_pool = ["it", "pro", "portable", "haute-performance", "nouveau", "premium", "bureau", "réseau", "essentiel"]

    equipements_to_create = []
    for i in range(1, 101):  # On va en créer 100 cette fois pour que ce soit "Many"
        brand = random.choice(brands)
        cat = random.choice(categories)
        model_name = f"{cat.nom.split()[0]} {brand} {random.choice(models_suffix)} {i}"
        
        eq = Equipement(
            nom=model_name,
            description=f"Description détaillée pour l'équipement {model_name}. Idéal pour les besoins professionnels.",
            marque=brand,
            modele=f"MOD-{i:03d}",
            prix=random.randint(50, 3000),
            statut='DISPONIBLE',
            visibilite='BOTH',
            valeurRemplacement=random.randint(100, 4000),
            dateAchat=date.today() - timedelta(days=random.randint(30, 365)),
            categorie=cat,
            tags=random.sample(tags_pool, 3)
        )
        equipements_to_create.append(eq)

    print(f"Création de {len(equipements_to_create)} équipements en cours...")
    Equipement.objects.bulk_create(equipements_to_create)
    print("Seeding terminé avec succès !")

if __name__ == "__main__":
    seed_data()
