import os
import django
import sys
import random

# Add project root to sys.path
sys.path.append(os.getcwd())

# Setup Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.catalog.models import Categorie, Equipement
from django.db import transaction

def mass_seed():
    print("--- STARTING MASS SEEDING (100 ITEMS) ---")
    
    with transaction.atomic():
        # 1. Categories (Ensure they exist)
        cats = {
            "IT": Categorie.objects.get_or_create(nom="Informatique", slug="it")[0],
            "DISPLAY": Categorie.objects.get_or_create(nom="Moniteurs & Affichage", slug="display")[0],
            "SERVER": Categorie.objects.get_or_create(nom="Serveurs & Stockage", slug="infrastructure")[0],
            "NETWORK": Categorie.objects.get_or_create(nom="Réseautage", slug="networking")[0],
            "AV": Categorie.objects.get_or_create(nom="Audiovisuel", slug="av")[0],
        }

        # 2. Data Pools
        brands = ["Apple", "Dell", "HP", "Lenovo", "Sony", "Cisco", "Asus", "Microsoft", "Samsung", "Logitech"]
        
        pool_it = [
            ("MacBook Pro", "M3 Max, 64GB RAM, 1TB SSD. Idéal pour montage vidéo et IA."),
            ("Surface Laptop", "Snapdragon Elite, 32GB RAM. Ultraléger et performant pour le bureau."),
            ("ThinkPad X1 Carbon", "Intel i7, 16GB RAM. Le standard de robustesse pour business."),
            ("ExpertBook", "Asus Pro series, longue autonomie et sécurité biométrique."),
            ("ZBook Studio", "HP Workstation avec GPU RTX pour ingénierie et design 3D."),
            ("Alienware M16", "PC Gaming haute performance pour les tests de simulations lourdes."),
        ]
        
        pool_display = [
            ("UltraSharp 32", "4K IPS Black, précision de couleur 100% sRGB."),
            ("Odyssey G9", "5120x1440 Dual QHD, 240Hz. Écran incurvé ultra-large."),
            ("ProArt Display", "Asus 4K pour créatifs avec étalonnage professionnel."),
            ("Studio Display", "Écran Retina 5K avec caméra et haut-parleurs intégrés."),
            ("ZenScreen", "Moniteur portable USB-C pour doubles écrans en déplacement."),
        ]

        pool_server = [
            ("PowerEdge R760", "Serveur rack 2U avec processeurs Xeon de 4ème génération."),
            ("ProLiant DL380", "Fiabilité mondiale pour les bases de données critiques."),
            ("Synology RackStation", "24-bay NAS pour un stockage centralisé sécurisé."),
            ("ThinkSystem SR650", "Performances évolutives pour le cloud hybride."),
        ]

        pool_network = [
            ("Catalyst 9300", "Switch managé PoE Cisco pour infrastructures campus."),
            ("UniFi Dream Machine", "Routeur et firewall intégré pour PME smart."),
            ("Meraki MS120", "Switch cloud-managed pour configuration à distance simple."),
            ("Nexus 9000", "Switch datacenter pour ultra-haute vitesse 100G."),
        ]

        pool_av = [
            ("ZV-E10", "Caméra Sony pour vlogging et streaming professionnel."),
            ("SM7B", "Microphone Shure légendaire pour podcast et voix off."),
            ("Blackmagic Pocket 6K", "Cinéma pro en format compact pour marketing."),
            ("Yeti GX", "Microphone dynamique USB optimisé pour la clarté vocale."),
        ]

        # 3. Generating 100 Items
        print("Generating 100 unique items...")
        count = 0
        templates = {
            "IT": pool_it,
            "DISPLAY": pool_display,
            "SERVER": pool_server,
            "NETWORK": pool_network,
            "AV": pool_av
        }

        total_to_create = 100
        items_per_cat = total_to_create // len(cats)

        for cat_key, pool in templates.items():
            category = cats[cat_key]
            for i in range(items_per_cat):
                base_name, base_desc = random.choice(pool)
                brand = random.choice(brands)
                
                # Variation to ensure uniqueness
                variant = f"Series-{random.randint(100, 9999)}"
                price = random.randint(150, 9500)
                
                Equipement.objects.create(
                    nom=f"{brand} {base_name} {variant}",
                    marque=brand,
                    modele=variant,
                    prix=price,
                    valeurRemplacement=price * 1.2,
                    categorie=category,
                    description=f"{base_desc} (Version: {variant}). Idéal pour usage intensif dans un parc IT moderne.",
                    visibilite=random.choice(["BOTH", "EMPLOYEE", "CLIENT"]),
                    statut="DISPONIBLE"
                )
                count += 1

        print(f"Success! Created {count} equipments.")

if __name__ == "__main__":
    mass_seed()
