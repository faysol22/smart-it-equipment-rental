# =============================================================================
# TESTS D'INTÉGRATION — apps/catalog
# Cible : endpoints REST (APIView + api_view)
# Framework : DRF APITestCase + pytest-django
# User : authentification par EMAIL (USERNAME_FIELD = email)
# Lancer : python -m pytest "apps/catalog/tests/Test integration.py" -v
# =============================================================================

from datetime import date, timedelta
from unittest.mock import patch, MagicMock

from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase, APIClient


# =============================================================================
# HELPERS — Factories
# =============================================================================

def create_user(email="testuser@test.com", password="pass1234!"):
    """Crée un User avec email comme identifiant."""
    from django.contrib.auth import get_user_model
    User = get_user_model()
    user = User.objects.create_user(email=email, password=password)
    return user


def create_categorie(nom="Informatique"):
    from apps.catalog.models import Categorie
    slug = nom.lower().replace(" ", "-")
    # ✅ FIX 1 : get_or_create évite la violation de contrainte unique sur le slug
    cat, _ = Categorie.objects.get_or_create(slug=slug, defaults={"nom": nom})
    return cat


def create_equipement(nom="Laptop Dell", statut="DISPONIBLE", categorie=None):
    from apps.catalog.models import Equipement
    cat = categorie or create_categorie()
    return Equipement.objects.create(
        nom=nom,
        marque="Dell",
        modele="XPS 15",
        prix="50.00",
        statut=statut,
        categorie=cat,
        visibilite="BOTH",
    )


# =============================================================================
# 1. EQUIPEMENTS — CRUD
# =============================================================================

class TestEquipementList(APITestCase):

    def setUp(self):
        self.user = create_user("list@test.com")
        self.client.force_authenticate(user=self.user)
        self.cat = create_categorie()

    def test_GET_liste_retourne_200(self):
        create_equipement(categorie=self.cat)
        response = self.client.get(reverse("equipement_list"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsInstance(response.data, list)

    def test_GET_liste_sans_auth_retourne_401(self):
        self.client.logout()
        response = self.client.get(reverse("equipement_list"))
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_GET_filtre_par_statut(self):
        create_equipement(nom="A", statut="DISPONIBLE", categorie=self.cat)
        create_equipement(nom="B", statut="MAINTENANCE", categorie=self.cat)
        response = self.client.get(reverse("equipement_list") + "?statut=DISPONIBLE")
        self.assertEqual(response.status_code, 200)
        statuts = [e["statut"] for e in response.data]
        self.assertTrue(all(s == "DISPONIBLE" for s in statuts))

    def test_GET_filtre_par_nom(self):
        create_equipement(nom="Drone DJI", categorie=self.cat)
        create_equipement(nom="Camera Sony", categorie=self.cat)
        response = self.client.get(reverse("equipement_list") + "?nom=drone")
        noms = [e["nom"].lower() for e in response.data]
        self.assertTrue(all("drone" in n for n in noms))

    def test_GET_filtre_prix_min(self):
        create_equipement(nom="Cheap", categorie=self.cat)
        from apps.catalog.models import Equipement
        Equipement.objects.filter(nom="Cheap").update(prix="10.00")
        response = self.client.get(reverse("equipement_list") + "?prix_min=40")
        prix = [float(e["prix"]) for e in response.data]
        self.assertTrue(all(p >= 40 for p in prix))


class TestEquipementCreate(APITestCase):

    def setUp(self):
        self.user = create_user("create@test.com")
        self.client.force_authenticate(user=self.user)
        self.cat = create_categorie("Réseau")

    def test_POST_cree_equipement_retourne_201(self):
        data = {
            "nom": "Tablette iPad",
            "marque": "Apple",
            "modele": "iPad Pro",
            "prix": "30.00",
            "statut": "DISPONIBLE",
            "categorie_id": self.cat.pk,
            "visibilite": "BOTH",
        }
        response = self.client.post(reverse("equipement_create"), data, format="multipart")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["nom"], "Tablette iPad")

    def test_POST_sans_champ_requis_retourne_400(self):
        response = self.client.post(reverse("equipement_create"), {"nom": "Incomplet"}, format="multipart")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_POST_sans_auth_retourne_401(self):
        self.client.logout()
        response = self.client.post(reverse("equipement_create"), {})
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)


class TestEquipementDetail(APITestCase):

    def setUp(self):
        self.user = create_user("detail@test.com")
        self.client.force_authenticate(user=self.user)
        self.equip = create_equipement()

    def test_GET_detail_existant_retourne_200(self):
        response = self.client.get(reverse("equipement_detail_get", args=[self.equip.pk]))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["id"], self.equip.pk)

    def test_GET_detail_inexistant_retourne_404(self):
        response = self.client.get(reverse("equipement_detail_get", args=[99999]))
        self.assertEqual(response.status_code, 404)


