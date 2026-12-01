from django.urls import path

from apps.catalog import views_availability


from . import views

urlpatterns = [
    # Liste 
    path('equipements/', views.equipement_list, name='equipement_list'),
    # création

    path('categories/', views.CategorieCreateView, name='categorie-create'),
    path('equipements/create/', views.equipement_create, name='equipement_create'),
    path('equipement/scan/<uuid:qr_uuid>/', views.equipement_by_qr),    # Détail par QR
    path('equipements/regenerate-qr/', views.regenerate_all_qr_codes), # Régénérer tous les QR
    path('equipements/<int:pk>/', views.equipement_detail_get, name='equipement_detail_get'),
    # Mise à jour
    path('categories/<int:pk>/update/', views.categorie_update), 
    path('equipements/<int:pk>/put/', views.equipement_update_put, name='equipement_update_put'),
    
    # Suppression


    path('categories/<int:pk>/delete/', views.categorie_delete  ,name="categorie-delete"),


    path('equipements/<int:pk>/delete/', views.equipement_delete, name='equipement_delete'),
    path('AfficheCatalogue/', views.Affiche_catalogue_equipements.as_view()),
    #diagnostic 
    #path('equipements/retour/<int:pk)/diagnostic/',views.diagnostic_retour,  name='equipement_diagnostic'),
    # ── UC-2.3 — Disponibilité en temps réel ──────────────────────────────────
    path(
        'equipment/<int:pk>/availability/',
        views_availability.equipement_calendrier,
        name='equipement_calendrier',
    ),
    path(
        'equipment/<int:pk>/check/',
        views_availability.check_disponibilite,
        name='check_disponibilite',
    ),
    # Fleet-wide lifecycle KPIs
    path('lifecycle-stats/', views.lifecycle_stats, name='lifecycle_stats'),

    # ── Score de Santé ────────────────────────────────────────────────────────
    path('equipements/<int:pk>/health-score/', views.equipment_health_score, name='equipment_health_score'),
    path('health-scores/', views.equipment_health_score_all, name='equipment_health_score_all'),
    path('equipements/<int:pk>/planifier-maintenance/', views.planifier_maintenance, name='planifier_maintenance'),
]


from .views import RecommendationsView, TrackInteractionView

urlpatterns += [

    path("recommendations/", RecommendationsView.as_view(), name="recommendations-current"),
    path("recommendations/<int:user_id>/", RecommendationsView.as_view(), name="user-recommendations"),

    path("interactions/",     TrackInteractionView.as_view(),  name="track-interaction"),

]
