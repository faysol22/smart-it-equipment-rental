# =============================================================================
# TESTS FONCTIONNELS — apps/catalog
# Cible : scénarios utilisateur end-to-end (Given / When / Then)
# Framework : DRF APITestCase + pytest-django
# Convention : chaque méthode = 1 scénario complet, lisible comme une spec.
# Lancer : pytest test_functional.py -v --reuse-db
# =============================================================================

import pytest
from datetime import date, timedelta
from unittest.mock import patch, MagicMock

from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase


# =============================================================================
# FACTORIES
# =============================================================================

def make_user(username="employee1", role="employee"):
    from django.contrib.auth import get_user_model
    User = get_user_model()
    user, _ = User.objects.get_or_create(
        username=username,
        defaults={"email": f"{username}@corp.tn", "password": "pass!"}
    )
    user.set_password("pass!")
    user.save()
    return user


def make_categorie(nom="Informatique"):
    from apps.catalog.models import Categorie
    cat, _ = Categorie.objects.get_or_create(nom=nom, defaults={"slug": nom.lower()})
    return cat


def make_equipement(nom="Laptop", statut="DISPONIBLE"):
    from apps.catalog.models import Equipement
    cat = make_categorie()
    equip, _ = Equipement.objects.get_or_create(
        nom=nom,
        defaults={
            "marque":     "Dell",
            "modele":     "XPS",
            "prix":       "40.00",
            "statut":     statut,
            "categorie":  cat,
            "visibilite": "BOTH",
        }
    )
    return equip


# =============================================================================
# SCÉNARIO 1 — Parcours de consultation catalogue
# =============================================================================

class ScenarioConsultationCatalogue(APITestCase):
    """
    Simule un employé qui parcourt le catalogue,
    filtre les équipements et consulte un détail.
    """

    def setUp(self):
        self.user = make_user("alice")
        self.client.force_authenticate(user=self.user)
        self.equip = make_equipement("Drone DJI")

    # ── Scénario 1.1 ──────────────────────────────────────────────────────────
    def test_s1_1_employe_consulte_le_catalogue(self):
        """
        GIVEN un employé authentifié
        WHEN  il accède au catalogue (/equipements/)
        THEN  il reçoit la liste des équipements (200)
              ET chaque équipement contient un nom et un statut
        """
        # WHEN
        response = self.client.get(reverse("equipement_list"))

        # THEN
        self.assertEqual(response.status_code, 200)
        self.assertIsInstance(response.data, list)
        for equip in response.data:
            self.assertIn("nom",    equip)
            self.assertIn("statut", equip)

    # ── Scénario 1.2 ──────────────────────────────────────────────────────────
    def test_s1_2_employe_filtre_par_statut_disponible(self):
        """
        GIVEN le catalogue contient des équipements DISPONIBLE et MAINTENANCE
        WHEN  l'employé filtre par statut=DISPONIBLE
        THEN  seuls les équipements DISPONIBLE sont retournés
        """
        # GIVEN
        make_equipement("Laptop Indispo", statut="MAINTENANCE")

        # WHEN
        response = self.client.get(reverse("equipement_list") + "?statut=DISPONIBLE")

        # THEN
        self.assertEqual(response.status_code, 200)
        statuts = [e["statut"] for e in response.data]
        self.assertTrue(all(s == "DISPONIBLE" for s in statuts))

    # ── Scénario 1.3 ──────────────────────────────────────────────────────────
    def test_s1_3_employe_consulte_detail_equipement(self):
        """
        GIVEN un équipement existant avec l'id `pk`
        WHEN  l'employé accède à /equipements/{pk}/
        THEN  il reçoit le détail complet (200) incluant nom, marque, modele
        """
        # WHEN
        response = self.client.get(
            reverse("equipement_detail_get", args=[self.equip.pk])
        )

        # THEN
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["id"],     self.equip.pk)
        self.assertEqual(response.data["nom"],    self.equip.nom)
        self.assertIn("marque",  response.data)
        self.assertIn("modele",  response.data)

    # ── Scénario 1.4 ──────────────────────────────────────────────────────────
    def test_s1_4_utilisateur_non_connecte_est_bloque(self):
        """
        GIVEN un utilisateur non authentifié
        WHEN  il tente d'accéder au catalogue
        THEN  il reçoit 401 Unauthorized
        """
        # GIVEN
        self.client.logout()

        # WHEN
        response = self.client.get(reverse("equipement_list"))

        # THEN
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)


# =============================================================================
# SCÉNARIO 2 — Vérification de disponibilité avant réservation
# =============================================================================

