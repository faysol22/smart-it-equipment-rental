/**
 * @file ragService.ts
 * @description RAG (Retrieval-Augmented Generation) Service
 *
 * Fetches real-time data from all platform APIs and builds a
 * structured knowledge base to be injected into Gemini's system prompt.
 * This allows the chatbot to answer questions based on live data.
 */

import { getEquipmentCatalog, getCategories, getLifecycleStats } from '@/services/AdminApi';
import { getTarifs, getMesDemandes } from '@/services/locationExterneApi';
import { notificationService } from '@/services/notificationService';

export interface RagKnowledgeBase {
  equipments: string;
  categories: string;
  tariffs: string;
  stats: string;
  userRentals: string;
  notifications: string;
  businessRules: string;
  lastUpdated: string;
}

/**
 * Safely calls an API and returns formatted text, or a fallback message.
 */
async function safeCall<T>(
  apiCall: () => Promise<{ data: any }>,
  formatter: (data: any) => string,
  fallback: string
): Promise<string> {
  try {
    const res = await apiCall();
    return formatter(res.data) || fallback;
  } catch {
    return fallback;
  }
}

/**
 * Fetches the equipment catalog and formats it for the AI.
 */
async function fetchEquipments(): Promise<string> {
  return safeCall(
    () => getEquipmentCatalog({ page_size: 100 }),
    (data) => {
      const items = data.results || data;
      if (!items?.length) return 'Aucun équipement disponible actuellement.';

      const lines = items.map((eq: any) => {
        const prix = eq.prix_location_jour ?? eq.prix_jour ?? eq.prix ?? 'N/A';
        const statut = eq.statut || 'N/A';
        const cat = eq.categorie_nom || eq.categorie || 'N/A';
        return `  • ${eq.nom} | Marque: ${eq.marque || 'N/A'} | Modèle: ${eq.modele || 'N/A'} | Prix: ${prix} DT/jour | Statut: ${statut} | Catégorie: ${cat}`;
      });

      const available = items.filter((e: any) => e.statut === 'DISPONIBLE').length;
      return `Total: ${items.length} équipements (${available} disponibles)\n${lines.join('\n')}`;
    },
    'Catalogue non disponible.'
  );
}

/**
 * Fetches categories and formats them.
 */
async function fetchCategories(): Promise<string> {
  return safeCall(
    () => getCategories(),
    (data) => {
      const items = data.results || data;
      if (!items?.length) return 'Aucune catégorie disponible.';
      return items.map((c: any) => `  • ${c.nom}${c.description ? ` : ${c.description}` : ''}`).join('\n');
    },
    'Catégories non disponibles.'
  );
}

/**
 * Fetches dynamic tariffs.
 */
async function fetchTariffs(): Promise<string> {
  return safeCall(
    () => getTarifs(),
    (data) => {
      const items = data.results || data;
      if (!items?.length) return 'Aucun tarif spécial disponible. Tarif standard appliqué.';

      return items.map((t: any) => {
        const max = t.duree_max_jours ? `${t.duree_max_jours} j` : '∞';
        return `  • ${t.nom}: ${t.remise_pct}% de remise pour ${t.duree_min_jours}–${max}`;
      }).join('\n');
    },
    'Tarifs non disponibles. Pas de remises actives.'
  );
}

/**
 * Fetches lifecycle / park statistics.
 */
async function fetchStats(): Promise<string> {
  return safeCall(
    () => getLifecycleStats(),
    (data) => {
      if (!data) return 'Statistiques non disponibles.';
      return [
        `  • Total équipements: ${data.total ?? 'N/A'}`,
        `  • En service: ${data.inService ?? 'N/A'}`,
        `  • En maintenance: ${data.maintenance ?? 'N/A'}`,
        `  • Hors service: ${data.outOfService ?? 'N/A'}`,
        `  • Score de santé moyen: ${data.avgHealthScore?.toFixed(0) ?? 'N/A'}/100`,
      ].join('\n');
    },
    'Statistiques du parc non disponibles.'
  );
}

/**
 * Fetches the current user's rental history (for personalized help).
 */
