import os
import logging

from django.shortcuts import get_object_or_404, render

# Create your views here.
import qrcode
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from .models import Categorie, Equipement, EquipementPhoto
from .serializers import CategorieSerializer, EquipementSerializer
import uuid
from io import BytesIO
from django.contrib.auth import get_user_model
from apps.notifications.models import Notification, NotifType

from rest_framework import generics
from rest_framework.permissions import IsAuthenticated
from rest_framework.pagination import PageNumberPagination
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter
from rest_framework.response import Response


class CatalogPagination(PageNumberPagination):
    """Pagination flexible pour le catalogue — le frontend contrôle page_size."""
    page_size = 20                     # valeur par défaut
    page_size_query_param = 'page_size'  # ?page_size=500 accepté
    max_page_size = 500                # plafond de sécurité


# ── LISTER tous les équipements ──
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def equipement_list(request):
    equipements = Equipement.objects.all()
     # Filtrage par nom
    nom = request.query_params.get('nom')
    if nom:
        equipements = equipements.filter(nom__icontains=nom)

    # Filtrage par statut (type)
    statut = request.query_params.get('statut')
    if statut:
        equipements = equipements.filter(statut=statut)
    #Filtrage par visibilitee
    visibilite=request.query_params.get('visibilite')
    if visibilite:
        equipements=equipements.filter(visibilite=visibilite)
    # Filtrage par prix min et max
    prix_min = request.query_params.get('prix_min')
    prix_max = request.query_params.get('prix_max')
    if prix_min:
        equipements = equipements.filter(prix__gte=prix_min)
    if prix_max:
        equipements = equipements.filter(prix__lte=prix_max)
    serializer = EquipementSerializer(equipements, many=True)
    return Response(serializer.data)

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def CategorieCreateView(request):
    if request.method == 'GET':
        categories = Categorie.objects.all()
        serializer = CategorieSerializer(categories, many=True)
        return Response(serializer.data)

    if request.method == 'POST':
        serializer = CategorieSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

@api_view(['PUT'])
@permission_classes([IsAuthenticated])
def categorie_update(request, pk):
    try:
        categorie = Categorie.objects.get(pk=pk)
    except Categorie.DoesNotExist:
        return Response({'error': 'Catégorie introuvable'}, status=404)

    serializer = CategorieSerializer(categorie, data=request.data)
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def categorie_delete(request, pk):
    try:
        categorie = Categorie.objects.get(pk=pk)
    except Categorie.DoesNotExist:
        return Response(
            {'error': 'Catégorie introuvable'},
            status=status.HTTP_404_NOT_FOUND
        )

    if categorie.equipements.exists():
        return Response(
            {'error': 'Impossible de supprimer : catégorie utilisée par des équipements'},
            status=status.HTTP_400_BAD_REQUEST
        )

    categorie.delete()
    return Response(
        {'message': 'Catégorie supprimée avec succès'},
        status=status.HTTP_204_NO_CONTENT
    )

# ── CRÉER un nouvel équipement (photos incluses) ──
from django.core.files.base import ContentFile

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def equipement_create(request):
    serializer = EquipementSerializer(data=request.data)

    if serializer.is_valid():
        equipement = serializer.save()

        images = request.FILES.getlist('photos')
        for image in images:
            EquipementPhoto.objects.create(equipement=equipement, image=image)

        url = f"http://localhost:5173/equipement/{equipement.qr_uuid}"
        qr = qrcode.make(url)
        buffer = BytesIO()
        qr.save(buffer, format='PNG')
        filename = f"qr_{equipement.qr_uuid}.png"
        equipement.qrCode.save(filename, ContentFile(buffer.getvalue()), save=True)

        return Response(
            EquipementSerializer(equipement, context={'request': request}).data,
            status=status.HTTP_201_CREATED
        )

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([])  # Public — le QR doit fonctionner sans authentification
def equipement_by_qr(request, qr_uuid):
    equipement = get_object_or_404(Equipement, qr_uuid=qr_uuid)
    return Response(EquipementSerializer(equipement, context={'request': request}).data)


