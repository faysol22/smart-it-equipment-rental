"""
train_recommender.py
====================
Moteur de recommandation sémantique basé sur sentence-transformers.

Contrairement à l'ancienne version (TF-IDF + LSA), ce module utilise un vrai
modèle de deep learning pré-entraîné qui COMPREND le sens des mots,
les synonymes, et fonctionne en français, arabe et anglais.

Architecture :
    Texte brut → Modèle neuronal (BERT multilingue) → Vecteur 768 dimensions
    → Similarité cosinus → Recommandations

Utilisation :
    python train_recommender.py
    python train_recommender.py --output chemin/modele.pkl
    python train_recommender.py --batch-size 16
    python train_recommender.py --device cpu
"""

import os
import sys
import logging
import argparse
from pathlib import Path
from datetime import datetime

import numpy as np
from sklearn.metrics.pairwise import cosine_similarity

try:
    import joblib
except ImportError:
    raise ImportError("Installez joblib : pip install joblib")

try:
    from sentence_transformers import SentenceTransformer
except ImportError:
    raise ImportError("Installez sentence-transformers : pip install sentence-transformers")

# ==============================================================================
# CONFIGURATION DU LOGGING
# ==============================================================================

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
    handlers=[logging.StreamHandler(sys.stdout)],
)
logger = logging.getLogger(__name__)

# ==============================================================================
# CONFIGURATION DE L'ENVIRONNEMENT DJANGO
# ==============================================================================

BASE_DIR = Path(__file__).resolve().parent.parent

if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

try:
    import django
    django.setup()
    from apps.catalog.models import Equipement
except Exception as e:
    logger.critical(f"Impossible d'initialiser Django : {e}")
    sys.exit(1)

# ==============================================================================
# PARAMÈTRES PAR DÉFAUT
# ==============================================================================

# Modèle choisi : multilingue (français + arabe + anglais + 50 langues)
# Taille  : ~420 MB (téléchargé automatiquement au premier lancement)
# VRAM    : ~500 MB (parfait pour votre RTX 2050 avec 4GB VRAM)
# Output  : vecteurs de 768 dimensions (vs 50 avec l'ancienne version LSA)
DEFAULT_MODEL_NAME  = "paraphrase-multilingual-mpnet-base-v2"

DEFAULT_MODEL_PATH  = BASE_DIR / "apps" / "catalog" / "services" / "recommender_model.pkl"
DEFAULT_BATCH_SIZE  = 32    # Nombre de textes traités simultanément par le GPU
DEFAULT_DEVICE      = None  # None = détection automatique (GPU si disponible, sinon CPU)


# ==============================================================================
# FONCTIONS UTILITAIRES
# ==============================================================================

def detect_device() -> str:
    """
    Détecte automatiquement le meilleur device disponible.

    Priorité : CUDA (GPU NVIDIA) > MPS (Apple Silicon) > CPU

    Returns:
        str: 'cuda', 'mps', ou 'cpu'
    """
    try:
        import torch
        if torch.cuda.is_available():
            gpu_name = torch.cuda.get_device_name(0)
            vram = torch.cuda.get_device_properties(0).total_memory / 1024**3
            logger.info(f"GPU détecté : {gpu_name} ({vram:.1f} GB VRAM) → utilisation CUDA")
            return "cuda"
        elif torch.backends.mps.is_available():
            logger.info("Apple Silicon détecté → utilisation MPS")
            return "mps"
        else:
            logger.info("Aucun GPU détecté → utilisation CPU")
            return "cpu"
    except ImportError:
        logger.warning("PyTorch non disponible → utilisation CPU")
        return "cpu"


def build_versioned_path(base_path: Path) -> Path:
    """
    Génère un chemin horodaté pour archiver l'ancien modèle.

    Exemple : recommender_model.pkl → recommender_model_20250115_143022.pkl

    Args:
        base_path: Chemin original du fichier modèle

    Returns:
        Path: Chemin avec timestamp avant l'extension
    """
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    return base_path.with_stem(f"{base_path.stem}_{timestamp}")


