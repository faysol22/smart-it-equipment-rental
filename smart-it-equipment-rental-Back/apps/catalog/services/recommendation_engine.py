from dataclasses import dataclass
import random
from collections import Counter

@dataclass
class Equipment:
    id: int
    name: str
    category: str
    brand: str
    price_per_day: float
    is_available: bool
    tags: list[str]

@dataclass
class UserInteraction:
    user_id: int
    equipment_id: int
    interaction_type: str
    weight: float

@dataclass
class EngineResult:
    equipment_id: int
    final_score: float
    source: str

class HybridRecommender:
    """
    Moteur de recommandation basique (Mock/Heuristique).
    En production, ce moteur utiliserait du filtrage collaboratif et basé sur le contenu.
    """

    def recommend(
        self,
        user_id: int,
        user_interactions: list[UserInteraction],
        all_interactions: list[UserInteraction],
        all_equipment: list[Equipment],
    ) -> list[EngineResult]:
        
        # 1. Calcul de la popularité globale
        popularity = Counter([i.equipment_id for i in all_interactions])
        max_pop = max(popularity.values()) if popularity else 1

        # 2. Identifier les catégories préférées de l'utilisateur
        user_equip_ids = {i.equipment_id for i in user_interactions}
        user_categories = [e.category for e in all_equipment if e.id in user_equip_ids]
        pref_categories = Counter(user_categories)

        results = []
        source = "hybrid" if len(user_interactions) >= 3 else "cold_start"

        for eq in all_equipment:
            if eq.id in user_equip_ids:
                continue  # Ne pas recommander ce qu'il a déjà utilisé

            # Score de popularité (0.0 à 1.0)
            pop_score = (popularity[eq.id] / max_pop) * 0.4
            
            # Score de catégorie (affinité)
            cat_score = 0.6 if eq.category in pref_categories else 0.0
            
            # Ajout d'un peu de hasard pour la découverte
            random_noise = random.uniform(0, 0.05)
            
            final_score = pop_score + cat_score + random_noise
            
            results.append(EngineResult(
                equipment_id=eq.id,
                final_score=min(final_score, 1.0),
                source=source
            ))

        # Trier par score décroissant
        results.sort(key=lambda x: x.final_score, reverse=True)
        return results
