from django.contrib import admin
from .models import UserScore, HistoriqueScore, Badge, BadgeUtilisateur, AbusUtilisateur

@admin.register(UserScore)
class UserScoreAdmin(admin.ModelAdmin):
    list_display = ('utilisateur', 'score_total', 'niveau', 'points_delais', 'points_etat', 'degradations_non_declarees')
    search_fields = ('utilisateur__email',)
    list_filter = ('niveau',)

@admin.register(HistoriqueScore)
class HistoriqueScoreAdmin(admin.ModelAdmin):
    list_display = ('score_utilisateur', 'date_enregistrement', 'valeur_score')

@admin.register(Badge)
class BadgeAdmin(admin.ModelAdmin):
    list_display = ('nom', 'description')

@admin.register(BadgeUtilisateur)
class BadgeUtilisateurAdmin(admin.ModelAdmin):
    list_display = ('utilisateur', 'badge', 'date_obtention')
    search_fields = ('utilisateur__email',)

@admin.register(AbusUtilisateur)
class AbusUtilisateurAdmin(admin.ModelAdmin):
    list_display = ('utilisateur', 'type_abus', 'date_debut', 'date_fin', 'est_actif')
    search_fields = ('utilisateur__email',)
    list_filter = ('type_abus', 'est_actif')