# ── Régénérer tous les QR codes (admin/IT uniquement) ────────────────────────
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def regenerate_all_qr_codes(request):
    """
    POST /api/catalogue/equipements/regenerate-qr/
    Regenerates QR code images for ALL equipment with the correct
    frontend URL: http://localhost:5173/equipement/<qr_uuid>
    """
    user = request.user
    role = getattr(getattr(user, 'role', None), 'name', None)
    if role not in ('admin', 'responsable_it'):
        return Response({'error': 'Accès refusé.'}, status=status.HTTP_403_FORBIDDEN)

    regenerated = []
    errors = []

    for equipement in Equipement.objects.all():
        try:
            url = f"http://localhost:5173/equipement/{equipement.qr_uuid}"
            qr = qrcode.make(url)
            buffer = BytesIO()
            qr.save(buffer, format='PNG')
            filename = f"qr_{equipement.qr_uuid}.png"
            equipement.qrCode.save(filename, ContentFile(buffer.getvalue()), save=True)
            regenerated.append(equipement.id)
        except Exception as e:
            errors.append({'id': equipement.id, 'error': str(e)})

    return Response({
        'message': f'{len(regenerated)} QR codes régénérés avec succès.',
        'regenerated_ids': regenerated,
        'errors': errors,
    })


# ── DÉTAIL d'un équipement ──
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def equipement_detail_get(request, pk):
    try:
        equip = Equipement.objects.get(pk=pk)
    except Equipement.DoesNotExist:
        return Response({'error': 'Équipement non trouvé'}, status=status.HTTP_404_NOT_FOUND)

    serializer = EquipementSerializer(equip, context={'request': request})
    return Response(serializer.data)


# ── MISE À JOUR COMPLÈTE (PUT) ──
@api_view(['PUT'])
@permission_classes([IsAuthenticated])
def equipement_update_put(request, pk):
    try:
        equip = Equipement.objects.get(pk=pk)
    except Equipement.DoesNotExist:
        return Response({'error': 'Équipement non trouvé'}, status=404)

    serializer = EquipementSerializer(equip, data=request.data)
    if serializer.is_valid():
        serializer.validated_data['qrCode'] = equip.qrCode
        equipement = serializer.save()

        photos = request.FILES.getlist('photos')
        if photos:
            anciennes_photos = EquipementPhoto.objects.filter(equipement=equipement)
            for ancienne in anciennes_photos:
                if ancienne.image:
                    if os.path.exists(ancienne.image.path):
                        os.remove(ancienne.image.path)
            anciennes_photos.delete()

            for photo in photos:
                EquipementPhoto.objects.create(equipement=equipement, image=photo)

        updated_serializer = EquipementSerializer(equipement)
        return Response(updated_serializer.data)

    return Response(serializer.errors, status=400)


# ── SUPPRIMER un équipement ──
@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def equipement_delete(request, pk):
    try:
        equip = Equipement.objects.get(pk=pk)
    except Equipement.DoesNotExist:
        return Response({'error': 'Équipement non trouvé'}, status=status.HTTP_404_NOT_FOUND)

    equip.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@permission_classes([IsAuthenticated])
class Affiche_catalogue_equipements(generics.ListAPIView):
    serializer_class = EquipementSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = CatalogPagination  # ← pagination flexible

    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['categorie', 'marque', 'statut', 'visibilite']
    search_fields = ['nom', 'description', 'marque', 'modele', 'categorie__nom', 'ficheTechnique']
    ordering_fields = ['prix', 'dateAchat', 'compteurUtilisation']
    ordering = ['prix']

    def get_queryset(self):
        user = self.request.user
        queryset = Equipement.objects.all()

        if not user.is_authenticated:
            queryset = queryset.filter(visibilite__in=['CLIENT', 'BOTH']).exclude(statut__in=['MAINTENANCE', 'HORS SERVICE'])
        else:
            role_name = getattr(user.role, 'name', None) if hasattr(user, 'role') else None
            if role_name == "employee":
                queryset = queryset.filter(visibilite__in=['EMPLOYEE', 'BOTH']).exclude(statut__in=['MAINTENANCE', 'HORS SERVICE'])
            elif role_name == "client":
                queryset = queryset.filter(visibilite__in=['CLIENT', 'BOTH']).exclude(statut__in=['MAINTENANCE', 'HORS SERVICE'])

        # ── Recherche explicite ──────────────────────────────────────
        search = self.request.query_params.get('search')
        if search:
            from django.db.models import Q
            queryset = queryset.filter(
                Q(nom__icontains=search) |
                Q(description__icontains=search) |
                Q(marque__icontains=search) |
                Q(modele__icontains=search) |
                Q(categorie__nom__icontains=search)
            )

        # ── Filtre prix côté serveur ──────────────────────────────────
        prix_min = self.request.query_params.get('prix_min')
        prix_max = self.request.query_params.get('prix_max')
        if prix_min:
            queryset = queryset.filter(prix__gte=prix_min)
        if prix_max:
            queryset = queryset.filter(prix__lte=prix_max)

        return queryset


