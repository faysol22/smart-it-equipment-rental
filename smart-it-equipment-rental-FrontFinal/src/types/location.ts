
import { Equipment } from ".";


export interface LocationRequest {
  id: number;
  employee_name: string;
  employee_email: string;
  equipment: Equipment;
  start_date: string;
  end_date: string;
  justification: string | null;
  status: string;
  status_display: string;
  duration_days: number;
  processed_by_name: string | null;
  processed_at: string | null;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
  is_prolonged: boolean;
  original_end_date: string | null;
  employee_score?: number;
  employee_niveau?: string;
  employee_department?: string;
}

export interface ScoreHistory {
  date: string;
  score_total: number;
}

export interface Badge {
  id: number;

  nom: string;
  type: string;
  icone: string;
  description: string;
  conditions: string;
  est_obtenu: boolean;
  date_obtention: string | null;

}

export interface EmployeeScore {
  utilisateur_email: string;
  score_total: number;
  points_delais: number;
  points_etat: number;
  points_frequence: number;
  points_communication: number;
  niveau: number;
  niveau_display: string;
  retours_a_temps: number;
  retours_anticipes: number;
  retards_1j: number;
  retards_3j_plus: number;
  incidents_declares: number;
  degradations_non_declarees: number;
  last_calculated: string;
}

export interface ScoringResponse {
  score: EmployeeScore;
  historique: ScoreHistory[];
  badges: Badge[];
  conseils: string[];
  statut_abus: boolean;
  abus_actif: {
    id: number;
    type: string;
    type_display: string;
    raison: string;
    a_conteste: boolean;
  } | null;
  privileges: {
    label: string;
    validation: string;
    duree_max: number;
  };
}

export interface ConflictCheck {
  is_available: boolean;
  equipment_name: string;
  conflicts: Array<{ id: number; start_date: string; end_date: string; status: string }>;
  message: string;
}

export interface ValidationResult {
  decision: string;
  reason: string;
  score: number;
  niveau: string;
}

export interface RecommendationResponse {
  recommendations: Array<{
    equipment_id: number;
    name: string;
    category: string;
    brand: string;
    price_per_day: number;
    main_image_url: string;
    score: number;
    source: string;
  }>;
  count: number;
  source: string;
  user_has_history: boolean;
}
