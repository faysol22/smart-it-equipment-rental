# apps/analytics/urls.py
from django.urls import path
from .views import ETLStatisticsView

urlpatterns = [
    path('etl-stats/', ETLStatisticsView.as_view(), name='etl-stats'),
    path('stats/', ETLStatisticsView.as_view(), name='stats'),
]
