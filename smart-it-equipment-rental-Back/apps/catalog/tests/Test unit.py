# =============================================================================
# TESTS UNITAIRES — apps/catalog
# Cible : logique métier pure (models, utils, serializers)
# Isolation totale via unittest.mock
# Lancer : pytest test_unit.py -v
# =============================================================================

import pytest
from datetime import date, timedelta
from unittest.mock import MagicMock, patch, PropertyMock


# ─────────────────────────────────────────────────────────────────────────────
# FIXTURES PARTAGÉES
# ─────────────────────────────────────────────────────────────────────────────

def make_equipement(statut="DISPONIBLE"):
    """Crée un Equipement mocké sans accès DB."""
    equip = MagicMock()
    equip.pk = 1
    equip.nom = "Drone DJI Mavic"
    equip.statut = statut
    equip.location_requests = MagicMock()
    return equip


def make_location_request(status="pending", start_date=None, end_date=None):
    req = MagicMock()
    req.status = status
    req.start_date = start_date or date(2025, 6, 1)
    req.end_date   = end_date   or date(2025, 6, 5)
    return req


# =============================================================================
# UC-2.1 — is_available_for_period
# =============================================================================

class TestIsAvailableForPeriod:

    def test_maintenance_toujours_indisponible(self):
        equip = make_equipement(statut="MAINTENANCE")
        from apps.catalog.models import Equipement
        result = Equipement.is_available_for_period(equip, date(2025, 6, 1), date(2025, 6, 10))
        assert result is False

    def test_hors_service_toujours_indisponible(self):
        equip = make_equipement(statut="HORS SERVICE")
        from apps.catalog.models import Equipement
        result = Equipement.is_available_for_period(equip, date(2025, 6, 1), date(2025, 6, 5))
        assert result is False

    def test_disponible_sans_conflit(self):
        """GIVEN équipement DISPONIBLE sans réservation / THEN True."""
        equip = make_equipement(statut="DISPONIBLE")

        # ✅ Chemin réel : .filter(...).exists() — PAS .filter().exclude().exists()
        filter_mock = MagicMock()
        filter_mock.exists.return_value = False          # pas de conflit
        equip.location_requests.filter.return_value = filter_mock

        from apps.catalog.models import Equipement
        result = Equipement.is_available_for_period(equip, date(2025, 6, 1), date(2025, 6, 5))
        assert result is True

    def test_indisponible_avec_conflit(self):
        equip = make_equipement(statut="DISPONIBLE")

        filter_mock = MagicMock()
        filter_mock.exists.return_value = True           # conflit trouvé
        equip.location_requests.filter.return_value = filter_mock

        from apps.catalog.models import Equipement
        result = Equipement.is_available_for_period(equip, date(2025, 6, 1), date(2025, 6, 5))
        assert result is False

    def test_exclude_request_id_retire_la_demande_courante(self):
        equip = make_equipement(statut="DISPONIBLE")

        exclude_mock = MagicMock()
        exclude_mock.exists.return_value = False
        filter_mock = MagicMock()
        filter_mock.exclude.return_value = exclude_mock
        equip.location_requests.filter.return_value = filter_mock

        from apps.catalog.models import Equipement
        result = Equipement.is_available_for_period(
            equip, date(2025, 6, 1), date(2025, 6, 5), exclude_request_id=42
        )
        filter_mock.exclude.assert_called_once_with(id=42)
        assert result is True


# =============================================================================
# UC-2.3 — get_availability_map
# =============================================================================

