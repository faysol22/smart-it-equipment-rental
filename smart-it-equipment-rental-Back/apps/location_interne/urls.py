from django.urls import path



from apps.location_interne.views_Retour import (
    DiagnosticRapportView, LocationsPendingView, RapportDetailView,
    RapportListView, RetourDetailView, RetourListView, ScanQRCodeView,
    ValiderRetourView, RapportValidationView, EquipementRapportsView,
    RapportITListView, RapportCreerView,
)

from .views import (
    LocationInterneDetailView,
    LocationInterneListCreateView,
    CancelLocationInterneView,
    CheckAvailabilityView,
    AvailableEquipmentsView,
    MyScoreView,
    DeclareReturnView,

    ValidationRuleListCreateView,
    ValidationRuleDetailView,
)
from .view_validationmanuelle import (
    PendingRequestsListView,
    ManualValidationView,
    AllRequestsITView,
)
from .view_prolongation import (
    ProlongationRequestView,
    CheckProlongationAvailabilityView,
)

app_name = 'location_interne'

urlpatterns = [
    # Demande Location
    path('requests/', LocationInterneListCreateView.as_view(), name='request-list-create'),
    path('requests/<int:pk>/', LocationInterneDetailView.as_view(), name='request-detail'),

    path('check-availability/', CheckAvailabilityView.as_view(), name='check-availability'),
    path('equipments/available/', AvailableEquipmentsView.as_view(), name='equipments-available'),

    # Validation Auto + Score
    path('my-score/', MyScoreView.as_view(), name='my-score'),
    path('validation-rules/', ValidationRuleListCreateView.as_view(), name='validation-rules'),
    path('validation-rules/<int:pk>/', ValidationRuleDetailView.as_view(), name='validation-rule-detail'),

    # Validation Manuelle (IT)
    path('it/pending/', PendingRequestsListView.as_view(), name='it-pending'),
    path('it/requests/', AllRequestsITView.as_view(), name='it-all-requests'),
    path('it/requests/<int:pk>/validate/', ManualValidationView.as_view(), name='it-validate'),

    # Prolongation
    path('requests/<int:pk>/prolonger/', ProlongationRequestView.as_view(), name='request-prolonger'),
    path('check-prolongation/', CheckProlongationAvailabilityView.as_view(), name='check-prolongation'),

    #  Annulation

    path('requests/<int:pk>/cancel/', CancelLocationInterneView.as_view(), name='request-cancel'),
    path('requests/<int:pk>/return/', DeclareReturnView.as_view(), name='request-return'),



     path('returns/pending/',  LocationsPendingView.as_view()),
      path('returns/list/',RetourListView.as_view()),  
    path('returns/scan/', ScanQRCodeView.as_view(), name='retour-scan-qr'),
 
    # Étape 2 : Soumettre checklist + photos + décision
    path('returns/validate/', ValiderRetourView.as_view(), name='retour-valider'),
 
    # Consultation d'un retour existant
    # GET /api/returns/<id>/
    path('returns/<int:retour_id>/', RetourDetailView.as_view(), name='retour-detail'),
    
    # Rapports techniciens (brouillons à traiter)
     path('maintenance/rapports/', RapportListView.as_view()),
    path('maintenance/rapports/all/', RapportITListView.as_view()),
    path('maintenance/rapports/creer/', RapportCreerView.as_view()),
    path('maintenance/rapports/creer/<int:equipement_id>/', RapportCreerView.as_view()),
    path('maintenance/rapports/creer/:<int:equipement_id>/', RapportCreerView.as_view()),
    path('maintenance/rapports/<int:rapport_id>/', RapportDetailView.as_view()),
    path('maintenance/rapports/<int:rapport_id>/diagnostic/', DiagnosticRapportView.as_view()),
    path('maintenance/rapports/<int:rapport_id>/valider/', RapportValidationView.as_view()),
    path('maintenance/equipement/<int:eq_id>/rapports/', EquipementRapportsView.as_view()),


  


]
