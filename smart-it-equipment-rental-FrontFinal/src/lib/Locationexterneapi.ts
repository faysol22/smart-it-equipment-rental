// src/services/locationExterneApi.ts
// Matches backend: /api/location_externe/demandes/  (LocationExterneListCreateView)
import { getAdminDemandes, adminValiderLocation, adminReviewContrat, type AdminLocationExterneItem } from '@/services/locationExterneApi';
import axios from 'axios';

// ── Types (from LocationExterneListSer) ──────────────────────────────────────

export interface LocationExterneItem {
  id: number;
  client_nom: string;
  statut:
    | 'EN_ATTENTE_VALIDATION'
    | 'VALIDEE'
    | 'REFUSEE'
    | 'ACTIVE'
    | 'TERMINEE'
    | 'ANNULEE'
    | 'EN_ATTENTE_PAIEMENT'
    | 'PAYEE';
  date_debut: string;        // YYYY-MM-DD
  date_fin: string;          // YYYY-MM-DD
  duree_jours: number;
  nb_equipements: number;
  montant_ttc: string;       // Decimal as string
  montant_caution: string;   // Decimal as string
  contrat_signe: boolean;
  paiement_methode: 'CB' | 'VIREMENT' | 'PRELEVEMENT' | null;
  caution_statut: 'NON_PRELEVE' | 'BLOQUE' | 'PREAUTHORISE' | 'LIBERE' | 'ENCAISSE';
  created_at: string;        // ISO datetime
}

export interface PaginatedResponse<T> {
  count: number;
  results: T[];
}

// ── API calls ─────────────────────────────────────────────────────────────────

/**
 * GET /api/location_externe/demandes/
 * Returns the authenticated user's own rentals.
 * Optional statut filter: ?statut=ACTIVE
 */
export const getMesDemandes = (statut?: string) =>
  axios.get<PaginatedResponse<LocationExterneItem>>(
    '/api/location_externe/demandes/',
    { params: statut ? { statut } : undefined }
  );

/**
 * DELETE /api/location_externe/demandes/:id/
 * Cancels a rental (sets statut = ANNULEE).
 * Only works when statut is EN_ATTENTE_VALIDATION | VALIDEE | EN_ATTENTE_PAIEMENT
 */
export const annulerDemande = (id: number) =>
  axios.delete(`/api/location_externe/demandes/${id}/`);

/**
 * GET /api/location_externe/demandes/:id/
 * Returns full detail of a single rental (LocationExterneDetailSer).
 */

/**
 * POST /api/location_externe/demandes/:id/signer/
 * Signs the contract electronically.
 */
export const signerContrat = (id: number, token: string) =>
  axios.post(`/api/location_externe/demandes/${id}/signer/`, { token });

/**
 * GET /api/location_externe/demandes/:id/contrat/
 * Returns contract details (pdf url, statut, date_signature...)
 */
export const getContrat = (id: number) =>
  axios.get(`/api/location_externe/demandes/${id}/contrat/`);
export const getDemandeDetail = (id: number) =>
  axios.get(`/api/location_externe/demandes/${id}/`);
export const prolongerLocation = (id: number, nouvelle_date_fin: string) =>
  axios.post(`/locations-externes/${id}/prolonger/`, { nouvelle_date_fin });