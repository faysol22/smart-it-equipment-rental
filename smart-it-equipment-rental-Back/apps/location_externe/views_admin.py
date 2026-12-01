# apps/location_externe/views_admin.py
"""
Sprint 4 â€” Location Externe â€” Vues Admin/IT
US 4.6 (facturation), US 4.7 (pÃ©nalitÃ©s), US 4.9 (contestations)
"""
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from apps.users.permissions import IsClientOrAdmin, IsAdminOrIT
from rest_framework import status, parsers
from django.http import HttpResponse
from django.utils import timezone

from .models import LocationExterne, Facture, Penalite, ContestationPenalite
from .serializers import (
    LocationExterneDetailSer,
    LocationExterneListSer,
    FactureSer,
    PenaliteSer,
    PenaliteRetardCreateSer,
    PenaliteAutreCreateSer,
    ContestationSer,
    ContestationCreateSer,
    ContestationDecisionSer,
)
from .services import FactureService, PenaliteService, ContestationService, PaiementService


# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# Admin â€” Toutes les locations externes
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

class AdminLocationExterneListView(APIView):
    """
    GET /api/location-externe/admin/demandes/
    Liste toutes les demandes pour l'administration.
    """
    permission_classes = [IsAuthenticated, IsAdminOrIT]

    def get(self, request):
        qs = LocationExterne.objects.all().select_related('demandeur').prefetch_related(
            'location_equipements__equipement'
        )
        statut_filter = request.query_params.get('statut')
        if statut_filter:
            qs = qs.filter(statut=statut_filter)
        ser = LocationExterneListSer(qs, many=True, context={'request': request})
        return Response({'count': qs.count(), 'results': ser.data})


