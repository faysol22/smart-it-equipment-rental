// src/services/analyticsApi.ts
import apiClient from '@/lib/apiClient';

// ── Types par section ────────────────────────────────────────────────────────

export interface UtilisationEquipement {
  id: number;
  nom: string;
  categorie: string;
  statut: string;
  jours_loues: number;
  jours_disponibles: number;
  taux_utilisation_pct: number;
  roi_pct: number;
  sous_exploite: boolean;
}

export interface ETLStats {
  // 1. Performance interne
  performance_interne: {
    utilisation_par_equipement: UtilisationEquipement[];
    comportement_employes: {
      delay_rates_by_dept: Record<string, number>;
      average_duration_days: number;
      top_responsible_borrowers: Array<{ email: string; count: number; late: number }>;
      most_requested_equipments: Array<{ name: string; count: number }>;
    };
    incidents_maintenance: {
      incidents_count: number;
      incidents_by_type: Record<string, number>;
      mttr_hours: number;
      maintenance_periods_count: number;
    };
  };

  // 2. Financier externe
  financier_externe: {
    revenus: {
      ca_total_ttc: number;
      ca_par_categorie: Record<string, number>;
      revenu_moyen_par_location: number;
      projection_revenus_30j: number;
      total_locations_externes: number;
    };
    rentabilite: {
      marge_nette_par_equipement: Array<{
        id: number; nom: string; valeur_achat: number;
        revenu_genere: number; marge_nette: number;
      }>;
      roi_annuel_parc_pct: number;
      seuil_rentabilite_mensuel: number;
      tco_parc_total: number;
    };
    tresorerie: {
      cautions_bloquees: number;
      factures_impayees_count: number;
      factures_impayees_montant: number;
      previsionnel_encaissements: number;
    };
  };

  // 3. Équipements sous-exploités
  sous_exploites: Array<{
    id: number; nom: string; categorie: string; statut: string;
    taux_utilisation_pct: number; jours_loues: number;
    cause_probable: string; recommandation: string;
  }>;

  // 4. Analyse des retards
  analyse_retards: {
    heatmap_mensuelle: Array<{ mois: string; email: string; retards: number }>;
    correlation_type_equipement: Array<{
      categorie: string; total_retours: number;
      retards: number; taux_retard_pct: number;
    }>;
    impact_financier_total: number;
  };

  // 5. KPIs stratégiques
  kpis_strategiques: {
    trends: Array<{
      month: string;
      revenue: number;
      volume_interne: number;
      volume_externe: number;
      total_volume: number;
    }>;
    operationnels: {
      total_locations: number;
      total_locations_internes: number;
      total_locations_externes: number;
      taux_disponibilite_global_pct: number;
      taux_retour_a_temps_pct: number;
    };
    financiers: {
      ca_mensuel_ttc: number;
      panier_moyen_externe: number;
      tco_parc_total: number;
    };
    strategiques: {
      part_ca_externe_pct: number;
      nouveaux_clients_30j: number;
      clients_recurrents: number;
    };
  };

  // 6. Distributions
  raw_distributions: {
    statuts_equipements: Record<string, number>;
    categories_equipements: Record<string, number>;
  };
}

export const analyticsApi = {
  getETLStats: async (): Promise<ETLStats> => {
    const response = await apiClient.get<ETLStats>('/analytics/etl-stats/');
    return response.data;
  },
};
