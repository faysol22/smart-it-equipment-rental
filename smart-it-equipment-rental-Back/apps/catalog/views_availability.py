# apps/catalog/views_availability.py

from datetime import date, datetime, timedelta
from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Equipement
from .serializers_availability import AvailabilityMapSerializer

try:
    from apps.location_interne.models import LocationInterne
    HAS_LOCATION = True
except ImportError:
    LocationInterne = None
    HAS_LOCATION = False


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def equipement_calendrier(request, pk):
    """
    VUE UC-2.3 - Récupère la map de disponibilité simplifiée.
    """
    equip = get_object_or_404(Equipement, pk=pk)

    if HAS_LOCATION:
        LocationInterne.activer_locations_dues()

    serializer = AvailabilityMapSerializer(equip, context={'request': request})
    
    return Response({
        "equipement": serializer.data,
        "meta": {
            "today": date.today().isoformat(),
            "statut": equip.statut,
        }
    })

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def check_disponibilite(request, pk):
    """
    Vérifie si une plage est libre (Ré-utilisé pour validation avant réservation).
    """
    equip = get_object_or_404(Equipement, pk=pk)
    
    start_str = request.query_params.get('start')
    end_str   = request.query_params.get('end')
    
    if not start_str or not end_str:
        return Response({'error': 'start and end required'}, status=400)
        
    try:
        start = datetime.strptime(start_str, '%Y-%m-%d').date()
        end   = datetime.strptime(end_str,   '%Y-%m-%d').date()
    except ValueError:
        return Response({'error': 'Invalid format'}, status=400)

    is_free = equip.is_available_for_period(start, end)
    
    return Response({
        "disponible": is_free,
        "message": "Disponible" if is_free else "Déjà réservé",
    })