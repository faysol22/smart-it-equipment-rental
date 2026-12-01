from django.apps import AppConfig


class CatalogConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.catalog'



    def ready(self):
        import apps.catalog.signals
        
        # 🚀 Pré-chargement de l'IA au démarrage (évite le lag de 20s au premier clic)
        try:
            from .services.recommendation_service import SemanticRecommendationService
            import threading
            
            # On lance le chargement dans un thread séparé pour ne pas bloquer le démarrage total
            # mais le singleton sera prêt dès que possible.
            thread = threading.Thread(target=SemanticRecommendationService)
            thread.daemon = True
            thread.start()
        except Exception:
            # On ignore si le modèle n'est pas encore généré
            pass
 
