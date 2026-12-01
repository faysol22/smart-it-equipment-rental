from django.contrib import admin

from .models import EmployeeScore, LocationInterne, ValidationRule
from apps.catalog.models import Equipement as Equipment


@admin.register(Equipment)
class EquipmentAdmin(admin.ModelAdmin):
    list_display = ['nom', 'marque', 'modele', 'statut', 'prix']
    list_filter = ['statut']
    search_fields = ['nom', 'marque', 'modele']


@admin.register(LocationInterne)
class LocationInterneAdmin(admin.ModelAdmin):
    list_display = ['id', 'demandeur', 'equipment', 'date_debut', 'date_fin', 'statut']
    list_filter = ['statut']
    search_fields = ['demandeur__username', 'equipment__nom']
    readonly_fields = ['created_at', 'updated_at']





@admin.register(EmployeeScore)
class EmployeeScoreAdmin(admin.ModelAdmin):
    list_display = ['employee', 'score_total', 'niveau', 'last_calculated']
    list_filter = ['niveau']
    readonly_fields = ['last_calculated']



@admin.register(ValidationRule)
class ValidationRuleAdmin(admin.ModelAdmin):
    list_display = ['departement', 'score_auto_approve_min', 'score_blocked_max', 'is_active']
    list_filter = ['is_active']
