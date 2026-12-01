
import os
import django
import random
from django.core.files import File

# Configuration de Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.catalog.models import Categorie, Equipement, EquipementPhoto

# 1. Création des Catégories (10 types différents)
categories_names = [
    "Ordinateurs Portables", "Tablettes", "Équipements Réseau", 
    "Moniteurs", "Périphériques", "Stockage", 
    "Accessoires", "Imprimantes", "Audiovisuel", "Smartphones"
]

categories = []
for name in categories_names:
    cat, created = Categorie.objects.get_or_create(
        nom=name,
        defaults={'slug': name.lower().replace(' ', '-')}
    )
    categories.append(cat)
    print(f"Catégorie OK: {name}")

# 2. Images disponibles sur le bureau
desktop_path = r"C:\Users\MSI\Desktop"
image_files = [
    "apple-macbook-pro-m2-pro-16-go-512-go-gris.jpg",
    "dell-xps-15-9530-2023_tdg5.1920.webp",
    "apple-ipad-pro-6-gen-129-128go-wifi-gris.jpg",
    "111977_ipad-pro-12-2020.jpeg",
    "pc-portable-apple-macbook-pro-16-touch-bar-gris-sideral.jpg",
    "pc-portable-dell-latitude-5440-i7-13e-gen-16go-512go-ssd-gris-8-1.jpg",
    "eng_pl_WS-C2960-24LC-L-Switch-Cisco-Catalyst-2960-Plus-4691_3.jpg",
    "5_pc-3-g-768x768.webp",
    "91WgL3IbNIL._AC_SL1500_.jpg"
]

# 3. Création des Équipements (20 items)
equipment_data = [
    ("MacBook Pro M2", "Apple", "16", 2499.00, 0), # Name, Brand, Model, Price, Category Index
    ("Dell XPS 15", "Dell", "9530", 1999.00, 0),
    ("iPad Pro M2", "Apple", "12.9", 1299.00, 1),
    ("Switch Cisco Catalyst", "Cisco", "2960-Plus", 450.00, 2),
    ("Moniteur Dell UltraSharp", "Dell", "U2723QE", 650.00, 3),
    ("Clavier Logitech MX Keys", "Logitech", "MX Keys", 110.00, 4),
    ("Disque SSD Samsung 1To", "Samsung", "980 Pro", 150.00, 5),
    ("Souris MX Master 3", "Logitech", "Master 3", 99.00, 4),
    ("Casque Sony WH-1000XM5", "Sony", "XM5", 350.00, 8),
    ("iPhone 15 Pro", "Apple", "Pro 128Go", 1199.00, 9),
    ("MacBook Air M1", "Apple", "Air", 999.00, 0),
    ("Dell Latitude 5440", "Dell", "5440", 1050.00, 0),
    ("Tablette Samsung Tab S9", "Samsung", "S9", 799.00, 1),
    ("Routeur TP-Link", "TP-Link", "AX6000", 250.00, 2),
    ("Écran LG 32UL950", "LG", "32UL950", 900.00, 3),
    ("Webcam Logitech Brio", "Logitech", "Brio 4K", 199.00, 4),
    ("Station d'accueil Dell", "Dell", "WD19S", 220.00, 6),
    ("Imprimante HP LaserJet", "HP", "M209dw", 180.00, 7),
    ("Enceintes Bose", "Bose", "Companion 20", 250.00, 8),
    ("Hub USB-C Satechi", "Satechi", "Multi-Port", 80.00, 6),
]

tags_pool = ["it", "portable", "performance", "nouveau", "premium", "bureau", "réseau"]

for i, (name, brand, model, price, cat_idx) in enumerate(equipment_data):
    eq = Equipement.objects.create(
        nom=name,
        description=f"Équipement {name} de haute qualité pour usage professionnel.",
        marque=brand,
        modele=model,
        prix=price,
        statut='DISPONIBLE',
        visibilite='BOTH',
        categorie=categories[cat_idx],
        tags=random.sample(tags_pool, 3)
    )
    print(f"Équipement créé: {name}")

    # Attacher une image si elle existe
    img_name = image_files[i % len(image_files)]
    img_path = os.path.join(desktop_path, img_name)
    
    if os.path.exists(img_path):
        with open(img_path, 'rb') as f:
            photo = EquipementPhoto(equipement=eq)
            photo.image.save(img_name, File(f), save=True)
            print(f"   Photo attachée: {img_name}")

print("Fin de la génération des données.")
