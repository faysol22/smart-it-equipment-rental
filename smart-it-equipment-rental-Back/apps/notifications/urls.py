# apps/notifications/urls.py
from django.urls import path
from .views import (
    MesNotificationsView,
    MarkReadView,
    RetardDashboardView,
    TechNotificationsView,
    HistoriqueNotificationsView,
    PreferencesView,
    UnreadCountView,
)

urlpatterns = [
    # Toutes les notifs du user connecté
    path("mes/", MesNotificationsView.as_view(), name="mes-notifications"),
    # Marquer lu
    path("mark-read/", MarkReadView.as_view(), name="mark-read"),
    # Badge count (navbar)
    path("unread-count/", UnreadCountView.as_view(), name="unread-count"),
    # Préférences
    path("preferences/", PreferencesView.as_view(), name="preferences"),

    # SCRUM-58 : tableau de bord retards (Resp. IT)
    path("retards/", RetardDashboardView.as_view(), name="retards-dashboard"),

    # SCRUM-59 : vue dédiée technicien
    path("technicien/", TechNotificationsView.as_view(), name="tech-notifications"),

    # SCRUM-60 : historique admin
    path("historique/", HistoriqueNotificationsView.as_view(), name="historique"),
]
