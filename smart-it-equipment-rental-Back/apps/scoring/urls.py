# apps/scoring/urls.py
from django.urls import path

from .views import IgnorerContestationView, LeverRestrictionView, MonScoreView, ListeBadgesDisponiblesView, ResponsableAbusGestionView, ContestationAbusView


app_name = 'scoring'

urlpatterns = [
    # Espace Utilisateur
    path('mon-score/', MonScoreView.as_view(), name='mon-score'),
    path('badges/', ListeBadgesDisponiblesView.as_view(), name='badges-disponibles'),
    
    # Gestion Abus

    path('admin/abus/', ResponsableAbusGestionView.as_view(), name='admin-abus'),

    path('abus/<int:abus_id>/contester/', ContestationAbusView.as_view(), name='contester-abus'),
    path('admin/abus/<int:abus_id>/lever/',      LeverRestrictionView.as_view()),
    path('admin/abus/<int:abus_id>/ignorer/',    IgnorerContestationView.as_view()),
]
