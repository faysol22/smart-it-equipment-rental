# ============================================================
# location_interne/views_retour.py  — Sprint 5
# 3 endpoints : scan QR / valider retour / détail retour
# ============================================================

from django.db import transaction
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from django.contrib.auth import get_user_model

from apps.catalog.models import (
    Equipement,
    RetourEquipement,
    RetourPhoto,
    Rapport,
)

from apps.location_interne.models import LocationInterne, Location
from apps.users.models import TechnicienMaintenance
from apps.location_externe.models import LocationExterne
from apps.notifications.models import Notification, NotifType

from .serializers_retour import (
    DiagnosticRapportSerializer,
    LocationSummarySerializer,
    RapportDetailSerializer,
    RapportListSerializer,
    RapportITListSerializer,
    ValiderRetourSerializer,
    RetourEquipementDetailSerializer,
)

# ────────────────────────────────────────────────────────────
# ENDPOINT 1 — Scan QR Code
# GET /api/returns/scan/?qr_uuid=<uuid>
# Charge la location active associée à l'équipement scanné
# ────────────────────────────────────────────────────────────

class ScanQRCodeView(APIView):
    """
    Étape 1 du retour : le Responsable IT scanne le QR code.
    Retourne les infos de la location active liée à cet équipement.
    Supporte Interne et Externe.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qr_uuid     = request.query_params.get('qr_uuid')
        serial      = request.query_params.get('serial')
        equipment_id = request.query_params.get('equipment_id')

        equipment = None

        # ── Cas 1 : UUID propre ──────────────────────────────
        if qr_uuid:
            # Si le frontend a passé une URL complète par erreur, extraire le dernier segment
            # Ex: "http://localhost:5173/equipement/<uuid>" ou "http://localhost:5173/scan/3"
            if qr_uuid.startswith('http'):
                try:
                    from urllib.parse import urlparse
                    parsed = urlparse(qr_uuid)
                    segments = [s for s in parsed.path.split('/') if s]
                    last = segments[-1] if segments else qr_uuid

                    # Dernier segment est un UUID ?
                    import re
                    if re.match(r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$', last, re.I):
                        equipment = Equipement.objects.filter(qr_uuid=last).first()
                    # Dernier segment est un entier (ancien format /scan/<id>) ?
                    elif last.isdigit():
                        equipment = Equipement.objects.filter(pk=int(last)).first()
                except Exception:
                    pass
            else:
                equipment = Equipement.objects.filter(qr_uuid=qr_uuid).first()

        # ── Cas 2 : ID numérique direct ──────────────────────
        elif equipment_id and equipment_id.isdigit():
            equipment = Equipement.objects.filter(pk=int(equipment_id)).first()

        # ── Cas 3 : Numéro de série / modèle ─────────────────
        elif serial:
            equipment = Equipement.objects.filter(modele__iexact=serial).first()

        else:
            return Response({"error": "Fournissez qr_uuid, equipment_id ou serial."}, status=400)

        if not equipment:
            return Response({"error": "Équipement introuvable."}, status=404)

        # ── Recherche de la location active ──────────────────
        # 1. Tenter en interne
        location = LocationInterne.objects.filter(
            equipment=equipment,
            statut__in=['active', 'approved', 'auto_approved', 'pending_return']
        ).order_by('-created_at').first()

        # 2. Sinon tenter en externe
        if not location:
            location = LocationExterne.objects.filter(
                equipements=equipment,
                statut__in=['ACTIVE', 'VALIDEE', 'PAYEE', 'pending_return', 'PENDING_RETURN', 'active']
            ).order_by('-created_at').first()

        if not location:
            return Response(
                {"error": "Aucune location active pour cet équipement.", "equipment_statut": equipment.statut},
                status=404
            )

        # ── Retour des infos ─────────────────────────────────
        serializer = LocationSummarySerializer(location, context={'scanned_equipment': equipment, 'request': request})
        return Response({
            "message": "Location trouvée.",
            "location": serializer.data,
        })


class ValiderRetourView(APIView):
    """
    Étape 2 : validation complète du retour.
    Compatible Interne & Externe.
    """
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    @transaction.atomic
    def post(self, request):
        serializer = ValiderRetourSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=400)

        data = serializer.validated_data
        location = data['location']
        equipment = data.get('equipment_obj')
        
        # Si c'est une location interne et qu'on n'a pas passé l'ID d'équipement (cas legacy)
        if not equipment and hasattr(location, 'locationinterne'):
            equipment = location.locationinterne.equipment

        if not equipment:
            return Response(
                {"error": "Équipement non spécifié ou introuvable pour cette location."},
                status=status.HTTP_400_BAD_REQUEST
            )

        etat = data['etat']
        caution_retenue = data['caution_retenue']
        checklist = data['checklist_validation']
        commentaire = data.get('commentaire', '')
        photos_files = data.get('photos', [])

        # 1. Création du RetourEquipement
        retour = RetourEquipement.objects.create(
            location=location,
            equipment=equipment,
            etat=etat,
            checklist_validation=checklist,
            caution_retenue=caution_retenue,
            commentaire=commentaire,
            valide_par=request.user,
        )

        # 2. Sauvegarde des photos
        for photo_file in photos_files:
            RetourPhoto.objects.create(retour=retour, image=photo_file)

        # 3. Mise à jour statut équipement + compteur d'utilisation
        if etat == 'bon':
            equipment.statut = 'DISPONIBLE'
        elif etat == 'hs':
            equipment.statut = 'HORS SERVICE'
        else:
            equipment.statut = 'MAINTENANCE'
        # Increment usage counter for each completed rental cycle
        equipment.compteurUtilisation = (equipment.compteurUtilisation or 0) + 1
        equipment.save(update_fields=['statut', 'compteurUtilisation'])

        # 3b. Création automatique de pénalité pour location externe si retenue
        if location.type_de_location == 'externe' and caution_retenue > 0:
            from apps.location_externe.models import Penalite
            Penalite.objects.create(
                location=location.locationexterne,
                type_penalite='DEGRADATION',
                statut='NOTIFIEE',
                montant=caution_retenue,
                description=f"Dégradation constatée sur l'équipement {equipment.nom} ({equipment.modele}). Commentaire IT : {commentaire}",
                created_by=request.user
            )

        # 4. Mise à jour statut location & Gestion des rapports
        location_cloturee = False
        rapport_id = None

        if etat == 'bon':
            # Si externe, on vérifie si tout est revenu
            if location.type_de_location == 'externe':
                total_eqs = location.locationexterne.equipements.count()
                returned_eq_ids = RetourEquipement.objects.filter(location_id=location.id).values_list('equipment_id', flat=True).distinct()
                if returned_eq_ids.count() >= total_eqs:
                    location.statut = 'terminated'
                    location_cloturee = True
                else:
                    # Reste en active ou pending_return mais on peut logguer le retour partiel
                    pass
            else:
                location.statut = 'terminated'
                location_cloturee = True
            location.save(update_fields=['statut', 'updated_at'])
        else:
            # Dégradation -> Rapport + statut 'returned'
            location.statut = 'returned'
            location.save(update_fields=['statut', 'updated_at'])
            
            # Création du Rapport
            try:
                responsable_profile = getattr(request.user, 'responsable_it_profile', None)
                rapport = Rapport.objects.create(
                    retour=retour,
                    contenu=(
                        f"Dégradation ({equipment.nom}).\n"
                        f"État : {retour.get_etat_display()}\n"
                        f"Observations : {commentaire or 'RAS'}"
                    ),
                    statut='brouillon',
                    responsable_it=responsable_profile,
                )
                rapport_id = rapport.id
            except Exception:
                pass # Fallback si le profil n'existe pas

        return Response({
            "message": "Retour enregistré avec succès.",
            "location_cloturee": location_cloturee,
            "rapport_id": rapport_id,
            "equipment_statut": equipment.statut,
        }, status=status.HTTP_201_CREATED)


# ────────────────────────────────────────────────────────────
# ENDPOINT 3 — Détail d'un retour
# GET /api/returns/<retour_id>/
# ────────────────────────────────────────────────────────────
class RetourDetailView(APIView):
    """
    Consulter le détail complet d'un retour validé.
    Accessible au Responsable IT et à l'Admin.
    """
    permission_classes = [IsAuthenticated]
    #changer IsAuthenticated  apres de regler l'authentification
    #permission_classes = [AllowAny ]


    def get(self, request, retour_id):
        try:
            retour = RetourEquipement.objects.select_related(
                'location',

                'location__locationinterne__equipment',
                'location__demandeur',

                'valide_par',
            ).prefetch_related('photos').get(id=retour_id)
        except RetourEquipement.DoesNotExist:
            return Response(
                {"error": f"Retour #{retour_id} introuvable."},
                status=status.HTTP_404_NOT_FOUND
            )

        serializer = RetourEquipementDetailSerializer(retour)
        return Response(serializer.data, status=status.HTTP_200_OK)




# Locations en attente de retour (à valider)

class LocationsPendingView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):

        # ── Internal locations ────────────────────────────────
        internal_qs = LocationInterne.objects.filter(
            statut__in=['active', 'approved', 'auto_approved', 'pending_return']
        ).select_related('equipment', 'demandeur').order_by('-created_at')

        internal_items = []
        for loc in internal_qs:
            eq = loc.equipment
            internal_items.append({
                'id':               loc.id,
                'location_type':    'interne',
                'employee_name':    str(loc.demandeur) if loc.demandeur else '',
                'client_name':      None,
                'equipment_id':     eq.id if eq else None,
                'equipment_nom':    eq.nom if eq else '',
                'equipment_modele': eq.modele if eq else '',
                'equipment_statut': eq.statut if eq else '',
                'start_date':       str(loc.start_date) if loc.start_date else None,
                'end_date':         str(loc.end_date)   if loc.end_date   else None,
                'status':           loc.statut,
                'is_paid':          True,
                'caution_montant':  str(eq.valeurRemplacement) if eq and eq.valeurRemplacement else '0',
                'qr_code_url':      request.build_absolute_uri(eq.qrCode.url) if eq and eq.qrCode else None,
                'equipment_photo':  request.build_absolute_uri(eq.photos.first().image.url) if eq and eq.photos.exists() else None,
            })

        # ── External locations ────────────────────────────────
        try:
            from apps.location_externe.models import LocationExterne
            external_qs = LocationExterne.objects.filter(
                statut__in=[
                    'VALIDEE', 'EN_ATTENTE_PAIEMENT', 'PAYEE', 'ACTIVE',
                    'active', 'approved', 'auto_approved', 'pending_return', 'PENDING_RETURN',
                ]
            ).select_related('demandeur').prefetch_related('equipements').order_by('-created_at')

            print(f"DEBUG: LocationsPendingView - Found {external_qs.count()} external locations")

            for loc in external_qs:
                try:
                    # Récupérer la liste détaillée des équipements pour permettre la sélection manuelle
                    eq_list = []
                    for eq in loc.equipements.all():
                        try:
                            photo_url = None
                            if eq.photos.exists():
                                photo_obj = eq.photos.first()
                                if photo_obj and photo_obj.image:
                                    photo_url = request.build_absolute_uri(photo_obj.image.url)

                            eq_list.append({
                                'id': eq.id,
                                'nom': eq.nom,
                                'modele': eq.modele,
                                'statut': eq.statut,
                                'qr_uuid': str(eq.qr_uuid) if eq.qr_uuid else None,
                                'qr_code_url': request.build_absolute_uri(eq.qrCode.url) if eq and eq.qrCode else None,
                                'photo': photo_url,
                            })
                        except Exception as eq_err:
                            print(f"DEBUG: Error processing equipment {eq.id} for location {loc.id}: {eq_err}")

                    eq_names = ', '.join([e['nom'] for e in eq_list])
                    is_paid = (loc.statut in ['PAYEE', 'ACTIVE', 'TERMINEE']) or (loc.date_paiement is not None)
                    
                    internal_items.append({
                        'id':               loc.id,
                        'location_type':    'externe', 
                        'employee_name':    None,
                        'client_name':      str(loc.demandeur) if loc.demandeur else 'Client inconnu',
                        'equipment_nom':    eq_names or 'Équipements multiples',
                        'equipment_modele': f"{loc.equipements.count()} équip.",
                        'equipment_list':   eq_list, 
                        'equipment_statut': '',
                        'start_date':       str(loc.start_date) if loc.start_date else None,
                        'end_date':         str(loc.end_date)   if loc.end_date   else None,
                        'status':           loc.statut,
                        'is_paid':          is_paid,
                        'caution_montant':  str(loc.montant_caution),
                        'qr_code_url':      None,
                        'equipment_photo':  eq_list[0]['photo'] if eq_list else None,
                    })
                except Exception as loc_err:
                    print(f"DEBUG: Error processing external location {loc.id}: {loc_err}")
                    import traceback
                    traceback.print_exc()

        except Exception as e:
            print(f"[LocationsPendingView] Critical error fetching external locations: {e}")
            import traceback
            traceback.print_exc()

        return Response({
            "count": len(internal_items),
            "results": internal_items

        }, status=status.HTTP_200_OK)


#  Retours déjà validés

class RetourListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        type_location = request.query_params.get('type') # 'interne' ou 'externe'
        
        queryset = RetourEquipement.objects.all()
        
        if type_location == 'interne':
            queryset = queryset.filter(location__type_de_location='interne')
        elif type_location == 'externe':
            queryset = queryset.filter(location__type_de_location='externe')

        retours = queryset.select_related(
            'location',
            'equipment',
            'location__demandeur',
            'valide_par',
        ).prefetch_related('photos').order_by('-date_retour')

        serializer = RetourEquipementDetailSerializer(retours, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

# ────────────────────────────────────────────────────────────
# ENDPOINT 4 — Liste des rapports brouillons
# GET /api/rapports/
# ────────────────────────────────────────────────────────────

class RapportListView(APIView):
    permission_classes = [IsAuthenticated]
    #changer IsAuthenticated apres de regler l'authentification
   # permission_classes = [AllowAny ]

    def get(self, request):
        rapports = Rapport.objects.filter(statut="brouillon").select_related(
            'retour__equipment'
        )
        serializer = RapportListSerializer(rapports, many=True)
        return Response(serializer.data)
    


# ────────────────────────────────────────────────────────────
# ENDPOINT 5 — Détail d'un rapport
# GET /api/rapports/<rapport_id>/
# ────────────────────────────────────────────────────────────
class RapportDetailView(APIView):
    permission_classes = [IsAuthenticated]

     #changer IsAuthenticated apres de regler l'authentification
    #permission_classes = [AllowAny ]


    def get(self, request, rapport_id):
        try:
            rapport = Rapport.objects.select_related(
                'retour__location__locationinterne__equipment'

            ).get(id=rapport_id)
        except Rapport.DoesNotExist:
            return Response(
                {"error": "Rapport introuvable."},
                status=status.HTTP_404_NOT_FOUND
            )

        serializer = RapportDetailSerializer(rapport)
        return Response(serializer.data, status=status.HTTP_200_OK)


# ────────────────────────────────────────────────────────────
# ENDPOINT 6 — Soumettre le diagnostic technicien
# POST /api/rapports/<rapport_id>/diagnostic/
# ────────────────────────────────────────────────────────────
class DiagnosticRapportView(APIView):
    permission_classes = [IsAuthenticated]

    parser_classes = [MultiPartParser, FormParser, JSONParser]

    @transaction.atomic
    def post(self, request, rapport_id):
        try:
            rapport = Rapport.objects.select_related(

                'retour__location__locationinterne__equipment'
            ).get(id=rapport_id)
        except Rapport.DoesNotExist:
            return Response(
                {"error": "Rapport introuvable."},
                status=status.HTTP_404_NOT_FOUND
            )

        # ── Normaliser les données FormData avant validation ─────────────────
        import json as _json
        raw = request.data.dict() if hasattr(request.data, 'dict') else dict(request.data)

        # Parse pieces_rechange JSON string → list
        if 'pieces_rechange' in raw and isinstance(raw['pieces_rechange'], str):
            try:
                raw['pieces_rechange'] = _json.loads(raw['pieces_rechange'])
            except Exception:
                raw['pieces_rechange'] = []

        # Normalize boolean string → bool
        if 'est_sous_garantie' in raw:
            val = raw['est_sous_garantie']
            if isinstance(val, str):
                raw['est_sous_garantie'] = val.lower() in ('true', '1', 'yes')

        serializer = DiagnosticRapportSerializer(data=raw)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        diagnostic = serializer.validated_data['diagnostic']

        resultat   = serializer.validated_data['resultat']

      
        try:
            #technicien_profile = TechnicienMaintenance.objects.get(user=request.user)

            # Après
            if request.user.is_authenticated:
                try:
                    technicien_profile = TechnicienMaintenance.objects.get(user=request.user)
                except TechnicienMaintenance.DoesNotExist:
                    return Response(
                        {"error": "L'utilisateur connecté n'est pas un technicien."},
                        status=status.HTTP_403_FORBIDDEN
                    )
            else:
                # Mode test sans auth — prend le premier technicien disponible
                technicien_profile = TechnicienMaintenance.objects.first()
                if not technicien_profile:
                    return Response(
                        {"error": "Aucun technicien trouvé en base."},
                        status=status.HTTP_400_BAD_REQUEST
                    )
        except TechnicienMaintenance.DoesNotExist:
            return Response(
                {"error": "L'utilisateur connecté n'est pas un technicien."},
                status=status.HTTP_403_FORBIDDEN
            )

        # ── Mise à jour du rapport (Comprehensive) ───────────
        rapport.diagnostic                = diagnostic
        rapport.resultat                  = resultat
        rapport.statut                    = 'soumis'
        rapport.technicien                = technicien_profile
        
        # New comprehensive fields
        rapport.nature_panne              = serializer.validated_data.get('nature_panne', 'hardware')
        rapport.description_panne         = serializer.validated_data.get('description_panne', '')
        rapport.gravite                   = serializer.validated_data.get('gravite', 'moyenne')
        rapport.actions_realisees         = serializer.validated_data.get('actions_realisees', '')
        rapport.pieces_rechange           = serializer.validated_data.get('pieces_rechange', [])
        rapport.est_sous_garantie         = serializer.validated_data.get('est_sous_garantie', False)
        rapport.cout_intervention          = serializer.validated_data.get('cout_intervention', 0)
        rapport.duree_intervention         = serializer.validated_data.get('duree_intervention', 0)
        rapport.date_debut_intervention    = serializer.validated_data.get('date_debut_intervention')
        rapport.date_fin_intervention      = serializer.validated_data.get('date_fin_intervention')
        
        rapport.recommandation_technicien = serializer.validated_data.get('recommandation_technicien', '')
        rapport.statut_apres_reparation   = serializer.validated_data.get('statut_apres_reparation', None)
        rapport.save()

        photos_files = request.FILES.getlist('photos')
        for photo_file in photos_files:
            RetourPhoto.objects.create(retour=rapport.retour, image=photo_file)

        # ── Récupérer l'équipement (interne ou externe) ──────
        equipment = None
        try:
            # Tenter via location interne
            equipment = rapport.retour.location.locationinterne.equipment
        except Exception:
            # Fallback direct sur l'équipement lié au retour
            equipment = rapport.retour.equipment

        if equipment:
            if resultat == 'bon':
                equipment.statut = 'DISPONIBLE'
            elif resultat == 'reparer':
                equipment.statut = 'MAINTENANCE'
            else:
                equipment.statut = 'HORS SERVICE'
            equipment.save(update_fields=['statut'])

            # ── Alerte HORS SERVICE ──────────────────────────
            if resultat == 'hs':
                User = get_user_model()
                admins = User.objects.filter(role__name__in=['admin', 'responsable_it'])
                for dest in admins:
                    Notification.objects.create(
                        destinataire=dest,
                        titre="🚨 Équipement Hors Service",
                        message=f"L'équipement '{equipment.nom}' (ID: {equipment.id}) a été déclaré HORS SERVICE par le technicien lors du diagnostic.",
                        type_notif=NotifType.GENERAL
                    )

            # ── Alerte Score d'obsolescence (> 50 % valeur achat) ──
            from apps.catalog.models import Rapport as RapportModel
            from django.db.models import Sum
            valeur_achat = float(equipment.valeur_achat or 0)
            if valeur_achat > 0:
                total_cout = RapportModel.objects.filter(
                    retour__equipment=equipment
                ).aggregate(total=Sum('cout_intervention'))['total'] or 0
                pct = (float(total_cout) / valeur_achat) * 100
                if pct >= 50:
                    User = get_user_model()
                    it_managers = User.objects.filter(role__name='responsable_it')
                    for dest in it_managers:
                        Notification.objects.create(
                            destinataire=dest,
                            titre="⚠️ Alerte Obsolescence",
                            message=(
                                f"Zone Rouge — L'équipement '{equipment.nom}' a accumulé "
                                f"{round(pct, 1)}% de sa valeur d'achat ({valeur_achat} DT) "
                                f"en coûts de maintenance ({float(total_cout)} DT). "
                                f"Envisager un retrait ou reconditionnement."
                            ),
                            type_notif=NotifType.GENERAL
                        )

        return Response(
            {
                "message": "Diagnostic soumis avec succès.",
                "rapport_id": rapport.id,
                "statut_rapport": rapport.statut,
                "equipment_statut": equipment.statut if equipment else None,
            },
            status=status.HTTP_200_OK
        )


# ─────────────────────────────────────────────────────────────
# ENDPOINT 7 — Validation / Rejet d'un rapport par l'IT Manager
# PATCH /maintenance/rapports/<id>/valider/
# ─────────────────────────────────────────────────────────────
class RapportValidationView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def patch(self, request, rapport_id):
        try:
            rapport = Rapport.objects.select_related(
                'retour__equipment'
            ).get(id=rapport_id)
        except Rapport.DoesNotExist:
            return Response({'error': 'Rapport introuvable.'}, status=404)

        decision = request.data.get('decision')  # 'valide' ou 'rejete'
        if decision not in ('valide', 'rejete'):
            return Response({'error': "decision doit être 'valide' ou 'rejete'."}, status=400)

        rapport.statut = decision
        rapport.save(update_fields=['statut'])

        # Action décision : retirer ou reconditionner
        action = request.data.get('action')  # 'retrait' | 'recond' | None
        equipment = rapport.retour.equipment
        if action == 'retrait':
            equipment.statut = 'HORS SERVICE'
            equipment.save(update_fields=['statut'])
        elif action == 'recond':
            equipment.statut = 'MAINTENANCE'
            equipment.save(update_fields=['statut'])

        return Response({
            'message': f'Rapport #{rapport_id} marqué comme {decision}.',
            'statut': rapport.statut,
            'equipment_statut': equipment.statut,
        })


# ─────────────────────────────────────────────────────────────
# ENDPOINT 8 — Historique des rapports d'un équipement
# GET /maintenance/equipement/<eq_id>/rapports/
# ─────────────────────────────────────────────────────────────
class EquipementRapportsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, eq_id):
        from apps.catalog.models import Equipement
        try:
            eq = Equipement.objects.get(pk=eq_id)
        except Equipement.DoesNotExist:
            return Response({'error': 'Équipement introuvable.'}, status=404)

        rapports = Rapport.objects.filter(
            retour__equipment=eq
        ).order_by('-date_generation')
        serializer = RapportITListSerializer(rapports, many=True)
        return Response(serializer.data)


# ─────────────────────────────────────────────────────────────
# ENDPOINT 9 — Liste de TOUS les rapports soumis pour IT Manager
# GET /maintenance/rapports/all/
# ─────────────────────────────────────────────────────────────
class RapportITListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        statuts = request.query_params.getlist('statut') or ['soumis', 'brouillon', 'valide', 'rejete']
        rapports = Rapport.objects.filter(
            statut__in=statuts
        ).select_related(
            'retour__equipment', 'technicien__user'
        ).order_by('-date_generation')
        serializer = RapportITListSerializer(rapports, many=True)
        return Response(serializer.data)


# ─────────────────────────────────────────────────────────────
# POST /maintenance/rapports/creer/   { equipement_id: <int> }
# ─────────────────────────────────────────────────────────────
class RapportCreerView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request, equipement_id=None):
        equipement_id = equipement_id or request.data.get('equipement_id')
        if not equipement_id:
            return Response({'error': 'equipement_id est obligatoire.'}, status=400)

        try:
            equip = Equipement.objects.get(pk=equipement_id)
        except Equipement.DoesNotExist:
            return Response({'error': 'Équipement introuvable.'}, status=404)

        # ── 1. Chercher un retour existant pour cet équipement ─────────────────
        retour = RetourEquipement.objects.filter(
            equipment=equip
        ).order_by('-date_retour').first()

        if retour is None:
            from apps.location_interne.models import LocationInterne, Location
            loc_interne = LocationInterne.objects.filter(
                equipment=equip
            ).order_by('-date_debut').first()

            if loc_interne is not None:
                parent_loc = loc_interne.location_ptr
            else:
                # Équipement mis directement en maintenance, sans historique de location
                from django.utils import timezone
                parent_loc = Location.objects.create(
                    demandeur=request.user,
                    date_debut=timezone.now().date(),
                    date_fin=timezone.now().date(),
                    statut='active',
                    type_de_location='interne',
                )

            retour = RetourEquipement.objects.create(
                location=parent_loc,
                equipment=equip,
                etat='reparer',
                commentaire='Maintenance directe planifiée',
            )

        # ── 2. Créer ou récupérer le rapport brouillon ─────────────────────────
        existing = Rapport.objects.filter(retour=retour, statut='brouillon').first()
        if existing:
            return Response({
                'rapport_id': existing.id,
                'created': False,
                'message': 'Rapport brouillon existant récupéré.',
                'equipement': equip.nom,
            }, status=200)

        rapport = Rapport.objects.create(
            retour=retour,
            statut='brouillon',
            contenu='',
            diagnostic='',
        )

        return Response({
            'rapport_id': rapport.id,
            'created': True,
            'message': 'Rapport brouillon créé avec succès.',
            'equipement': equip.nom,
        }, status=201)