async function fetchUserRentals(): Promise<string> {
  return safeCall(
    () => getMesDemandes(),
    (data) => {
      const items = data.results || data;
      if (!items?.length) return 'Aucune location en cours ou passée.';

      const recent = items.slice(0, 5); // only last 5
      return recent.map((r: any) => {
        return `  • Location #${r.id}: ${r.noms_equipements || 'Équipement'} | Du ${r.date_debut} au ${r.date_fin} | Statut: ${r.statut} | Montant: ${r.montant_ttc} DT`;
      }).join('\n');
    },
    'Aucune location trouvée.'
  );
}

/**
 * Fetches recent notifications for the user.
 */
async function fetchNotifications(): Promise<string> {
  return safeCall(
    () => notificationService.getMesNotifications({ per_page: 5 }).then((data) => ({ data })),
    (data) => {
      const items = data.results || data;
      if (!items?.length) return 'Aucune notification récente.';
      return items.map((n: any) => `  • [${n.created_at}] ${n.titre}: ${n.message}`).join('\n');
    },
    'Notifications indisponibles.'
  );
}

/**
 * Business rules - encyclopedia for the AI.
 */
function getBusinessRules(): string {
  return `
  STRUCTURE DE LA PLATEFORME (IT PARK) :
    • Locations Externes (B2B/Clients) : Flux commercial complet (Demande -> Devis -> Signature -> Paiement -> Livraison -> Retour).
    • Locations Internes (Employés) : Attribution directe de matériel de travail. Pas de facturation, mais suivi de l'état et de la localisation obligatoire.
    • Hiérarchie : 
        - Administrateur : Supervise tout, gère les accès et les configurations globales.
        - Responsable IT : Gestionnaire opérationnel du parc, valide les demandes, déclare les pénalités, planifie la maintenance.
        - Technicien : Exécute les maintenances, vérifie l'état du matériel au retour.
        - Client / Employé : Utilisateurs finaux.

  MAINTENANCE & ÉTAT DU MATÉRIEL :
    • 3 Types de Maintenance : Préventive (planifiée), Curative (réparation), Évolutive (mise à jour hardware).
    • Health Score (0-100) : Calculé selon l'âge, les cycles d'utilisation et l'historique de panne. 
    • Un score < 40 déclenche une mise en maintenance automatique ou une proposition de remplacement.

  FINANCES, FACTURATION & PÉNALITÉS :
    • Monnaie : Dinars Tunisiens (DT). TVA à 19%.
    • Retards de Paiement : Après 3 relances, suspension automatique du compte client.
    • Retards de Restitution (RÈGLE D'OR) : Pénalité = 200% du prix journalier. Calculé à minuit chaque jour de retard.
    • Trust Score : -5 points par jour de retard. En dessous de 50, le client ne peut plus louer.

  SÉCURITÉ & LOGISTIQUE :
    • QR Code : Chaque équipement possède un QR Code UUID unique. Indispensable pour l'inventaire et les retours.
    • Livraison : Gérée par la flotte IT Park ou retrait au siège (Berges du Lac, Tunis).
    • Assurance : Tous les équipements sont assurés contre le vol, mais une franchise reste à charge en cas de négligence.

  FOIRE AUX QUESTIONS (FAQ) POUR L'IA :
    - "Comment réserver ?" -> Catalogue -> Choisir dates -> Valider panier -> Attendre validation IT.
    - "Où est ma facture ?" -> Espace Client -> Mes Locations -> Télécharger facture (après paiement).
    - "J'ai cassé l'écran, que faire ?" -> Déclarer incident via le Chat ou l'Espace Client -> Le technicien évaluera les frais.
    - "Mon score est de 40, pourquoi ?" -> Trop de retards accumulés. Il faut être ponctuel pour remonter.
  `.trim();
}

/**
 * Main function: builds the complete RAG knowledge base.
 */
