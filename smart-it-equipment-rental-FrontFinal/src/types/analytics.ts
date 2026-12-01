/**
 * @file analytics.ts
 * @description TypeScript interfaces for the Analytics API payload.
 */

export interface AnalyticsPayload {
  batch_id: string;

  performance_interne: {
    utilisation_par_equipement: Array<{
      id: number;
      nom: string;
      categorie: string;
      statut: string;
      prix_jour: number;
      valeur_achat: number;
      jours_loues: number;
      taux_utilisation_pct: number;
      roi_pct: number;
      revenu_estime: number;
      sous_exploite: boolean;
    }>;
    comportement_employes: {
      delay_rates_by_dept: Record<string, number>;
      average_duration_days: number;
      top_responsible_borrowers: Array<{
        email: string;
        count: number;
        late: number;
        jours_total: number;
      }>;
      most_requested_equipments: Array<{ name: string; count: number }>;
    };
    incidents_maintenance: {
      incidents_count: number;
      incidents_by_type: Record<string, number>;
      cout_total_maintenance: number;
      mttr_hours: number;
      maintenance_periods_count: number;
    };
  };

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
        id: number;
        nom: string;
        revenu_genere: number;
        amort_mensuel: number;
        marge_nette: number;
        rentable: boolean;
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
    penalites: {
      total_penalites: number;
      penalites_count: number;
      by_type: Record<string, number>;
    };
  };

  sous_exploites: Array<{
    id: number;
    nom: string;
    categorie: string;
    statut: string;
    taux_utilisation_pct: number;
    roi_pct: number;
    priorite_action: 'haute' | 'moyenne';
    analyse_causes: Array<{
      cause: string;
      detail: string;
      confiance: 'haute' | 'moyenne' | 'faible';
    }>;
    recommandations: Array<{
      action: string;
      detail: string;
      impact: string;
    }>;
  }>;

  analyse_retards: {
    heatmap_mensuelle: Array<{
      month: string;
      retards_par_user: Record<string, number>;
    }>;
    correlation_type_equipement: Array<{
      categorie: string;
      total_retours: number;
      retards: number;
      taux_retard_pct: number;
    }>;
    impact_financier_total: number;
    nb_retards: number;
    jours_retard_moyen: number;
  };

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
      taux_disponibilite_global_pct: number;
      taux_retour_a_temps_pct: number;
      taux_satisfaction_nps: number | null;
    };
    financiers: {
      ca_total_ttc: number;
      panier_moyen_externe: number;
      panier_moyen_tendance: 'hausse' | 'baisse' | 'stable';
      tco_parc_total: number;
    };
    strategiques: {
      part_ca_externe_pct: number;
      nouveaux_clients_30j: number;
      clients_recurrents: number;
      clients_total: number;
      taux_recurrence_pct: number;
      potentiel_croissance: number;
    };
  };

  raw_distributions: {
    statuts_equipements: Record<string, number>;
    categories_equipements: Record<string, number>;
  };

  etl_meta: {
    extraction_counts: Record<string, number>;
    cleaning_stats: Record<
      string,
      { total: number; doublons: number; invalides: number; valides: number }
    >;
    quarantine_count: number;
  };
}