def prepare_texts(equipments) -> tuple[list[str], list[int]]:
    """
    Extrait et prépare les textes descriptifs depuis les équipements Django.

    Concatène tous les champs textuels en une phrase cohérente.
    Contrairement à TF-IDF, sentence-transformers comprend le contexte
    donc l'ordre des mots a de l'importance.

    Args:
        equipments: QuerySet Django des équipements

    Returns:
        tuple: (texts, id_mapping)
            - texts      : liste de textes (un par équipement valide)
            - id_mapping : liste des IDs BDD correspondants
    """
    texts      = []
    id_mapping = []
    ignored    = 0

    for eq in equipments:
        category_name = eq.categorie.nom if eq.categorie else ""
        tags_text     = ", ".join(eq.tags) if eq.tags else ""

        # Phrase cohérente : sentence-transformers traite mieux des phrases
        # naturelles que des mots concaténés aléatoirement
        # Contrairement à TF-IDF, l'ordre des mots compte ici
        parts = [
            eq.nom,
            f"Catégorie : {category_name}" if category_name else "",
            f"Marque : {eq.marque}"        if eq.marque     else "",
            f"Modèle : {eq.modele}"        if eq.modele     else "",
            eq.description                 if eq.description else "",
            f"Tags : {tags_text}"          if tags_text      else "",
        ]

        # Filtre les champs vides et assemble le texte final
        content = ". ".join(part for part in parts if part).strip()

        if not content:
            logger.warning(f"Équipement ID={eq.id} ignoré : aucun texte disponible.")
            ignored += 1
            continue

        texts.append(content)
        id_mapping.append(eq.id)

    if ignored > 0:
        logger.warning(f"{ignored} équipements ignorés (texte vide).")

    return texts, id_mapping


def validate_embeddings(embeddings: np.ndarray, id_mapping: list[int]) -> bool:
    """
    Valide la qualité des embeddings générés.

    Vérifie :
        1. Absence de valeurs NaN ou infinies
        2. Que les vecteurs ne sont pas tous identiques (dégénérescence)
        3. Test d'une recommandation réelle

    Args:
        embeddings  : Matrice des vecteurs (N × 768)
        id_mapping  : Liste des IDs correspondants

    Returns:
        bool: True si les embeddings sont valides
    """
    # Vérifie l'absence de valeurs invalides
    if np.any(np.isnan(embeddings)) or np.any(np.isinf(embeddings)):
        logger.error("Embeddings invalides : valeurs NaN ou infinies détectées.")
        return False

    # Vérifie que les vecteurs ne sont pas tous identiques
    # (signe que le modèle n'a pas fonctionné correctement)
    std = np.std(embeddings, axis=0).mean()
    if std < 1e-6:
        logger.error("Embeddings invalides : tous les vecteurs sont identiques.")
        return False

    # Test fonctionnel : calcule une recommandation réelle
    if len(embeddings) >= 2:
        scores      = cosine_similarity([embeddings[0]], embeddings)[0]
        top_indices = np.argsort(scores)[::-1][1:4]
        top_results = [(id_mapping[i], round(float(scores[i]), 4)) for i in top_indices]
        logger.info(f"Test recommandation (ID={id_mapping[0]}) → top 3 : {top_results}")

    logger.info(f"Validation OK — std moyenne des vecteurs : {std:.4f}")
    return True


# ==============================================================================
# FONCTION PRINCIPALE D'ENTRAÎNEMENT
# ==============================================================================