class ScenarioVerificationDisponibilite(APITestCase):
    """
    Simule la vérification de disponibilité d'un équipement
    sur une période donnée, avant de soumettre une demande.
    """

    def setUp(self):
        self.user  = make_user("bob")
        self.client.force_authenticate(user=self.user)
        self.equip = make_equipement("Camera Sony")

    # ── Scénario 2.1 ──────────────────────────────────────────────────────────
    def test_s2_1_employe_verifie_equipement_libre(self):
        """
        GIVEN un équipement DISPONIBLE sans réservation active
        WHEN  l'employé vérifie la disponibilité du 01/06 au 05/06
        THEN  la réponse indique disponible=true
        """
        # WHEN
        url = (
            reverse("check_disponibilite", args=[self.equip.pk])
            + "?start=2025-06-01&end=2025-06-05"
        )
        response = self.client.get(url)

        # THEN
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["disponible"])
        self.assertIn("Disponible", response.data["message"])

    # ── Scénario 2.2 ──────────────────────────────────────────────────────────
    def test_s2_2_employe_verifie_equipement_en_maintenance(self):
        """
        GIVEN un équipement avec statut MAINTENANCE
        WHEN  l'employé vérifie la disponibilité
        THEN  la réponse indique disponible=false
        """
        # GIVEN
        equip_maint = make_equipement("Serveur HS", statut="MAINTENANCE")

        # WHEN
        url = (
            reverse("check_disponibilite", args=[equip_maint.pk])
            + "?start=2025-06-01&end=2025-06-05"
        )
        response = self.client.get(url)

        # THEN
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data["disponible"])

    # ── Scénario 2.3 ──────────────────────────────────────────────────────────
    def test_s2_3_verif_sans_dates_retourne_erreur(self):
        """
        GIVEN un employé qui oublie les paramètres start/end
        WHEN  il appelle check_disponibilite sans query params
        THEN  il reçoit 400 avec un message d'erreur explicite
        """
        # WHEN
        url = reverse("check_disponibilite", args=[self.equip.pk])
        response = self.client.get(url)

        # THEN
        self.assertEqual(response.status_code, 400)
        self.assertIn("error", response.data)

    # ── Scénario 2.4 ──────────────────────────────────────────────────────────
    def test_s2_4_calendrier_disponibilite_retourne_map_complete(self):
        """
        GIVEN un équipement DISPONIBLE
        WHEN  l'employé consulte le calendrier sur 7 jours
        THEN  la map contient exactement 7 entrées FREE/BUSY
        """
        # WHEN
        url = (
            reverse("equipement_calendrier", args=[self.equip.pk])
            + "?start=2025-06-01&end=2025-06-07"
        )
        response = self.client.get(url)

        # THEN
        self.assertEqual(response.status_code, 200)
        av_map = response.data["equipement"]["availability_map"]
        self.assertEqual(len(av_map), 7)
        self.assertTrue(
            all(v in ("FREE", "BUSY") for v in av_map.values()),
            "Toutes les valeurs doivent être FREE ou BUSY"
        )


# =============================================================================
# SCÉNARIO 3 — Gestion d'un équipement (admin / IT manager)
# =============================================================================

