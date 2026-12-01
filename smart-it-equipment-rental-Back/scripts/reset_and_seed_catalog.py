import os
import django
import sys

# Add the project root to sys.path
sys.path.append(os.getcwd())

# Setup Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.catalog.models import Categorie, Equipement, UserInteraction, EquipementPhoto
from django.db import transaction

def reset_and_seed():
    print("--- DEBUT DU GREAT RESET ---")
    
    with transaction.atomic():
        # 1. CLEANUP
        print("Cleaning up tables...")
        UserInteraction.objects.all().delete()
        EquipementPhoto.objects.all().delete()
        Equipement.objects.all().delete()
        Categorie.objects.all().delete()
        
        # 2. CREATE CATEGORIES
        print("Creating categories...")
        it_cat = Categorie.objects.create(nom="Informatique", slug="it", description="Ordinateurs Portables, Stations de travail et tablettes.")
        mon_cat = Categorie.objects.create(nom="Moniteurs & Affichage", slug="display", description="Écrans 4K, Moniteurs de graphisme et Projecteurs.")
        srv_cat = Categorie.objects.create(nom="Serveurs & Stockage", slug="infrastructure", description="Serveurs rackables et systèmes de stockage NAS.")
        net_cat = Categorie.objects.create(nom="Réseautage", slug="networking", description="Switches, Routeurs et Bornes WiFi.")
        av_cat  = Categorie.objects.create(nom="Audiovisuel", slug="av", description="Caméras, Microphones et Équipements de studio.")

        # 3. SEED EQUIPMENTS
        print("Seeding high-quality equipments...")
        
        items = [
            # IT - Laptops
            {
                "nom": "MacBook Pro M3 Max",
                "marque": "Apple",
                "modele": "M3 Max 16-inch",
                "prix": 3500.00,
                "categorie": it_cat,
                "description": "Station de travail ultime pour le montage vidéo 8K et le développement IA. Puce M3 Max avec 128Go de RAM unifiée. Écran Liquid Retina XDR de 16 pouces.",
                "tags": ["premium", "video", "ia", "laptop"],
                "valeurRemplacement": 4200.0,
                "visibilite": "BOTH"
            },
            {
                "nom": "Dell XPS 15",
                "marque": "Dell",
                "modele": "9530",
                "prix": 2200.00,
                "categorie": it_cat,
                "description": "Le laptop Windows de référence pour les professionnels. Écran OLED 3.5K tactile, Processeur Intel Core i9 et GPU NVIDIA RTX 4070. Idéal pour Lightroom et le design.",
                "tags": ["design", "i9", "oled", "laptop"],
                "valeurRemplacement": 2600.0,
                "visibilite": "BOTH"
            },
            {
                "nom": "Lenovo ThinkPad X1 Carbon",
                "marque": "Lenovo",
                "modele": "Gen 11",
                "prix": 1800.00,
                "categorie": it_cat,
                "description": "Le compagnon idéal des cadres en déplacement. Robuste, ultraléger et doté du meilleur clavier du marché. Autonomie record de 15 heures.",
                "tags": ["business", "robust", "lightweight", "laptop"],
                "valeurRemplacement": 1900.0,
                "visibilite": "EMPLOYEE"
            },

            # Displays
            {
                "nom": "Dell UltraSharp 32 4K USB-C Hub",
                "marque": "Dell",
                "modele": "U3223QE",
                "prix": 950.00,
                "categorie": mon_cat,
                "description": "Moniteur haute fidélité avec technologie IPS Black pour des noirs profonds. Hub USB-C intégré pour charger votre laptop. Parfait pour le développement et la bureautique avancée.",
                "tags": ["4k", "ips", "office", "designer"],
                "valeurRemplacement": 1100.0,
                "visibilite": "BOTH"
            },
            {
                "nom": "Samsung Odyssey G9",
                "marque": "Samsung",
                "modele": "OLED G95SC",
                "prix": 1400.00,
                "categorie": mon_cat,
                "description": "Écran incurvé ultra-wide de 49 pouces. Technologie Quantum Dot OLED, refresh rate 240Hz. Expérience immersive pour le monitoring complexe ou le sim-racing.",
                "tags": ["ultrawide", "oled", "gaming", "pro-monitoring"],
                "valeurRemplacement": 1600.0,
                "visibilite": "BOTH"
            },

            # Infrastructure
            {
                "nom": "Serveur Dell PowerEdge R750",
                "marque": "Dell",
                "modele": "R750 Rack Server",
                "prix": 8500.00,
                "categorie": srv_cat,
                "description": "Serveur de virtualisation haute performance. Dual Intel Xeon Gold, 256Go de RAM DDR4. Idéal pour héberger des clusters Docker ou des bases de données massives.",
                "tags": ["database", "virtualization", "xeon", "server"],
                "valeurRemplacement": 9500.0,
                "visibilite": "EMPLOYEE"
            },
            {
                "nom": "NAS Synology RackStation",
                "marque": "Synology",
                "modele": "RS2423+",
                "prix": 3200.00,
                "categorie": srv_cat,
                "description": "Solution de stockage centralisée sécurisée. 24 baies pour disques SATA, support du RAID 6. Idéal pour la sauvegarde d'entreprise et le partage de fichiers collaboratif.",
                "tags": ["backup", "storage", "nas", "security"],
                "valeurRemplacement": 3500.0,
                "visibilite": "EMPLOYEE"
            },

            # Networking
            {
                "nom": "Cisco Catalyst 9300",
                "marque": "Cisco",
                "modele": "C9300-24P",
                "prix": 2800.00,
                "categorie": net_cat,
                "description": "Switch de niveau entreprise avec 24 ports PoE+. Support de l'automatisation SD-Access. Le cœur de réseau fiable pour un étage de bureaux.",
                "tags": ["poe", "managed", "cisco", "network"],
                "valeurRemplacement": 3200.0,
                "visibilite": "EMPLOYEE"
            },

            # Audiovisual
            {
                "nom": "Sony Alpha 7 IV",
                "marque": "Sony",
                "modele": "ILCE-7M4",
                "prix": 2600.00,
                "categorie": av_cat,
                "description": "Caméra hybride plein format pour la photographie et la vidéo 4K. Capteur 33MP, autofocus temps réel ultra-rapide. Utilisée pour le contenu marketing de l'entreprise.",
                "tags": ["photo", "video", "sony", "content-creation"],
                "valeurRemplacement": 2800.0,
                "visibilite": "BOTH"
            },
            {
                "nom": "Microphone Shure SM7B",
                "marque": "Shure",
                "modele": "SM7B",
                "prix": 450.00,
                "categorie": av_cat,
                "description": "Microphone dynamique cardioïde légendaire. Le standard pour les podcasts, les streams et les enregistrements vocaux pro en studio.",
                "tags": ["audio", "podcast", "studio", "shure"],
                "valeurRemplacement": 500.0,
                "visibilite": "BOTH"
            }
        ]

        for item_data in items:
            Equipement.objects.create(**item_data)

    print(f"Reset complete ! {len(items)} items created.")

if __name__ == "__main__":
    reset_and_seed()
