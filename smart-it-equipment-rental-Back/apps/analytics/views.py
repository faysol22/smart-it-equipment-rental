# apps/analytics/views.py
import logging

from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .extraction import DataExtractor
from .transformer import DataTransformer

logger = logging.getLogger(__name__)


class ETLStatisticsView(APIView):
    """
    Point d'entrée de l'API ETL.

    Pipeline : Extraction → Nettoyage → Transformation → Réponse
    Chaque run est tracé via batch_id + ETLRunMetrics.

    Payload retourné :
      1. performance_interne
      2. financier_externe  (avec penalites — était ignoré avant)
      3. sous_exploites
      4. analyse_retards
      5. kpis_strategiques  (part_ca_externe_pct calculé — était à 0)
      6. raw_distributions
      7. etl_meta           (batch_id, stats nettoyage, quarantaine)
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        try:
            # ── 1. EXTRACTION ────────────────────────────────────────────────
            # Génère un batch_id unique, évalue tous les QuerySets,
            # retourne un ExtractionResult structuré.
            extraction = DataExtractor.run()

            # ── 2. TRANSFORMATION + NETTOYAGE ────────────────────────────────
            # Nettoyage (quarantaine, stats), transformation, métriques.
            payload, metrics = DataTransformer.get_combined_stats(extraction)

            # ── 3. RÉPONSE ───────────────────────────────────────────────────
            logger.info(
                f"[ETL] Succès — batch_id={extraction.batch_id} "
                f"| durée={metrics.duration_seconds:.2f}s "
                f"| taux_rejet={metrics.taux_rejet_global}%"
            )
            return Response(payload, status=status.HTTP_200_OK)

        except Exception as exc:
            import traceback
            logger.error(f"[ETL] Erreur non gérée : {exc}", exc_info=True)
            return Response(
                {
                    "error": f"Erreur ETL : {str(exc)}",
                    "detail": traceback.format_exc(),
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
