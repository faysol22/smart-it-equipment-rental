# apps/scoring/apps.py
from django.apps import AppConfig

class ScoringConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.scoring'
    verbose_name = 'Système de Scoring et Fiabilité'

    def ready(self):
        # Import des signals pour qu'ils soient enregistrés
        import apps.scoring.signals