class AdminValiderLocationView(APIView):
    """
    POST /api/location-externe/admin/demandes/<pk>/valider/
    Corps : { "decision": "VALIDEE" | "REFUSEE", "motif": "..." }
    """
    permission_classes = [IsAuthenticated, IsAdminOrIT]
    parser_classes = [parsers.MultiPartParser, parsers.FormParser, parsers.JSONParser]

    def post(self, request, pk):
        try:
            location = LocationExterne.objects.get(pk=pk)
        except LocationExterne.DoesNotExist:
            return Response({'error': 'Location introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        if location.statut != 'EN_ATTENTE_VALIDATION':
            return Response(
                {'error': f'Impossible de valider une location au statut {location.statut}.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        decision = request.data.get('decision')
        motif    = request.data.get('motif', '')

        if decision not in ('VALIDEE', 'REFUSEE'):
            return Response(
                {'error': "decision doit Ãªtre 'VALIDEE' ou 'REFUSEE'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        location.statut       = decision
        location.validated_by = request.user
        location.validated_at = timezone.now()
        if decision == 'REFUSEE':
            location.rejection_reason = motif
        
        # ── Photo (optionnelle) ──
        if 'assigned_equipment_photo' in request.FILES:
            location.assigned_equipment_photo = request.FILES['assigned_equipment_photo']
        
        # ── Signature du responsable IT ──
        admin_sig = request.data.get('admin_signature', '')
        print(f"DEBUG VALIDER: admin_sig received (length): {len(admin_sig) if admin_sig else 0}")
        print(f"DEBUG VALIDER: request.data keys: {list(request.data.keys())}")
        if admin_sig:
            location.admin_signature = admin_sig

        location.save(update_fields=[
            'statut', 'validated_by', 'validated_at', 'rejection_reason',
            'updated_at', 'assigned_equipment_photo', 'admin_signature'
        ])

        if decision == 'VALIDEE':
            # GÃ©nÃ©rer le token de signature pour que le client puisse signer
            from .services import ContratService
            ContratService.generer_token_signature(location)
            message = 'Location validÃ©e. Token de signature gÃ©nÃ©rÃ© pour le client.'
        else:
            message = 'Location refusÃ©e.'

        # ── Notifier le Client (In-App + Email si approuvé) ────────────────
        try:
            from apps.notifications.tasks import _notifier
            from apps.notifications.models import NotifChannel, NotifType
            statut_label = "validée ✅" if decision == 'VALIDEE' else "refusée ❌"
            titre = f"Votre demande de location {statut_label}"
            msg = (f"Votre demande de location #{location.id} a été {statut_label}.\n\n"
                   + (f"Motif : {motif}\n" if motif and decision == 'REFUSEE' else "")
                   + ("\nVous pouvez désormais procéder à la signature du contrat." if decision == 'VALIDEE' else ""))
            # In-app notification (always)
            _notifier(location.demandeur, NotifType.GENERAL, titre, msg,
                      NotifChannel.IN_APP, location_id=location.id)
            # Email notification on approval
            if decision == 'VALIDEE':
                _notifier(location.demandeur, NotifType.GENERAL, titre, msg,
                          NotifChannel.EMAIL, location_id=location.id)
        except Exception as _notif_exc:
            import logging
            logging.getLogger(__name__).error("Erreur notification client validation: %s", _notif_exc)

        return Response({
            'message': message,
            'location': LocationExterneDetailSer(location).data,
        })


# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# Admin â€” Examen du contrat signÃ© par le client
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

class AdminReviewContratView(APIView):
    """
    POST /api/location_externe/admin/demandes/<pk>/contrat/review/
    L'admin examine le contrat signÃ© et dÃ©cide :
      { "action": "APPROUVE" | "REFUSE", "motif": "..." }
    - APPROUVE  â†’ statut passe Ã  EN_ATTENTE_PAIEMENT
    - REFUSE    â†’ statut passe Ã  REFUSEE
    """
    permission_classes = [IsAuthenticated, IsAdminOrIT]

    def post(self, request, pk):
        try:
            location = LocationExterne.objects.get(pk=pk)
        except LocationExterne.DoesNotExist:
            return Response({'error': 'Location introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        if not location.contrat_signe:
            return Response(
                {'error': 'Le client n\'a pas encore signÃ© le contrat.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if location.statut != 'VALIDEE':
            return Response(
                {'error': f'Impossible d\'examiner le contrat au statut {location.statut}.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        action = request.data.get('action')
        motif  = request.data.get('motif', '')

        if action not in ('APPROUVE', 'REFUSE'):
            return Response(
                {'error': "action doit Ãªtre 'APPROUVE' ou 'REFUSE'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if action == 'APPROUVE':
            location.statut = 'EN_ATTENTE_PAIEMENT'
            location.save(update_fields=['statut', 'updated_at'])
            message = 'Contrat approuvÃ©. Le client peut procÃ©der au paiement.'
        else:
            location.statut = 'REFUSEE'
            location.rejection_reason = motif
            location.save(update_fields=['statut', 'rejection_reason', 'updated_at'])
            message = 'Contrat refusÃ©.'

        # ── Notifier le Client ──────────────────────────────────────────
        try:
            from apps.notifications.tasks import _notifier
            from apps.notifications.models import NotifChannel, NotifType
            statut_label = "approuvé ✅" if action == 'APPROUVE' else "refusé ❌"
            titre = f"Contrat de location {statut_label}"
            msg = (f"Le contrat pour votre location #{location.id} a été {statut_label}.\n\n"
                   + (f"Motif : {motif}\n" if motif and action == 'REFUSE' else "")
                   + ("\nVous pouvez désormais procéder au paiement." if action == 'APPROUVE' else ""))
            _notifier(location.demandeur, NotifType.GENERAL, titre, msg, NotifChannel.IN_APP, location_id=location.id)
        except Exception as _notif_exc:
            import logging
            logging.getLogger(__name__).error("Erreur notification client contrat: %s", _notif_exc)
        # ─────────────────────────────────────────────────────────────────

        return Response({
            'message': message,
            'location': LocationExterneDetailSer(location).data,
        })


# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# US 4.6 â€” Facturation
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

class FactureListView(APIView):
    """
    GET /api/location-externe/admin/factures/
    Liste toutes les factures avec filtres.
    """
    permission_classes = [IsAuthenticated, IsAdminOrIT]

    def get(self, request):
        qs = Facture.objects.select_related('location__demandeur').all()
        statut = request.query_params.get('statut')
        if statut:
            qs = qs.filter(statut=statut)
        ser = FactureSer(qs, many=True)
        return Response({'count': qs.count(), 'results': ser.data})


class FactureDetailView(APIView):
    """
    GET  /api/location-externe/admin/factures/<pk>/
    """
    permission_classes = [IsAuthenticated, IsAdminOrIT]

    def get(self, request, pk):
        try:
            facture = Facture.objects.select_related('location__demandeur').get(pk=pk)
        except Facture.DoesNotExist:
            return Response({'error': 'Facture introuvable.'}, status=status.HTTP_404_NOT_FOUND)
        return Response(FactureSer(facture).data)


class MesFacturesView(APIView):
    """
    GET /api/location_externe/factures/mes/
    Liste toutes les factures du client connecté.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Facture.objects.filter(
            location__demandeur=request.user
        ).select_related('location').order_by('-date_emission')
        ser = FactureSer(qs, many=True)
        return Response({'count': qs.count(), 'results': ser.data})


class RelanceFactureView(APIView):
    """
    POST /api/location-externe/admin/factures/<pk>/relancer/
    Envoie une relance email pour une facture impayÃ©e.
    """
    permission_classes = [IsAuthenticated, IsAdminOrIT]

    def post(self, request, pk):
        try:
            facture = Facture.objects.get(pk=pk)
        except Facture.DoesNotExist:
            return Response({'error': 'Facture introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        success, message = FactureService.envoyer_relance(facture)
        if not success:
            return Response({'error': message}, status=status.HTTP_400_BAD_REQUEST)
        return Response({'message': message, 'nb_relances': facture.nb_relances})


class ExportFacturesCSVView(APIView):
    """
    GET /api/location-externe/admin/factures/export/csv/
    Export comptable CSV (US 4.6).
    """
    permission_classes = [IsAuthenticated, IsAdminOrIT]

    def get(self, request):
        qs = Facture.objects.select_related('location__demandeur').all()
        csv_data = FactureService.export_csv(qs)
        response = HttpResponse(csv_data, content_type='text/csv; charset=utf-8')
        response['Content-Disposition'] = 'attachment; filename="factures_export.csv"'
        return response


class ExportFacturesFECView(APIView):
    """
    GET /api/location-externe/admin/factures/export/fec/
    Export FEC (Fichier des Ã‰critures Comptables â€” US 4.6).
    """
    permission_classes = [IsAuthenticated, IsAdminOrIT]

    def get(self, request):
        qs = Facture.objects.select_related('location__demandeur').all()
        fec_data = FactureService.export_fec(qs)
        response = HttpResponse(fec_data, content_type='text/plain; charset=utf-8')
        response['Content-Disposition'] = 'attachment; filename="export_FEC.txt"'
        return response


# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# US 4.7 â€” PÃ©nalitÃ©s
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

class PenaliteListView(APIView):
    """
    GET  /api/location-externe/admin/penalites/
    POST /api/location-externe/admin/penalites/retard/   â€” crÃ©er pÃ©nalitÃ© retard
    POST /api/location-externe/admin/penalites/autre/    â€” crÃ©er pÃ©nalitÃ© dÃ©gradation/perte
    """
    permission_classes = [IsAuthenticated, IsAdminOrIT]

    def get(self, request):
        qs = Penalite.objects.select_related('location__demandeur').all()
        type_filter = request.query_params.get('type')
        if type_filter:
            qs = qs.filter(type_penalite=type_filter)
        statut_filter = request.query_params.get('statut')
        if statut_filter:
            qs = qs.filter(statut=statut_filter)
        location_filter = request.query_params.get('location_id')
        if location_filter:
            qs = qs.filter(location_id=location_filter)
        ser = PenaliteSer(qs, many=True)
        return Response({'count': qs.count(), 'results': ser.data})


class MesPenalitesView(APIView):
    """
    GET /api/location_externe/penalites/mes/?location_id=<id>
    Liste les pénalités du client connecté (optionnel: filtre par location).
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Penalite.objects.filter(
            location__demandeur=request.user
        ).select_related('location')
        location_id = request.query_params.get('location_id')
        if location_id:
            qs = qs.filter(location_id=location_id)
        ser = PenaliteSer(qs, many=True)
        return Response({'count': qs.count(), 'results': ser.data})


class CreerPenaliteRetardView(APIView):
    """
    POST /api/location-externe/admin/penalites/retard/
    Corps : { "location_id": 1, "jours_retard": 3, "taux_pct": 5.00 }
    """
    permission_classes = [IsAuthenticated, IsAdminOrIT]

    def post(self, request):
        ser = PenaliteRetardCreateSer(data=request.data)
        if not ser.is_valid():
            return Response({'errors': ser.errors}, status=status.HTTP_400_BAD_REQUEST)

        try:
            location = LocationExterne.objects.get(pk=ser.validated_data['location_id'])
        except LocationExterne.DoesNotExist:
            return Response({'error': 'Location introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        penalite = PenaliteService.creer_penalite_retard(
            location=location,
            jours_retard=ser.validated_data['jours_retard'],
            taux_pct=ser.validated_data['taux_pct'],
        )

        # ── Notify client by email ─────────────────────────────────────────
        try:
            from django.core.mail import send_mail
            from django.conf import settings as _settings
            client = location.demandeur
            client_nom = f"{getattr(client, 'prenom', '')} {getattr(client, 'nom', '')}".strip() or client.email
            send_mail(
                subject=f"⚠️ [IT Park] Nouvelle pénalité sur votre location #{location.pk}",
                message=(
                    f"Bonjour {client_nom},\n\n"
                    f"Une pénalité de retard a été enregistrée sur votre location #{location.pk}.\n\n"
                    f"📋 Détail :\n"
                    f"  • Type         : Retard de restitution\n"
                    f"  • Jours retard : {ser.validated_data['jours_retard']} jour(s)\n"
                    f"  • Montant      : {penalite.montant} DT\n\n"
                    f"Vous pouvez consulter et contester cette pénalité depuis votre espace client :\n"
                    f"  👉 http://localhost:5173/client/penalties\n\n"
                    f"En cas de désaccord, vous disposez de 30 jours pour soumettre une contestation.\n\n"
                    f"Cordialement,\nL'équipe IT Park"
                ),
                from_email=getattr(_settings, 'DEFAULT_FROM_EMAIL', 'no-reply@itpark.com'),
                recipient_list=[client.email],
                fail_silently=True,
            )
        except Exception:
            pass  # Email failure must not block the API response

        return Response(PenaliteSer(penalite).data, status=status.HTTP_201_CREATED)


class CreerPenaliteAutreView(APIView):
    """
    POST /api/location-externe/admin/penalites/autre/
    Corps : { "location_id": 1, "type_penalite": "DEGRADATION"|"PERTE", "montant": 150.00, "description": "..." }
    """
    permission_classes = [IsAuthenticated, IsAdminOrIT]

    def post(self, request):
        ser = PenaliteAutreCreateSer(data=request.data)
        if not ser.is_valid():
            return Response({'errors': ser.errors}, status=status.HTTP_400_BAD_REQUEST)

        try:
            location = LocationExterne.objects.get(pk=ser.validated_data['location_id'])
        except LocationExterne.DoesNotExist:
            return Response({'error': 'Location introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        type_p  = ser.validated_data['type_penalite']
        montant = ser.validated_data.get('montant')
        desc    = ser.validated_data.get('description', '')

        TYPE_LABELS = {
            'DEGRADATION': 'Dégradation',
            'PERTE':       'Perte / Non-retour',
            'AUTRE':       'Autre',
        }

        if type_p == 'DEGRADATION':
            if not montant:
                return Response({'error': 'montant requis pour une dégradation.'}, status=status.HTTP_400_BAD_REQUEST)
            penalite = PenaliteService.creer_penalite_degradation(location, montant, desc)
        elif type_p == 'PERTE':
            penalite = PenaliteService.creer_penalite_perte(location, desc)
        else:
            from .models import Penalite
            penalite = Penalite.objects.create(
                location=location,
                type_penalite='AUTRE',
                montant=montant or 0,
                description=desc,
                created_by=request.user,
            )

        # ── Notify client by email ─────────────────────────────────────────
        try:
            from django.core.mail import send_mail
            from django.conf import settings as _settings
            client = location.demandeur
            client_nom = f"{getattr(client, 'prenom', '')} {getattr(client, 'nom', '')}".strip() or client.email
            type_label = TYPE_LABELS.get(type_p, type_p)
            montant_str = f"{penalite.montant} DT"
            send_mail(
                subject=f"⚠️ [IT Park] Nouvelle pénalité sur votre location #{location.pk}",
                message=(
                    f"Bonjour {client_nom},\n\n"
                    f"Une pénalité a été enregistrée sur votre location #{location.pk}.\n\n"
                    f"📋 Détail :\n"
                    f"  • Type    : {type_label}\n"
                    f"  • Montant : {montant_str}\n"
                    + (f"  • Motif   : {desc}\n" if desc else "")
                    + f"\nVous pouvez consulter et contester cette pénalité depuis votre espace client :\n"
                    f"  👉 http://localhost:5173/client/penalties\n\n"
                    f"En cas de désaccord, vous disposez de 30 jours pour soumettre une contestation.\n\n"
                    f"Cordialement,\nL'équipe IT Park"
                ),
                from_email=getattr(_settings, 'DEFAULT_FROM_EMAIL', 'no-reply@itpark.com'),
                recipient_list=[client.email],
                fail_silently=True,
            )
        except Exception:
            pass  # Email failure must not block the API response

        return Response(PenaliteSer(penalite).data, status=status.HTTP_201_CREATED)


class PenaliteDetailView(APIView):
    """
    GET   /api/location-externe/admin/penalites/<pk>/
    PATCH /api/location-externe/admin/penalites/<pk>/
    Corps PATCH : { "statut": "RECOUVREMENT" | "SOLDEE" | "NOTIFIEE" | ... }
    """
    permission_classes = [IsAuthenticated, IsAdminOrIT]

    def get(self, request, pk):
        try:
            penalite = Penalite.objects.get(pk=pk)
        except Penalite.DoesNotExist:
            return Response({'error': 'Pénalité introuvable.'}, status=status.HTTP_404_NOT_FOUND)
        return Response(PenaliteSer(penalite).data)

    def patch(self, request, pk):
        try:
            penalite = Penalite.objects.get(pk=pk)
        except Penalite.DoesNotExist:
            return Response({'error': 'Pénalité introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        STATUTS_VALIDES = ('EN_ATTENTE', 'NOTIFIEE', 'CONTESTEE', 'ACCEPTEE', 'RECOUVREMENT', 'SOLDEE')
        nouveau_statut = request.data.get('statut')
        if nouveau_statut not in STATUTS_VALIDES:
            return Response(
                {'error': f"Statut invalide. Valeurs acceptées : {', '.join(STATUTS_VALIDES)}"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        penalite.statut = nouveau_statut
        if nouveau_statut == 'SOLDEE':
            from .services import RecuPenaliteService
            RecuPenaliteService.generer_pdf(penalite)
        penalite.save(update_fields=['statut', 'updated_at'])
        return Response({
            'message': f'Statut mis à jour : {nouveau_statut}.',
            'penalite': PenaliteSer(penalite).data,
        })

    def delete(self, request, pk):
        try:
            penalite = Penalite.objects.get(pk=pk)
            penalite.delete()
            return Response({'message': 'Pénalité supprimée.'}, status=status.HTTP_204_NO_CONTENT)
        except Penalite.DoesNotExist:
            return Response({'error': 'Pénalité introuvable.'}, status=status.HTTP_404_NOT_FOUND)


# ── Notification de retour équipement ─────────────────────────────────────────

class NotifierRetourEquipementView(APIView):
    """
    POST /api/location_externe/admin/locations/<pk>/notifier_retour/
    Envoie un email au client pour lui demander de retourner l'équipement.
    Corps : { "montant_penalite": 250.00, "jours_retard": 3 }
    """
    permission_classes = [IsAuthenticated, IsAdminOrIT]

    def post(self, request, pk):
        try:
            location = LocationExterne.objects.select_related('demandeur').prefetch_related(
                'location_equipements__equipement'
            ).get(pk=pk)
        except LocationExterne.DoesNotExist:
            return Response({'error': 'Location introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        client = location.demandeur
        client_email = client.email
        client_nom = f"{getattr(client, 'prenom', '')} {getattr(client, 'nom', '')}".strip() or str(client)

        try:
            montant_penalite = float(request.data.get('montant_penalite', 0))
        except (ValueError, TypeError):
            montant_penalite = 0.0

        try:
            jours_retard = int(request.data.get('jours_retard', 0))
        except (ValueError, TypeError):
            jours_retard = 0

        montant_caution = float(location.montant_caution or 0)
        equipements = ", ".join([le.equipement.nom for le in location.location_equipements.all()])
        date_fin_str = location.date_fin.strftime('%d/%m/%Y')

        sujet = f"[IT Park] Rappel urgent : retour d'équipement en retard — Location #{pk}"
        corps = f"""Bonjour {client_nom},

Nous vous contactons au sujet de votre location #{pk} dont l'échéance était le {date_fin_str}.

Équipement(s) concerné(s) : {equipements}
Jours de retard : {jours_retard} jour(s)
Caution retenue : {montant_caution:.2f} DT
Montant pénalité appliquée : {montant_penalite:.2f} DT

Merci de bien vouloir retourner l'équipement dans les plus brefs délais à nos locaux.
Sans retour de votre part sous 48h, nous nous verrons dans l'obligation d'engager une procédure de recouvrement.

Cordialement,
L'équipe IT Park
"""
        try:
            from django.core.mail import send_mail
            from django.conf import settings as django_settings
            send_mail(
                subject=sujet,
                message=corps,
                from_email=getattr(django_settings, 'DEFAULT_FROM_EMAIL', 'no-reply@itpark.com'),
                recipient_list=[client_email],
                fail_silently=False,
            )
        except Exception as e:
            # Log but don't block — notification is best-effort
            import logging
            logging.getLogger(__name__).warning(f"Email notification failed: {e}")

        return Response({
            'message': f'Notification envoyée à {client_email}.',
            'client': client_nom,
            'email': client_email,
        })


# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# US 4.9 â€” Contestation de pÃ©nalitÃ©
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

class ContestationCreateView(APIView):
    """
    POST /api/location-externe/contestations/
    Soumission d'une contestation par le client (avec piÃ¨ces jointes).
    Accessible uniquement aux clients (et admins).
    """
    permission_classes = [IsClientOrAdmin]

    def post(self, request):
        ser = ContestationCreateSer(data=request.data)
        if not ser.is_valid():
            return Response({'errors': ser.errors}, status=status.HTTP_400_BAD_REQUEST)

        try:
            penalite = Penalite.objects.select_related('location').get(
                pk=ser.validated_data['penalite_id'],
                location__demandeur=request.user,
            )
        except Penalite.DoesNotExist:
            return Response({'error': 'PÃ©nalitÃ© introuvable ou non autorisÃ©e.'}, status=status.HTTP_404_NOT_FOUND)

        if penalite.statut in ('CONTESTEE', 'SOLDEE'):
            return Response(
                {'error': 'Cette pÃ©nalitÃ© est dÃ©jÃ  contestÃ©e ou soldÃ©e.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        fichiers = request.FILES.getlist('fichiers')
        contestation = ContestationService.soumettre(
            penalite=penalite,
            client=request.user,
            motif=ser.validated_data['motif'],
            fichiers=fichiers if fichiers else None,
        )

        # ── Notifier les Responsables IT ─────────────────────────────────
        try:
            from django.contrib.auth import get_user_model
            from apps.notifications.tasks import _notifier
            from apps.notifications.models import NotifChannel, NotifType
            _User = get_user_model()
            client_label = request.user.get_full_name() or request.user.email
            noms_eq = ', '.join(
                str(e.equipement.nom)
                for e in penalite.location.location_equipements.select_related('equipement').all()
            ) or f'Location #{penalite.location.id}'
            titre_it = f"⚖️ Contestation pénalité — {client_label}"
            msg_it = (
                f"Le client {client_label} a contesté une pénalité de {penalite.type_penalite}.\n\n"
                f"Location : #{penalite.location.id}\n"
                f"Équipement(s) : {noms_eq}\n"
                f"Montant contesté : {penalite.montant} DT\n"
                f"Motif : {ser.validated_data['motif']}\n\n"
                f"Veuillez traiter cette contestation dans les 5 jours ouvrés."
            )
            responsables = _User.objects.filter(role__name='responsable_it', actif=True)
            for resp in responsables:
                _notifier(
                    resp, NotifType.GENERAL, titre_it, msg_it,
                    NotifChannel.IN_APP,
                    location_id=penalite.location.id,
                    nom_equipement=noms_eq[:255],
                )
        except Exception as _notif_exc:
            import logging
            logging.getLogger(__name__).error(
                "Erreur notification IT contestation: %s", _notif_exc
            )
        # ─────────────────────────────────────────────────────────────────

        return Response(
            {
                'message': 'Contestation soumise. Workflow : Soumis → En analyse → Décision.',
                'contestation': ContestationSer(contestation).data,
            },
            status=status.HTTP_201_CREATED,
        )


class MesContestationsView(APIView):
    """
    GET /api/location-externe/contestations/mes/
    Liste les contestations du client connectÃ©.
    Accessible uniquement aux clients (et admins).
    """
    permission_classes = [IsClientOrAdmin]

    def get(self, request):
        qs  = ContestationPenalite.objects.filter(client=request.user).select_related('penalite')
        ser = ContestationSer(qs, many=True)
        return Response({'count': qs.count(), 'results': ser.data})


class AdminContestationListView(APIView):
    """
    GET /api/location-externe/admin/contestations/
    Liste toutes les contestations (admin).
    """
    permission_classes = [IsAuthenticated, IsAdminOrIT]

    def get(self, request):
        qs = ContestationPenalite.objects.select_related('penalite', 'client').prefetch_related('pieces_jointes')
        statut_filter = request.query_params.get('statut')
        if statut_filter:
            qs = qs.filter(statut=statut_filter)
        ser = ContestationSer(qs, many=True)
        return Response({'count': qs.count(), 'results': ser.data})


class AdminContestationDecisionView(APIView):
    """
    POST /api/location-externe/admin/contestations/<pk>/decider/
    Corps : { "decision": "ACCEPTE"|"REFUSE", "note": "..." }
    """
    permission_classes = [IsAuthenticated, IsAdminOrIT]

    def post(self, request, pk):
        try:
            contestation = ContestationPenalite.objects.get(pk=pk)
        except ContestationPenalite.DoesNotExist:
            return Response({'error': 'Contestation introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        if contestation.statut not in ('SOUMIS', 'EN_ANALYSE'):
            return Response(
                {'error': f'La contestation est dÃ©jÃ  traitÃ©e (statut: {contestation.statut}).'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        ser = ContestationDecisionSer(data=request.data)
        if not ser.is_valid():
            return Response({'errors': ser.errors}, status=status.HTTP_400_BAD_REQUEST)

        contestation = ContestationService.traiter(
            contestation=contestation,
            admin_user=request.user,
            decision=ser.validated_data['decision'],
            note=ser.validated_data.get('note', ''),
        )

        return Response({
            'message': f'Contestation {contestation.statut}.',
            'contestation': ContestationSer(contestation).data,
        })


class AdminContestationEnAnalyseView(APIView):
    """
    POST /api/location-externe/admin/contestations/<pk>/analyser/
    Passe la contestation en statut EN_ANALYSE.
    """
    permission_classes = [IsAuthenticated, IsAdminOrIT]

    def post(self, request, pk):
        try:
            contestation = ContestationPenalite.objects.get(pk=pk)
        except ContestationPenalite.DoesNotExist:
            return Response({'error': 'Contestation introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        if contestation.statut != 'SOUMIS':
            return Response(
                {'error': 'Seules les contestations au statut SOUMIS peuvent Ãªtre mises en analyse.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        contestation.statut = 'EN_ANALYSE'
        contestation.save(update_fields=['statut', 'updated_at'])
        return Response({'message': 'Contestation passÃ©e en analyse.', 'contestation': ContestationSer(contestation).data})
# ─────────────────────────────────────────────────────────────────────────────
# US 4.x — Admin : Traitement des réclamations non-livraison
# ─────────────────────────────────────────────────────────────────────────────

class AdminReclamationListView(APIView):
    """
    GET /api/location_externe/admin/reclamations/
    Liste toutes les réclamations non-livraison.
    """
    permission_classes = [IsAuthenticated, IsAdminOrIT]

    def get(self, request):
        from .models import ReclamationNonLivraison
        from .serializers import ReclamationSer
        qs = ReclamationNonLivraison.objects.select_related(
            'location__demandeur', 'client'
        ).order_by('-created_at')
        statut = request.query_params.get('statut')
        if statut:
            qs = qs.filter(statut=statut)
        ser = ReclamationSer(qs, many=True)
        return Response({'count': qs.count(), 'results': ser.data})


class AdminReclamationDecisionView(APIView):
    """
    POST /api/location_externe/admin/reclamations/<pk>/decider/
    Corps:
    {
      "decision": "REMBOURSEMENT_PARTIEL" | "REMBOURSEMENT_TOTAL" | "PROLONGATION" | "ANNULATION" | "REFUSE",
      "jours_offerts": 3,       # si PROLONGATION
      "montant_rembourse": 150, # si REMBOURSEMENT_PARTIEL
      "note": "..."
    }
    """
    permission_classes = [IsAuthenticated, IsAdminOrIT]

    def post(self, request, pk):
        from .models import ReclamationNonLivraison
        from .serializers import ReclamationSer
        from decimal import Decimal
        from datetime import timedelta

        try:
            reclamation = ReclamationNonLivraison.objects.select_related(
                'location'
            ).get(pk=pk)
        except ReclamationNonLivraison.DoesNotExist:
            return Response(
                {'error': 'Réclamation introuvable.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if reclamation.statut not in ('SOUMISE', 'EN_COURS'):
            return Response(
                {'error': f'Réclamation déjà traitée (statut: {reclamation.statut}).'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        DECISIONS_VALIDES = (
            'REMBOURSEMENT_PARTIEL',
            'REMBOURSEMENT_TOTAL',
            'PROLONGATION',
            'ANNULATION',
            'REFUSE',
        )
        decision = request.data.get('decision', '').strip()
        if decision not in DECISIONS_VALIDES:
            return Response(
                {'error': f"decision invalide. Valeurs : {', '.join(DECISIONS_VALIDES)}"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        note      = request.data.get('note', '')
        location  = reclamation.location

        # ── Appliquer la décision ──────────────────────────────────────────

        if decision == 'REMBOURSEMENT_TOTAL':
            # Rembourser 100% du montant TTC
            reclamation.montant_rembourse = location.montant_ttc
            location.statut = 'ANNULEE'
            location.save(update_fields=['statut', 'updated_at'])

        elif decision == 'REMBOURSEMENT_PARTIEL':
            montant_raw = request.data.get('montant_rembourse')
            if not montant_raw:
                return Response(
                    {'error': 'montant_rembourse requis pour un remboursement partiel.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            reclamation.montant_rembourse = Decimal(str(montant_raw))

        elif decision == 'PROLONGATION':
            jours = request.data.get('jours_offerts')
            if not jours:
                return Response(
                    {'error': 'jours_offerts requis pour une prolongation.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            location.date_fin = location.date_fin + timedelta(days=int(jours))
            location.save(update_fields=['date_fin', 'updated_at'])
            reclamation.jours_non_livres = int(jours)

        elif decision == 'ANNULATION':
            # Annulation totale du contrat + remboursement complet
            reclamation.montant_rembourse = location.montant_ttc
            location.statut = 'ANNULEE'
            location.save(update_fields=['statut', 'updated_at'])

        # REFUSE → rien à faire sur la location

        # ── Mettre à jour la réclamation ──────────────────────────────────
        reclamation.statut      = 'RESOLUE' if decision != 'REFUSE' else 'REJETEE'
        reclamation.decision    = decision
        reclamation.note_admin  = note
        reclamation.traite_par  = request.user
        reclamation.traite_at   = timezone.now()
        
        # ── Générer le PDF d'avoir si remboursement ──────────────────────
        if decision in ('REMBOURSEMENT_PARTIEL', 'REMBOURSEMENT_TOTAL', 'ANNULATION'):
            from .services import AvoirService
            AvoirService.generer_pdf(reclamation)
            
        reclamation.save()

        # ── Notifier le Client ──────────────────────────────────────────
        try:
            from apps.notifications.tasks import _notifier
            from apps.notifications.models import NotifChannel, NotifType
            titre = "Décision sur votre réclamation"
            msg = (f"Une décision a été prise concernant votre réclamation pour la location #{location.id}.\n\n"
                   f"Décision : {decision}\n"
                   + (f"Note : {note}\n" if note else ""))
            _notifier(reclamation.client, NotifType.GENERAL, titre, msg, NotifChannel.IN_APP, location_id=location.id)
        except Exception as _notif_exc:
            import logging
            logging.getLogger(__name__).error("Erreur notification client reclamation: %s", _notif_exc)
        # ─────────────────────────────────────────────────────────────────

        return Response({
            'message': f'Réclamation traitée : {decision}.',
            'reclamation': ReclamationSer(reclamation).data,
        })


# ─────────────────────────────────────────────────────────────────────────────
# US 4.6+ — Admin : Demandes de prolongation
# ─────────────────────────────────────────────────────────────────────────────

class AdminProlongationListView(APIView):
    """
    GET /api/location_externe/admin/prolongations/
    Liste toutes les demandes de prolongation (filtrable par statut).
    """
    permission_classes = [IsAuthenticated, IsAdminOrIT]

    def get(self, request):
        from .models import DemandeProlongation
        qs = DemandeProlongation.objects.select_related(
            'location__demandeur', 'traite_par'
        ).order_by('-created_at')

        statut = request.query_params.get('statut')
        if statut:
            qs = qs.filter(statut=statut)

        results = []
        for d in qs:
            client = d.location.demandeur
            results.append({
                'id': d.id,
                'location_id': d.location_id,
                'client_nom': f"{getattr(client, 'prenom', '')} {getattr(client, 'nom', '')}".strip() or str(client),
                'client_email': client.email,
                'date_fin_actuelle': str(d.location.date_fin),
                'nouvelle_date_fin': str(d.nouvelle_date_fin),
                'statut': d.statut,
                'motif': d.motif or '',
                'note_admin': d.note_admin or '',
                'traite_par': str(d.traite_par) if d.traite_par else None,
                'traite_at': d.traite_at.isoformat() if d.traite_at else None,
                'created_at': d.created_at.isoformat(),
            })

        return Response({'count': len(results), 'results': results})


class AdminProlongationDecisionView(APIView):
    """
    POST /api/location_externe/admin/prolongations/<pk>/decider/
    Corps : { "decision": "ACCEPTEE" | "REFUSEE", "note_admin": "..." }
    - ACCEPTEE → date_fin de la location mise à jour + DevisService recalculé
    - REFUSEE  → demande marquée REFUSEE, location inchangée
    """
    permission_classes = [IsAuthenticated, IsAdminOrIT]

    def post(self, request, pk):
        from .models import DemandeProlongation
        try:
            demande = DemandeProlongation.objects.select_related('location').get(pk=pk)
        except DemandeProlongation.DoesNotExist:
            return Response({'error': 'Demande de prolongation introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        if demande.statut != 'EN_ATTENTE':
            return Response(
                {'error': f'Cette demande a déjà été traitée (statut : {demande.statut}).'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        decision = request.data.get('decision', '').strip()
        if decision not in ('ACCEPTEE', 'REFUSEE'):
            return Response(
                {'error': "decision doit être 'ACCEPTEE' ou 'REFUSEE'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        note = request.data.get('note_admin', '').strip()
        now  = timezone.now()

        demande.statut    = decision
        demande.note_admin = note or None
        demande.traite_par = request.user
        demande.traite_at  = now
        demande.save()

        if decision == 'ACCEPTEE':
            location = demande.location
            location.date_fin = demande.nouvelle_date_fin
            location.save(update_fields=['date_fin', 'updated_at'])
            # Recalcul du devis avec la nouvelle durée
            from .services import DevisService
            DevisService.calculer(location)
            message = (
                f'Demande acceptée. La location #{location.id} est désormais '
                f'prolongée jusqu\'au {demande.nouvelle_date_fin}.'
            )
        else:
            message = f'Demande de prolongation #{pk} refusée.'

        # ── Notifier le Client ──────────────────────────────────────────
        try:
            from apps.notifications.tasks import _notifier
            from apps.notifications.models import NotifChannel, NotifType
            statut_label = "acceptée ✅" if decision == 'ACCEPTEE' else "refusée ❌"
            titre = f"Demande de prolongation {statut_label}"
            msg = (f"Votre demande de prolongation pour la location #{demande.location_id} a été {statut_label}.\n\n"
                   + (f"Note admin : {note}\n" if note else ""))
            _notifier(demande.location.demandeur, NotifType.GENERAL, titre, msg, NotifChannel.IN_APP, location_id=demande.location_id)
        except Exception as _notif_exc:
            import logging
            logging.getLogger(__name__).error("Erreur notification client prolongation: %s", _notif_exc)
        # ─────────────────────────────────────────────────────────────────

        return Response({
            'message': message,
            'demande': {
                'id': demande.id,
                'location_id': demande.location_id,
                'nouvelle_date_fin': str(demande.nouvelle_date_fin),
                'statut': demande.statut,
                'note_admin': demande.note_admin,
            },
        })
