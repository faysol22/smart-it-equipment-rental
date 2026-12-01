# apps/location_externe/admin.py
from django.contrib import admin
from .models import (
    LocationExterne, LocationExterneEquipement,
    TarifDynamique, Facture, Penalite,
    ContestationPenalite, PieceJointeContestation,
)


class LocationEquipementInline(admin.TabularInline):
    model  = LocationExterneEquipement
    extra  = 0
    fields = ['equipement', 'quantite', 'prix_unitaire_jour', 'sous_total']
    readonly_fields = ['sous_total', 'prix_unitaire_jour']


@admin.register(LocationExterne)
class LocationExterneAdmin(admin.ModelAdmin):
    list_display  = ['id', 'client', 'statut', 'date_debut', 'date_fin',
                     'montant_ttc', 'contrat_signe', 'caution_statut', 'created_at']
    list_filter   = ['statut', 'caution_statut', 'paiement_methode', 'contrat_signe']
    search_fields = ['client__email', 'client__username']
    readonly_fields = ['montant_ht', 'montant_tva', 'montant_ttc', 'montant_caution',
                       'remise_appliquee', 'date_signature', 'date_paiement', 'created_at', 'updated_at']
    list_editable =['contrat_signe']
    inlines = [LocationEquipementInline]
    ordering = ['-created_at']


@admin.register(TarifDynamique)
class TarifDynamiqueAdmin(admin.ModelAdmin):
    list_display = ['nom', 'type_tarif', 'remise_pct', 'duree_min_jours', 'duree_max_jours', 'is_active']
    list_filter  = ['type_tarif', 'is_active']
    search_fields = ['nom']


@admin.register(Facture)
class FactureAdmin(admin.ModelAdmin):
    list_display = ['numero', 'statut', 'montant_ttc', 'date_emission', 'date_echeance',
                    'date_paiement', 'nb_relances']
    list_filter  = ['statut']
    search_fields = ['numero', 'location__demandeur__email']
    readonly_fields = ['numero', 'date_emission']


class PieceJointeInline(admin.TabularInline):
    model  = PieceJointeContestation
    extra  = 0
    fields = ['fichier', 'nom_fichier', 'uploaded_at']
    readonly_fields = ['uploaded_at']


@admin.register(Penalite)
class PenaliteAdmin(admin.ModelAdmin):
    list_display = ['id', 'location', 'type_penalite', 'statut', 'jours_retard',
                    'montant', 'montant_plafond', 'created_at']
    list_filter  = ['type_penalite', 'statut']
    readonly_fields = ['montant_plafond', 'created_at', 'updated_at']


@admin.register(ContestationPenalite)
class ContestationAdmin(admin.ModelAdmin):
    list_display = ['id', 'client', 'penalite', 'statut', 'traite_par', 'traite_at', 'created_at']
    list_filter  = ['statut']
    inlines      = [PieceJointeInline]
    readonly_fields = ['created_at', 'updated_at']
