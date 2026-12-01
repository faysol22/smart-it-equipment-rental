import apiClient from './apiClient';
import { Equipment } from '@/types';
import {
  ConflictCheck,
  EmployeeScore,
  LocationRequest,
  
  ValidationResult,
  Badge,
  ScoringResponse,
} from '@/types/location';

// ---------------------------------------------------------------------------
// On utilise apiClient comme instance de base pour tout ce fichier.
// apiClient injecte automatiquement le Bearer token (Zustand authStore)
// et gère le refresh token en cas de 401.
// ---------------------------------------------------------------------------
const api = apiClient;

// ---------------------------------------------------------------------------
// Auth API (kept for compatibility)
// ---------------------------------------------------------------------------

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';

export const getAccessToken = (): string | null => {
  const auth = localStorage.getItem('it-park-auth');
  if (!auth) return null;
  try {
    const parsed = JSON.parse(auth);
    return parsed?.state?.accessToken ?? null;
  } catch {
    return null;
  }
};

export const getRefreshToken = (): string | null => {
  const auth = localStorage.getItem('it-park-auth');
  if (!auth) return null;
  try {
    const parsed = JSON.parse(auth);
    return parsed?.state?.refreshToken ?? null;
  } catch {
    return null;
  }
};

export const authAPI = {
  login: async (username: string, password: string) => {
    const response = await fetch(`${API_BASE}/token/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });

    if (!response.ok) {
      throw new Error('Email ou mot de passe incorrect');
    }

    return response.json() as Promise<{ access: string; refresh: string }>;
  },
};

// ---------------------------------------------------------------------------
// Location Interne API
// ---------------------------------------------------------------------------

export const locationAPI = {
  // Mes demandes
  getMyRequests: async (status?: string) => {
    const { data } = await api.get<{ count: number; results: LocationRequest[] }>(
      `/locationinterne/requests/`,
      { params: status ? { status } : undefined }
    );
    return data;
  },

  // Soumettre une demande
  createRequest: async (payload: {
    equipment: number;
    start_date: string;
    end_date: string;
    justification?: string;
  }) => {
    const { data } = await api.post<{
      message: string;
      validation: ValidationResult;
      data: LocationRequest;
    }>('/locationinterne/requests/', payload);
    return data;
  },

  // Check disponibilité
  checkAvailability: async (payload: {
    equipment_id: number;
    start_date: string;
    end_date: string;
    exclude_request_id?: number;
  }) => {
    const { data } = await api.post<ConflictCheck>(
      '/locationinterne/check-availability/',
      payload
    );
    return data;
  },

  // Équipements disponibles
  getAvailableEquipments: async (startDate?: string, endDate?: string) => {
    const { data } = await api.get<{ count: number; results: Equipment[] }>(
      '/locationinterne/equipments/available/',
      {
        params:
          startDate && endDate
            ? { start_date: startDate, end_date: endDate }
            : undefined,
      }
    );
    return data;
  },

  // Mon score
  getMyScore: async () => {
    const { data } = await api.get<{
      score: EmployeeScore;
      privileges: {
        validation: string;
        duree_max: number;
        avantages?: string[];
        contraintes?: string[];
      };
    }>('/locationinterne/my-score/');
    return data;
  },

  // Demandes en attente (IT)
  getPendingRequests: async () => {
    const { data } = await api.get<{ count: number; results: LocationRequest[] }>(
      '/locationinterne/it/pending/'
    );
    return data;
  },

  // Toutes les demandes (IT)
  getAllRequestsIT: async (status?: string) => {
    const { data } = await api.get<{ count: number; results: LocationRequest[] }>(
      '/locationinterne/it/requests/',
      { params: status ? { status } : undefined }
    );
    return data;
  },

  // Valider / Refuser / Demander info
  validateRequest: async (
    id: number,
    payload: { action: 'approve' | 'reject' | 'ask_info'; comment?: string }
  ) => {
    const { data } = await api.post<{ message: string; data: LocationRequest }>(
      `/locationinterne/it/requests/${id}/validate/`,
      payload
    );
    return data;
  },

  // Prolonger
  prolongRequest: async (id: number, newEndDate: string) => {
    const { data } = await api.post<{
      message: string;
      old_end_date: string;
      new_end_date: string;
      validation_decision: string;
      reason: string;
      data: LocationRequest;
    }>(`/locationinterne/requests/${id}/prolonger/`, { new_end_date: newEndDate });
    return data;
  },

  // Check prolongation
  checkProlongation: async (requestId: number, newEndDate: string) => {
    const { data } = await api.post<{
      is_available: boolean;
      current_end_date: string;
      extension_days: number;
      conflicts: unknown[];
      message: string;
    }>('/locationinterne/check-prolongation/', {
      request_id: requestId,
      new_end_date: newEndDate,
    });
    return data;
  },

  // Annuler
  cancelRequest: async (id: number) => {
    const { data } = await api.post<{ message: string }>(
      `/locationinterne/requests/${id}/cancel/`
    );
    return data;
  },

  // Détail demande
  getRequestById: async (id: number) => {
    const { data } = await api.get<LocationRequest>(
      `/locationinterne/requests/${id}/`
    );
    return data;
  },

  // Retourner un équipement
  returnEquipment: async (id: number, condition?: string, notes?: string) => {
    const { data } = await api.post<{
      message: string;
      is_late?: boolean;
      days_late?: number;
      data: LocationRequest;
    }>(`/locationinterne/requests/${id}/return/`, { condition, notes });
    return data;
  },

  // Catalogue
  getCatalogEquipments: async () => {
    const { data } = await api.get<{ count: number; results: any[] }>(
      '/catalogue/equipments/'
    );
    return data;
  },

  createEquipment: async (payload: any) => {
    const { data } = await api.post<any>('/catalogue/equipments/', payload);
    return data;
  },

  getCategories: async () => {
    const { data } = await api.get<{ count: number; results: any[] }>(
      '/catalogue/categories/'
    );
    return data;
  },
};

// ---------------------------------------------------------------------------
// Scoring & Reliability API
// ---------------------------------------------------------------------------

export const scoringAPI = {
  getMonScore: async () => {
    const { data } = await api.get<ScoringResponse>('/scoring/mon-score/');
    return data;
  },

  getBadges: async () => {
    const { data } = await api.get<Badge[]>('/scoring/badges/');
    return data;
  },

  contesterAbus: async (abusId: number, message: string) => {
    const { data } = await api.post<{ message: string }>(
      `/scoring/abus/${abusId}/contester/`,
      { message }
    );
    return data;
  },

  getAbusList: async () => {
    const { data } = await api.get<any[]>('/scoring/admin/abus/');
    return data;
  },

  // Lever une restriction
  leverRestriction: async (abusId: number) => {
    const { data } = await api.post<{ message: string; abus_id: number; date_fin: string }>(
      `/scoring/admin/abus/${abusId}/lever/`
    );
    return data;
  },

  // Ignorer une contestation
  ignorerContestation: async (abusId: number) => {
    const { data } = await api.post<{ message: string; abus_id: number }>(
      `/scoring/admin/abus/${abusId}/ignorer/`
    );
    return data;
  },
};

// ---------------------------------------------------------------------------
// Catalogue / Recommendations API
// ---------------------------------------------------------------------------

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

export const catalogAPI = {
  getRecommendations: async (limit?: number) => {
    const { data } = await api.get<RecommendationResponse>(
      '/catalogue/recommendations/',
      { params: limit ? { top_n: limit } : undefined }
    );

    const baseUrl = (
      import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api'
    ).replace('/api', '');

    // Normaliser tous les champs en français
    data.recommendations = data.recommendations.map((eq) => ({
      ...eq,
      id: eq.equipment_id,
      nom: eq.name,
      prix: eq.price_per_day,
      marque: eq.brand,
      statut: 'DISPONIBLE',
      categorie: { nom: eq.category },
      main_image_url: eq.main_image_url ? `${baseUrl}${eq.main_image_url}` : '',
    }));

    return data;
  },

  trackInteraction: async (equipmentId: number, interactionType: 'vue' | 'reservation' | 'location') => {
    const { data } = await api.post('/catalogue/interactions/', {
      equipment_id: equipmentId,
      interaction_type: interactionType,
    });
    return data;
  },
};

export default apiClient;
