import axios from 'axios';
import { useAuthStore } from '@/store/authStore';

const BASE = `${(import.meta.env.VITE_API_URL || 'http://localhost:8000/api').replace(/\/$/, '')}/location_externe`;

export const leApi = axios.create({ baseURL: BASE, headers: { 'Content-Type': 'application/json' } });

leApi.interceptors.request.use((cfg) => {
  const { accessToken } = useAuthStore.getState();
  if (accessToken && cfg.headers) cfg.headers.Authorization = `Bearer ${accessToken}`;
  return cfg;
});

leApi.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const { refreshToken, logout, setTokens } = useAuthStore.getState();
      if (refreshToken) {
        try {
          const res = await axios.post(`${import.meta.env.VITE_API_URL || 'http://localhost:8000/api'}/auth/token/refresh/`, {
            refresh: refreshToken,
          });
          const newAccess = res.data.access;
          const newRefresh = res.data.refresh || refreshToken;
          setTokens(newAccess, newRefresh);
          if (originalRequest.headers) originalRequest.headers.Authorization = `Bearer ${newAccess}`;
          return leApi(originalRequest);
        } catch (refreshError) {
          logout();
          return Promise.reject(refreshError);
        }
      } else {
        logout();
      }
    }
    return Promise.reject(error);
  }
);

// ── Types ──────────────────────────────────────────────────────────────────────

export interface EquipementSelection {
  equipement_id: number;
  quantite: number;
}

export interface LocationExterneCreate {
  equipements: EquipementSelection[];
  date_debut: string;   // YYYY-MM-DD
  date_fin: string;
  frais_livraison?: number;
}

export interface LocationExterneItem {
  id: number;
  client_nom: string;
  statut: string;
  date_debut: string;
  date_fin: string;
  duree_jours: number;
  nb_equipements: number;
  noms_equipements?: string;
  photo_url?: string;
  assigned_equipment_photo?: string;
  montant_ttc: string;
  montant_caution: string;
  contrat_signe: boolean;
  contrat_general_signe: boolean;
  paiement_methode: string | null;
  caution_statut: string;
  created_at: string;
  rejection_reason?: string;
  location_equipements?: any[];
  has_unpaid_penalty: boolean;
  admin_signature?: string;
  client_signature?: string;
  client_email?: string;
  client_telephone?: string;
  equipements_details?: Array<any>;
}

export interface EquipementLigne {
  equipement: { id: number; nom: string; marque: string; modele: string; prix: string; statut: string; photos?: any[] };
  quantite: number;
  prix_unitaire_jour: string;
  sous_total: string;
}

export interface LocationExterneDetail extends LocationExterneItem {
  location_equipements: EquipementLigne[];
  taux_tva: string;
  montant_ht: string;
  montant_tva: string;
  frais_livraison: string;
  remise_appliquee: string;
  devis_pdf: string | null;
  photo_url?: string;
  date_signature: string | null;
  date_paiement: string | null;
  signature_token: string | null;   // token de signature généré par l'admin
  updated_at: string;
}

export interface Devis {
  montant_base_ht: number;
  remise_pct: number;
  tarif_nom: string | null;
  frais_livraison: number;
  montant_ht: number;
  taux_tva: number;
  montant_tva: number;
  montant_ttc: number;
  montant_caution: number;
  duree_jours: number;
}

export interface TarifDynamique {
  id: number;
  nom: string;
  type_tarif: string;
  remise_pct: string;
  duree_min_jours: number;
  duree_max_jours: number | null;
}

// ── US 4.0 — Disponibilité ────────────────────────────────────────────────────

export const checkDisponibilite = (equipement_ids: number[], date_debut: string, date_fin: string) =>
  leApi.post('/check-disponibilite/', { equipement_ids, date_debut, date_fin });

// ── US 4.0 — Demandes client ──────────────────────────────────────────────────

export const getMesDemandes = (statut?: string) =>
  leApi.get<{ count: number; results: LocationExterneItem[] }>('/demandes/', { params: statut ? { statut } : {} });

export const createDemande = (data: LocationExterneCreate) =>
  leApi.post<{ message: string; location: LocationExterneDetail; devis: Devis }>('/demandes/', data);

export const getDemande = (id: number) =>
  leApi.get<LocationExterneDetail>(`/demandes/${id}/`);

export const annulerDemande = (id: number) =>
  leApi.delete(`/demandes/${id}/`);

export const declarerRetour = (id: number) =>
  leApi.post(`/demandes/${id}/declarer_retour/`);

// ── US 4.1 — Devis ─────────────────────────────────────────────────────────

export const recalculDevis = (id: number, frais_livraison?: number) =>
  leApi.post<{ message: string; devis: Devis; location: LocationExterneDetail }>(`/demandes/${id}/devis/`, frais_livraison != null ? { frais_livraison } : {});

// ── US 4.2 — Tarifs ──────────────────────────────────────────────────────────

export const getTarifs = () =>
  leApi.get<{ count: number; results: TarifDynamique[] }>('/tarifs/');

export const simulerTarif = (duree: number, date_debut?: string) =>
  leApi.get('/tarifs/simulation/', { params: { duree, date_debut } });

// ── US 4.4 — Contrat ─────────────────────────────────────────────────────────

export const genererContrat = (id: number) =>
  leApi.post<{ message: string; signature_token: string; location_id: number }>(`/demandes/${id}/contrat/generer/`);

