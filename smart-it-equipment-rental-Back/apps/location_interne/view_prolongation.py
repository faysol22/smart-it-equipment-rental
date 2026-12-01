"""

Endpoints :
  POST /api/location/requests/<id>/prolonger/   → Demander prolongation
  POST /api/location/check-prolongation/        → Vérifier dispo période étendue
"""

from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import NotFound


from .models import LocationInterne

from .serializers_prolongation import ProlongationSerializer, ProlongationDetailSerializer
from .service_prolongation import ProlongationService


class ProlongationRequestView(APIView):
    """
    POST /api/location/requests/<id>/prolonger/

    Demander une prolongation de location 


    """
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        # Récupérer la demande
        try:

            location_request = LocationInterne.objects.select_related(
                'demandeur', 'equipment'
            ).get(id=pk, demandeur=request.user)
        except LocationInterne.DoesNotExist:

            raise NotFound("Demande introuvable.")

        # Valider les données
        serializer = ProlongationSerializer(
            data=request.data,
            context={'location_request': location_request}
        )
        if not serializer.is_valid():
            return Response(
                {'errors': serializer.errors},
                status=status.HTTP_400_BAD_REQUEST
            )

        new_end_date = serializer.validated_data['new_end_date']

        # Traiter la prolongation
        result = ProlongationService.request_prolongation(location_request, new_end_date)

        if not result['success']:
            return Response(
                {
                    'error': result['error'],
                    'conflicts': result.get('conflicts', [])
                },
                status=status.HTTP_409_CONFLICT
            )

        # Recharger la demande mise à jour
        location_request.refresh_from_db()

        return Response({
            'message': result['message'],
            'old_end_date': result['old_end_date'],
            'new_end_date': result['new_end_date'],
            'validation_decision': result['validation_decision'],
            'reason': result['reason'],
            'data': ProlongationDetailSerializer(location_request).data
        }, status=status.HTTP_200_OK)


class CheckProlongationAvailabilityView(APIView):
    """
    POST /api/location/check-prolongation/
    Vérifier si la période étendue est disponible avant de soumettre

    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        request_id = request.data.get('request_id')
        new_end_date_str = request.data.get('new_end_date')

        if not request_id or not new_end_date_str:
            return Response(
                {'error': "request_id et new_end_date sont obligatoires."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            location_request = LocationInterne.objects.get(
                id=request_id, demandeur=request.user
            )
        except LocationInterne.DoesNotExist:

            raise NotFound("Demande introuvable.")

        from datetime import datetime
        try:
            new_end_date = datetime.strptime(new_end_date_str, '%Y-%m-%d').date()
        except ValueError:
            return Response(
                {'error': "Format de date invalide. Utilisez YYYY-MM-DD."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if new_end_date <= location_request.date_fin:
            return Response(
                {'error': f"La nouvelle date doit être après le {location_request.date_fin}."},
                status=status.HTTP_400_BAD_REQUEST
            )

        result = ProlongationService.check_prolongation_availability(
            location_request, new_end_date
        )

        return Response({
            'current_end_date': str(location_request.date_fin),
            'requested_end_date': new_end_date_str,
            'extension_days': (new_end_date - location_request.date_fin).days,

            **result
        })
