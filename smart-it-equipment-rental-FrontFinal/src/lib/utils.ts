import { type ClassValue, clsx } from 'clsx';


import { twMerge } from 'tailwind-merge';
const MEDIA_BASE_URL = 'http://localhost:8000';


export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Safely constructs an absolute URL for a media asset returned by the Django backend.
 * - If path is already an absolute URL (http/https), returns it as-is.
 * - If path is a relative path (e.g. /media/photos/img.jpg), prepends MEDIA_BASE_URL.
 * - If path is null/undefined, returns empty string.
 */
export function getMediaUrl(path: string | null | undefined): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  // Ensure there's no double slash
  return `${MEDIA_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
}

export function formatCurrency(amount: number, currency = 'DT') {
  return new Intl.NumberFormat('fr-DZ', { style: 'decimal', maximumFractionDigits: 0 }).format(amount) + ' ' + currency;
}

export function formatPrice(price: string | number | undefined): string {
  if (price === undefined || price === null) return '0 DT';
  const val = typeof price === 'string' ? parseFloat(price) : price;
  return new Intl.NumberFormat('fr-DZ', { style: 'decimal', maximumFractionDigits: 0 }).format(val) + ' DT';
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('fr-DZ', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours}h`;
  const days = Math.floor(hours / 24);
  return `il y a ${days}j`;
}












export type StatutJour = 'DISPONIBLE' | 'RESERVE' | 'LOCATION' | 'MAINTENANCE' | 'HORS_SERVICE';
export type StatutEquipement = 'DISPONIBLE' | 'RESERVE' | 'EN_LOCATION' | 'MAINTENANCE' | 'HORS_SERVICE';

// src/utils/calendrier.ts


// ─────────────────────────────────────────────────────────────────────────────
// Couleurs par statut
// ─────────────────────────────────────────────────────────────────────────────

export interface CouleurStatut {
  bg: string;
  text: string;
  border: string;
  label: string;
}

export const COULEURS_STATUT: Record<StatutJour, CouleurStatut> = {
  DISPONIBLE:   { bg: '#f0fdf4', text: '#166534', border: '#86efac', label: 'Disponible'   },
  RESERVE:      { bg: '#fff7ed', text: '#9a3412', border: '#fdba74', label: 'Réservé'       },
  LOCATION:     { bg: '#fef2f2', text: '#991b1b', border: '#fca5a5', label: 'En location'   },
  MAINTENANCE:  { bg: '#f8fafc', text: '#475569', border: '#cbd5e1', label: 'Maintenance'   },
  HORS_SERVICE: { bg: '#f8fafc', text: '#475569', border: '#cbd5e1', label: 'Hors service'  },
};

export const COULEURS_EQUIPEMENT: Record<StatutEquipement, CouleurStatut> = {
  'DISPONIBLE':   { bg: '#f0fdf4', text: '#166534', border: '#86efac', label: 'Disponible'   },
  'RESERVE':      { bg: '#fff7ed', text: '#9a3412', border: '#fdba74', label: 'Réservé'       },
  'EN_LOCATION':  { bg: '#fef2f2', text: '#991b1b', border: '#fca5a5', label: 'En location'   },
  'MAINTENANCE':  { bg: '#f8fafc', text: '#475569', border: '#cbd5e1', label: 'Maintenance'   },
  'HORS_SERVICE': { bg: '#f8fafc', text: '#475569', border: '#cbd5e1', label: 'Hors service'  },
};

// ─────────────────────────────────────────────────────────────────────────────
// Génération des jours du mois pour la grille calendrier
// ─────────────────────────────────────────────────────────────────────────────

export const JOURS_SEMAINE = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'] as const;

export const MOIS_NOMS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
] as const;

export interface CelluleCalendrier {
  date: Date;
  iso: string;       // 'YYYY-MM-DD'
  autreMois: boolean;
  estAujourdHui: boolean;
}

export function genererCellules(annee: number, mois: number): CelluleCalendrier[] {
  const cellules: CelluleCalendrier[] = [];
  const premier = new Date(annee, mois, 1);
  const todayISO = new Date().toISOString().slice(0, 10);

  // Lundi de la première semaine
  const dow = premier.getDay(); // 0=dim
  const decalage = dow === 0 ? 6 : dow - 1;
  const debut = new Date(annee, mois, 1 - decalage);

  const dernier = new Date(annee, mois + 1, 0);

  const cur = new Date(debut);
  while (cur <= dernier || cellules.length % 7 !== 0 || cellules.length < 35) {
    const iso = cur.toISOString().slice(0, 10);
    cellules.push({
      date: new Date(cur),
      iso,
      autreMois: cur.getMonth() !== mois,
      estAujourdHui: iso === todayISO,
    });
    cur.setDate(cur.getDate() + 1);
    if (cellules.length >= 42) break;
  }

  return cellules;
}

// ─────────────────────────────────────────────────────────────────────────────
// Formatage
// ─────────────────────────────────────────────────────────────────────────────

export function formatDateFR(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function formatPeriode(start: string, end: string): string {
  return `Du ${formatDateFR(start)} au ${formatDateFR(end)}`;
}

export function formatDuree(jours: number): string {
  return jours === 1 ? '1 jour' : `${jours} jours`;
}

export function formatPrixFR(prix: string): string {
  return parseFloat(prix).toLocaleString('fr-FR', {
    style: 'currency',
    currency: 'EUR',
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Dates
// ─────────────────────────────────────────────────────────────────────────────

export function toISO(d: Date | string): string {
  return d instanceof Date ? d.toISOString().slice(0, 10) : d;
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function isPast(iso: string): boolean {
  return iso < todayISO();
}

export function isInRange(iso: string, start: string, end: string): boolean {
  return iso >= start && iso <= end;
}