def train_recommender(
    model_name   : str  = DEFAULT_MODEL_NAME,
    model_path   : Path = DEFAULT_MODEL_PATH,
    batch_size   : int  = DEFAULT_BATCH_SIZE,
    device       : str  = None,
    keep_versions: bool = True,
) -> bool:
    """
    Génère les embeddings sémantiques avec sentence-transformers et sauvegarde le modèle.

    Différence clé avec l'ancienne version LSA :
        - LSA          : compare des fréquences de mots (statistiques)
        - Ce module    : comprend le sens, les synonymes, le contexte (deep learning)

    Args:
        model_name    : Nom du modèle Hugging Face à utiliser
        model_path    : Chemin de sauvegarde du fichier .pkl
        batch_size    : Nombre de textes traités simultanément (adapté à votre GPU)
        device        : 'cuda', 'cpu', ou None (détection automatique)
        keep_versions : Si True, archive l'ancien modèle avant d'écraser

    Returns:
        bool: True si l'entraînement a réussi, False sinon
    """

    logger.info("=" * 60)
    logger.info("DÉMARRAGE — MOTEUR DE RECOMMANDATION (sentence-transformers)")
    logger.info("=" * 60)

    # ==========================================================================
    # ÉTAPE 1 : DÉTECTION DU DEVICE
    # ==========================================================================

    selected_device = device or detect_device()

    # ==========================================================================
    # ÉTAPE 2 : RÉCUPÉRATION DES DONNÉES DJANGO
    # ==========================================================================

    logger.info("Étape 1/5 — Récupération des équipements depuis la BDD...")

    try:
        # select_related('categorie') : une seule requête SQL avec JOIN
        equipments = Equipement.objects.all().select_related("categorie")
        total      = equipments.count()

        if total == 0:
            logger.error("Le catalogue est vide. Entraînement impossible.")
            return False

        logger.info(f"{total} équipements trouvés.")

    except Exception as e:
        logger.error(f"Erreur d'accès à la base de données : {e}")
        return False

    # ==========================================================================
    # ÉTAPE 3 : PRÉPARATION DES TEXTES
    # ==========================================================================

    logger.info("Étape 2/5 — Préparation des textes...")

    texts, id_mapping = prepare_texts(equipments)

    if not texts:
        logger.error("Aucun texte valide extrait. Entraînement impossible.")
        return False

    logger.info(f"{len(texts)} textes prêts pour l'encodage.")
    logger.info(f"Exemple de texte préparé :\n  → {texts[0][:120]}...")

    # ==========================================================================
    # ÉTAPE 4 : CHARGEMENT DU MODÈLE IA
    # ==========================================================================

    logger.info(f"Étape 3/5 — Chargement du modèle : {model_name}")
    logger.info("(Le modèle sera téléchargé automatiquement si absent — ~420 MB)")

    try:
        # SentenceTransformer charge un modèle BERT multilingue pré-entraîné
        # sur des milliards de phrases dans 50+ langues
        # Le modèle est mis en cache localement après le premier téléchargement
        model = SentenceTransformer(model_name, device=selected_device)

        logger.info(f"Modèle chargé sur : {selected_device.upper()}")
        logger.info(f"Dimension des vecteurs : {model.get_sentence_embedding_dimension()}")

    except Exception as e:
        logger.error(f"Impossible de charger le modèle '{model_name}' : {e}")
        logger.error("Vérifiez votre connexion internet pour le téléchargement.")
        return False

    # ==========================================================================
    # ÉTAPE 5 : GÉNÉRATION DES EMBEDDINGS (LE VRAI TRAVAIL IA)
    # ==========================================================================

    logger.info(f"Étape 4/5 — Encodage de {len(texts)} équipements...")
    logger.info(f"Batch size : {batch_size} (ajustez selon votre VRAM disponible)")

    try:
        # model.encode() passe chaque texte dans le réseau de neurones BERT
        # et produit un vecteur de 768 dimensions qui encode le SENS du texte
        #
        # Exemple de ce que le modèle comprend :
        #   "vélo de sport"   ↔  "bicyclette sportive"   → similarité ~0.92
        #   "micro de studio" ↔  "microphone d'enregistrement" → ~0.88
        #   "vélo"            ↔  "microphone"            → ~0.12
        #
        # show_progress_bar : affiche une barre de progression
        # batch_size=32     : traite 32 textes à la fois (adapté RTX 2050 4GB)
        # convert_to_numpy  : retourne un np.ndarray plutôt qu'un tensor PyTorch
        # normalize_embeddings : normalise les vecteurs → similarité cosinus = produit scalaire
        embeddings = model.encode(
            texts,
            show_progress_bar     = True,
            batch_size            = batch_size,
            convert_to_numpy      = True,
            normalize_embeddings  = True,   # Optimisation : cosine_sim = np.dot après normalisation
        )

        logger.info(f"Embeddings générés : {embeddings.shape[0]} × {embeddings.shape[1]} dimensions")

    except RuntimeError as e:
        if "out of memory" in str(e).lower():
            logger.error(
                f"Mémoire GPU insuffisante. Réessayez avec --batch-size {batch_size // 2}"
            )
        else:
            logger.error(f"Erreur GPU : {e}")
        return False
    except Exception as e:
        logger.error(f"Erreur lors de l'encodage : {e}")
        return False

    # ==========================================================================
    # ÉTAPE 6 : VALIDATION
    # ==========================================================================

    logger.info("Étape 5/5 — Validation des embeddings...")

    if not validate_embeddings(embeddings, id_mapping):
        logger.error("Validation échouée. Sauvegarde annulée.")
        return False

    # ==========================================================================
    # SAUVEGARDE DU MODÈLE
    # ==========================================================================

    logger.info("Sauvegarde du modèle...")

    try:
        model_path = Path(model_path)
        model_path.parent.mkdir(parents=True, exist_ok=True)

        # Archive l'ancien modèle avant d'écraser
        if keep_versions and model_path.exists():
            archived = build_versioned_path(model_path)
            model_path.rename(archived)
            logger.info(f"Ancien modèle archivé : {archived.name}")

        # Dictionnaire complet pour faire des recommandations sans réentraînement
        model_data = {

            # Les vecteurs sémantiques de tous les équipements
            # float32 : moitié moins de mémoire que float64, précision suffisante
            "embeddings"  : embeddings.astype(np.float32),

            # Correspondance index → ID BDD
            # Exemple : id_mapping[42] = 157 signifie que la ligne 42 = équipement ID 157
            "id_mapping"  : id_mapping,

            # Nom du modèle utilisé pour encoder de nouvelles requêtes
            # IMPORTANT : le service de recommandation doit utiliser le MÊME modèle
            "model_name"  : model_name,

            # Métadonnées pour audit, débogage et monitoring
            "metadata": {
                "trained_at"          : datetime.now().isoformat(),
                "n_equipments"        : len(texts),
                "embedding_dim"       : int(embeddings.shape[1]),
                "model_name"          : model_name,
                "device_used"         : selected_device,
                "batch_size"          : batch_size,
                "normalized"          : True,
                "approach"            : "sentence-transformers (deep learning)",
            },
        }

        # joblib est plus rapide que pickle pour les grandes matrices numpy
        # compress=3 : bon compromis vitesse/taille de fichier
        joblib.dump(model_data, model_path, compress=3)

        file_size_mb = model_path.stat().st_size / 1024**2

        logger.info("=" * 60)
        logger.info("ENTRAÎNEMENT TERMINÉ AVEC SUCCÈS")
        logger.info(f"  Modèle IA         : {model_name}")
        logger.info(f"  Équipements       : {len(texts)}")
        logger.info(f"  Dimensions        : {embeddings.shape[1]}")
        logger.info(f"  Device utilisé    : {selected_device.upper()}")
        logger.info(f"  Fichier sauvegardé: {model_path}")
        logger.info(f"  Taille du fichier : {file_size_mb:.1f} MB")
        logger.info("=" * 60)

        return True

    except PermissionError:
        logger.error(f"Permission refusée : impossible d'écrire dans {model_path.parent}")
        return False
    except OSError as e:
        logger.error(f"Erreur système lors de la sauvegarde : {e}")
        return False
    except Exception as e:
        logger.error(f"Erreur inattendue : {e}")
        return False