class TestEquipementDelete(APITestCase):

    def setUp(self):
        self.user = create_user("delete@test.com")
        self.client.force_authenticate(user=self.user)
        self.equip = create_equipement()

    def test_DELETE_retourne_204(self):
        response = self.client.delete(reverse("equipement_delete", args=[self.equip.pk]))
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)

    def test_DELETE_inexistant_retourne_404(self):
        response = self.client.delete(reverse("equipement_delete", args=[99999]))
        self.assertEqual(response.status_code, 404)


class TestEquipementUpdatePut(APITestCase):

    def setUp(self):
        self.user = create_user("update@test.com")
        self.client.force_authenticate(user=self.user)
        self.cat   = create_categorie("Audio")
        self.equip = create_equipement(categorie=self.cat)

    def test_PUT_met_a_jour_nom(self):
        data = {
            "nom": "Laptop Mis à Jour",
            "marque": "Dell",
            "modele": "XPS 15",
            "prix": "50.00",
            "statut": "DISPONIBLE",
            "categorie_id": self.cat.pk,
            "visibilite": "BOTH",
        }
        response = self.client.put(
            reverse("equipement_update_put", args=[self.equip.pk]),
            data, format="multipart"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["nom"], "Laptop Mis à Jour")

    def test_PUT_inexistant_retourne_404(self):
        response = self.client.put(
            reverse("equipement_update_put", args=[99999]),
            {}, format="multipart"
        )
        self.assertEqual(response.status_code, 404)


# =============================================================================
# 2. CATEGORIES
# =============================================================================

class TestCategorieCreate(APITestCase):

    def setUp(self):
        self.user = create_user("cat@test.com")
        self.client.force_authenticate(user=self.user)

    def test_GET_liste_categories_retourne_200(self):
        response = self.client.get(reverse("categorie-create"))
        self.assertEqual(response.status_code, 200)

    def test_POST_cree_categorie_retourne_201(self):
        response = self.client.post(reverse("categorie-create"), {"nom": "Audio", "slug": "audio"})
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["nom"], "Audio")

    def test_POST_categorie_sans_nom_retourne_400(self):
        response = self.client.post(reverse("categorie-create"), {})
        self.assertEqual(response.status_code, 400)


class TestCategorieDelete(APITestCase):

    def setUp(self):
        self.user = create_user("catdel@test.com")
        self.client.force_authenticate(user=self.user)

    def test_DELETE_categorie_sans_equipement_retourne_204(self):
        from apps.catalog.models import Categorie
        cat = Categorie.objects.create(nom="Vide", slug="vide")
        # ✅ FIX 2 : reverse() au lieu du chemin hardcodé "/api/catalog/..." (typo: catalog vs catalogue)
        response = self.client.delete(reverse("categorie-delete", args=[cat.pk]))
        self.assertEqual(response.status_code, 204)

    def test_DELETE_categorie_avec_equipement_retourne_400(self):
        cat = create_categorie("Occupée")
        create_equipement(categorie=cat)
        # ✅ FIX 2 : reverse() au lieu du chemin hardcodé "/api/catalog/..." (typo: catalog vs catalogue)
        response = self.client.delete(reverse("categorie-delete", args=[cat.pk]))
        self.assertEqual(response.status_code, 400)
        self.assertIn("error", response.data)


# =============================================================================
# 3. DISPONIBILITÉ (UC-2.3)
# =============================================================================

class TestEquipementCalendrier(APITestCase):

    def setUp(self):
        self.user  = create_user("cal@test.com")
        self.client.force_authenticate(user=self.user)
        self.equip = create_equipement()

    def test_GET_retourne_200_avec_structure_correcte(self):
        response = self.client.get(
            reverse("equipement_calendrier", args=[self.equip.pk])
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn("equipement", response.data)
        self.assertIn("meta", response.data)
        self.assertIn("today", response.data["meta"])

    def test_GET_equipement_inexistant_retourne_404(self):
        response = self.client.get(reverse("equipement_calendrier", args=[99999]))
        self.assertEqual(response.status_code, 404)

    def test_GET_avec_dates_personnalisees(self):
        response = self.client.get(
            reverse("equipement_calendrier", args=[self.equip.pk])
            + "?start=2025-06-01&end=2025-06-07"
        )
        self.assertEqual(response.status_code, 200)
        av_map = response.data["equipement"].get("availability_map", {})
        self.assertIn("2025-06-01", av_map)
        self.assertIn("2025-06-07", av_map)

    def test_GET_sans_auth_retourne_401(self):
        self.client.logout()
        response = self.client.get(reverse("equipement_calendrier", args=[self.equip.pk]))
        self.assertEqual(response.status_code, 401)


class TestCheckDisponibilite(APITestCase):

    def setUp(self):
        self.user  = create_user("check@test.com")
        self.client.force_authenticate(user=self.user)
        self.equip = create_equipement()

    def test_GET_disponible_retourne_true(self):
        response = self.client.get(
            reverse("check_disponibilite", args=[self.equip.pk])
            + "?start=2025-06-01&end=2025-06-05"
        )
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["disponible"])

    def test_GET_sans_dates_retourne_400(self):
        response = self.client.get(reverse("check_disponibilite", args=[self.equip.pk]))
        self.assertEqual(response.status_code, 400)

    def test_GET_format_date_invalide_retourne_400(self):
        response = self.client.get(
            reverse("check_disponibilite", args=[self.equip.pk])
            + "?start=01-06-2025&end=05-06-2025"
        )
        self.assertEqual(response.status_code, 400)

    def test_GET_equipement_maintenance_retourne_indisponible(self):
        # ✅ FIX 1 appliqué ici : create_categorie() utilise get_or_create,
        # donc pas de collision de slug même si "Informatique" existe déjà
        equip_maint = create_equipement(nom="Maint", statut="MAINTENANCE")
        response = self.client.get(
            reverse("check_disponibilite", args=[equip_maint.pk])
            + "?start=2025-06-01&end=2025-06-05"
        )
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data["disponible"])