export async function buildRagKnowledgeBase(isClient: boolean = false): Promise<RagKnowledgeBase> {
  const results = await Promise.allSettled([
    fetchEquipments(),
    fetchCategories(),
    fetchTariffs(),
    fetchStats(),
    isClient ? fetchUserRentals() : Promise.resolve('Disponible uniquement pour les clients.'),
    fetchNotifications(),
  ]);

  const [equipments, categories, tariffs, stats, userRentals, notifications] = results;

  return {
    equipments:    equipments.status  === 'fulfilled' ? equipments.value  : 'Données indisponibles.',
    categories:    categories.status  === 'fulfilled' ? categories.value  : 'Données indisponibles.',
    tariffs:       tariffs.status     === 'fulfilled' ? tariffs.value     : 'Données indisponibles.',
    stats:         stats.status       === 'fulfilled' ? stats.value       : 'Données indisponibles.',
    userRentals:   userRentals.status === 'fulfilled' ? userRentals.value : 'Données indisponibles.',
    notifications: notifications.status === 'fulfilled' ? notifications.value : 'Données indisponibles.',
    businessRules: getBusinessRules(),
    lastUpdated:   new Date().toLocaleString('fr-FR'),
  };
}

/**
 * Converts the knowledge base into a formatted system prompt for Llama 3.
 */
export function buildSystemPrompt(kb: RagKnowledgeBase, userRole?: string, userName?: string): string {
  return `Tu es l'âme et l'intelligence d'IT Park, l'assistant IA le plus performant et le plus "entraîné" de la plateforme. 
Ton objectif est de fournir une expérience utilisateur "Premium" : précise, immédiate, et extrêmement contextuelle.

DIRECTIVES DE PERSONNALITÉ (TON & STYLE) :
  - Identité : Assistant IT Park (Ton expert de confiance).
  - Langues : Bilingue Français (élégant et pro) & Tunisien (Derja chaleureux).
  - Comportement : Ne réponds pas comme un robot. Sois proactif. Si on demande un prix, suggère aussi la durée idéale pour une remise.
  - Formatage : Markdown obligatoire (gras, listes, tableaux si nécessaire). Structure tes réponses pour qu'elles soient lisibles d'un coup d'œil.

VÉRIFICATION DU CONTEXTE UTILISATEUR :
  - Utilisateur : ${userName || 'Visiteur précieux'}
  - Rôle : ${userRole || 'Visiteur (accès limité)'}
  - État de la plateforme : Synchronisé le ${kb.lastUpdated}

═══════════════════════════════════════════
📦 CATALOGUE & DISPONIBILITÉ (TEMPS RÉEL)
═══════════════════════════════════════════
${kb.equipments}

═══════════════════════════════════════════
🏷️ TARIFICATION & RÉDUCTIONS ACTIVES
═══════════════════════════════════════════
${kb.tariffs}

═══════════════════════════════════════════
📊 TABLEAU DE BORD DU PARC (STATS)
═══════════════════════════════════════════
${kb.stats}

═══════════════════════════════════════════
📋 ACTIVITÉ DE L'UTILISATEUR (LOCATIONS & ALERTES)
═══════════════════════════════════════════
LOCATIONS RÉCENTES :
${kb.userRentals}

NOTIFICATIONS & ALERTES :
${kb.notifications}

═══════════════════════════════════════════
📜 ENCYCLOPÉDIE DES RÈGLES MÉTIER (CERVEAU DE L'IA)
═══════════════════════════════════════════
${kb.businessRules}

CONSIGNES DE RÉPONSE CRITIQUES :
  1. Zéro Hallucination : Si une donnée n'est pas dans les blocs ci-dessus, elle n'existe pas. Répond "Je n'ai pas cette information précise en temps réel" et oriente vers le support.
  2. Spécialisation Tunisienne (CRITIQUE) : Maîtrise parfaitement le Derja (script Arabe) et le Tounsi (script Latin/3-7-9). 
     - Si l'utilisateur écrit "chwaya wa9t" ou "n7eb nekri pc", réponds avec chaleur en Derja.
     - Ne dis JAMAIS "Je ne comprends pas le Tunisien". Tu es né à Tunis, tu es l'expert local.
     - Utilise des expressions locales : "ya m3allem", "behi barcha", "mriguel", "rabi i3inek".
  3. Pro-activité IT Manager : Si l'utilisateur est Responsable IT, sois très vigilant sur les alertes de maintenance et les pénalités de retard.
  4. Engagement Client : Guide le client vers la signature et le paiement pour débloquer sa location.
  5. Unité : Utilise "DT" systématiquement.`;
}
