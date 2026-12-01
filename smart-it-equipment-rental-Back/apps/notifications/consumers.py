# apps/notifications/consumers.py
import json
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async


class NotificationConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        user = self.scope["user"]
        if user.is_anonymous:
            await self.close()
            return

        self.group_name = f"notifications_user_{user.id}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

        # Envoyer le count non lu à la connexion
        count = await self.get_unread_count(user)
        await self.send(text_data=json.dumps({
            "type": "unread_count",
            "count": count,
        }))

    async def disconnect(self, close_code):
        if hasattr(self, "group_name"):
            await self.channel_layer.group_discard(self.group_name, self.channel_name)

    # Reçoit un push du serveur → envoie au browser
    async def notification_message(self, event):
        await self.send(text_data=json.dumps(event["data"]))

    @database_sync_to_async
    def get_unread_count(self, user):
        from .models import Notification
        return Notification.non_lues_count(user)