# =============================================================================
# 4. RECOMMANDATIONS (UC-2.4)
# =============================================================================

class TestRecommendationsView(APITestCase):

    def setUp(self):
        self.user = create_user("reco@test.com")
        self.client.force_authenticate(user=self.user)

    @patch("apps.catalog.views._recommendation_service")
    def test_GET_retourne_200_avec_structure(self, mock_svc):
        mock_svc.get_recommendations.return_value = []
        response = self.client.get(reverse("recommendations"))
        self.assertEqual(response.status_code, 200)
        self.assertIn("recommendations", response.data)
        self.assertIn("count", response.data)
        self.assertIn("source", response.data)
        self.assertIn("user_has_history", response.data)

    def test_GET_sans_auth_retourne_401(self):
        self.client.logout()
        response = self.client.get(reverse("recommendations"))
        self.assertEqual(response.status_code, 401)


class TestTrackInteractionView(APITestCase):

    def setUp(self):
        self.user  = create_user("track@test.com")
        self.client.force_authenticate(user=self.user)
        self.equip = create_equipement()

    @patch("apps.catalog.views._recommendation_service")
    def test_POST_vue_cree_interaction(self, mock_svc):
        mock_svc.invalidate_cache = MagicMock()
        response = self.client.post(
            reverse("track-interaction"),
            {"equipment_id": self.equip.pk, "interaction_type": "vue"}
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_POST_type_invalide_retourne_400(self):
        response = self.client.post(
            reverse("track-interaction"),
            {"equipment_id": self.equip.pk, "interaction_type": "inconnu"}
        )
        self.assertEqual(response.status_code, 400)

    def test_POST_equip_inexistant_retourne_404(self):
        response = self.client.post(
            reverse("track-interaction"),
            {"equipment_id": 99999, "interaction_type": "vue"}
        )
        self.assertEqual(response.status_code, 404)

    def test_POST_sans_champs_requis_retourne_400(self):
        response = self.client.post(reverse("track-interaction"), {})
        self.assertEqual(response.status_code, 400)

    def test_POST_sans_auth_retourne_401(self):
        self.client.logout()
        response = self.client.post(reverse("track-interaction"), {})
        self.assertEqual(response.status_code, 401)


# =============================================================================
# 5. CODES HTTP — Tableau de couverture
# =============================================================================

class TestCodesHTTP(APITestCase):

    def setUp(self):
        self.user = create_user("codes@test.com")
        self.client.force_authenticate(user=self.user)

    def test_200_list_equipements(self):
        self.assertEqual(
            self.client.get(reverse("equipement_list")).status_code, 200
        )

    def test_201_create_categorie(self):
        r = self.client.post(
            reverse("categorie-create"),
            {"nom": "Test201", "slug": "test201"}
        )
        self.assertEqual(r.status_code, 201)

    def test_400_create_equip_invalide(self):
        r = self.client.post(reverse("equipement_create"), {}, format="multipart")
        self.assertEqual(r.status_code, 400)

    def test_404_detail_inexistant(self):
        r = self.client.get(reverse("equipement_detail_get", args=[999999]))
        self.assertEqual(r.status_code, 404)

    def test_401_sans_token(self):
        self.client.logout()
        r = self.client.get(reverse("equipement_list"))
        self.assertEqual(r.status_code, 401)

    def test_204_delete_equip(self):
        equip = create_equipement()
        r = self.client.delete(reverse("equipement_delete", args=[equip.pk]))
        self.assertEqual(r.status_code, 204)