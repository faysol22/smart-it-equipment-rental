# apps/analytics/extraction.py
import uuid
import logging
from dataclasses import dataclass, field
from datetime import datetime

from apps.catalog.models import Equipement, RetourEquipement, MaintenancePeriod
from apps.location_interne.models import LocationInterne
from apps.location_externe.models import LocationExterne, Facture, Penalite
from django.contrib.auth import get_user_model
from django.utils import timezone

logger = logging.getLogger(__name__)
User = get_user_model()


@dataclass
class ExtractionResult:
    """
    Encapsule toutes les données extraites + métadonnées du batch.
    Garantit la traçabilité complète de chaque run ETL.
    """
    batch_id: str
    extracted_at: datetime
    equipments: list
    rentals_internes: list
    rentals_externes: list
    users: object          # QuerySet (filtré plus tard)
    returns: list
    maintenance: list
    factures: list
    penalites: list
    counts: dict = field(default_factory=dict)

    def __post_init__(self):
        self.counts = {
            "equipments":       len(self.equipments),
            "rentals_internes": len(self.rentals_internes),
            "rentals_externes": len(self.rentals_externes),
            "returns":          len(self.returns),
            "maintenance":      len(self.maintenance),
            "factures":         len(self.factures),
            "penalites":        len(self.penalites),
        }


class DataExtractor:
    """
    Module d'Extraction (E de ETL).
    Couvre les deux segments : Employés (interne) + Clients (externe).

    Chaque run génère un batch_id unique pour la traçabilité complète.
    Les QuerySets sont évalués ici (list()) pour isoler les erreurs DB
    de la couche transformation.
    """

    @staticmethod
    def run() -> ExtractionResult:
        """
        Point d'entrée unique. Extrait toutes les sources et retourne
        un ExtractionResult avec batch_id + horodatage.
        """
        batch_id = str(uuid.uuid4())
        extracted_at = timezone.now()
        logger.info(f"[ETL] Démarrage extraction — batch_id={batch_id}")

        try:
            result = ExtractionResult(
                batch_id=batch_id,
                extracted_at=extracted_at,
                equipments=DataExtractor._extract_equipments(),
                rentals_internes=DataExtractor._extract_rentals_internes(),
                rentals_externes=DataExtractor._extract_rentals_externes(),
                users=DataExtractor._extract_users(),       # QuerySet conservé pour .filter()
                returns=DataExtractor._extract_returns(),
                maintenance=DataExtractor._extract_maintenance(),
                factures=DataExtractor._extract_factures(),
                penalites=DataExtractor._extract_penalites(),
            )
            logger.info(f"[ETL] Extraction terminée — batch_id={batch_id} — {result.counts}")
            return result

        except Exception as exc:
            logger.error(f"[ETL] Échec extraction — batch_id={batch_id} — {exc}", exc_info=True)
            raise

    # ── Méthodes privées ─────────────────────────────────────────────────────

    @staticmethod
    def _extract_equipments() -> list:
        return list(
            Equipement.objects.select_related('categorie').all()
        )

    @staticmethod
    def _extract_rentals_internes() -> list:
        return list(
            LocationInterne.objects.select_related(
                'demandeur',
                'demandeur__employe_profile',
                'equipment',
                'equipment__categorie',
            ).all()
        )

    @staticmethod
    def _extract_rentals_externes() -> list:
        return list(
            LocationExterne.objects.select_related(
                'demandeur',
                'demandeur__client_profile',
            ).prefetch_related(
                'location_equipements__equipement__categorie'
            ).all()
        )

    @staticmethod
    def _extract_users():
        # Conservé en QuerySet pour permettre .filter() dans les KPIs
        return User.objects.select_related(
            'role', 'employe_profile', 'client_profile'
        ).all()

    @staticmethod
    def _extract_returns() -> list:
        return list(
            RetourEquipement.objects.select_related(
                'location',
                'location__demandeur',
                'location__demandeur__employe_profile',
                'equipment',
                'equipment__categorie',
            ).all()
        )

    @staticmethod
    def _extract_maintenance() -> list:
        return list(
            MaintenancePeriod.objects.select_related('equipement').all()
        )

    @staticmethod
    def _extract_factures() -> list:
        """Factures liées aux locations externes (trésorerie)."""
        return list(
            Facture.objects.select_related(
                'location', 'location__demandeur'
            ).all()
        )

    @staticmethod
    def _extract_penalites() -> list:
        """
        Pénalités (retards + dégradations).
        Était extrait mais jamais passé au transformer — corrigé.
        """
        return list(
            Penalite.objects.select_related(
                'location', 'location__demandeur'
            ).all()
        )
