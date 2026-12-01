# apps/scoring/views.py
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import status
from django.utils import timezone
from django.shortcuts import get_object_or_404

from .models import UserScore, AbusUtilisateur, Badge, BadgeUtilisateur

from .serializers import ScoreUtilisateurSerializer, AbusUtilisateurSerializer, BadgeSerializer
from .services import SystemeScoringService

def is_it_manager(user):
    """Vérifie si l'utilisateur est un responsable IT."""
    if user.is_staff:
        return True
    if hasattr(user, 'role') and user.role and user.role.name in ['responsable_it', 'IT_MANAGER', 'it_manager', 'IT_Manager']:
        return True
    try:
        return hasattr(user, 'responsable_it_profile') and user.responsable_it_profile is not None
    except Exception:
        return False

class MonScoreView(APIView):
    """
    Consulter son propre score, historique et badges (UC-5.1 & UC-5.3)
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):

        # ✅ Synchronisation instantanée des badges (attribution et retrait)
        SystemeScoringService.attribuer_badges_automatiques(request.user)
        

        score, _ = UserScore.objects.get_or_create(utilisateur=request.user)
        serializer = ScoreUtilisateurSerializer(score)
        data = serializer.data
        
        # Déterminer les privilèges (UC-5.4)
        privileges = {
            'label': 'Standard',
            'validation': 'Manuelle',
            'duree_max': 15
        }
        
        # Check profil
        if hasattr(request.user, 'profile_employe'):
            prof = request.user.profile_employe
            if prof.type_employe == 'permanent':
                privileges = {'label': 'Premium Employé', 'validation': 'Automatique', 'duree_max': 30}
            else:
                privileges = {'label': 'Temporaire', 'validation': 'Manuelle', 'duree_max': 7}
        elif hasattr(request.user, 'profile_client'):
            if score.score_total > 50:
                privileges = {'label': 'Client Fiable', 'validation': 'Manuelle', 'duree_max': 15}
            else:
                privileges = {'label': 'Client Nouveau', 'validation': 'Manuelle', 'duree_max': 7}

        # Conseils personnalisés basés sur les points faibles (UC-5.1)
        conseils = []
        if score.points_delais < 30:
            conseils.append("Retournez vos équipements à temps (+2) ou en avance (+3) pour gagner des points de délais.")
        if score.points_etat < 20:
            conseils.append("Prenez soin du matériel pour éviter les pénalités de dégradation (-20).")
        
        # Check Abus Actif
        abus_actif = SystemeScoringService.get_active_abus(request.user)
        abus_data = None
        if abus_actif:
            abus_data = {
                'id': abus_actif.id,
                'type': abus_actif.type_abus,
                'type_display': abus_actif.get_type_abus_display(),
                'raison': abus_actif.raison,
                'a_conteste': bool(abus_actif.commentaire_contestation)
            }


        # Badges (UC-5.2)
        tous_les_badges = Badge.objects.all()
        badges_obtenus_ids = BadgeUtilisateur.objects.filter(utilisateur=request.user).values_list('badge_id', flat=True)
        
        badges_data = []
        for b in tous_les_badges:
            badges_data.append({
                'id': b.id,
                'nom': b.get_nom_display(),
                'type': b.nom,
                'icone': b.icone,
                'description': b.description,
                'conditions': b.conditions,
                'est_obtenu': b.id in badges_obtenus_ids,
                'date_obtention': BadgeUtilisateur.objects.filter(utilisateur=request.user, badge=b).first().date_obtention if b.id in badges_obtenus_ids else None
            })

        return Response({
            'score': data,
            'historique': data.get('historique', []),
            'badges': badges_data,

            'conseils': conseils,
            'statut_abus': bool(abus_actif),
            'abus_actif': abus_data,
            'privileges': privileges
        })

class ListeBadgesDisponiblesView(APIView):
    """Liste tous les badges existants pour information."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        badges = Badge.objects.all()
        return Response(BadgeSerializer(badges, many=True).data)