class ScenarioGestionEquipement(APITestCase):
    """
    Simule le cycle de vie d'un équipement :
    création → modification → suppression.
    """

    def setUp(self):
        self.admin = make_user("admin_it")
        self.client.force_authenticate(user=self.admin)
        self.cat = make_categorie("Réseau")

    # ── Scénario 3.1 ──────────────────────────────────────────────────────────
    def test_s3_1_admin_cree_puis_consulte_equipement(self):
        """
        GIVEN un admin authentifié avec une catégorie existante
        WHEN  il crée un équipement via POST /equipements/create/
        THEN  le code retour est 201
              ET il peut consulter l'équipement via GET /equipements/{pk}/
        """
        # WHEN — création
        create_url = reverse("equipement_create")
        payload = {
            "nom":         "Switch Cisco",
            "marque":      "Cisco",
            "modele":      "SG350",
            "prix":        "60.00",
            "statut":      "DISPONIBLE",
            "categorie_id": self.cat.pk,
            "visibilite":  "BOTH",
        }
        create_response = self.client.post(create_url, payload, format="multipart")

        # THEN — 201
        self.assertEqual(create_response.status_code, 201)
        equip_id = create_response.data["id"]

        # WHEN — consultation
        detail_response = self.client.get(
            reverse("equipement_detail_get", args=[equip_id])
        )

        # THEN — 200 + données cohérentes
        self.assertEqual(detail_response.status_code, 200)
        self.assertEqual(detail_response.data["nom"], "Switch Cisco")

    # ── Scénario 3.2 ──────────────────────────────────────────────────────────
    def test_s3_2_admin_met_a_jour_statut_equipement(self):
        """
        GIVEN un équipement DISPONIBLE créé en base
        WHEN  l'admin envoie un PUT avec statut=MAINTENANCE
        THEN  le code retour est 200 ET le statut est mis à jour
        """
        # GIVEN
        equip = make_equipement("Routeur HP")

        # WHEN
        url = reverse("equipement_update_put", args=[equip.pk])
        payload = {
            "nom":         equip.nom,
            "marque":      equip.marque,
            "modele":      equip.modele,
            "prix":        str(equip.prix),
            "statut":      "MAINTENANCE",
            "categorie_id": equip.categorie.pk,
            "visibilite":  equip.visibilite,
        }
        response = self.client.put(url, payload, format="multipart")

        # THEN
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["statut"], "MAINTENANCE")

    # ── Scénario 3.3 ──────────────────────────────────────────────────────────
    def test_s3_3_admin_supprime_equipement(self):
        """
        GIVEN un équipement existant
        WHEN  l'admin envoie DELETE /equipements/{pk}/delete/
        THEN  la réponse est 204 No Content
              ET une seconde requête GET retourne 404
        """
        # GIVEN
        equip = make_equipement("Vieux Laptop")

        # WHEN — suppression
        del_response = self.client.delete(
            reverse("equipement_delete", args=[equip.pk])
        )

        # THEN — 204
        self.assertEqual(del_response.status_code, 204)

        # THEN — 404 après suppression
        get_response = self.client.get(
            reverse("equipement_detail_get", args=[equip.pk])
        )
        self.assertEqual(get_response.status_code, 404)

    # ── Scénario 3.4 ──────────────────────────────────────────────────────────
    def test_s3_4_admin_ne_peut_pas_supprimer_categorie_occupee(self):
        """
        GIVEN une catégorie avec au moins un équipement associé
        WHEN  l'admin tente de supprimer la catégorie
        THEN  la réponse est 400 avec un message d'erreur explicite
              ET la catégorie est toujours présente en base
        """
        # GIVEN
        cat   = make_categorie("Occupée")
        _equip = make_equipement("Objet lié")
        _equip.categorie = cat
        _equip.save()

        # WHEN
        url = f"/api/catalog/categories/{cat.pk}/delete/"
        response = self.client.delete(url)

        # THEN
        self.assertEqual(response.status_code, 400)
        self.assertIn("error", response.data)

        from apps.catalog.models import Categorie
        self.assertTrue(Categorie.objects.filter(pk=cat.pk).exists())


# =============================================================================
# SCÉNARIO 4 — Système de recommandations (UC-2.4)
# =============================================================================

class ScenarioRecommandations(APITestCase):
    """
    Simule le parcours d'un employé qui génère un historique
    d'interactions et consulte ses recommandations personnalisées.
    """

    def setUp(self):
        self.user  = make_user("carol")
        self.client.force_authenticate(user=self.user)
        self.equip = make_equipement("Tablette Samsung")

    # ── Scénario 4.1 ──────────────────────────────────────────────────────────
    @patch("apps.catalog.views._recommendation_service")
    def test_s4_1_employe_sans_historique_voit_cold_start(self, mock_svc):
        """
        GIVEN un employé sans aucune interaction enregistrée
        WHEN  il consulte /recommendations/
        THEN  user_has_history est False
              ET count est 0 ou une liste de fallback est retournée
        """
        # GIVEN — aucune interaction en base pour cet user
        mock_svc.get_recommendations.return_value = []

        # WHEN
        response = self.client.get(reverse("recommendations"))

        # THEN
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data["user_has_history"])

    # ── Scénario 4.2 ──────────────────────────────────────────────────────────
    @patch("apps.catalog.views._recommendation_service")
    def test_s4_2_employe_track_vue_puis_consulte_recommandations(self, mock_svc):
        """
        GIVEN un employé authentifié avec un équipement existant
        WHEN  il enregistre une interaction "vue" via POST /interactions/
        THEN  le statut est 201
              ET quand il consulte /recommendations/, il reçoit une réponse 200
        """
        mock_svc.invalidate_cache = MagicMock()
        mock_svc.get_recommendations.return_value = []

        # WHEN — tracking
        track_response = self.client.post(
            reverse("track-interaction"),
            {"equipment_id": self.equip.pk, "interaction_type": "vue"},
        )

        # THEN — 201
        self.assertEqual(track_response.status_code, 201)

        # WHEN — consultation recommandations
        reco_response = self.client.get(reverse("recommendations"))

        # THEN — 200 avec structure valide
        self.assertEqual(reco_response.status_code, 200)
        self.assertIn("recommendations", reco_response.data)

    # ── Scénario 4.3 ──────────────────────────────────────────────────────────
    @patch("apps.catalog.views._recommendation_service")
    def test_s4_3_interaction_type_invalide_est_rejetee(self, mock_svc):
        """
        GIVEN un employé qui envoie un type d'interaction non reconnu
        WHEN  il POST sur /interactions/ avec interaction_type="clic"
        THEN  la réponse est 400 avec un message d'erreur sur les valeurs acceptées
        """
        # WHEN
        response = self.client.post(
            reverse("track-interaction"),
            {"equipment_id": self.equip.pk, "interaction_type": "clic"},
        )

        # THEN
        self.assertEqual(response.status_code, 400)
        self.assertIn("error", response.data)

    # ── Scénario 4.4 ──────────────────────────────────────────────────────────
    @patch("apps.catalog.views._recommendation_service")
    def test_s4_4_interaction_equip_inexistant_retourne_404(self, mock_svc):
        """
        GIVEN un equipment_id qui n'existe pas en base
        WHEN  l'employé envoie une interaction
        THEN  la réponse est 404
        """
        # WHEN
        response = self.client.post(
            reverse("track-interaction"),
            {"equipment_id": 99999, "interaction_type": "vue"},
        )

        # THEN
        self.assertEqual(response.status_code, 404)


