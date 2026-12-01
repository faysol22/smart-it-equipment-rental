import os
import sys
import django
import time
import random
from collections import Counter

# Ensure the root of the project is in the Python path
sys.path.append(os.getcwd())

# 1. Setup Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from django.contrib.auth import get_user_model
from apps.catalog.models import Equipement, Categorie, UserInteraction
from apps.catalog.services.recommendation_service import RecommendationService

User = get_user_model()

def clear_test_data():
    """Nettoie les données de test précédentes."""
    test_emails = ["perf_fan_laptop@test.com", "perf_fan_tablet@test.com", "perf_new@test.com"]
    User.objects.filter(email__in=test_emails).delete()
    print("--- Données de test nettoyées ---")

def seed_interactions(user, category_name, count=5):
    """Crée des interactions pour simulator l'affinité de catégorie."""
    category = Categorie.objects.filter(nom=category_name).first()
    if not category:
        print(f"Catégorie {category_name} introuvable.")
        return
    
    equipements = Equipement.objects.filter(categorie=category)
    if not equipements.exists():
        print(f"Aucun équipement dans {category_name}.")
        return

    for _ in range(count):
        eq = random.choice(equipements)
        InteractionUtilisateur.objects.create(
            user=user,
            equipement=eq,
            type_interaction=InteractionUtilisateur.TypeInteraction.VUE
        )
    print(f"Scedé {count} interactions pour {user.email} dans {category_name}.")

def run_benchmark():
    service = RecommendationService()
    results = {}

    # --- ÉTAPE 1 : Préparation des profils ---
    user_laptop = User.objects.create_user(email="perf_fan_laptop@test.com", password="password123")
    user_tablet = User.objects.create_user(email="perf_fan_tablet@test.com", password="password123")
    user_new    = User.objects.create_user(email="perf_new@test.com", password="password123")

    seed_interactions(user_laptop, "Ordinateurs Portables", count=1)
    seed_interactions(user_tablet, "Tablettes", count=1)
    
    # Simuler de la popularité globale (beaucoup d'interactions sur un item spécifique)
    popular_item = Equipement.objects.first()
    if popular_item:
        for _ in range(10):
            InteractionUtilisateur.objects.create(
                user=user_new, # Utilise un user quelconque
                equipement=popular_item,
                type_interaction=InteractionUtilisateur.TypeInteraction.LOCATION
            )
        print(f"Item populaire simulé : {popular_item.nom}")

    # --- ÉTAPE 2 : Benchmarking de Performance ---
    print("\n--- Mesure de Performance ---")
    
    profiles = [
        ("Fan Laptop", user_laptop),
        ("Fan Tablet", user_tablet),
        ("New User", user_new)
    ]

    for label, user in profiles:
        # Mesure computation (Cache miss)
        CacheRecommandation.objects.filter(user=user).delete()
        start = time.perf_counter()
        recs = service.get_recommendations(user, top_n=8)
        end = time.perf_counter()
        comp_time = (end - start) * 1000 # ms
        
        # Mesure cache (Cache hit)
        start = time.perf_counter()
        recs_cached = service.get_recommendations(user, top_n=8)
        end = time.perf_counter()
        cache_time = (end - start) * 1000 # ms
        
        results[label] = {
            "computed_ms": round(comp_time, 2),
            "cached_ms": round(cache_time, 2),
            "recommendations": recs
        }
        print(f"[{label}] Calcul: {comp_time:.2f}ms | Cache: {cache_time:.2f}ms")

    # --- ÉTAPE 3 : Évaluation de la Précision ---
    print("\n--- Évaluation de la Précision (Vrai ou Non ?) ---")
    
    for label, data in results.items():
        recs = data["recommendations"]
        if not recs:
            print(f"[{label}] AUCUNE recommandation reçue.")
            continue
            
        print(f"\nTop 3 pour {label}:")
        correct_count = 0
        preferred_cat = ""
        if "Laptop" in label: preferred_cat = "Ordinateurs Portables"
        elif "Tablet" in label: preferred_cat = "Tablettes"
        
        for i, r in enumerate(recs[:3], 1):
            is_relevant = (r.category == preferred_cat) if preferred_cat else True
            mark = "[OK]" if is_relevant else "[FAIL]"
            if is_relevant: correct_count += 1
            print(f"  {i}. {r.name} ({r.category}) - Score: {r.score} {mark}")
            
        accuracy = (correct_count / min(len(recs), 3)) * 100
        data["accuracy"] = accuracy
        print(f"Score de précision local : {accuracy}%")

    return results

if __name__ == "__main__":
    clear_test_data()
    try:
        run_benchmark()
    finally:
        pass # Garder les données un instant pour vérification manuelle si besoin
