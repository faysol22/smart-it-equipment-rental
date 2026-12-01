from datetime import datetime
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import NotFound, PermissionDenied

from .models import LocationInterne, ValidationRule
from apps.catalog.models import Equipement as Equipment
from .serializers import (
    LocationRequestCreateSerializer,
    LocationInterneDetailSerializer,
    LocationInterneListSerializer,
    EquipmentSerializer,
    EquipmentAvailabilitySerializer,
    DateConflictCheckSerializer,
    EmployeeScoreSerializer,
    ValidationRuleSerializer,
)
from .services import LocationInterneService



from apps.scoring.services import SystemeScoringService


from apps.scoring.serializers import ScoreUtilisateurSerializer
from apps.scoring.models import UserScore

# LocationRequestService is an alias for LocationInterneService

from .auto_validation import AutoValidationService


# Soumettre une demande

class LocationInterneListCreateView(APIView):
  

    permission_classes = [IsAuthenticated]

    def get(self, request):

        LocationInterne.activer_locations_dues()
        status_filter = request.query_params.get('status')
        requests = LocationInterneService.get_employee_requests(
            employee=request.user, status_filter=status_filter
        )
        serializer = LocationInterneListSerializer(requests, many=True)
        return Response({'count': requests.count(), 'results': serializer.data})

    def post(self, request):

        if SystemeScoringService.est_utilisateur_bloque(request.user):
            abus = SystemeScoringService.get_active_abus(request.user)
            return Response(
                {
                    'error': 'Votre compte est bloqué. Vous ne pouvez pas soumettre de demande de location.',
                    'detail': abus.raison if abus else '',
                    'abus_id': abus.id if abus else None,
                },
                status=status.HTTP_403_FORBIDDEN
            )

        serializer = LocationRequestCreateSerializer(

            data=request.data, context={'request': request}
        )
        if not serializer.is_valid():
            return Response({'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)

        location_request, error, validation_result = LocationInterneService.create_location_request(

            employee=request.user,
            equipment=serializer.validated_data['equipment'],
            start_date=serializer.validated_data['start_date'],
            end_date=serializer.validated_data['end_date'],
            justification=serializer.validated_data.get('justification', '')
        )

        if error:
            return Response({'error': error}, status=status.HTTP_409_CONFLICT)

        # Message selon le résultat de la validation auto
        if validation_result.is_auto_approved:
            message = "Demande approuvée automatiquement !"
        elif validation_result.is_blocked:
            message = "Demande bloquée — score insuffisant."
        else:
            message = "Demande soumise — en attente de validation manuelle."

        return Response(
            {
                'message': message,
                'validation': {
                    'decision': validation_result.decision,
                    'reason': validation_result.reason,
                    'score': validation_result.score,
                    'niveau': validation_result.niveau,
                },

                'data': LocationInterneDetailSerializer(location_request).data

            },
            status=status.HTTP_201_CREATED
        )


class LocationInterneDetailView(APIView):

    permission_classes = [IsAuthenticated]

    def get_object(self, pk, current_user):
        try:

            obj = LocationInterne.objects.select_related(
                'demandeur', 'equipment', 'processed_by'
            ).get(id=pk)
        except LocationInterne.DoesNotExist:
            raise NotFound("Demande introuvable.")

        if not current_user.is_staff and obj.demandeur != current_user:

            raise PermissionDenied("Accès non autorisé.")

        return obj

    def get(self, request, pk):
        location_request = self.get_object(pk, request.user)
        return Response(LocationInterneDetailSerializer(location_request).data)



# Annuler une demande

class CancelLocationInterneView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            location_request = LocationInterne.objects.get(id=pk, demandeur=request.user)
        except LocationInterne.DoesNotExist:
            raise NotFound("Demande introuvable.")

        if location_request.statut not in ('pending', 'approved', 'auto_approved'):
            status_label = location_request.get_statut_display()

            return Response(
                {'error': f"Impossible d'annuler une demande '{status_label}'."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if location_request.cancel():
            return Response({'message': "Demande annulée avec succès."})

        return Response({'error': "Annulation impossible."}, status=status.HTTP_400_BAD_REQUEST)


# Vérification conflits en temps réel

class CheckAvailabilityView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = DateConflictCheckSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)

        result = LocationInterneService.check_date_conflicts(
            equipment_id=serializer.validated_data['equipment_id'],
            date_debut=serializer.validated_data['start_date'],
            date_fin=serializer.validated_data['end_date'],

            exclude_request_id=serializer.validated_data.get('exclude_request_id')
        )
        return Response(result)


class AvailableEquipmentsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        start_date_str = request.query_params.get('start_date')
        end_date_str = request.query_params.get('end_date')

        if not start_date_str or not end_date_str:
            equipments = Equipment.objects.filter(statut='DISPONIBLE').order_by('nom')
            return Response({
                'results': EquipmentSerializer(equipments, many=True).data,
                'count': equipments.count()
            })

        try:
            start_date = datetime.strptime(start_date_str, '%Y-%m-%d').date()
            end_date = datetime.strptime(end_date_str, '%Y-%m-%d').date()
        except ValueError:
            return Response(
                {'error': "Format invalide. Utilisez YYYY-MM-DD."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if end_date <= start_date:
            return Response(
                {'error': "La date de fin doit être après la date de début."},
                status=status.HTTP_400_BAD_REQUEST
            )

        equipments = LocationInterneService.get_available_equipments(start_date, end_date)

        serializer = EquipmentAvailabilitySerializer(
            equipments, many=True,
            context={'start_date': start_date, 'end_date': end_date}
        )
        return Response({
            'count': equipments.count(),
            'period': {'start_date': start_date_str, 'end_date': end_date_str},
            'results': serializer.data
        })




class DeclareReturnView(APIView):
    """
    L'employé confirme le retour de son matériel (SCRUM-32).
    POST /api/locationinterne/requests/<id>/return/
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            location_request = LocationInterne.objects.get(id=pk)
        except LocationInterne.DoesNotExist:
            raise NotFound("Demande introuvable.")

        # Seul le propriétaire peut déclarer le retour
        if location_request.employee != request.user:
            raise PermissionDenied("Vous n'êtes pas le propriétaire de cette location.")

        success, message = LocationInterneService.declare_return(location_request)
        if not success:
            return Response({'error': message}, status=status.HTTP_400_BAD_REQUEST)

        return Response({
            'message': message,
            'data': LocationInterneDetailSerializer(location_request).data
        })



class MyScoreView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        score = AutoValidationService.get_employee_score(request.user)

        # On définit les privilèges par niveau (1=débutant, 4=expert)
        privileges_map = {
            4: {'label': 'excellent', 'validation': 'Automatique systématique', 'duree_max': 45},
            3: {'label': 'bon', 'validation': 'Automatique standard', 'duree_max': 30},
            2: {'label': 'moyen', 'validation': 'Manuelle systématique', 'duree_max': 21},
            1: {'label': 'faible', 'validation': 'Bloqué', 'duree_max': 0},
        }
        config = privileges_map.get(score.niveau, privileges_map[1])
        return Response({
            'score':  EmployeeScoreSerializer(score).data,
            'privileges': config,

        })


# Règles de validation (IT only)

class ValidationRuleListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def _is_it(self, user):
        return user.is_staff

    def get(self, request):
        rules = ValidationRule.objects.filter(is_active=True).order_by('departement')
        return Response({
            'count': rules.count(),
            'results': ValidationRuleSerializer(rules, many=True).data
        })

    def post(self, request):
        if not self._is_it(request.user):
            return Response({'error': "Accès réservé au responsable IT."}, status=status.HTTP_403_FORBIDDEN)

        serializer = ValidationRuleSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)

        rule = serializer.save()
        return Response(
            {'message': "Règle créée.", 'data': ValidationRuleSerializer(rule).data},
            status=status.HTTP_201_CREATED
        )


class ValidationRuleDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def _is_it(self, user):
        return user.is_staff

    def put(self, request, pk):
        if not self._is_it(request.user):
            return Response({'error': "Accès réservé au responsable IT."}, status=status.HTTP_403_FORBIDDEN)

        try:
            rule = ValidationRule.objects.get(id=pk)
        except ValidationRule.DoesNotExist:
            raise NotFound("Règle introuvable.")

        serializer = ValidationRuleSerializer(rule, data=request.data, partial=True)
        if not serializer.is_valid():
            return Response({'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)

        rule = serializer.save()
        return Response({'message': "Règle mise à jour.", 'data': ValidationRuleSerializer(rule).data})

    def delete(self, request, pk):
        if not self._is_it(request.user):
            return Response({'error': "Accès réservé au responsable IT."}, status=status.HTTP_403_FORBIDDEN)

        try:
            rule = ValidationRule.objects.get(id=pk)
        except ValidationRule.DoesNotExist:
            raise NotFound("Règle introuvable.")

        rule.is_active = False
        rule.save()
        return Response({'message': "Règle désactivée."})

