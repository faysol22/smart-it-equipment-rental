import os
import django
import sys

sys.path.append('c:\\Users\\MSI\\Desktop\\pfe-main\\backend')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.scoring.models import UserScore, AbusUtilisateur

utilisateur_email = 'yessinejl135@gmail.com'

try:
    score = UserScore.objects.get(utilisateur__email=utilisateur_email)
    score.degradations_non_declarees = 0
    score.retards_1j = 0
    score.retards_3j_plus = 0
    score.points_etat = 21.0 # Default value
    score.points_delais = 28.0 # Default value
    score.score_total = 70.0
    score.save()
    print(f"Score reset for {utilisateur_email}")

    abus = AbusUtilisateur.objects.filter(utilisateur__email=utilisateur_email, est_actif=True)
    count = abus.update(est_actif=False)
    print(f"Deactivated {count} active abuses for {utilisateur_email}")
except Exception as e:
    print(f"Error: {e}")