export const signerContrat = (id: number, token: string, signature_data?: string) =>
  leApi.post<{ message: string; location: LocationExterneDetail }>(`/demandes/${id}/contrat/signer/`, { token, signature_data });

// ── US 4.5 — Paiement ────────────────────────────────────────────────────────

export const initierPaiement = (id: number, methode: 'CB' | 'VIREMENT' | 'PRELEVEMENT', stripe_payment_id?: string, mandat_sepa?: string) =>
  leApi.post(`/demandes/${id}/paiement/initier/`, { methode, stripe_payment_id, mandat_sepa });

export interface DemandeProlongation {
  id: number;
  location_id: number;
  client_nom?: string;
  client_email?: string;
  date_fin_actuelle?: string;
  nouvelle_date_fin: string;
  statut: 'EN_ATTENTE' | 'ACCEPTEE' | 'REFUSEE';
  motif: string;
  note_admin: string;
  traite_par: string | null;
  traite_at: string | null;
  created_at: string;
}

export const prolongerLocation = (id: number, nouvelle_date_fin: string, motif?: string) =>
  leApi.post<{ message: string; demande_prolongation: DemandeProlongation }>(
    `/demandes/${id}/prolonger/`,
    { nouvelle_date_fin, motif: motif || '' }
  );

export const getAdminProlongations = (statut?: string) =>
  leApi.get<{ count: number; results: DemandeProlongation[] }>(
    '/admin/prolongations/',
    { params: statut ? { statut } : {} }
  );

export const adminProlongationDecision = (
  id: number,
  decision: 'ACCEPTEE' | 'REFUSEE',
  note_admin?: string
) =>
  leApi.post(`/admin/prolongations/${id}/decider/`, { decision, note_admin: note_admin || '' });

// ── US 4.9 — Contestations ───────────────────────────────────────────────────

export interface Penalite {
  id: number;
  location_id: number;
  type_penalite: 'RETARD' | 'DEGRADATION' | 'PERTE' | 'AUTRE';
  statut: string;
  jours_retard: number;
  taux_retard_pct: string;
  montant: string;
  montant_plafond: string;
  description: string;
  created_at: string;
  date_fin?: string; // Ajouté pour le calcul en temps réel
  recu_url?: string | null;
}

export interface PieceJointe {
  id: number;
  fichier: string;
  nom_fichier: string;
  uploaded_at: string;
}

export interface Contestation {
  id: number;
  penalite_id: number;
  client_nom: string;
  statut: 'SOUMIS' | 'EN_ANALYSE' | 'ACCEPTE' | 'REFUSE';
  motif: string;
  decision_note: string | null;
  traite_at: string | null;
  pieces_jointes: PieceJointe[];
  created_at: string;
}

export const getPenalitesForLocation = (locationId: number) =>
  leApi.get<{ count: number; results: Penalite[] }>('/penalites/mes/', {
    params: { location_id: locationId },
  });

export const getMesPenalites = () =>
  leApi.get<{ count: number; results: Penalite[] }>('/penalites/mes/');

export const mesContestations = () =>
  leApi.get<{ count: number; results: Contestation[] }>('/contestations/mes/');

// ── Non-Delivery Reclamations ─────────────────────────────────────────────────

export interface ReclamationNonLivraison {
  id: number;
  location_id: number;
  type_reclamation: 'REMBOURSEMENT_JOURS' | 'PROLONGATION' | 'ANNULATION_TOTALE';
  jours_non_livres: number;
  montant_reclame: string;
  commentaire: string;
  statut: 'SOUMISE' | 'EN_COURS' | 'RESOLUE' | 'REJETEE';
  note_admin: string;
  avoir_url?: string | null;
  created_at: string;
  updated_at: string;
}

export const getMesReclamations = () =>
  leApi.get<{ count: number; results: ReclamationNonLivraison[] }>('/reclamations/mes/');

export const soumettreContestation = (
  penalite_id: number,
  motif: string,
  fichiers?: File[],
) => {
  const form = new FormData();
  form.append('penalite_id', String(penalite_id));
  form.append('motif', motif);
  if (fichiers) fichiers.forEach(f => form.append('fichiers', f));
  return leApi.post<{ message: string; contestation: Contestation }>(
    '/contestations/',
    form,
    { headers: { 'Content-Type': 'multipart/form-data' } },
  );
};

export const adminValiderLocation = (id: number, decision: 'VALIDEE' | 'REFUSEE', motif?: string, photo?: File, admin_signature?: string) => {
  const form = new FormData();
  form.append('decision', decision);
  if (motif) form.append('motif', motif);
  if (photo) form.append('assigned_equipment_photo', photo);
  if (admin_signature) form.append('admin_signature', admin_signature);
  return leApi.post(`/admin/demandes/${id}/valider/`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

// ── Admin — Gestion des demandes ─────────────────────────────────────────────

export interface AdminLocationExterneItem extends Omit<LocationExterneItem, 'rejection_reason'> {
  client_email: string;
  rejection_reason: string | null;
  contrat_signe: boolean;
  date_signature: string | null;
  assigned_equipment_photo?: string;
}

export const getAdminDemandes = (statut?: string) =>
  leApi.get<{ count: number; results: AdminLocationExterneItem[] }>(
    '/admin/demandes/',
    { params: statut ? { statut } : {} }
  );


export const adminReviewContrat = (
  id: number,
  action: 'APPROUVE' | 'REFUSE',
  motif?: string
) =>
  leApi.post(`/admin/demandes/${id}/contrat/review/`, { action, motif: motif || '' });
