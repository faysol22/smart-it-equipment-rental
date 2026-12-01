
from celery import shared_task

import logging

logger = logging.getLogger(__name__)

@shared_task(name="apps.catalog.tasks.task_train_semantic_recommender")
def task_train_semantic_recommender():
    """
    Tâche asynchrone pour ré-entraîner le modèle de recommandation sémantique (Deep Learning).
    Déclenché lors de l'ajout/suppression d'un équipement ou périodiquement.
    """
    try:
        from scripts.train_recommender import train_recommender
        logger.info("Démarrage du ré-entraînement automatique du modèle sémantique...")
        
        success = train_recommender(
            keep_versions=False # On garde le code propre, pas besoin de mille versions
        )
        
        if success:
            logger.info("Modèle sémantique mis à jour avec succès via Celery.")
            return "SUCCESS: Semantic model updated"
        else:
            logger.error("Échec du ré-entraînement du modèle sémantique.")
            return "FAILURE: Check logs"
            
    except ImportError:
        logger.error("Impossible d'importer le script train_recommender.py")
        return "ERROR: Import failed"
    except Exception as e:
        logger.error(f"Erreur imprévue lors du training : {str(e)}")
        return f"ERROR: {str(e)}"

