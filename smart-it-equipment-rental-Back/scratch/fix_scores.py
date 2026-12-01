import os
import sys
import django

sys.path.append(os.getcwd())
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.scoring.models import UserScore

print("Recalculating all UserScores...")
for score in UserScore.objects.all():
    old_lvl = score.niveau
    score.niveau = score.calculer_niveau()
    if old_lvl != score.niveau:
        print(f" - {score.utilisateur.email}: {score.score_total} | Level {old_lvl} -> {score.niveau}")
        score.save()
    else:
        # Just save to trigger the synchronization signal I just added!
        score.save()
        print(f" - {score.utilisateur.email}: {score.score_total} | Level {score.niveau} (Synced)")

print("Done.")
