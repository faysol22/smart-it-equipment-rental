# apps/location_externe/urls.py
"""
Sprint 4 — Location Externe — URL routing complet
"""
from django.urls import path
from .views import (
    CheckDisponibiliteView,
    LocationExterneListCreateView,
    LocationExterneDetailView,
    RecalculDevisView,
    StripeWebhookView,
    TarifDynamiqueListCreateView,
    TarifDynamiqueDetailView,
    SimulationTarifView,
    GenererContratView,
    SignerContratView,
    InitierPaiementView,
    ConfirmerPaiementView,
    ProlongationView,
    ContesterDegradationView,
    ReclamerNonLivraisonView,
    MesReclamationsNonLivraisonView,
    DeclarerRetourView,
    PenalitePayerView,
)
from .views_admin import (
    AdminLocationExterneListView,
    AdminValiderLocationView,
    AdminReviewContratView,
    FactureListView,
    FactureDetailView,
    MesFacturesView,
    RelanceFactureView,
    ExportFacturesCSVView,
    ExportFacturesFECView,
    PenaliteListView,
    CreerPenaliteRetardView,
    CreerPenaliteAutreView,
    PenaliteDetailView,
    NotifierRetourEquipementView,
    ContestationCreateView,
    MesContestationsView,
    MesPenalitesView,
    AdminContestationListView,
    AdminContestationDecisionView,
    AdminContestationEnAnalyseView,
    AdminReclamationListView,
    AdminReclamationDecisionView,
    AdminProlongationListView,
    AdminProlongationDecisionView,
)

app_name = 'location_externe'