# ==============================================================================
# SERVICE DE RECOMMANDATION (utilisé dans les vues Django)
# ==============================================================================

class RecommendationService:
    """
    Service de recommandation à intégrer dans les vues Django.

    Charge le modèle une seule fois en mémoire et réutilise les embeddings
    pré-calculés pour des recommandations en temps réel (< 10ms).

    Utilisation dans une vue Django :
        service = RecommendationService()
        results = service.get_similar(equipment_id=42, top_n=5)
    """

    def __init__(self, model_path: Path = DEFAULT_MODEL_PATH):
        self._model_path  = Path(model_path)
        self._model_data  = None   # Chargé à la première utilisation (lazy loading)
        self._st_model    = None   # Modèle sentence-transformers (pour nouvelles requêtes)

    def _load(self):
        """Charge le modèle en mémoire (une seule fois)."""
        if self._model_data is not None:
            return

        if not self._model_path.exists():
            raise FileNotFoundError(
                f"Modèle introuvable : {self._model_path}\n"
                f"Lancez d'abord : python train_recommender.py"
            )

        logger.info(f"Chargement du modèle depuis {self._model_path}...")
        self._model_data = joblib.load(self._model_path)
        logger.info("Modèle chargé en mémoire.")

    def get_similar(self, equipment_id: int, top_n: int = 5) -> list[dict]:
        """
        Retourne les équipements les plus similaires à un équipement donné.

        Utilise les embeddings pré-calculés → très rapide (< 10ms).

        Args:
            equipment_id : ID BDD de l'équipement de référence
            top_n        : Nombre de recommandations à retourner

        Returns:
            list[dict]: [{'id': 42, 'score': 0.95}, ...]
                - id    : ID de l'équipement similaire
                - score : score de similarité entre 0 (différent) et 1 (identique)
        """
        self._load()

        embeddings = self._model_data["embeddings"]
        id_mapping = self._model_data["id_mapping"]

        # Vérifie que l'équipement existe dans le modèle
        if equipment_id not in id_mapping:
            logger.warning(f"ID={equipment_id} absent du modèle. Réentraînement nécessaire.")
            return []

        # Récupère le vecteur de l'équipement consulté
        idx            = id_mapping.index(equipment_id)
        query_vector   = embeddings[idx:idx+1]   # Shape (1, 768)

        # Calcule la similarité cosinus avec TOUS les équipements
        # (rapide car les embeddings sont normalisés → simple produit scalaire)
        scores = cosine_similarity(query_vector, embeddings)[0]

        # Trie par score décroissant et exclut l'équipement lui-même (index 0)
        top_indices = np.argsort(scores)[::-1]
        top_indices = [i for i in top_indices if i != idx][:top_n]

        return [
            {
                "id"   : id_mapping[i],
                "score": round(float(scores[i]), 4),
            }
            for i in top_indices
        ]

    def encode_query(self, query_text: str, top_n: int = 5) -> list[dict]:
        """
        Recommande des équipements à partir d'un texte libre (recherche sémantique).

        Utile pour une barre de recherche intelligente : l'utilisateur tape
        "quelque chose pour enregistrer de la musique" et obtient des micros,
        interfaces audio, casques studio...

        Args:
            query_text : Texte de recherche libre (en français, arabe ou anglais)
            top_n      : Nombre de résultats à retourner

        Returns:
            list[dict]: [{'id': 42, 'score': 0.87}, ...]
        """
        self._load()

        # Charge le modèle sentence-transformers si pas encore fait
        if self._st_model is None:
            model_name     = self._model_data.get("model_name", DEFAULT_MODEL_NAME)
            self._st_model = SentenceTransformer(model_name)

        # Encode le texte de recherche avec le MÊME modèle que l'entraînement
        query_embedding = self._st_model.encode(
            [query_text],
            normalize_embeddings=True,
            convert_to_numpy=True,
        )

        embeddings = self._model_data["embeddings"]
        id_mapping = self._model_data["id_mapping"]

        # Calcule la similarité entre la recherche et tous les équipements
        scores      = cosine_similarity(query_embedding, embeddings)[0]
        top_indices = np.argsort(scores)[::-1][:top_n]

        return [
            {
                "id"   : id_mapping[i],
                "score": round(float(scores[i]), 4),
            }
            for i in top_indices
        ]


