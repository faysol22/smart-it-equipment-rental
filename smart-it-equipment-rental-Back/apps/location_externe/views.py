# apps/location_externe/views.py
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from django.conf import settings
import stripe

from apps.users.permissions import IsClientOrAdmin, IsAdmin
from .models import LocationExterne, LocationExterneEquipement, TarifDynamique
from .serializers import (
    LocationExterneCreateSer,
    LocationExterneDetailSer,
    LocationExterneListSer,
    TarifDynamiqueSer,
    SignatureContratSer,
    CheckDisponibiliteSer,
)
from .services import (
    DisponibiliteService,
    DevisService,
    ContratService,
    PaiementService,
)


# ─────────────────────────────────────────────────────────────────────────────
# US 4.0 — Vérification disponibilité temps réel
# ─────────────────────────────────────────────────────────────────────────────

class CheckDisponibiliteView(APIView):
    permission_classes = [IsClientOrAdmin]

    def post(self, request):
        from .serializers import CheckDisponibiliteSer
        ser = CheckDisponibiliteSer(data=request.data)
        if not ser.is_valid():
            return Response({'errors': ser.errors}, status=status.HTTP_400_BAD_REQUEST)

        result = DisponibiliteService.verifier_equipements(
            equipement_ids=ser.validated_data['equipement_ids'],
            date_debut=ser.validated_data['date_debut'],
            date_fin=ser.validated_data['date_fin'],
        )
        disponibles   = [eid for eid, ok in result.items() if ok]
        indisponibles = [eid for eid, ok in result.items() if not ok]
        return Response({
            'disponibilite': result,
            'disponibles':   disponibles,
            'indisponibles': indisponibles,
        })


# ─────────────────────────────────────────────────────────────────────────────
# US 4.0 — Demande de location externe
# ─────────────────────────────────────────────────────────────────────────────

class LocationExterneListCreateView(APIView):
    permission_classes = [IsClientOrAdmin]

    def get(self, request):
        qs = LocationExterne.objects.filter(demandeur=request.user).prefetch_related(
            'location_equipements__equipement'
        )
        statut_filter = request.query_params.get('statut')
        if statut_filter:
            qs = qs.filter(statut=statut_filter)
        ser = LocationExterneListSer(qs, many=True, context={'request': request})
        return Response({'count': qs.count(), 'results': ser.data})

    def post(self, request):
        ser = LocationExterneCreateSer(data=request.data)
        if not ser.is_valid():
            return Response({'errors': ser.errors}, status=status.HTTP_400_BAD_REQUEST)

        data            = ser.validated_data
        date_debut      = data['date_debut']
        date_fin        = data['date_fin']
        equipements_sel = data['equipements']

        eq_ids  = [e['equipement_id'].id for e in equipements_sel]
        dispo   = DisponibiliteService.verifier_equipements(eq_ids, date_debut, date_fin)
        indispo = [eid for eid, ok in dispo.items() if not ok]
        if indispo:
            from apps.catalog.models import Equipement
            noms = list(
                Equipement.objects.filter(id__in=indispo)
                .values_list('nom', flat=True)
            )
            noms_str = ', '.join(noms) if noms else str(indispo)
            return Response(
                {'error': f'Équipement(s) indisponible(s) pour cette période : {noms_str}'},
                status=status.HTTP_409_CONFLICT,
            )

        location = LocationExterne.objects.create(
            demandeur=request.user,
            date_debut=date_debut,
            date_fin=date_fin,
            type_de_location='externe',
            frais_livraison=data.get('frais_livraison', 0),
            statut='EN_ATTENTE_VALIDATION',
        )

        for item in equipements_sel:
            LocationExterneEquipement.objects.create(
                location=location,
                equipement=item['equipement_id'],
                quantite=item['quantite'],
            )

        devis = DevisService.calculer(location)

        # ── Notifier les Responsables IT ─────────────────────────────────
        try:
            from apps.notifications.tasks import _notifier, _get_managers
            from apps.notifications.models import NotifChannel, NotifType
            
            client_label = request.user.get_full_name() or request.user.email
            noms_eq = ', '.join(
                str(item['equipement_id'].nom)
                for item in equipements_sel
            )
            
            titre_it = f"🆕 Nouvelle demande de location — {client_label}"
            msg_it = (
                f"Le client {client_label} a soumis une nouvelle demande de location externe.\n\n"
                f"Équipement(s) : {noms_eq}\n"
                f"Période : du {date_debut} au {date_fin}\n"
                f"Statut : EN ATTENTE VALIDATION"
            )
            
            responsables = _get_managers()
            for resp in responsables:
                _notifier(
                    resp, NotifType.GENERAL, titre_it, msg_it,
                    NotifChannel.IN_APP,
                    location_id=location.id,
                    nom_equipement=noms_eq[:255]
                )
        except Exception as _notif_exc:
            import logging
            logging.getLogger(__name__).error("Erreur notification IT nouvelle demande: %s", _notif_exc)
        # ─────────────────────────────────────────────────────────────────

        return Response(
            {
                'message': 'Demande soumise. Statut : EN ATTENTE VALIDATION.',
                'location': LocationExterneDetailSer(location).data,
                'devis': devis,
            },
            status=status.HTTP_201_CREATED,
        )