# ── Système de Recommandation (UC-2.4) ─────────────────────────────────────────

from rest_framework.views import APIView
from django.views.decorators.cache import never_cache
from django.utils.decorators import method_decorator
from .models import UserInteraction
from .serializers import RecommendationsResponseSerializer

logger = logging.getLogger(__name__)
_recommendation_service = None  # lazy — instantiated on first request

COLD_START_THRESHOLD = 3


def _get_recommendation_service():
    global _recommendation_service
    if _recommendation_service is None:
        try:
            from .services.recommendation_service import SemanticRecommendationService
            _recommendation_service = SemanticRecommendationService()
        except Exception as exc:
            logger.warning(f"[UC-2.4] RecommendationService unavailable: {exc}")
    return _recommendation_service

@method_decorator(never_cache, name="dispatch")
@permission_classes([IsAuthenticated])
class RecommendationsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        interaction_count = UserInteraction.objects.filter(user=user).count()
        user_has_history  = interaction_count >= COLD_START_THRESHOLD

        try:
            svc = _get_recommendation_service()
            if svc is None:
                return Response({"error": "Service de recommandation indisponible."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
            
            # Note: CacheRecommandation is currently not implemented in models
            was_cached = False 
            items = svc.recommend(user.id, top_n=8)
            # Flatten results for the serializer
            formatted_items = []
            for r in items:
                equip = r['item']
                formatted_items.append({
                    "equipment_id":   equip.id,
                    "name":           equip.nom,
                    "category":       equip.categorie.nom if equip.categorie else "Inconnu",
                    "brand":          equip.marque,
                    "price_per_day":  float(equip.prix),
                    "main_image_url": equip.photos.first().image.url if equip.photos.exists() and equip.photos.first().image else "",
                    "score":          r['score'],
                    "explanation":    f"Basé sur vos intérêts sémantiques ({round(r['score']*100)}% match)",
                    "source":         "semantic_engine"
                })

            serializer = RecommendationsResponseSerializer({
                "recommendations":  formatted_items,
                "count":            len(formatted_items),
                "source":           "cache" if was_cached else "computed",
                "user_has_history": user_has_history,
            }, context={'request': request})
            return Response(serializer.data)

        except Exception as exc:
            logger.exception(f"[UC-2.4] Erreur recommandations user={user.id}: {exc}")
            return Response(
                {"error": "Impossible de charger les recommandations."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class TrackInteractionView(APIView):
    permission_classes = [IsAuthenticated]
    STRONG_INTERACTIONS = {"reservation", "rental"}

    def post(self, request):
        equipment_id     = request.data.get("equipment_id")
        interaction_type = request.data.get("interaction_type")

        if not equipment_id or not interaction_type:
            return Response(
                {"error": "equipment_id et interaction_type sont requis."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        valid_types = [choice[0] for choice in UserInteraction.INTERACTION_CHOICES]
        if interaction_type not in valid_types:
            return Response(
                {"error": f"Type invalide. Valeurs acceptées : {valid_types}"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            equipment = Equipement.objects.get(id=equipment_id)
        except Equipement.DoesNotExist:
            return Response({"error": "Équipement introuvable."}, status=404)

        UserInteraction.objects.create(
            user             = request.user,
            equipment        = equipment,
            interaction_type = interaction_type,
        )

        if interaction_type in self.STRONG_INTERACTIONS:
            svc = _get_recommendation_service()
            if svc:
                svc.invalidate_cache(request.user)

        return Response({"status": "ok"}, status=status.HTTP_201_CREATED)


# ── Planifier une maintenance préventive (IT Manager only) ────────────────────

from datetime import date as date_type
from .models import MaintenancePeriod

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def planifier_maintenance(request, pk):
    """
    POST /api/catalogue/equipements/<pk>/planifier-maintenance/
    Crée une période de maintenance préventive sur un équipement DISPONIBLE.
    Réservé au Responsable IT et à l'Administrateur.
    Body: { date_debut, date_fin, motif }
    """
    user = request.user
    role = user.get_user_type()
    if role not in ('responsable_it', 'admin'):
        return Response(
            {'error': 'Accès refusé — réservé au Responsable IT.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    equip = get_object_or_404(Equipement, pk=pk)

    if equip.statut != 'DISPONIBLE':
        return Response(
            {'error': f"L'équipement n'est pas disponible (statut actuel : {equip.statut})."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    date_debut_str = request.data.get('date_debut')
    date_fin_str   = request.data.get('date_fin')
    motif          = request.data.get('motif', '').strip()

    if not date_debut_str or not date_fin_str:
        return Response(
            {'error': 'Les champs date_debut et date_fin sont obligatoires.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        date_debut = date_type.fromisoformat(date_debut_str)
        date_fin   = date_type.fromisoformat(date_fin_str)
    except ValueError:
        return Response(
            {'error': 'Format de date invalide. Utilisez YYYY-MM-DD.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if date_fin < date_debut:
        return Response(
            {'error': 'La date de fin doit être postérieure à la date de début.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if date_debut < date_type.today():
        return Response(
            {'error': 'La date de début ne peut pas être dans le passé.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    period = MaintenancePeriod.objects.create(
        equipement = equip,
        date_debut = date_debut,
        date_fin   = date_fin,
        motif      = motif or 'Maintenance préventive planifiée',
        created_by = user,
    )

    equip.statut = 'MAINTENANCE'
    equip.save()

    # ── Notification aux Techniciens ─────────────────────────
    User = get_user_model()
    techniciens = User.objects.filter(role__name='technicien')
    for tech in techniciens:
        Notification.objects.create(
            destinataire=tech,
            titre="🔧 Nouvelle maintenance planifiée",
            message=(
                f"Le Responsable IT ({user.get_full_name() or user.email}) a planifié une intervention. "
                f"Équipement : {equip.nom} (ID: {equip.id}). "
                f"Dates : {date_debut} au {date_fin}. Motif : {motif or 'Vérification préventive'}"
            ),
            type_notif=NotifType.TECH_MAINTENANCE,
            nom_equipement=equip.nom
        )

    return Response({

        'message':    f"Maintenance planifiée du {date_debut} au {date_fin} pour « {equip.nom} ».",
        'id':         period.pk,
        'equipement': equip.nom,
        'date_debut': date_debut.isoformat(),
        'date_fin':   date_fin.isoformat(),
        'motif':      period.motif,
    }, status=status.HTTP_201_CREATED)


# ── Statistiques globales du parc (lifecycle stats) ───────────────────────────
from datetime import date as _date
from django.db.models import Sum, Count, Q as _Q

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def lifecycle_stats(request):
    """
    GET /api/catalogue/lifecycle-stats/
    Returns fleet-wide KPIs:
      - total, inService, maintenance, outOfService, reconditioning
      - totalCycles   : sum of all rental sessions (internal + external)
      - totalDays     : sum of all rental days (internal + external)
      - avgHealthScore: fleet-average health/wear score (0-100)
    """
    from apps.location_interne.models import LocationInterne
    from apps.location_externe.models import LocationExterneEquipement

    today = _date.today()

    # ── Phase counts ──────────────────────────────────────────────────────────
    all_equipements = Equipement.objects.all()
    total      = all_equipements.count()
    in_service = all_equipements.filter(
        statut__in=['DISPONIBLE', 'RESERVE', 'EN LOCATION']
    ).count()
    maintenance   = all_equipements.filter(statut='MAINTENANCE').count()
    out_of_service = all_equipements.filter(statut='HORS SERVICE').count()

    # ── Rental cycles (count of completed + active sessions) ─────────────────
    cycle_statuses = [
        'active', 'ACTIVE', 'pending_return', 'auto_approved', 'approved',
        'VALIDEE', 'PAYEE', 'returned', 'terminated', 'TERMINEE',
    ]
    internal_cycles = LocationInterne.objects.filter(
        statut__in=cycle_statuses
    ).count()

    external_cycles = LocationExterneEquipement.objects.filter(
        location__statut__in=cycle_statuses
    ).values('location').distinct().count()

    total_cycles = internal_cycles + external_cycles

    # ── Rental days ───────────────────────────────────────────────────────────
    active_statuses    = ['active', 'ACTIVE', 'approved', 'auto_approved', 'VALIDEE', 'pending_return']
    completed_statuses = ['PAYEE', 'returned', 'terminated', 'TERMINEE']

    total_days = 0

    for loc in LocationInterne.objects.filter(statut__in=active_statuses + completed_statuses):
        if not loc.date_debut:
            continue
        if loc.statut in active_statuses:
            total_days += max(0, (today - loc.date_debut).days)
        elif loc.date_fin:
            total_days += max(0, (loc.date_fin - loc.date_debut).days)

    for rel in LocationExterneEquipement.objects.filter(
        location__statut__in=active_statuses + completed_statuses
    ).select_related('location'):
        loc = rel.location
        if not loc.date_debut:
            continue
        if loc.statut in active_statuses:
            total_days += max(0, (today - loc.date_debut).days)
        elif loc.date_fin:
            total_days += max(0, (loc.date_fin - loc.date_debut).days)

    # ── Average health score ──────────────────────────────────────────────────
    from .serializers import EquipementSerializer
    if total > 0:
        ser = EquipementSerializer(
            all_equipements,
            many=True,
            context={'request': request}
        )
        scores = [
            item['health_score']['score']
            for item in ser.data
            if item.get('health_score') and item['health_score'].get('score') is not None
        ]
        avg_health_score = round(sum(scores) / len(scores)) if scores else 0
    else:
        avg_health_score = 0

    return Response({
        'total':           total,
        'inService':       in_service,
        'maintenance':     maintenance,
        'outOfService':    out_of_service,
        'totalCycles':     total_cycles,
        'totalDays':       total_days,
        'avgHealthScore':  avg_health_score,
    })


# ─────────────────────────────────────────────────────────────────────────────
#  Score de Santé — API dédiée
# ─────────────────────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def equipment_health_score(request, pk):
    """
    GET /catalogue/equipements/<pk>/health-score/
    Retourne le score de santé complet d'un équipement (calcul en temps réel).
    """
    equipement = get_object_or_404(Equipement, pk=pk)
    from .serializers import EquipementSerializer
    serializer = EquipementSerializer(equipement, context={'request': request})
    hs = serializer.data.get('health_score', {})
    return Response({
        'equipement_id':   equipement.id,
        'equipement_nom':  equipement.nom,
        'health_score':    hs,
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def equipment_health_score_all(request):
    """
    GET /catalogue/health-scores/
    Retourne le score de santé de tous les équipements, trié par score décroissant.
    Supporte les filtres : ?badge=rouge|orange|vert  &  ?urgence=haute|moyenne|basse
    """
    from .serializers import EquipementSerializer

    equipements = Equipement.objects.all().order_by('id')
    serializer  = EquipementSerializer(equipements, many=True, context={'request': request})

    results = []
    for item in serializer.data:
        hs = item.get('health_score')
        if hs:
            results.append({
                'id':          item['id'],
                'nom':         item['nom'],
                'marque':      item.get('marque'),
                'modele':      item.get('modele'),
                'statut':      item.get('statut'),
                'health_score': hs,
            })

    # Filtres optionnels
    badge   = request.query_params.get('badge')
    urgence = request.query_params.get('urgence')
    if badge:
        results = [r for r in results if r['health_score'].get('badge') == badge]
    if urgence:
        results = [r for r in results if r['health_score'].get('urgence') == urgence]

    # Trier par score décroissant (les plus usés en premier)
    results.sort(key=lambda r: r['health_score'].get('score', 0), reverse=True)

    # Résumé statistique
    all_scores = [r['health_score']['score'] for r in results]
    summary = {
        'total':        len(results),
        'avg_score':    round(sum(all_scores) / len(all_scores), 1) if all_scores else 0,
        'critiques':    sum(1 for r in results if r['health_score']['badge'] == 'rouge'),
        'attention':    sum(1 for r in results if r['health_score']['badge'] == 'orange'),
        'excellents':   sum(1 for r in results if r['health_score']['badge'] == 'vert'),
        'urgence_haute': sum(1 for r in results if r['health_score'].get('urgence') == 'haute'),
    }

    return Response({
        'summary':    summary,
        'equipements': results,
    })

