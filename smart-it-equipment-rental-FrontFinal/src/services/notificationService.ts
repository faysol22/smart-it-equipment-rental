// src/services/notificationService.ts
import apiClient from '@/lib/apiClient';

// ─── Types ────────────────────────────────────────────────────────────────────

export type NotifStatus = 'PENDING' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';
export type NotifType =
  | 'EXPIRATION_48H' | 'EXPIRATION_24H' | 'EXPIRATION_JOUR'
  | 'RETARD_J1'      | 'RETARD_J3'      | 'RETARD_J7'
  | 'TECH_CONTROLE'  | 'TECH_MAINTENANCE'| 'TECH_RETOUR'
  | 'GENERAL';
export type NotifCanal = 'IN_APP' | 'EMAIL' | 'SMS' | 'PUSH';

export interface Notification {
  id: number;
  destinataire: number;
  destinataire_email: string;
  destinataire_nom: string;
  titre: string;
  message: string;
  type_notif: NotifType;
  type_label: string;
  canal: NotifCanal;
  canal_label: string;
  statut: NotifStatus;
  statut_label: string;
  location_id: number | null;
  nom_equipement: string;
  date_retour: string | null;
  nom_localisation: string;
  is_read: boolean;
  created_at: string;
  sent_at: string | null;
  read_at: string | null;
}

export interface NotificationListResponse {
  count: number;
  unread: number;
  results: Notification[];
}

export interface RetardItem {
  location_id: number;
  type: 'INTERNE' | 'EXTERNE';
  employee_email: string;
  equipment: string;
  end_date: string;
  jours_retard: number;
  montant_retard: number;
  niveau_alerte: 'ALERTE' | 'ESCALADE' | 'CRITIQUE';
}

export interface RetardDashboard {
  total_retards: number;
  critiques_j7: number;
  escalades_j3: number;
  alertes_j1: number;
  retards: RetardItem[];
}

export interface HistoriqueResponse {
  total: number;
  par_statut: Record<string, number>;
  par_type: Record<string, number>;
  par_canal: Record<string, number>;
  results: Notification[];
}

export interface NotificationPreference {
  email_enabled: boolean;
  push_enabled: boolean;
  sms_enabled: boolean;
  alertes_expiration: boolean;
  alertes_retard: boolean;
  alertes_tech: boolean;
}

export interface NotifFilters {
  statut?: NotifStatus;
  type_notif?: NotifType;
  page?: number;
  per_page?: number;
  archive?: boolean;
}

export interface HistoriqueFilters extends NotifFilters {
  user_id?: number;
  canal?: NotifCanal;
  date_from?: string;
  date_to?: string;
  search?: string;
}

// ─── Service ──────────────────────────────────────────────────────────────────

const api = apiClient;

export const notificationService = {

  // ── Mes notifications (tous rôles) ───────────────────────────────────────

  getMesNotifications: async (filters: NotifFilters = {}): Promise<NotificationListResponse> => {
    const { data } = await api.get('/notifications/mes/', { params: filters });
    return data;
  },

  getUnreadCount: async (): Promise<number> => {
    const { data } = await api.get<{ unread: number }>('/notifications/unread-count/');
    return data.unread;
  },

  markRead: async (notificationIds?: number[]): Promise<{ marked_read: number }> => {
    const payload = notificationIds
      ? { notification_ids: notificationIds }
      : { mark_all: true };
    const { data } = await api.post('/notifications/mark-read/', payload);
    return data;
  },

  markAllRead: async () => notificationService.markRead(),

  // ── SCRUM-58 : Tableau de bord retards (Resp. IT) ────────────────────────

  getRetardDashboard: async (): Promise<RetardDashboard> => {
    const { data } = await api.get('/notifications/retards/');
    return data;
  },

  // ── SCRUM-59 : Notifications technicien ──────────────────────────────────

  getTechNotifications: async (statut?: NotifStatus): Promise<NotificationListResponse> => {
    const { data } = await api.get('/notifications/technicien/', {
      params: statut ? { statut } : undefined,
    });
    return data;
  },

  // ── SCRUM-60 : Historique admin ───────────────────────────────────────────

  getHistorique: async (filters: HistoriqueFilters = {}): Promise<HistoriqueResponse> => {
    const { data } = await api.get('/notifications/historique/', { params: filters });
    return data;
  },

  // ── Préférences ───────────────────────────────────────────────────────────

  getPreferences: async (): Promise<NotificationPreference> => {
    const { data } = await api.get('/notifications/preferences/');
    return data;
  },

  updatePreferences: async (prefs: Partial<NotificationPreference>): Promise<NotificationPreference> => {
    const { data } = await api.put('/notifications/preferences/', prefs);
    return data;
  },
};

// ─── Utilitaires affichage ────────────────────────────────────────────────────

export const NOTIF_TYPE_ICON: Record<NotifType, string> = {
  EXPIRATION_48H:   '⏰',
  EXPIRATION_24H:   '🔔',
  EXPIRATION_JOUR:  '🚨',
  RETARD_J1:        '⚠️',
  RETARD_J3:        '🔴',
  RETARD_J7:        '🚨',
  TECH_CONTROLE:    '🔧',
  TECH_MAINTENANCE: '🗓️',
  TECH_RETOUR:      '📦',
  GENERAL:          'ℹ️',
};

export const NOTIF_TYPE_COLOR: Record<NotifType, string> = {
  EXPIRATION_48H:   '#f59e0b',
  EXPIRATION_24H:   '#f97316',
  EXPIRATION_JOUR:  '#ef4444',
  RETARD_J1:        '#f97316',
  RETARD_J3:        '#dc2626',
  RETARD_J7:        '#7f1d1d',
  TECH_CONTROLE:    '#3b82f6',
  TECH_MAINTENANCE: '#8b5cf6',
  TECH_RETOUR:      '#06b6d4',
  GENERAL:          '#6b7280',
};

export const ALERTE_COLOR = {
  ALERTE:   { bg: '#fef3c7', text: '#92400e', border: '#fcd34d' },
  ESCALADE: { bg: '#fee2e2', text: '#991b1b', border: '#fca5a5' },
  CRITIQUE: { bg: '#7f1d1d', text: '#fef2f2', border: '#dc2626' },
};

export const formatDate = (iso: string): string => {
  return new Intl.DateTimeFormat('fr-TN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  }).format(new Date(iso));
};