
from apps.notifications.routing import websocket_urlpatterns as notifications_ws
from apps.catalog.routing import websocket_urlpatterns as catalog_ws
from channels.auth import AuthMiddlewareStack
from channels.routing import ProtocolTypeRouter, URLRouter
from django.core.asgi import get_asgi_application

import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from django.core.asgi import get_asgi_application
from channels.routing import ProtocolTypeRouter, URLRouter
from channels.auth import AuthMiddlewareStack
from apps.catalog.routing import websocket_urlpatterns

combined_urlpatterns = notifications_ws + catalog_ws

application = ProtocolTypeRouter({
    "http":      get_asgi_application(),
    "websocket": AuthMiddlewareStack(

        URLRouter(combined_urlpatterns)
    ),
})
