# apps/catalog/serializers_availability.py

from datetime import date, timedelta, datetime
from rest_framework import serializers
from .models import Equipement, EquipementPhoto

class AvailabilityMapSerializer(serializers.ModelSerializer):
    """
    Serializer minimaliste pour UC-2.3.
    Retourne juste les infos de base et la map de disponibilité.
    """
    availability_map = serializers.SerializerMethodField()
    photo_url = serializers.SerializerMethodField()

    class Meta:
        model = Equipement
        fields = ['id', 'nom', 'statut', 'availability_map', 'photo_url']

    def get_availability_map(self, obj):
        request = self.context.get('request')
        today = date.today()
        
        # Dates par défaut : du 1er du mois au 45 jours après
        start_default = today.replace(day=1)
        end_default   = start_default + timedelta(days=45)
        
        start_str = request.query_params.get('start') if request else None
        end_str   = request.query_params.get('end') if request else None
        
        try:
            start = datetime.strptime(start_str, '%Y-%m-%d').date() if start_str else start_default
            end   = datetime.strptime(end_str, '%Y-%m-%d').date() if end_str else end_default
        except (ValueError, TypeError):
            start, end = start_default, end_default

        return obj.get_availability_map(start, end)

    def get_photo_url(self, obj):
        photo = obj.photos.first()
        if not photo: return None
        request = self.context.get('request')
        if request:
            return request.build_absolute_uri(photo.image.url)
        return photo.image.url