# ==============================================================================
# INTERFACE EN LIGNE DE COMMANDE
# ==============================================================================

def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Entraîne le moteur de recommandation sémantique (sentence-transformers)."
    )
    parser.add_argument(
        "--output", "-o",
        type=Path,
        default=DEFAULT_MODEL_PATH,
        help=f"Chemin de sauvegarde (défaut : {DEFAULT_MODEL_PATH})"
    )
    parser.add_argument(
        "--model", "-m",
        type=str,
        default=DEFAULT_MODEL_NAME,
        help=f"Modèle Hugging Face à utiliser (défaut : {DEFAULT_MODEL_NAME})"
    )
    parser.add_argument(
        "--batch-size", "-b",
        type=int,
        default=DEFAULT_BATCH_SIZE,
        help=f"Batch size pour l'encodage GPU (défaut : {DEFAULT_BATCH_SIZE})"
    )
    parser.add_argument(
        "--device", "-d",
        type=str,
        default=None,
        choices=["cuda", "cpu", "mps"],
        help="Device à utiliser (défaut : détection automatique)"
    )
    parser.add_argument(
        "--no-versioning",
        action="store_true",
        help="Désactive l'archivage de l'ancien modèle"
    )
    return parser.parse_args()


# ==============================================================================
# POINT D'ENTRÉE
# ==============================================================================

if __name__ == "__main__":
    args = parse_args()

    success = train_recommender(
        model_name    = args.model,
        model_path    = args.output,
        batch_size    = args.batch_size,
        device        = args.device,
        keep_versions = not args.no_versioning,
    )

    # Code de retour OS : 0 = succès, 1 = échec (utile pour CI/CD)
    sys.exit(0 if success else 1)