# =============================================================================
# SCÉNARIO 5 — Parcours QR Code
# =============================================================================

class ScenarioQRCode(APITestCase):
    """
    Simule le scan d'un QR Code équipement par un employé.
    """

    def setUp(self):
        self.user  = make_user("dan_qr")
        self.client.force_authenticate(user=self.user)
        self.equip = make_equipement("Imprimante HP")

    # ── Scénario 5.1 ──────────────────────────────────────────────────────────
    def test_s5_1_scan_qr_valide_retourne_equipement(self):
        """
        GIVEN un équipement avec un qr_uuid valide
        WHEN  l'employé scanne le QR Code (GET /equipement/scan/{uuid}/)
        THEN  il reçoit 200 avec les détails de l'équipement
        """
        # WHEN
        url = f"/api/catalog/equipement/scan/{self.equip.qr_uuid}/"
        response = self.client.get(url)

        # THEN
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["id"], self.equip.pk)

    # ── Scénario 5.2 ──────────────────────────────────────────────────────────
    def test_s5_2_scan_qr_invalide_retourne_404(self):
        """
        GIVEN un UUID qui ne correspond à aucun équipement
        WHEN  l'employé tente le scan
        THEN  il reçoit 404
        """
        import uuid
        fake_uuid = uuid.uuid4()
        url = f"/api/catalog/equipement/scan/{fake_uuid}/"
        response = self.client.get(url)

        # THEN
        self.assertEqual(response.status_code, 404)


# =============================================================================
# SCÉNARIO 6 — Comportement de la map de disponibilité (intégration modèle)
# =============================================================================

class ScenarioAvailabilityMap(APITestCase):
    """
    Vérifie la cohérence de la map de disponibilité
    en injectant de vraies réservations en base.
    Nécessite que apps.location_interne soit disponible.
    """

    def setUp(self):
        self.user  = make_user("eve_avail")
        self.client.force_authenticate(user=self.user)
        self.equip = make_equipement("Vidéoprojecteur")

    # ── Scénario 6.1 ──────────────────────────────────────────────────────────
    def test_s6_1_equipement_libre_toute_la_periode(self):
        """
        GIVEN un équipement sans aucune réservation active
        WHEN  on génère la map du 01/06 au 03/06
        THEN  tous les jours sont FREE
        """
        from apps.catalog.models import Equipement
        start = date(2025, 6, 1)
        end   = date(2025, 6, 3)

        # Pas de réservations — on mock location_requests.filter
        with patch.object(
            type(self.equip).location_requests,
            "__get__",
            return_value=MagicMock(filter=MagicMock(return_value=[])),
        ):
            result = Equipement.get_availability_map(self.equip, start, end)

        for day_str, status_val in result.items():
            self.assertEqual(status_val, "FREE", f"{day_str} devrait être FREE")

    # ── Scénario 6.2 ──────────────────────────────────────────────────────────
    def test_s6_2_map_maintenance_tous_les_jours_busy(self):
        """
        GIVEN un équipement en MAINTENANCE
        WHEN  on génère la map sur 5 jours
        THEN  tous les jours sont BUSY, peu importe les réservations
        """
        from apps.catalog.models import Equipement
        self.equip.statut = "MAINTENANCE"
        self.equip.save()

        url = (
            reverse("equipement_calendrier", args=[self.equip.pk])
            + "?start=2025-07-01&end=2025-07-05"
        )
        response = self.client.get(url)

        self.assertEqual(response.status_code, 200)
        av_map = response.data["equipement"]["availability_map"]
        self.assertTrue(
            all(v == "BUSY" for v in av_map.values()),
            "Un équipement MAINTENANCE doit avoir tous les jours BUSY"
        )