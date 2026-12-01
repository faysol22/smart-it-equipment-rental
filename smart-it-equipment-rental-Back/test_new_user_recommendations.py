import os
import django

# Configuration Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from django.contrib.auth import get_user_model
from apps.catalog.services.recommendation_service import RecommendationService
from apps.catalog.models import Equipement

User = get_user_model()

def test_cold_start():
    print("=== Test Recommandations Nouvel Utilisateur (Cold Start) ===")
    
    # 1. Création d'un utilisateur de test unique
    email = "test_cold_start@example.com"
    User.objects.filter(email=email).delete()
    user = User.objects.create_user(
        email=email, 
        password="password123", 
        actif=True, 
        email_verified=True
    )
    print(f"Utilisateur créé : {user.email}")

    # 2. Appel du service de recommandation
    service = RecommendationService()
    recommendations = service.get_recommendations(user, top_n=5)

    # 3. Vérification des résultats
    print(f"Nombre de recommandations : {len(recommendations)}")
    
    # On vérifie la source du premier item (s'il existe)
    source = recommendations[0].source if recommendations else "N/A"
    print(f"Source des données : {source}")

    print("\nTop 5 des équipements proposés :")
    for i, item in enumerate(recommendations, 1):
        print(f"{i}. {item.name} (Marque: {item.brand}) - Score: {item.score} [Source: {item.source}]")

    if source == 'cold_start':
        print("\n✅ SUCCÈS : Le mode Cold Start (Popularité) a bien été activé.")
    else:
        print(f"\nℹ️ Info : Le système a utilisé la source '{source}'.")

if __name__ == "__main__":
    test_cold_start()