class LocationExterneDetailView(APIView):
    permission_classes = [IsClientOrAdmin]

    def _get_location(self, pk, user):
        try:
            qs = LocationExterne.objects.prefetch_related('location_equipements__equipement')
            # Si admin ou IT, on peut tout voir. Sinon, seulement ses propres demandes.
            if user.role.name in ('admin', 'responsable_it'):
                return qs.get(pk=pk)
            return qs.get(pk=pk, demandeur=user)
        except LocationExterne.DoesNotExist:
            return None

    def get(self, request, pk):
        location = self._get_location(pk, request.user)
        if not location:
            return Response({'error': 'Location introuvable.'}, status=status.HTTP_404_NOT_FOUND)
        return Response(LocationExterneDetailSer(location).data)

    def delete(self, request, pk):
        location = self._get_location(pk, request.user)
        if not location:
            return Response({'error': 'Location introuvable.'}, status=status.HTTP_404_NOT_FOUND)
        if location.statut not in ('EN_ATTENTE_VALIDATION', 'VALIDEE', 'EN_ATTENTE_PAIEMENT'):
            return Response(
                {'error': 'Cette location ne peut plus être annulée.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        location.statut = 'ANNULEE'
        location.save(update_fields=['statut', 'updated_at'])
        return Response({'message': 'Location annulée.'})


# ─────────────────────────────────────────────────────────────────────────────
# US 4.1 — Recalcul du devis
# ─────────────────────────────────────────────────────────────────────────────

class RecalculDevisView(APIView):
    permission_classes = [IsClientOrAdmin]

    def post(self, request, pk):
        try:
            location = LocationExterne.objects.get(pk=pk, demandeur=request.user)
        except LocationExterne.DoesNotExist:
            return Response({'error': 'Location introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        if location.statut not in ('EN_ATTENTE_VALIDATION', 'VALIDEE'):
            return Response(
                {'error': 'Le devis ne peut être recalculé qu\'avant la validation.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        frais = request.data.get('frais_livraison')
        if frais is not None:
            from decimal import Decimal
            location.frais_livraison = Decimal(str(frais))
            location.save(update_fields=['frais_livraison'])

        devis = DevisService.calculer(location)
        return Response({
            'message': 'Devis recalculé.',
            'devis': devis,
            'location': LocationExterneDetailSer(location).data,
        })


# ─────────────────────────────────────────────────────────────────────────────
# US 4.2 — Tarification dynamique
# ─────────────────────────────────────────────────────────────────────────────

class TarifDynamiqueListCreateView(APIView):
    permission_classes = [IsClientOrAdmin]

    def get(self, request):
        qs  = TarifDynamique.objects.filter(is_active=True).order_by('-remise_pct')
        ser = TarifDynamiqueSer(qs, many=True)
        return Response({'count': qs.count(), 'results': ser.data})

    def post(self, request):
        if not request.user.is_staff:
            return Response({'error': 'Réservé aux administrateurs.'}, status=status.HTTP_403_FORBIDDEN)
        ser = TarifDynamiqueSer(data=request.data)
        if not ser.is_valid():
            return Response({'errors': ser.errors}, status=status.HTTP_400_BAD_REQUEST)
        tarif = ser.save()
        return Response(TarifDynamiqueSer(tarif).data, status=status.HTTP_201_CREATED)


class TarifDynamiqueDetailView(APIView):
    permission_classes = [IsClientOrAdmin]

    def _get(self, pk):
        try:
            return TarifDynamique.objects.get(pk=pk)
        except TarifDynamique.DoesNotExist:
            return None

    def get(self, request, pk):
        tarif = self._get(pk)
        if not tarif:
            return Response({'error': 'Tarif introuvable.'}, status=status.HTTP_404_NOT_FOUND)
        return Response(TarifDynamiqueSer(tarif).data)

    def put(self, request, pk):
        if not request.user.is_staff:
            return Response({'error': 'Réservé aux administrateurs.'}, status=status.HTTP_403_FORBIDDEN)
        tarif = self._get(pk)
        if not tarif:
            return Response({'error': 'Tarif introuvable.'}, status=status.HTTP_404_NOT_FOUND)
        ser = TarifDynamiqueSer(tarif, data=request.data, partial=True)
        if not ser.is_valid():
            return Response({'errors': ser.errors}, status=status.HTTP_400_BAD_REQUEST)
        tarif = ser.save()
        return Response(TarifDynamiqueSer(tarif).data)

    def delete(self, request, pk):
        if not request.user.is_staff:
            return Response({'error': 'Réservé aux administrateurs.'}, status=status.HTTP_403_FORBIDDEN)
        tarif = self._get(pk)
        if not tarif:
            return Response({'error': 'Tarif introuvable.'}, status=status.HTTP_404_NOT_FOUND)
        tarif.is_active = False
        tarif.save(update_fields=['is_active'])
        return Response({'message': 'Tarif désactivé.'})


class SimulationTarifView(APIView):
    permission_classes = [IsClientOrAdmin]

    def get(self, request):
        from datetime import date
        duree_str = request.query_params.get('duree')
        date_str  = request.query_params.get('date_debut')

        if not duree_str:
            return Response({'error': 'Paramètre duree requis.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            duree = int(duree_str)
        except ValueError:
            return Response({'error': 'duree doit être un entier.'}, status=status.HTTP_400_BAD_REQUEST)

        date_debut = None
        if date_str:
            try:
                date_debut = date.fromisoformat(date_str)
            except ValueError:
                return Response({'error': 'Format date_debut invalide (YYYY-MM-DD).'}, status=status.HTTP_400_BAD_REQUEST)

        tarif = TarifDynamique.get_best_tarif(duree, date_debut)
        return Response({
            'duree_jours':      duree,
            'date_debut':       date_str,
            'tarif_applicable': TarifDynamiqueSer(tarif).data if tarif else None,
            'remise_pct':       float(tarif.remise_pct) if tarif else 0,
        })


# ─────────────────────────────────────────────────────────────────────────────
# US 4.4 — Contrat électronique (eIDAS)
# ─────────────────────────────────────────────────────────────────────────────

class GenererContratView(APIView):
    permission_classes = [IsClientOrAdmin]

    def post(self, request, pk):
        try:
            location = LocationExterne.objects.get(pk=pk, demandeur=request.user)
        except LocationExterne.DoesNotExist:
            return Response({'error': 'Location introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        # Only block if location is already fully signed AND changed to EN_ATTENTE_PAIEMENT
        if location.contrat_signe:
            return Response(
                {'error': 'Ce contrat a déjà été signé. Vous pouvez procéder au paiement.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if location.statut != 'VALIDEE':
            return Response(
                {'error': f'Le contrat ne peut être généré que pour une location validée (statut actuel : {location.statut}).'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        token = ContratService.generer_token_signature(location)
        return Response({
            'message': 'Contrat généré. Un token de signature vous a été transmis.',
            'signature_token': token,
            'location_id': location.id,
        })



class SignerContratView(APIView):
    permission_classes = [IsClientOrAdmin]

    def post(self, request, pk):
        try:
            location = LocationExterne.objects.get(pk=pk, demandeur=request.user)
        except LocationExterne.DoesNotExist:
            return Response({'error': 'Location introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        ser = SignatureContratSer(data=request.data)
        if not ser.is_valid():
            return Response({'errors': ser.errors}, status=status.HTTP_400_BAD_REQUEST)

        sig_data = ser.validated_data.get('signature_data')
        print(f"DEBUG SIGNER: sig_data received (length): {len(sig_data) if sig_data else 0}")
        print(f"DEBUG SIGNER: request.data keys: {list(request.data.keys())}")

        success, message = ContratService.signer_contrat(
            location, 
            ser.validated_data['token'],
            signature_data=sig_data
        )
        if not success:
            return Response({'error': message}, status=status.HTTP_400_BAD_REQUEST)

        return Response({
            'message': message,
            'location': LocationExterneDetailSer(location).data,
        })


# ─────────────────────────────────────────────────────────────────────────────
# US 4.5 — Paiement en ligne
# ─────────────────────────────────────────────────────────────────────────────

class InitierPaiementView(APIView):
    permission_classes = [IsClientOrAdmin]

    def post(self, request, pk):
        try:
            location = LocationExterne.objects.get(pk=pk, demandeur=request.user)
        except LocationExterne.DoesNotExist:
            return Response({'error': 'Location introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        if not location.can_be_paid():
            return Response(
                {'error': 'Le paiement n\'est possible qu\'après signature du contrat.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        methode = request.data.get('methode', 'CB')

        if methode == 'CB':
            stripe.api_key = settings.STRIPE_SECRET_KEY

            try:
                intention = stripe.PaymentIntent.create(
                    amount=int(location.montant_ttc * 100),
                    currency='eur',
                    metadata={
                        'location_id': str(location.id),
                        'client':      str(location.demandeur.email),
                    },
                )
            except stripe.error.StripeError as e:
                return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

            # Enregistrement Stripe ID en base
            PaiementService.initier_paiement_cb(location, intention['id'])

            # Confirmation immédiate + génération facture automatique
            PaiementService.confirmer_paiement(location)

            # Rafraîchir l'objet depuis la base
            location.refresh_from_db()

            return Response({
                'message':         'Paiement confirmé. Facture générée.',
                'client_secret':   intention['client_secret'],
                'payment_intent_id': intention['id'],
                'montant_ttc':     float(location.montant_ttc),
                'montant_caution': float(location.montant_caution),
                'location_id':     location.id,
                'statut':          location.statut,
                'facture_numero':  location.facture.numero if hasattr(location, 'facture') else None,
            })

        elif methode == 'VIREMENT':
            location.paiement_methode     = 'VIREMENT'
            location.paiement_sepa_mandat = request.data.get('mandat_sepa', '')
            location.save(update_fields=['paiement_methode', 'paiement_sepa_mandat', 'updated_at'])

        elif methode == 'PRELEVEMENT':
            location.paiement_methode = 'PRELEVEMENT'
            location.save(update_fields=['paiement_methode', 'updated_at'])

        return Response({
            'message':         f'Paiement initié via {methode}. En attente de confirmation.',
            'montant_ttc':     float(location.montant_ttc),
            'montant_caution': float(location.montant_caution),
            'location_id':     location.id,
        })


class ConfirmerPaiementView(APIView):
    permission_classes = [IsAdmin]

    def post(self, request, pk):
        try:
            location = LocationExterne.objects.get(pk=pk)
        except LocationExterne.DoesNotExist:
            return Response({'error': 'Location introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        if location.statut not in ('EN_ATTENTE_PAIEMENT', 'VALIDEE'):
            return Response(
                {'error': 'Impossible de confirmer le paiement dans cet état.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        location = PaiementService.confirmer_paiement(location)
        return Response({
            'message':        'Paiement confirmé. Location activée. Facture générée.',
            'location':       LocationExterneDetailSer(location).data,
            'facture_numero': location.facture.numero if hasattr(location, 'facture') else None,
        })


# ─────────────────────────────────────────────────────────────────────────────
# US 4.6 — Prolongation de location
# ─────────────────────────────────────────────────────────────────────────────

class ProlongationView(APIView):
    permission_classes = [IsClientOrAdmin]

    def post(self, request, pk):
        try:
            location = LocationExterne.objects.prefetch_related(
                'location_equipements__equipement'
            ).get(pk=pk, demandeur=request.user)
        except LocationExterne.DoesNotExist:
            return Response({'error': 'Location introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        if location.statut not in ('ACTIVE', 'PAYEE'):
            return Response(
                {'error': 'La prolongation n\'est possible que pour une location active ou payée.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        nouvelle_date_fin_str = request.data.get('nouvelle_date_fin')
        if not nouvelle_date_fin_str:
            return Response({'error': 'Le champ nouvelle_date_fin est requis.'}, status=status.HTTP_400_BAD_REQUEST)

        from datetime import date
        try:
            nouvelle_date_fin = date.fromisoformat(nouvelle_date_fin_str)
        except ValueError:
            return Response({'error': 'Format de date invalide (YYYY-MM-DD).'}, status=status.HTTP_400_BAD_REQUEST)

        if nouvelle_date_fin <= location.date_fin:
            return Response(
                {'error': f'La nouvelle date de fin doit être postérieure à la date de fin actuelle ({location.date_fin}).'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Vérifier qu'une demande EN_ATTENTE n'existe pas déjà pour cette location
        from .models import DemandeProlongation
        existante = DemandeProlongation.objects.filter(
            location=location,
            statut='EN_ATTENTE',
        ).first()
        if existante:
            return Response(
                {'error': 'Une demande de prolongation est déjà en attente de validation pour cette location.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        motif = request.data.get('motif', '').strip()

        demande = DemandeProlongation.objects.create(
            location=location,
            nouvelle_date_fin=nouvelle_date_fin,
            motif=motif or None,
            statut='EN_ATTENTE',
        )

        # ── Notifier les Responsables IT ─────────────────────────────────
        try:
            from apps.notifications.tasks import _notifier, _get_managers
            from apps.notifications.models import NotifChannel, NotifType
            
            client_label = request.user.get_full_name() or request.user.email
            noms_eq = ', '.join(
                str(e.equipement.nom)
                for e in location.location_equipements.select_related('equipement').all()
            ) or f'Location #{location.id}'
            
            titre_it = f"⏳ Demande de prolongation — {client_label}"
            msg_it = (
                f"Le client {client_label} demande une prolongation pour sa location #{location.id}.\n\n"
                f"Équipement(s) : {noms_eq}\n"
                f"Ancienne fin : {location.date_fin}\n"
                f"Nouvelle fin souhaitée : {nouvelle_date_fin}\n"
                + (f"Motif : {motif}\n" if motif else "") +
                f"\nVeuillez valider ou refuser cette demande."
            )
            
            responsables = _get_managers()
            for resp in responsables:
                _notifier(
                    resp, NotifType.GENERAL, titre_it, msg_it,
                    NotifChannel.IN_APP,
                    location_id=location.id,
                    nom_equipement=noms_eq[:255]
                )
        except Exception as _notif_exc:
            import logging
            logging.getLogger(__name__).error("Erreur notification IT prolongation: %s", _notif_exc)
        # ─────────────────────────────────────────────────────────────────

        return Response({
            'message': f'Votre demande de prolongation jusqu\'au {nouvelle_date_fin} a été soumise. '
                       f'Elle est en attente de validation par le responsable IT.',
            'demande_prolongation': {
                'id': demande.id,
                'location_id': demande.location_id,
                'nouvelle_date_fin': str(demande.nouvelle_date_fin),
                'statut': demande.statut,
                'created_at': demande.created_at.isoformat(),
            },
        }, status=status.HTTP_201_CREATED)


# ─────────────────────────────────────────────────────────────────────────────
# US 4.5 — Stripe Webhook
# ─────────────────────────────────────────────────────────────────────────────

@method_decorator(csrf_exempt, name='dispatch')
class StripeWebhookView(APIView):
    permission_classes = []

    def post(self, request):
        payload    = request.body
        sig_header = request.META.get('HTTP_STRIPE_SIGNATURE')

        try:
            event = stripe.Webhook.construct_event(
                payload, sig_header, settings.STRIPE_WEBHOOK_SECRET
            )
        except (ValueError, stripe.error.SignatureVerificationError):
            return Response({'error': 'Signature invalide.'}, status=status.HTTP_400_BAD_REQUEST)

        if event['type'] == 'payment_intent.succeeded':
            intention   = event['data']['object']
            location_id = intention['metadata'].get('location_id')
            try:
                location = LocationExterne.objects.get(id=location_id)
                if location.statut == 'EN_ATTENTE_PAIEMENT':
                    PaiementService.confirmer_paiement(location)
            except LocationExterne.DoesNotExist:
                pass

        return Response({'received': True}, status=status.HTTP_200_OK)


# ─────────────────────────────────────────────────────────────────────────────
# US 4.9 — Contestation dégradation (depuis le client, sans pénalité préalable)
# ─────────────────────────────────────────────────────────────────────────────

class ContesterDegradationView(APIView):
    """
    POST /api/location_externe/demandes/<pk>/contester_degradation/
    Le client conteste une dégradation.
    Si aucune pénalité DEGRADATION n'existe encore pour cette location,
    une pénalité avec montant=0 est créée en attente d'évaluation admin.
    Corps (multipart/form-data):
      - motif       : str (min 20 chars)
      - description : str (optionnel)
      - montant_propose : decimal (optionnel)
      - fichiers[]  : fichiers (optionnel)
    """
    permission_classes = [IsClientOrAdmin]

    def post(self, request, pk):
        from decimal import Decimal
        from .models import Penalite, ContestationPenalite, PieceJointeContestation

        # 1. Récupérer la location appartenant au client
        try:
            location = LocationExterne.objects.get(pk=pk, demandeur=request.user)
        except LocationExterne.DoesNotExist:
            return Response(
                {'error': 'Location introuvable ou accès non autorisé.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        # 2. Récupérer ou créer une pénalité DEGRADATION
        penalite = Penalite.objects.filter(
            location=location,
            type_penalite='DEGRADATION',
        ).first()

        if not penalite:
            # Crée une pénalité provisoire (montant 0, sera évaluée par l'admin)
            montant_propose_raw = request.data.get('montant_propose')
            montant_init = Decimal(str(montant_propose_raw)) if montant_propose_raw else Decimal('0')
            penalite = Penalite.objects.create(
                location=location,
                type_penalite='DEGRADATION',
                montant=montant_init,
                description='Pénalité créée suite à contestation client — montant à évaluer.',
                statut='EN_ATTENTE',
            )

        # 3. Vérifier si une contestation est déjà en cours
        if penalite.statut in ('CONTESTEE', 'SOLDEE'):
            return Response(
                {'error': 'Cette pénalité est déjà contestée ou soldée.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 4. Construire le motif
        motif_raw = request.data.get('motif', '').strip()
        description = request.data.get('description', '').strip()
        montant_propose = request.data.get('montant_propose', '')

        motif_parts = []
        if motif_raw:
            motif_parts.append(motif_raw)
        if description:
            motif_parts.append(description)
        if montant_propose:
            motif_parts.append(f"Montant proposé : {montant_propose} DT")
        motif = "\n\n".join(motif_parts) if motif_parts else "Contestation de dégradation"

        if len(motif) < 20:
            motif = motif.ljust(20)

        # 5. Créer la contestation
        contestation = ContestationPenalite.objects.create(
            penalite=penalite,
            client=request.user,
            motif=motif,
            statut='SOUMIS',
        )
        penalite.statut = 'CONTESTEE'
        penalite.save(update_fields=['statut', 'updated_at'])

        # 6. Pièces jointes
        fichiers = request.FILES.getlist('fichiers')
        for f in fichiers:
            PieceJointeContestation.objects.create(
                contestation=contestation,
                fichier=f,
                nom_fichier=f.name,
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
                for e in location.location_equipements.select_related('equipement').all()
            ) or f'Location #{location.id}'
            titre_it = f"⚠️ Contestation dégradation — {client_label}"
            msg_it = (
                f"Le client {client_label} a soumis une contestation de dégradation.\n\n"
                f"Location : #{location.id}\n"
                f"Équipement(s) : {noms_eq}\n"
                f"Motif : {motif}\n\n"
                f"Veuillez traiter cette contestation dans les 5 jours ouvrés."
            )
            responsables = _User.objects.filter(role__name='responsable_it', actif=True)
            for resp in responsables:
                _notifier(
                    resp, NotifType.GENERAL, titre_it, msg_it,
                    NotifChannel.IN_APP,
                    location_id=location.id,
                    nom_equipement=noms_eq[:255],
                )
        except Exception as _notif_exc:
            import logging
            logging.getLogger(__name__).error(
                "Erreur notification IT contestation: %s", _notif_exc
            )
        # ─────────────────────────────────────────────────────────────────

        from .serializers import ContestationSer
        return Response(
            {
                'message': 'Contestation soumise avec succès. Notre équipe la traitera sous 5 jours ouvrés.',
                'contestation': ContestationSer(contestation).data,
            },
            status=status.HTTP_201_CREATED,
        )


# ─────────────────────────────────────────────────────────────────────────────
# US 4.x — Réclamation de non-livraison
# ─────────────────────────────────────────────────────────────────────────────

class ReclamerNonLivraisonView(APIView):
    """
    POST /api/location_externe/demandes/<pk>/reclamer_non_livraison/
    Le client signale une non-livraison partielle ou totale.
    Corps JSON :
      - type_reclamation  : 'REMBOURSEMENT_JOURS' | 'PROLONGATION' | 'ANNULATION_TOTALE'
      - jours_non_livres  : int
      - montant_reclame   : decimal
      - commentaire       : str (optionnel)
    """
    permission_classes = [IsClientOrAdmin]

    def post(self, request, pk):
        from decimal import Decimal, InvalidOperation
        from .models import ReclamationNonLivraison

        # 1. Vérifier que la location appartient au client
        try:
            location = LocationExterne.objects.get(pk=pk, demandeur=request.user)
        except LocationExterne.DoesNotExist:
            return Response(
                {'error': 'Location introuvable ou accès non autorisé.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        # 2. Valider les données
        TYPE_VALIDES = ('REMBOURSEMENT_JOURS', 'PROLONGATION', 'ANNULATION_TOTALE')
        type_reclamation = request.data.get('type_reclamation', '').strip()
        if type_reclamation not in TYPE_VALIDES:
            return Response(
                {'error': f"type_reclamation invalide. Valeurs : {', '.join(TYPE_VALIDES)}"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        jours_raw = request.data.get('jours_non_livres', 0)
        try:
            jours_non_livres = int(jours_raw)
            if jours_non_livres < 0:
                raise ValueError()
        except (ValueError, TypeError):
            return Response({'error': 'jours_non_livres doit être un entier positif.'}, status=status.HTTP_400_BAD_REQUEST)

        montant_raw = request.data.get('montant_reclame', '0')
        try:
            montant_reclame = Decimal(str(montant_raw))
        except InvalidOperation:
            montant_reclame = Decimal('0')

        commentaire = request.data.get('commentaire', '').strip()

        # 3. Vérifier qu'une réclamation n'est pas déjà en cours
        existante = ReclamationNonLivraison.objects.filter(
            location=location,
            statut__in=('SOUMISE', 'EN_COURS'),
        ).first()
        if existante:
            return Response(
                {'error': 'Une réclamation est déjà en cours pour cette location.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 4. Créer la réclamation
        reclamation = ReclamationNonLivraison.objects.create(
            location=location,
            client=request.user,
            type_reclamation=type_reclamation,
            jours_non_livres=jours_non_livres,
            montant_reclame=montant_reclame,
            commentaire=commentaire,
            statut='SOUMISE',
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
                for e in location.location_equipements.select_related('equipement').all()
            ) or f'Location #{location.id}'
            TYPE_LABELS = {
                'REMBOURSEMENT_JOURS': 'Remboursement jours non livrés',
                'PROLONGATION':        'Prolongation demandée',
                'ANNULATION_TOTALE':   'Annulation totale',
            }
            titre_it = f"📦 Réclamation non-livraison — {client_label}"
            msg_it = (
                f"Le client {client_label} a soumis une réclamation de non-livraison.\n\n"
                f"Location   : #{location.id}\n"
                f"Équipement : {noms_eq}\n"
                f"Type       : {TYPE_LABELS.get(type_reclamation, type_reclamation)}\n"
                f"Jours non livrés : {jours_non_livres}\n"
                f"Montant réclamé  : {montant_reclame} DT\n"
                + (f"Commentaire : {commentaire}\n" if commentaire else "") +
                f"\nVeuillez traiter cette réclamation dans les 5 jours ouvrés."
            )
            responsables = _User.objects.filter(role__name='responsable_it', actif=True)
            for resp in responsables:
                _notifier(
                    resp, NotifType.GENERAL, titre_it, msg_it,
                    NotifChannel.IN_APP,
                    location_id=location.id,
                    nom_equipement=noms_eq[:255],
                )
        except Exception as _notif_exc:
            import logging
            logging.getLogger(__name__).error(
                "Erreur notification IT reclamation: %s", _notif_exc
            )
        # ─────────────────────────────────────────────────────────────────

        return Response(
            {
                'message': 'Réclamation soumise avec succès. Notre équipe la traitera sous 5 jours ouvrés.',
                'reclamation': {
                    'id': reclamation.id,
                    'type_reclamation': reclamation.type_reclamation,
                    'jours_non_livres': reclamation.jours_non_livres,
                    'montant_reclame': str(reclamation.montant_reclame),
                    'statut': reclamation.statut,
                    'created_at': reclamation.created_at.isoformat(),
                },
            },
            status=status.HTTP_201_CREATED,
        )


# ─────────────────────────────────────────────────────────────────────────────
# US 4.x — Mes réclamations de non-livraison (client)
# ─────────────────────────────────────────────────────────────────────────────

class MesReclamationsNonLivraisonView(APIView):
    """
    GET /api/location_externe/reclamations/mes/
    Retourne toutes les réclamations non-livraison du client connecté.
    """
    permission_classes = [IsClientOrAdmin]

    def get(self, request):
        from .models import ReclamationNonLivraison
        qs = ReclamationNonLivraison.objects.filter(
            client=request.user
        ).select_related('location').order_by('-created_at')

        results = []
        for r in qs:
            results.append({
                'id': r.id,
                'location_id': r.location_id,
                'type_reclamation': r.type_reclamation,
                'jours_non_livres': r.jours_non_livres,
                'montant_reclame': str(r.montant_reclame),
                'commentaire': r.commentaire,
                'statut': r.statut,
                'note_admin': r.note_admin,
                'created_at': r.created_at.isoformat(),
                'updated_at': r.updated_at.isoformat(),
            })

        return Response({'count': len(results), 'results': results})


# ─────────────────────────────────────────────────────────────────────────────
# US 4.x — Déclarer un retour (Client)
# ─────────────────────────────────────────────────────────────────────────────

class DeclarerRetourView(APIView):
    """
    POST /api/location_externe/demandes/<pk>/declarer_retour/
    Le client signale qu'il souhaite rendre le matériel.
    Passe le statut à 'pending_return'.
    """
    permission_classes = [IsClientOrAdmin]

    def post(self, request, pk):
        try:
            location = LocationExterne.objects.get(pk=pk, demandeur=request.user)
        except LocationExterne.DoesNotExist:
            return Response({'error': 'Location introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        # On accepte ACTIVE et PAYEE
        valid_statuses = ('ACTIVE', 'PAYEE', 'active', 'payee')
        if location.statut not in valid_statuses:
             return Response(
                {'error': f'Seules les locations actives peuvent être déclarées retournées (Statut actuel : {location.statut}).'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        location.statut = 'pending_return'
        location.save(update_fields=['statut', 'updated_at'])
        
        return Response({
            'message': 'Retour déclaré avec succès. Le responsable IT a été notifié.',
            'statut': location.statut
        })


# ─────────────────────────────────────────────────────────────────────────────
# US 4.7 — Paiement d'une pénalité par le client
# ─────────────────────────────────────────────────────────────────────────────

class PenalitePayerView(APIView):
    """
    POST /api/location_externe/penalites/<pk>/payer/
    Le client paie sa propre pénalité via Stripe.
    Le montant = penalite.montant (calculé par le système).
    En cas de succès : statut → SOLDEE.
    """
    permission_classes = [IsClientOrAdmin]

    def get(self, request, pk):
        """Retourne les détails de la pénalité pour affichage sur la page de paiement."""
        from .models import Penalite
        from .serializers import PenaliteSer
        try:
            penalite = Penalite.objects.select_related('location__demandeur').get(
                pk=pk, location__demandeur=request.user
            )
        except Penalite.DoesNotExist:
            return Response({'error': 'Pénalité introuvable ou accès non autorisé.'}, status=status.HTTP_404_NOT_FOUND)

        return Response(PenaliteSer(penalite).data)

    def post(self, request, pk):
        from .models import Penalite
        from .serializers import PenaliteSer

        try:
            penalite = Penalite.objects.select_related('location__demandeur').get(
                pk=pk, location__demandeur=request.user
            )
        except Penalite.DoesNotExist:
            return Response({'error': 'Pénalité introuvable ou accès non autorisé.'}, status=status.HTTP_404_NOT_FOUND)

        if penalite.statut == 'SOLDEE':
            return Response({'error': 'Cette pénalité est déjà soldée.'}, status=status.HTTP_400_BAD_REQUEST)

        if penalite.statut == 'CONTESTEE':
            return Response({'error': 'Cette pénalité est en cours de contestation. Attendez la décision.'}, status=status.HTTP_400_BAD_REQUEST)

        montant_cents = int(float(penalite.montant) * 100)
        if montant_cents <= 0:
            return Response({'error': 'Montant de la pénalité invalide.'}, status=status.HTTP_400_BAD_REQUEST)

        stripe.api_key = settings.STRIPE_SECRET_KEY

        try:
            intention = stripe.PaymentIntent.create(
                amount=montant_cents,
                currency='eur',
                metadata={
                    'penalite_id':  str(penalite.id),
                    'location_id':  str(penalite.location_id),
                    'client':       str(request.user.email),
                    'type':         penalite.type_penalite,
                },
            )
        except stripe.error.StripeError as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

        # Confirmation immédiate (sandbox — pas de 3DS)
        penalite.statut = 'SOLDEE'
        penalite.save(update_fields=['statut', 'updated_at'])

        # Notifier le client
        try:
            from apps.notifications.tasks import _notifier
            from apps.notifications.models import NotifChannel, NotifType
            _notifier(
                request.user,
                NotifType.GENERAL,
                f'✅ Pénalité soldée — Location #{penalite.location_id}',
                f'Votre pénalité de {penalite.montant} DT a été réglée avec succès. '
                f'Vous pouvez maintenant déclarer le retour de votre équipement.',
                NotifChannel.IN_APP,
                location_id=penalite.location_id,
            )
        except Exception:
            pass

        return Response({
            'message':           'Pénalité réglée avec succès. Vous pouvez maintenant déclarer le retour.',
            'client_secret':     intention['client_secret'],
            'payment_intent_id': intention['id'],
            'montant':           float(penalite.montant),
            'penalite':          PenaliteSer(penalite).data,
        })
