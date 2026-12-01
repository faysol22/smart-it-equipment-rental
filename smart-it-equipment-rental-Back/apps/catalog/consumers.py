# apps/catalog/consumers.py

import json
from datetime import date, timedelta
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.utils import timezone

class EquipementDisponibiliteConsumer(AsyncWebsocketConsumer):
    """
    Consumer WebSocket minimaliste pour UC-2.3.
    """
    async def connect(self):
        self.pk = self.scope['url_route']['kwargs']['pk']
        self.group_name = f"equip_{self.pk}"

        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

        # Envoi état initial
        etat = await self._get_etat()
        await self.send(json.dumps({
            'type': 'etat_initial',
            'payload': etat,
        }))

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def receive(self, text_data):
        """
        Gère le message 'refresh'.
        """
        data = json.loads(text_data)
        if data.get('type') == 'refresh':
            start = data.get('start')
            end   = data.get('end')
            etat = await self._get_etat(start, end)
            await self.send(json.dumps({
                'type': 'etat_initial',
                'payload': etat,
            }))

    async def reservation_creee(self, event):
        await self.send(json.dumps({'type': 'refresh_required'}))

    async def reservation_annulee(self, event):
        await self.send(json.dumps({'type': 'refresh_required'}))

    async def statut_change(self, event):
        await self.send(json.dumps({'type': 'refresh_required'}))

    async def disponibilite_mise_a_jour(self, event):
        """
        Reçu via signal (Redis).
        """
        await self.send(json.dumps({'type': 'refresh_required'}))

    @database_sync_to_async
    def _get_etat(self, start_str=None, end_str=None):
        from .models import Equipement
        from .serializers_availability import AvailabilityMapSerializer
        
        try:
            equip = Equipement.objects.get(pk=self.pk)
            # Simuler une requête pour le serializer (contexte)
            class MockRequest:
                def __init__(self, s, e):
                    self.query_params = {'start': s, 'end': e}

                def build_absolute_uri(self, url):
                    return url

            
            serializer = AvailabilityMapSerializer(equip, context={'request': MockRequest(start_str, end_str)})
            return serializer.data
        except Exception as e:
            return {'error': str(e)}