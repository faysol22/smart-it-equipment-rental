
import apiClient from '@/lib/apiClient'

export const api = apiClient;

import type {
  ScanQRResponse,
  ValiderRetourPayload,
  ValiderRetourResponse,
  RetourDetail,
  RapportListItem,
  RapportDetail,
  DiagnosticPayload,
  DiagnosticResponse,
  LocationSummary,
} from '@/types/retour.types'


// =========================
// 🔍 SCAN
// =========================

export const scanQRCode = async (qr_uuid: string): Promise<ScanQRResponse> => {

  const { data } = await apiClient.get('/locationinterne/returns/scan/', { params: { qr_uuid } })

  return data
}

export const scanBySerial = async (serial: string): Promise<ScanQRResponse> => {

  const { data } = await apiClient.get('/locationinterne/returns/scan/', { params: { serial } })

  return data
}

// =========================
// ✅ VALIDATION RETOUR
// =========================

export const validerRetour = async (payload: ValiderRetourPayload): Promise<ValiderRetourResponse> => {
  const formData = new FormData()
  formData.append('location_id', String(payload.location_id))
  formData.append('etat', payload.etat)
  formData.append('caution_retenue', String(payload.caution_retenue))
  formData.append('commentaire', payload.commentaire || '')
  formData.append('checklist_validation', JSON.stringify(payload.checklist_validation))

  payload.photos?.forEach((photo) => formData.append('photos', photo))


  const { data } = await apiClient.post('/locationinterne/returns/validate/', formData, {

    headers: { 'Content-Type': 'multipart/form-data' }
  })

  return data
}

// =========================
// 📄 RETOURS
// =========================

export const getRetourDetail = async (retourId: number): Promise<RetourDetail> => {

  const { data } = await apiClient.get(`/locationinterne/returns/${retourId}/`)

  return data
}

export const getRetoursList = async (type?: 'interne' | 'externe'): Promise<RetourDetail[]> => {
  const { data } = await apiClient.get('/locationinterne/returns/list/', {
    params: { type }
  })
  return Array.isArray(data) ? data : data.results ?? []
}

export const getLocationsPending = async (): Promise<LocationSummary[]> => {

  const { data } = await apiClient.get('/locationinterne/returns/pending/')

  return Array.isArray(data) ? data : data.results ?? []
}

// =========================
// 🛠️ MAINTENANCE
// =========================

export const getRapportList = async (): Promise<RapportListItem[]> => {

  const { data } = await apiClient.get('/locationinterne/maintenance/rapports/')

  return data
}

export const getRapportDetail = async (rapportId: number): Promise<RapportDetail> => {

  const { data } = await apiClient.get(`/locationinterne/maintenance/rapports/${rapportId}/`)

  return data
}

// ✅ URL corrigée
export const soumettreDiagnostic = async (
  rapportId: number,
  payload: any
): Promise<DiagnosticResponse> => {
  const isFormData = payload instanceof FormData;
  const { data } = await apiClient.post(
    `/locationinterne/maintenance/rapports/${rapportId}/diagnostic/`,
    payload,
    {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined
    }
  )
  return data
}

// =========================
// 🏥 IT MANAGER MAINTENANCE
// =========================

export const getRapportITList = async (statuts?: string[]): Promise<any[]> => {
  const qs = statuts?.map(s => `statut=${s}`).join('&') ?? ''
  const { data } = await apiClient.get(`/locationinterne/maintenance/rapports/all/${qs ? '?' + qs : ''}`)
  return Array.isArray(data) ? data : []
}

export const validerRapport = async (
  rapportId: number,
  decision: 'valide' | 'rejete',
  action?: 'retrait' | 'recond'
): Promise<any> => {
  const { data } = await apiClient.patch(
    `/locationinterne/maintenance/rapports/${rapportId}/valider/`,
    { decision, action }
  )
  return data
}

export const getEquipementRapports = async (equipementId: number): Promise<any[]> => {
  const { data } = await apiClient.get(
    `/locationinterne/maintenance/equipement/${equipementId}/rapports/`
  )
  return Array.isArray(data) ? data : []
}