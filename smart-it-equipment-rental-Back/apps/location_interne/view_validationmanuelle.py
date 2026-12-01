from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import NotFound

from .models import LocationInterne
from .serializers_validationmanuelle import ManualValidationSerializer, PendingRequestSerializer
from .serializers import LocationInterneDetailSerializer

from .service_validationmanuelle import ManualValidationService


def is_it_manager(user):
    if user.is_staff:
        return True
    if hasattr(user, 'role') and user.role and user.role.name in ['responsable_it', 'IT_MANAGER', 'it_manager', 'IT_Manager']:
        return True
    try:
        return hasattr(user, 'responsable_it_profile') and user.responsable_it_profile is not None

    except Exception:
        return False



class PendingRequestsListView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not is_it_manager(request.user):
            return Response(
                {'error': "Accès réservé au responsable IT."},
                status=status.HTTP_403_FORBIDDEN
            )

        pending_requests = LocationInterne.objects.filter(
            statut='pending'
        ).select_related('demandeur', 'equipment').order_by('created_at')


        serializer = PendingRequestSerializer(pending_requests, many=True)
        return Response({
            'count': pending_requests.count(),
            'results': serializer.data
        })


class ManualValidationView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if not is_it_manager(request.user):
            return Response(
                {'error': "Accès réservé au responsable IT."},
                status=status.HTTP_403_FORBIDDEN
            )

        try:
            location_request = LocationInterne.objects.select_related(
                'demandeur', 'equipment'
            ).get(id=pk)
        except LocationInterne.DoesNotExist:

            raise NotFound("Demande introuvable.")

        serializer = ManualValidationSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {'errors': serializer.errors},
                status=status.HTTP_400_BAD_REQUEST
            )

        action = serializer.validated_data['action']
        comment = serializer.validated_data.get('comment', '')

        if action == 'approve':
            result = ManualValidationService.approve(location_request, request.user, comment)
        elif action == 'reject':
            result = ManualValidationService.reject(location_request, request.user, comment)
        else:
            result = ManualValidationService.ask_info(location_request, request.user, comment)

        if not result['success']:
            return Response(
                {'error': result['error']},
                status=status.HTTP_400_BAD_REQUEST
            )

        location_request.refresh_from_db()
        return Response({
            'message': result['message'],

            'data': LocationInterneDetailSerializer(location_request).data

        })


class AllRequestsITView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not is_it_manager(request.user):
            return Response(
                {'error': "Accès réservé au responsable IT."},
                status=status.HTTP_403_FORBIDDEN
            )


        LocationInterne.activer_locations_dues()

        status_filter = request.query_params.get('status')
        qs = LocationInterne.objects.select_related(
            'demandeur', 'equipment', 'processed_by'
        ).order_by('-created_at')

        if status_filter:
            qs = qs.filter(statut=status_filter)


        serializer = PendingRequestSerializer(qs, many=True)
        return Response({
            'count': qs.count(),
            'results': serializer.data
        })