class TestGetAvailabilityMap:

    def test_tous_les_jours_free_si_aucune_reservation(self):
        equip = make_equipement(statut="DISPONIBLE")

        with patch("apps.location_interne.models.LocationRequest") as MockLR:
            MockLR.objects.filter.return_value = []      # aucune occupation

            from apps.catalog.models import Equipement
            result = Equipement.get_availability_map(equip, date(2025, 6, 1), date(2025, 6, 3))

        assert result["2025-06-01"] == "FREE"
        assert result["2025-06-02"] == "FREE"
        assert result["2025-06-03"] == "FREE"
        assert len(result) == 3

    def test_jours_couverts_par_reservation_sont_busy(self):
        equip = make_equipement(statut="DISPONIBLE")
        resa = MagicMock()
        resa.start_date = date(2025, 6, 2)
        resa.end_date   = date(2025, 6, 3)

        with patch("apps.location_interne.models.LocationRequest") as MockLR:
            MockLR.objects.filter.return_value = [resa]

            from apps.catalog.models import Equipement
            result = Equipement.get_availability_map(equip, date(2025, 6, 1), date(2025, 6, 4))

        assert result["2025-06-01"] == "FREE"
        assert result["2025-06-02"] == "BUSY"
        assert result["2025-06-03"] == "BUSY"
        assert result["2025-06-04"] == "FREE"

    def test_maintenance_rend_tous_les_jours_busy(self):
        equip = make_equipement(statut="MAINTENANCE")

        with patch("apps.location_interne.models.LocationRequest") as MockLR:
            MockLR.objects.filter.return_value = []

            from apps.catalog.models import Equipement
            result = Equipement.get_availability_map(equip, date(2025, 6, 1), date(2025, 6, 3))

        assert all(v == "BUSY" for v in result.values())

    def test_map_contient_exactement_les_bonnes_dates(self):
        equip = make_equipement(statut="DISPONIBLE")

        with patch("apps.location_interne.models.LocationRequest") as MockLR:
            MockLR.objects.filter.return_value = []

            from apps.catalog.models import Equipement
            start, end = date(2025, 7, 10), date(2025, 7, 15)
            result = Equipement.get_availability_map(equip, start, end)

        expected_keys = {
            (start + timedelta(days=i)).isoformat()
            for i in range((end - start).days + 1)
        }
        assert set(result.keys()) == expected_keys

    def test_reservation_chevauchante_partielle(self):
        equip = make_equipement(statut="DISPONIBLE")
        resa = MagicMock()
        resa.start_date = date(2025, 5, 28)   # avant la fenêtre
        resa.end_date   = date(2025, 6, 2)

        with patch("apps.location_interne.models.LocationRequest") as MockLR:
            MockLR.objects.filter.return_value = [resa]

            from apps.catalog.models import Equipement
            result = Equipement.get_availability_map(equip, date(2025, 6, 1), date(2025, 6, 4))

        assert result["2025-06-01"] == "BUSY"
        assert result["2025-06-02"] == "BUSY"
        assert result["2025-06-03"] == "FREE"
# =============================================================================
# Utils — prochain_creneau_libre
# =============================================================================

class TestProchainCreneauLibre:

    def test_retourne_start_si_equip_libre(self):
        equip = make_equipement()
        equip.is_available_for_period = MagicMock(return_value=True)

        from apps.catalog.utils import prochain_creneau_libre
        result = prochain_creneau_libre(equip, date(2025, 6, 1))
        assert result == date(2025, 6, 1)

    def test_saute_les_jours_occupes(self):
        """GIVEN les 2 premiers jours occupés / THEN retourne le 3e."""
        equip = make_equipement()
        call_count = {"n": 0}

        def side_effect(start, end):
            call_count["n"] += 1
            return call_count["n"] >= 3   # libre au 3e appel

        equip.is_available_for_period = MagicMock(side_effect=side_effect)

        from apps.catalog.utils import prochain_creneau_libre
        result = prochain_creneau_libre(equip, date(2025, 6, 1))
        assert result == date(2025, 6, 3)

    def test_retourne_none_si_toujours_occupe(self):
        """GIVEN équipement jamais libre / THEN None après 365 jours."""
        equip = make_equipement()
        equip.is_available_for_period = MagicMock(return_value=False)

        from apps.catalog.utils import prochain_creneau_libre
        result = prochain_creneau_libre(equip, date(2025, 6, 1))
        assert result is None