class ResponsableAbusGestionView(APIView):

    """
    Gestion des comportements abusifs par le responsable IT (UC-5.5)
    """
    permission_classes = [IsAuthenticated] # Devrait être IsStaff ou personnalisé

    def get(self, request):
        if not is_it_manager(request.user):
            return Response({"error": "Accès réservé au responsable IT."}, status=status.HTTP_403_FORBIDDEN)

        
        abus = AbusUtilisateur.objects.all().order_by('-date_debut')
        return Response(AbusUtilisateurSerializer(abus, many=True).data)

    def post(self, request):
        """Créer manuellement un avertissement ou un blocage."""
        if not is_it_manager(request.user):
            return Response({"error": "Accès réservé au responsable IT."}, status=status.HTTP_403_FORBIDDEN)

            
        serializer = AbusUtilisateurSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class ContestationAbusView(APIView):
    """
    Permet à un utilisateur de contester son blocage (UC-5.5)
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, abus_id):
        abus = get_object_or_404(AbusUtilisateur, id=abus_id, utilisateur=request.user)
        message = request.data.get('message', '')
        
        if not message:
            return Response({"error": "Le message de contestation ne peut pas être vide."}, status=status.HTTP_400_BAD_REQUEST)

        abus.commentaire_contestation = message
        abus.save()
        
        # ✅ Notification au Responsable IT
        from .services import SystemeScoringService
        SystemeScoringService.notifier_contestation(abus)
        
        return Response({
            "message": "Votre contestation a été enregistrée. Elle sera révisée par un responsable IT.",
            "date": timezone.now()
        })
class LeverRestrictionView(APIView):
    """

    ✅ NOUVEAU — Permet à le responsable de lever une restriction (est_actif = False)

    POST /scoring/admin/abus/<abus_id>/lever/
    """
    permission_classes = [IsAuthenticated]
 
    def post(self, request, abus_id):
        if not is_it_manager(request.user):
            return Response({"error": "Accès réservé au responsable IT."}, status=status.HTTP_403_FORBIDDEN)

 
        abus = get_object_or_404(AbusUtilisateur, id=abus_id)
 
        if not abus.est_actif:
            return Response(
                {"error": "Cette restriction est déjà levée."},
                status=status.HTTP_400_BAD_REQUEST
            )
 
        abus.est_actif = False
        abus.date_fin = timezone.now()
        abus.save()
 
        # ✅ Notification à l'utilisateur
        from apps.notifications.models import Notification, NotifType, NotifChannel, NotifStatus
        Notification.objects.create(
            destinataire=abus.utilisateur,
            type_notif=NotifType.GENERAL,
            canal=NotifChannel.IN_APP,
            statut=NotifStatus.SENT,
            sent_at=timezone.now(),
            titre="✅ Blocage levé",
            message=f"Votre blocage ({abus.get_type_abus_display()}) a été levé par le responsable IT. Vous pouvez à nouveau effectuer des réservations."
        )

        # ✅ Recalcul du score de l'utilisateur après levée
        # ✅ Correct — appel via le service existant
        #SystemeScoringService.mettre_a_jour_apres_retour(abus.utilisateur, type_retour='a_temps')           
 
        return Response({
            "message": f"Restriction levée pour {abus.utilisateur.email}.",
            "abus_id": abus.id,
            "date_fin": abus.date_fin,
        })
class IgnorerContestationView(APIView):
    """
    ✅ NOUVEAU — Permet à l'admin d'ignorer une contestation (efface le commentaire)
    POST /scoring/admin/abus/<abus_id>/ignorer/
    """
    permission_classes = [IsAuthenticated]
 
    def post(self, request, abus_id):
        if not is_it_manager(request.user):
            return Response({"error": "Accès réservé au responsable IT."}, status=status.HTTP_403_FORBIDDEN)
 
        abus = get_object_or_404(AbusUtilisateur, id=abus_id)
 
        if not abus.commentaire_contestation:
            return Response(
                {"error": "Aucune contestation à ignorer."},
                status=status.HTTP_400_BAD_REQUEST
            )
 
        abus.commentaire_contestation = None
        abus.save()
 
        return Response({
            "message": "Contestation ignorée.",
            "abus_id": abus.id,
        })
 