urlpatterns = [

    # ── US 4.0 — Disponibilité ────────────────────────────────────────────────
    path('check-disponibilite/',
         CheckDisponibiliteView.as_view(),
         name='check-disponibilite'),

    # ── US 4.0 — Demandes client ─────────────────────────────────────────────
    path('demandes/',
         LocationExterneListCreateView.as_view(),
         name='demande-list-create'),
    path('demandes/<int:pk>/',
         LocationExterneDetailView.as_view(),
         name='demande-detail'),

    # ── US 4.1 — Devis ───────────────────────────────────────────────────────
    path('demandes/<int:pk>/devis/',
         RecalculDevisView.as_view(),
         name='demande-devis'),

    # ── US 4.2 — Tarification dynamique ─────────────────────────────────────
    path('tarifs/',
         TarifDynamiqueListCreateView.as_view(),
         name='tarif-list-create'),
    path('tarifs/simulation/',
         SimulationTarifView.as_view(),
         name='tarif-simulation'),
    path('tarifs/<int:pk>/',
         TarifDynamiqueDetailView.as_view(),
         name='tarif-detail'),

    # ── US 4.4 — Contrat électronique ────────────────────────────────────────
    path('demandes/<int:pk>/contrat/generer/',
         GenererContratView.as_view(),
         name='contrat-generer'),
    path('demandes/<int:pk>/contrat/signer/',
         SignerContratView.as_view(),
         name='contrat-signer'),

    # ── US 4.5 — Paiement ────────────────────────────────────────────────────
    path('demandes/<int:pk>/paiement/initier/',
         InitierPaiementView.as_view(),
         name='paiement-initier'),
    path('demandes/<int:pk>/paiement/confirmer/',
         ConfirmerPaiementView.as_view(),
         name='paiement-confirmer'),

    # ── US 4.6 — Prolongation ────────────────────────────────────────────────
    path('demandes/<int:pk>/prolonger/',
         ProlongationView.as_view(),
         name='demande-prolonger'),

     # ── US 4.9 — Contestation dégradation (client) ───────────────────────────
    path('demandes/<int:pk>/contester_degradation/',
         ContesterDegradationView.as_view(),
         name='demande-contester-degradation'),

    path('demandes/<int:pk>/reclamer_non_livraison/',
         ReclamerNonLivraisonView.as_view(),
         name='demande-reclamer-non-livraison'),

    path('demandes/<int:pk>/declarer_retour/',
         DeclarerRetourView.as_view(),
         name='demande-declarer-retour'),

    # ── US 4.x — Mes réclamations non-livraison (client) ─────────────────────
    path('reclamations/mes/',
         MesReclamationsNonLivraisonView.as_view(),
         name='reclamations-mes'),

    # ── US 4.9 — Contestations (client) ──────────────────────────────────────
    path('contestations/',
         ContestationCreateView.as_view(),
         name='contestation-create'),
    path('contestations/mes/',
         MesContestationsView.as_view(),
         name='contestation-mes'),

    # ── US 4.7/4.9 — Pénalités client ─────────────────────────────────────────
    path('penalites/<int:pk>/payer/',
         PenalitePayerView.as_view(),
         name='penalite-payer'),
    path('penalites/mes/',
         MesPenalitesView.as_view(),
         name='penalite-mes'),

    # ── Factures client (ses propres factures) ────────────────────────────
    path('factures/mes/',
         MesFacturesView.as_view(),
         name='facture-mes'),

     path('webhooks/stripe/', StripeWebhookView.as_view(), name='stripe-webhook'),

    # ── Admin — Validation demandes ───────────────────────────────────────────
    path('admin/demandes/',
         AdminLocationExterneListView.as_view(),
         name='admin-demande-list'),
    path('admin/demandes/<int:pk>/valider/',
         AdminValiderLocationView.as_view(),
         name='admin-demande-valider'),
    path('admin/demandes/<int:pk>/contrat/review/',
         AdminReviewContratView.as_view(),
         name='admin-contrat-review'),

    # ── US 4.6 — Facturation (admin) ─────────────────────────────────────────
    path('admin/factures/',
         FactureListView.as_view(),
         name='admin-facture-list'),
    path('admin/factures/export/csv/',
         ExportFacturesCSVView.as_view(),
         name='admin-facture-export-csv'),
    path('admin/factures/export/fec/',
         ExportFacturesFECView.as_view(),
         name='admin-facture-export-fec'),
    path('admin/factures/<int:pk>/',
         FactureDetailView.as_view(),
         name='admin-facture-detail'),
    path('admin/factures/<int:pk>/relancer/',
         RelanceFactureView.as_view(),
         name='admin-facture-relancer'),

    # ── US 4.7 — Pénalités (admin) ───────────────────────────────────────────
    path('admin/penalites/',
         PenaliteListView.as_view(),
         name='admin-penalite-list'),
    path('admin/penalites/retard/',
         CreerPenaliteRetardView.as_view(),
         name='admin-penalite-retard'),
    path('admin/penalites/autre/',
         CreerPenaliteAutreView.as_view(),
         name='admin-penalite-autre'),
    path('admin/penalites/<int:pk>/',
         PenaliteDetailView.as_view(),
         name='admin-penalite-detail'),

    # ── Notification retour équipement ──────────────────────────────────────
    path('admin/locations/<int:pk>/notifier_retour/',
         NotifierRetourEquipementView.as_view(),
         name='admin-notifier-retour'),

    # ── US 4.9 — Contestations (admin) ───────────────────────────────────────
    path('admin/contestations/',
         AdminContestationListView.as_view(),
         name='admin-contestation-list'),
    path('admin/contestations/<int:pk>/analyser/',
         AdminContestationEnAnalyseView.as_view(),
         name='admin-contestation-analyser'),
    path('admin/contestations/<int:pk>/decider/',
         AdminContestationDecisionView.as_view(),
         name='admin-contestation-decider'),

    # ── US 4.x — Réclamations non-livraison (admin) ───────────────────────────
    path('admin/reclamations/',
         AdminReclamationListView.as_view(),
         name='admin-reclamation-list'),
    path('admin/reclamations/<int:pk>/decider/',
         AdminReclamationDecisionView.as_view(),
         name='admin-reclamation-decider'),

    # ── US 4.6+ — Demandes de prolongation (admin) ────────────────────────────
    path('admin/prolongations/',
         AdminProlongationListView.as_view(),
         name='admin-prolongation-list'),
    path('admin/prolongations/<int:pk>/decider/',
         AdminProlongationDecisionView.as_view(),
         name='admin-prolongation-decider'),
]
