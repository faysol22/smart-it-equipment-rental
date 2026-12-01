// src/types/retour.types.ts

export type EtatEquipement = 'bon' | 'reparer' | 'hs'

export interface LocationSummary {
  id: number
  location_type?: 'interne' | 'externe'
  employee_name: string
  employee_email?: string
  client_name?: string | null
  equipment_nom: string
  equipment_modele: string
  equipment_id?: number
  equipment_statut: string
  equipment_list?: Array<{
    id: number;
    nom: string;
    modele: string;
    statut: string;
    qr_uuid?: string;
  }>
  start_date: string
  end_date: string
  status: string
  caution_montant: string
  is_paid?: boolean
  qr_code_url: string | null
  equipment_photo?: string | null
}
export interface AbusRecord {
  id: number;
  utilisateur_email: string;
  utilisateur_nom: string;
  type_abus: string;
  type_display: string;
  raison: string;
  commentaire_contestation: string | null;
  date_debut: string;
  date_fin: string | null;
  est_actif: boolean;
}

export interface RetourListResponse {
  count: number
  results: LocationSummary[]
}

export interface ScanQRResponse {
  message: string
  location: LocationSummary
}

export interface ChecklistItemRetour {
  label: string
  ok: boolean
}

export interface ValiderRetourPayload {
  location_id: number
  equipment_id?: number
  etat: EtatEquipement
  checklist_validation: ChecklistItemRetour[]
  caution_retenue: number
  commentaire?: string
  photos?: File[]
}

export interface ValiderRetourResponse {
  message: string
  retour_id: number
  rapport_id?: number
  location_status: string
  equipment_statut: string
  caution_retenue?: number
  caution_liberee?: number
}

export interface RetourPhoto {
  id: number
  image: string
  date_upload: string
}

export interface RetourDetail {
  id: number
  location_info: LocationSummary
  date_retour: string
  etat: EtatEquipement
  checklist_validation: ChecklistItemRetour[]
  caution_retenue: string
  commentaire: string
  valide_par_name: string
  a_degradation: boolean
  photos: RetourPhoto[]
}

export interface RapportListItem {
  id: number
  equipement: string
  etat_initial: EtatEquipement
  date_generation: string
}

export interface RapportDetail {
  id: number
  equipement: string
  etat_initial: EtatEquipement
  commentaire_it: string
  contenu: string
  diagnostic: string | null
  statut: 'brouillon' | 'en_cours' | 'soumis' | 'valide' | 'rejete'
}

export interface DiagnosticPayload {
  diagnostic: string
  resultat: EtatEquipement
}

export interface DiagnosticResponse {
  message: string
  rapport_id: number
  statut_rapport: string
  equipment_statut: string
}