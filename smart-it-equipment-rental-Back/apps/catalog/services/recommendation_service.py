

"""
recommendation_service.py
==========================
Service de recommandation sémantique basé sur sentence-transformers.

Compatible avec le modèle généré par train_recommender.py.

Fonctionnalités :
    - Recommandations personnalisées par profil utilisateur
    - Boost de récence (favorise les équipements récents)
    - Filtre de disponibilité (DISPONIBLE uniquement)
    - Fallback sur les items populaires si pas d'historique
    - Recherche sémantique par texte libre
    - Singleton : modèle chargé une seule fois en mémoire
    - [NOUVEAU] Métriques d'évaluation (Precision@K, Recall@K, Coverage)
    - [NOUVEAU] Logging des temps de réponse
"""

import os
import time
import logging
import numpy as np
from django.conf import settings
from django.utils import timezone
from django.db.models import Count
from sklearn.metrics.pairwise import cosine_similarity

try:
    import joblib
except ImportError:
    raise ImportError("Installez joblib : pip install joblib")

try:
    from sentence_transformers import SentenceTransformer
except ImportError:
    raise ImportError("Installez sentence-transformers : pip install sentence-transformers")

from ..models import UserInteraction, Equipement

logger = logging.getLogger(__name__)


class SemanticRecommendationService:
    """
    Service de recommandation sémantique avec sentence-transformers.

    Améliorations vs l'ancienne version LSA :
        - Compréhension réelle du sens (synonymes, contexte, multilingue)
        - Vecteurs 768 dimensions (vs 50 avec LSA)
        - Compatible français, arabe et anglais nativement
        - Recherche sémantique par texte libre (nouvelle fonctionnalité)
        - [NOUVEAU] Métriques d'évaluation intégrées
        - [NOUVEAU] Logging des temps de réponse

    Pattern Singleton :
        Le modèle (~420 MB) est chargé une seule fois en mémoire de classe
        et réutilisé pour toutes les requêtes → performances optimales.

    Utilisation dans une vue Django :
        service = SemanticRecommendationService()
        results = service.recommend(user_id=42, top_n=8)
        results = service.search("micro pour enregistrement studio")
        metrics = service.evaluate(test_user_ids=[1, 2, 3], k=8)
    """

    # ── Singleton : partagé entre toutes les instances ──────────────────────
    _model_data = None   # Embeddings + id_mapping + metadata
    _st_model   = None   # Modèle sentence-transformers (pour encode_query)
    # ────────────────────────────────────────────────────────────────────────

    def __init__(self):
        self.model_path = os.path.join(
            settings.BASE_DIR,
            "apps", "catalog", "services", "recommender_model.pkl"
        )

        # Charge le modèle une seule fois (Singleton)
        if SemanticRecommendationService._model_data is None:
            logger.info("Chargement du modèle de recommandation en mémoire...")
            SemanticRecommendationService._model_data = self._load_model()

        self.model_data = SemanticRecommendationService._model_data

    # ==========================================================================
    # CHARGEMENT DU MODÈLE
    # ==========================================================================

    def _load_model(self) -> dict | None:
        """
        Charge le fichier modèle généré par train_recommender.py.

        Returns:
            dict: données du modèle, ou None si le fichier est introuvable
        """
        if not os.path.exists(self.model_path):
            logger.error(
                f"Modèle introuvable : {self.model_path}\n"
                f"Lancez d'abord : python train_recommender.py"
            )
            return None

        try:
            data       = joblib.load(self.model_path)
            model_name = data.get("model_name", "inconnu")
            n_items    = len(data.get("id_mapping", []))
            dim        = data.get("embeddings", np.array([])).shape[-1]

            logger.info(f"Modèle chargé — {n_items} équipements | {dim} dimensions | {model_name}")
            return data

        except Exception as e:
            logger.error(f"Erreur lors du chargement du modèle : {e}")
            return None

    def _get_st_model(self) -> SentenceTransformer | None:
        """
        Charge le modèle sentence-transformers (lazy loading).
        Utilisé uniquement pour encode_query() et search().

        Returns:
            SentenceTransformer | None
        """
        if SemanticRecommendationService._st_model is not None:
            return SemanticRecommendationService._st_model

        if self.model_data is None:
            return None

        try:
            model_name = self.model_data.get("model_name", "paraphrase-multilingual-mpnet-base-v2")
            logger.info(f"Chargement du modèle sentence-transformers : {model_name}")
            SemanticRecommendationService._st_model = SentenceTransformer(model_name)
            return SemanticRecommendationService._st_model
        except Exception as e:
            logger.error(f"Impossible de charger sentence-transformers : {e}")
            return None

    # ==========================================================================
    # RECOMMANDATION PERSONNALISÉE
    # ==========================================================================

    def recommend(self, user_id: int, top_n: int = 8) -> list[dict]:
        """
        Génère des recommandations personnalisées pour un utilisateur.

        Algorithme :
            1. Récupère l'historique d'interactions de l'utilisateur
            2. Construit un profil sémantique (moyenne pondérée des embeddings)
            3. Calcule la similarité cosinus avec tous les équipements
            4. Applique le boost de récence et le filtre de disponibilité
            5. Retourne les top_n équipements les plus pertinents

        Args:
            user_id : ID de l'utilisateur Django
            top_n   : Nombre de recommandations à retourner

        Returns:
            list[dict]: [{'item': Equipement, 'score': 0.95}, ...]
        """
        # ── [NOUVEAU] Démarrage du chronomètre ────────────────────────────
        start_time = time.perf_counter()

        if self.model_data is None:
            logger.warning("Modèle non chargé → fallback populaire.")
            return self._get_popular_fallback(top_n)

        # ── Étape 1 : Récupération de l'historique ────────────────────────
        interactions = UserInteraction.objects.filter(user_id=user_id)

        if not interactions.exists():
            logger.info(f"Aucune interaction pour user_id={user_id} → fallback populaire.")
            return self._get_popular_fallback(top_n)

        # ── Étape 2 : Construction du profil sémantique utilisateur ───────
        user_vectors = []
        user_weights = []

        INTERACTION_WEIGHTS = {
            "location"   : 3.0,
            "reservation": 2.0,
            "view"       : 1.0,
        }

        embeddings = self.model_data["embeddings"]
        id_mapping = self.model_data["id_mapping"]

        for inter in interactions:
            weight = INTERACTION_WEIGHTS.get(inter.interaction_type, 1.0)

            try:
                idx    = id_mapping.index(inter.equipment_id)
                vector = embeddings[idx]
                user_vectors.append(vector * weight)
                user_weights.append(weight)
            except (ValueError, IndexError):
                logger.debug(f"equipment_id={inter.equipment_id} absent du modèle.")
                continue

        if not user_vectors:
            logger.info(f"Aucun vecteur valide pour user_id={user_id} → fallback populaire.")
            return self._get_popular_fallback(top_n)

        # Profil utilisateur = moyenne pondérée
        user_profile = np.average(
            user_vectors,
            axis=0,
            weights=user_weights
        ).reshape(1, -1)

        # ── Étape 3 : Calcul des similarités ──────────────────────────────
        similarities = cosine_similarity(user_profile, embeddings)[0]

        # ── Étape 4 : Filtrage et scoring final ───────────────────────────
        interacted_ids = set(interactions.values_list("equipment_id", flat=True))
        now            = timezone.now()

        equipments_meta = Equipement.objects.filter(
            id__in=id_mapping
        ).values("id", "statut", "date_creation")

        meta_dict = {m["id"]: m for m in equipments_meta}
        results   = []

        for idx, similarity in enumerate(similarities):
            equip_id = id_mapping[idx]
            meta     = meta_dict.get(equip_id)

            if not meta or meta["statut"] != "DISPONIBLE":
                continue

            if equip_id in interacted_ids:
                continue

            days_old      = (now - meta["date_creation"]).days
            recency_boost = 0.15 / (1 + (days_old / 30))
            final_score   = float(similarity) + recency_boost

            results.append({"id": equip_id, "score": final_score})

        # ── Étape 5 : Tri et récupération des objets Django ───────────────
        results.sort(key=lambda x: x["score"], reverse=True)
        top_results = results[:top_n]

        if not top_results:
            logger.info(f"Aucun résultat après filtrage pour user_id={user_id} → fallback.")
            return self._get_popular_fallback(top_n)

        top_ids     = [r["id"] for r in top_results]
        score_map   = {r["id"]: r["score"] for r in top_results}
        equipements = Equipement.objects.filter(id__in=top_ids)
        equip_map   = {eq.id: eq for eq in equipements}

        final_list = []
        for equip_id in top_ids:
            if equip_id in equip_map:
                final_list.append({
                    "item" : equip_map[equip_id],
                    "score": round(score_map[equip_id], 4),
                })

        # ── [NOUVEAU] Logging du temps de réponse ─────────────────────────
        elapsed_ms = (time.perf_counter() - start_time) * 1000
        logger.info(
            f"[PERF] recommend() | user_id={user_id} | "
            f"{len(final_list)} résultats | {elapsed_ms:.2f}ms"
        )

        return final_list

    # ==========================================================================
    # RECHERCHE SÉMANTIQUE PAR TEXTE LIBRE
    # ==========================================================================

    def search(self, query: str, top_n: int = 8) -> list[dict]:
        """
        Recherche sémantique par texte libre.

        Fonctionne en français, arabe et anglais.

        Args:
            query  : Texte de recherche (phrase libre, mots-clés, description)
            top_n  : Nombre de résultats à retourner

        Returns:
            list[dict]: [{'item': Equipement, 'score': 0.87}, ...]
        """
        # ── [NOUVEAU] Démarrage du chronomètre ────────────────────────────
        start_time = time.perf_counter()

        if self.model_data is None:
            logger.warning("Modèle non chargé → recherche impossible.")
            return []

        if not query or not query.strip():
            return []

        st_model = self._get_st_model()
        if st_model is None:
            logger.error("Modèle sentence-transformers indisponible.")
            return []

        try:
            query_embedding = st_model.encode(
                [query.strip()],
                normalize_embeddings=True,
                convert_to_numpy=True,
            )
        except Exception as e:
            logger.error(f"Erreur lors de l'encodage de la requête : {e}")
            return []

        embeddings = self.model_data["embeddings"]
        id_mapping = self.model_data["id_mapping"]

        similarities = cosine_similarity(query_embedding, embeddings)[0]
        top_indices  = np.argsort(similarities)[::-1]

        available_ids = set(
            Equipement.objects.filter(
                id__in=id_mapping,
                statut="DISPONIBLE"
            ).values_list("id", flat=True)
        )

        results = []
        for idx in top_indices:
            equip_id = id_mapping[idx]
            if equip_id not in available_ids:
                continue
            results.append({"id": equip_id, "score": float(similarities[idx])})
            if len(results) >= top_n:
                break

        top_ids     = [r["id"] for r in results]
        score_map   = {r["id"]: r["score"] for r in results}
        equipements = Equipement.objects.filter(id__in=top_ids)
        equip_map   = {eq.id: eq for eq in equipements}

        final_list = [
            {
                "item" : equip_map[equip_id],
                "score": round(score_map[equip_id], 4),
            }
            for equip_id in top_ids
            if equip_id in equip_map
        ]

        # ── [NOUVEAU] Logging du temps de réponse ─────────────────────────
        elapsed_ms = (time.perf_counter() - start_time) * 1000
        logger.info(
            f"[PERF] search() | query='{query[:40]}' | "
            f"{len(final_list)} résultats | {elapsed_ms:.2f}ms"
        )

        return final_list

    # ==========================================================================
    # [NOUVEAU] MÉTRIQUES D'ÉVALUATION
    # ==========================================================================

    def evaluate(self, test_user_ids: list[int], k: int = 8) -> dict:
        """
        Évalue la qualité des recommandations sur un ensemble d'utilisateurs test.

        Métriques calculées :
            - Precision@K  : parmi les K recommandations, combien sont pertinentes ?
                             Exemple : 3 bonnes recommandations sur 8 → Precision = 0.375
            - Recall@K     : parmi tous les items pertinents, combien sont trouvés ?
                             Exemple : retrouve 3 items sur 5 aimés → Recall = 0.60
            - Coverage     : % du catalogue effectivement recommandé
                             Exemple : 120 équipements distincts recommandés sur 200 → 0.60

        Utilisation pour le rapport PFE :
            service = SemanticRecommendationService()
            metrics = service.evaluate(test_user_ids=[1, 2, 3, 4, 5], k=8)
            print(metrics)
            # {
            #   'precision_at_k': 0.3125,
            #   'recall_at_k'   : 0.5833,
            #   'coverage'      : 0.4200,
            #   'n_users_tested': 5,
            #   'k'             : 8
            # }

        Args:
            test_user_ids : Liste des IDs utilisateurs à tester
            k             : Nombre de recommandations à générer par utilisateur

        Returns:
            dict: métriques agrégées sur tous les utilisateurs testés
        """
        start_time = time.perf_counter()

        precision_scores = []
        recall_scores    = []
        all_recommended  = set()   # Pour calculer la couverture du catalogue

        for user_id in test_user_ids:

            # Ground truth : équipements que l'utilisateur a réellement loués
            # On utilise "location" car c'est le signal d'intérêt le plus fort
            relevant_ids = set(
                UserInteraction.objects
                .filter(user_id=user_id, interaction_type="location")
                .values_list("equipment_id", flat=True)
            )

            # Ignore les utilisateurs sans historique de location
            if not relevant_ids:
                logger.debug(f"user_id={user_id} ignoré : aucune location dans l'historique.")
                continue

            # Génère les recommandations pour cet utilisateur
            recommended    = self.recommend(user_id, top_n=k)
            recommended_ids = set(r["item"].id for r in recommended)
            all_recommended.update(recommended_ids)

            # Precision@K = nombre de hits / K
            # Un "hit" = un item recommandé qui est dans les items pertinents
            hits = len(recommended_ids & relevant_ids)
            precision_scores.append(hits / k if k > 0 else 0)

            # Recall@K = nombre de hits / total des items pertinents
            recall_scores.append(hits / len(relevant_ids) if relevant_ids else 0)

            logger.debug(
                f"user_id={user_id} | hits={hits}/{k} | "
                f"precision={hits/k:.3f} | recall={hits/len(relevant_ids):.3f}"
            )

        # Coverage = % du catalogue disponible effectivement recommandé
        total_available = Equipement.objects.filter(statut="DISPONIBLE").count()
        coverage = len(all_recommended) / total_available if total_available > 0 else 0.0

        # Agrégation des métriques
        metrics = {
            "precision_at_k" : round(float(np.mean(precision_scores)), 4) if precision_scores else 0.0,
            "recall_at_k"    : round(float(np.mean(recall_scores)), 4)    if recall_scores    else 0.0,
            "coverage"       : round(coverage, 4),
            "n_users_tested" : len(precision_scores),
            "k"              : k,
        }

        # ── Logging du temps d'évaluation ─────────────────────────────────
        elapsed_ms = (time.perf_counter() - start_time) * 1000
        logger.info(
            f"[EVAL] Évaluation terminée | "
            f"users={len(precision_scores)} | "
            f"Precision@{k}={metrics['precision_at_k']} | "
            f"Recall@{k}={metrics['recall_at_k']} | "
            f"Coverage={metrics['coverage']} | "
            f"{elapsed_ms:.2f}ms"
        )

        return metrics

    # ==========================================================================
    # FALLBACK : ÉQUIPEMENTS POPULAIRES
    # ==========================================================================

    def _get_popular_fallback(self, top_n: int = 8) -> list[dict]:
        """
        Retourne les équipements les plus populaires disponibles.

        Utilisé quand :
            - L'utilisateur n'a pas d'historique
            - Aucun résultat après filtrage
            - Le modèle n'est pas chargé

        Args:
            top_n: Nombre d'équipements à retourner

        Returns:
            list[dict]: [{'item': Equipement, 'score': 0.0}, ...]
        """
        start_time = time.perf_counter()

        popular_ids = (
            UserInteraction.objects
            .filter(interaction_type="location")
            .values("equipment_id")
            .annotate(count=Count("id"))
            .order_by("-count")[:top_n * 3]
        )

        ids   = [p["equipment_id"] for p in popular_ids]
        items = Equipement.objects.filter(
            id__in=ids,
            statut="DISPONIBLE"
        ).order_by("-date_creation")[:top_n]

        if items.count() < top_n:
            items = Equipement.objects.filter(
                statut="DISPONIBLE"
            ).order_by("-date_creation")[:top_n]

        final_list = [{"item": it, "score": 0.0} for it in items]

        # ── [NOUVEAU] Logging du temps de réponse ─────────────────────────
        elapsed_ms = (time.perf_counter() - start_time) * 1000
        logger.info(
            f"[PERF] _get_popular_fallback() | "
            f"{len(final_list)} résultats | {elapsed_ms:.2f}ms"
        )

        return final_list

