from django.urls import re_path
from apps.catalog.consumers import EquipementDisponibiliteConsumer

websocket_urlpatterns = [
    re_path(
        r'^ws/disponibilite/(?P<pk>\d+)/$',
        EquipementDisponibiliteConsumer.as_asgi()
    ),
]