# =============================================================================
# InteractionUtilisateur — calcul du poids
# =============================================================================

class TestInteractionPoids:

    @pytest.mark.parametrize("type_interaction,poids_attendu", [
        ("vue",         1.0),
        ("reservation", 2.0),
        ("location",    3.0),
    ])
    def test_poids_correct_par_type(self, type_interaction, poids_attendu):
        """GIVEN un type d'interaction / THEN le poids est correctement assigné."""
        from apps.catalog.models import InteractionUtilisateur
        interaction = InteractionUtilisateur.__new__(InteractionUtilisateur)
        interaction.type_interaction = type_interaction
        interaction.poids = None

        # Simuler save() sans DB
        interaction.poids = InteractionUtilisateur.POIDS_MAPPING.get(type_interaction, 1.0)
        assert interaction.poids == poids_attendu

    def test_type_inconnu_retourne_poids_defaut(self):
        from apps.catalog.models import InteractionUtilisateur
        poids = InteractionUtilisateur.POIDS_MAPPING.get("inconnu", 1.0)
        assert poids == 1.0


# =============================================================================
# CacheRecommandation — est_frais
# =============================================================================

class TestCacheRecommandationEstFrais:

    def test_cache_frais_dans_les_24h(self):
        from apps.catalog.models import CacheRecommandation
        from django.utils import timezone

        cache = CacheRecommandation.__new__(CacheRecommandation)
        cache.calcule_le = timezone.now() - timedelta(hours=1)
        assert cache.est_frais(ttl_heures=24) is True

    def test_cache_expire_apres_ttl(self):
        from apps.catalog.models import CacheRecommandation
        from django.utils import timezone

        cache = CacheRecommandation.__new__(CacheRecommandation)
        cache.calcule_le = timezone.now() - timedelta(hours=25)
        assert cache.est_frais(ttl_heures=24) is False

    def test_cache_frais_ttl_personnalise(self):
        from apps.catalog.models import CacheRecommandation
        from django.utils import timezone

        cache = CacheRecommandation.__new__(CacheRecommandation)
        cache.calcule_le = timezone.now() - timedelta(hours=5)
        assert cache.est_frais(ttl_heures=6) is True
        assert cache.est_frais(ttl_heures=4) is False


# =============================================================================
# MaintenancePeriod — est_active (property)
# =============================================================================

class TestMaintenancePeriodEstActive:

    def test_active_si_today_dans_periode(self):
        from apps.catalog.models import MaintenancePeriod
        today = date.today()
        mp = MaintenancePeriod.__new__(MaintenancePeriod)
        mp.date_debut = today - timedelta(days=1)
        mp.date_fin   = today + timedelta(days=1)
        assert mp.est_active is True

    def test_inactive_si_periode_passee(self):
        from apps.catalog.models import MaintenancePeriod
        mp = MaintenancePeriod.__new__(MaintenancePeriod)
        mp.date_debut = date(2020, 1, 1)
        mp.date_fin   = date(2020, 1, 10)
        assert mp.est_active is False

    def test_inactive_si_periode_future(self):
        from apps.catalog.models import MaintenancePeriod
        today = date.today()
        mp = MaintenancePeriod.__new__(MaintenancePeriod)
        mp.date_debut = today + timedelta(days=5)
        mp.date_fin   = today + timedelta(days=10)
        assert mp.est_active is False


# =============================================================================
# RetourEquipement — a_degradation (property)
# =============================================================================

class TestRetourEquipementADegradation:

    @pytest.mark.parametrize("etat,expected", [
        ("bon",     False),
        ("reparer", True),
        ("hs",      True),
    ])
    def test_a_degradation_selon_etat(self, etat, expected):
        from apps.catalog.models import RetourEquipement
        retour = RetourEquipement.__new__(RetourEquipement)
        retour.etat = etat
        assert retour.a_degradation == expected