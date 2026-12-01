import os
import django
import sys

# Setup Django
sys.path.append('c:\\Users\\MSI\\Desktop\\pfe-main\\backend')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.scoring.services import SystemeScoringService
from apps.scoring.models import UserScore, AbusUtilisateur
from django.contrib.auth import get_user_model

User = get_user_model()

def test_auto_abus():
    user = User.objects.first()
    if not user:
        print("No user found")
        return

    print(f"Testing for user: {user.email}")
    
    # 1. Reset score
    score, _ = UserScore.objects.get_or_create(utilisateur=user)
    score.retards_1j = 0
    score.retards_3j_plus = 0
    score.save()
    
    # 2. Simulate 3 short delays
    print("Simulating 3 short delays...")
    for i in range(3):
        SystemeScoringService.mettre_a_jour_apres_retour(user, 'retard', jours_retard=1)
    
    # Check for Warning
    score.refresh_from_db()
    warning = AbusUtilisateur.objects.filter(utilisateur=user, type_abus='avertissement', est_actif=True).exists()
    print(f"Total delays: {score.retards_1j + score.retards_3j_plus}")
    print(f"Warning created: {warning}")

    # 3. Simulate 2 more delays (Total 5)
    print("Simulating 2 more delays...")
    for i in range(2):
        SystemeScoringService.mettre_a_jour_apres_retour(user, 'retard', jours_retard=1)
        
    # Check for Block
    score.refresh_from_db()
    block = AbusUtilisateur.objects.filter(utilisateur=user, type_abus='blocage_temp', est_actif=True).exists()
    print(f"Total delays: {score.retards_1j + score.retards_3j_plus}")
    print(f"Block created: {block}")

if __name__ == "__main__":
    test_auto_abus()
