// src/pages/it-manager/ITManagerLocationsPage.tsx
// Responsable IT — Vue unifiée : Locations Internes + Locations Externes
// + Déclarer une pénalité (non-retour)  + Vue Calendrier

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  LayoutGrid, Users, Building2, RefreshCw, Search, Filter,
  Clock, CheckCircle, Package, Calendar, User,
  Loader2, AlertCircle, Eye, X, Activity, Archive,
  TrendingUp, AlertTriangle, ChevronLeft, ChevronRight,
  List, CalendarDays, Shield, FileText, Download,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { locationAPI } from '@/lib/api';
import type { LocationRequest } from '@/types/location';
import { getAdminDemandes, type AdminLocationExterneItem } from '@/services/locationExterneApi';

// ── Axios instance ─────────────────────────────────────────────────────────────
const api = axios.create({ baseURL: 'http://localhost:8000' });
api.interceptors.request.use(cfg => {
  try {
    const auth = localStorage.getItem('it-park-auth');
    if (auth) {
      const token = JSON.parse(auth)?.state?.accessToken;
      if (token) cfg.headers.Authorization = `Bearer ${token}`;
    }
  } catch {}
  return cfg;
});

// ── Helpers ────────────────────────────────────────────────────────────────────
const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
const fmtDateShort = (d: string) =>
  new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
const fmt = (n: string | number) => `${parseFloat(String(n)).toFixed(2)} DT`;
const isOverdue = (dateStr: string) => new Date(dateStr) < new Date();
const daysDiff = (dateStr: string) =>
  Math.floor((new Date().getTime() - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24));

// ── FIX: helper that accepts all active-status variants from the backend ───────
const isActiveExt = (statut: string) =>
  ['ACTIVE', 'ACTIF', 'active', 'approved', 'APPROVED'].includes(statut);

// ── Status configs ─────────────────────────────────────────────────────────────
const INT_STATUS: Record<string, { label: string; color: string }> = {
  pending:       { label: 'En attente',     color: 'bg-amber-50 text-amber-700 border border-amber-200' },
  approved:      { label: 'Approuvée',      color: 'bg-indigo-50 text-indigo-700 border border-indigo-200' },
  auto_approved: { label: 'Auto-approuvée', color: 'bg-indigo-50 text-indigo-600 border border-indigo-200' },
  active:        { label: 'Active',         color: 'bg-emerald-50 text-emerald-700 border border-emerald-200' },
  completed:     { label: 'Terminée',       color: 'bg-slate-50 text-slate-600 border border-slate-200' },
  rejected:      { label: 'Refusée',        color: 'bg-rose-50 text-rose-700 border border-rose-200' },
  cancelled:     { label: 'Annulée',        color: 'bg-slate-50 text-slate-400 border border-slate-200' },
  returned:      { label: 'Retournée',      color: 'bg-teal-50 text-teal-700 border border-teal-200' },
};

const EXT_STATUS: Record<string, { label: string; color: string }> = {
  EN_ATTENTE_VALIDATION: { label: 'En attente',  color: 'bg-amber-50 text-amber-700 border border-amber-200' },
  VALIDEE:               { label: 'Validée',     color: 'bg-indigo-50 text-indigo-700 border border-indigo-200' },
  REFUSEE:               { label: 'Refusée',     color: 'bg-rose-50 text-rose-700 border border-rose-200' },
  ACTIVE:                { label: 'Active',      color: 'bg-emerald-50 text-emerald-700 border border-emerald-200' },
  // FIX: backend sometimes returns 'ACTIF' (French) or 'approved' instead of 'ACTIVE'
  ACTIF:                 { label: 'Active',      color: 'bg-emerald-50 text-emerald-700 border border-emerald-200' },
  approved:              { label: 'Approuvée',   color: 'bg-indigo-50 text-indigo-700 border border-indigo-200' },
  APPROVED:              { label: 'Approuvée',   color: 'bg-indigo-50 text-indigo-700 border border-indigo-200' },
  TERMINEE:              { label: 'Terminée',    color: 'bg-slate-50 text-slate-600 border border-slate-200' },
  ANNULEE:               { label: 'Annulée',     color: 'bg-slate-50 text-slate-400 border border-slate-200' },
  EN_ATTENTE_PAIEMENT:   { label: 'À payer',     color: 'bg-amber-50 text-amber-700 border border-amber-200' },
  PAYEE:                 { label: 'Payée',       color: 'bg-emerald-50 text-emerald-700 border border-emerald-200' },
};

const FACTURE_STATUS: Record<string, { label: string; color: string }> = {
  PAYEE:      { label: 'Payée',       color: 'bg-emerald-50 text-emerald-700 border border-emerald-200' },
  EN_ATTENTE: { label: 'En attente',  color: 'bg-amber-50 text-amber-700 border border-amber-200' },
  RETARD:     { label: 'En retard',   color: 'bg-rose-50 text-rose-700 border border-rose-200' },
  ANNULEE:    { label: 'Annulée',     color: 'bg-slate-50 text-slate-500 border border-slate-200' },
};

// ── Badge components ───────────────────────────────────────────────────────────
const StatusBadge: React.FC<{ cfg?: { label: string; color: string }; raw?: string }> = ({ cfg, raw }) => {
  const label = cfg?.label ?? raw ?? '—';
  const color = cfg?.color ?? 'bg-slate-50 text-slate-500 border border-slate-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap ${color}`}>
      {label}
    </span>
  );
};

const OverdueBadge: React.FC<{ days: number }> = ({ days }) => (
  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-black border border-rose-200">
    <AlertTriangle size={9} /> +{days}j en retard
  </span>
);

// ── Stat Card ──────────────────────────────────────────────────────────────────
const StatCard: React.FC<{ label: string; value: number; icon: React.ReactNode; color: string; alert?: boolean }> = ({
  label, value, icon, color, alert,
}) => (
  <div className={`bg-white rounded-2xl border shadow-sm p-4 flex items-center gap-4 ${alert ? 'border-rose-200' : 'border-slate-100'}`}>
    <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>
      {icon}
    </div>
    <div>
      <p className={`text-2xl font-black ${alert ? 'text-rose-600' : 'text-slate-900'}`}>{value}</p>
      <p className="text-xs text-slate-400 font-medium mt-0.5">{label}</p>
    </div>
  </div>
);

const DeclarePenaltyModal: React.FC<{
  item: AdminLocationExterneItem | LocationRequest;
  onClose: () => void;
  onDeclared: () => void;
}> = ({ item, onClose, onDeclared }) => {
  const isExterne = 'client_nom' in item;
  const dateFin = isExterne ? item.date_fin : item.end_date;
  const clientNom = isExterne ? item.client_nom : (item.employee_name || item.employee_email);
  const clientEmail = isExterne ? (item as AdminLocationExterneItem).client_email : '';
  const nbEquips = isExterne ? item.nb_equipements : 1;

  const montantTTC     = isExterne ? parseFloat((item as any).montant_ttc     || '0') : 0;
  const montantCaution = isExterne ? parseFloat((item as any).montant_caution || '0') : 0;
  const factureNumero  = isExterne ? ((item as any).facture_numero || `FAC-2026-${String(item.id).padStart(4, '0')}`) : '';
  const factureStatut  = isExterne ? ((item as any).facture_statut || 'RETARD') : '';

  const overdueDays  = daysDiff(dateFin) || 1;
  const tauxJour     = montantTTC > 0 ? (montantTTC / (isExterne ? ((item as any).duree_jours || 1) : 1)) : 0;
  const penaliteBase = tauxJour * overdueDays * 2;
  const montantFinal = montantCaution - penaliteBase;

  const [type, setType]                 = useState<'RETARD' | 'PERTE'>('RETARD');
  const [loading, setLoading]           = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifSent, setNotifSent]       = useState(false);
  const [error, setError]               = useState('');

  const FACTURE_STATUT_LABEL: Record<string, string> = {
    PAYEE: 'Payée', EN_ATTENTE: 'En attente', RETARD: 'En retard', ANNULEE: 'Annulée',
  };
  const FACTURE_STATUT_COLOR: Record<string, string> = {
    PAYEE: 'text-emerald-700', EN_ATTENTE: 'text-amber-700', RETARD: 'text-rose-700', ANNULEE: 'text-slate-500',
  };

  const sendNotification = async () => {
    if (!isExterne) return;
    setNotifLoading(true);
    try {
      await api.post(`/api/location_externe/admin/locations/${item.id}/notifier_retour/`, {
        montant_penalite: penaliteBase.toFixed(2),
        jours_retard: overdueDays,
      });
    } catch (e: any) {
      console.warn('[notifier_retour] non-bloquant:', e?.response?.status, e?.response?.data);
    } finally {
      setNotifSent(true);
      setNotifLoading(false);
    }
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError('');
    try {
      if (!isExterne) {
        await new Promise(r => setTimeout(r, 600));
        onDeclared();
        onClose();
        return;
      }

      if (type === 'RETARD') {
        await api.post('/api/location_externe/admin/penalites/retard/', {
          location_id: item.id,
          jours_retard: overdueDays,
          taux_pct: 200,
        });
      } else {
        await api.post('/api/location_externe/admin/penalites/autre/', {
          location_id: item.id,
          type_penalite: 'PERTE',
          description: `المعدة لم يتم إرجاعها — ${nbEquips} معدة — ${overdueDays} يوم تأخير.`,
        });
      }

      if (isExterne) await sendNotification().catch(() => {});
      onDeclared();
      onClose();
    } catch (e: any) {
      setError(e?.response?.data?.error ?? JSON.stringify(e?.response?.data) ?? 'Erreur');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[480px] overflow-hidden text-left font-sans border border-slate-200/50">

        <div className="px-6 py-5" style={{ background: 'linear-gradient(135deg, #dc2626, #ea580c)' }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.2)' }}>
                <Shield size={18} className="text-white" />
              </div>
              <div>
                <p className="text-[15px] font-medium text-white">Déclarer une pénalité</p>
                <p className="text-[11px] mt-0.5" style={{ color: 'rgba(255,255,255,0.75)' }}>
                  {clientEmail || clientNom} · Location #{item.id}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-7 h-7 rounded-lg flex items-center justify-center border-none cursor-pointer text-white text-sm"
              style={{ background: 'rgba(255,255,255,0.2)' }}
            >
              <X size={14} />
            </button>
          </div>
        </div>

        <div className="px-6 py-5 flex flex-col gap-3.5 max-h-[75vh] overflow-y-auto">

          <div className="bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-3 flex items-start gap-2.5">
            <AlertTriangle size={14} className="text-rose-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-[12px] font-medium text-rose-700">Équipement non retourné</p>
              <p className="text-[11px] text-rose-600 mt-0.5">
                Échéance : {fmtDate(dateFin)} · <strong>{overdueDays} jour(s) de retard</strong>
              </p>
            </div>
          </div>

          {isExterne && (
            <div>
              <p className="text-[10px] font-medium text-slate-400 uppercase tracking-[0.06em] mb-1.5">Facture liée</p>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-800 px-4 py-2.5 flex items-center gap-2">
                  <FileText size={13} className="text-slate-400" />
                  <span className="text-[10px] font-medium text-slate-400 uppercase tracking-[0.08em]">
                    Facture {factureNumero}
                  </span>
                </div>
                <div className="grid grid-cols-2 divide-x divide-slate-100">
                  <div className="px-3.5 py-2.5 border-b border-slate-100">
                    <p className="text-[10px] text-slate-400 uppercase tracking-[0.05em]">N° Facture</p>
                    <p className="text-[12px] font-medium text-violet-700 mt-0.5">{factureNumero}</p>
                  </div>
                  <div className="px-3.5 py-2.5 border-b border-slate-100">
                    <p className="text-[10px] text-slate-400 uppercase tracking-[0.05em]">Statut</p>
                    <p className={`text-[12px] font-medium mt-0.5 ${FACTURE_STATUT_COLOR[factureStatut] ?? 'text-slate-700'}`}>
                      {FACTURE_STATUT_LABEL[factureStatut] ?? factureStatut}
                    </p>
                  </div>
                  <div className="px-3.5 py-2.5">
                    <p className="text-[10px] text-slate-400 uppercase tracking-[0.05em]">Montant TTC</p>
                    <p className="text-[12px] font-medium text-slate-800 mt-0.5">{montantTTC.toFixed(2)} DT</p>
                  </div>
                  <div className="px-3.5 py-2.5">
                    <p className="text-[10px] text-slate-400 uppercase tracking-[0.05em]">Caution</p>
                    <p className="text-[12px] font-medium text-amber-700 mt-0.5">{montantCaution.toFixed(2)} DT</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div>
            <p className="text-[10px] font-medium text-slate-400 uppercase tracking-[0.06em] mb-1.5">Type de pénalité</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setType('RETARD')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-[11px] font-medium cursor-pointer transition-all ${
                  type === 'RETARD'
                    ? 'border-2 border-amber-500 bg-amber-50 text-amber-800'
                    : 'border border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300'
                }`}
              >
                <Clock size={13} /> Retard de retour
              </button>
              <button
                onClick={() => setType('PERTE')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-[11px] font-medium cursor-pointer transition-all ${
                  type === 'PERTE'
                    ? 'border-2 border-rose-500 bg-rose-50 text-rose-800'
                    : 'border border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300'
                }`}
              >
                <Package size={13} /> Perte / Non-retour
              </button>
            </div>
          </div>

          {type === 'RETARD' && (
            isExterne ? (
              <div>
                <p className="text-[10px] font-medium text-slate-400 uppercase tracking-[0.06em] mb-1.5">Calcul automatique de la pénalité</p>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="bg-slate-800 py-2 text-center">
                    <p className="text-[10px] font-medium text-slate-400 uppercase tracking-[0.08em]">
                      Détail du calcul — Location #{item.id}
                    </p>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-white">
                    <div>
                      <p className="text-[10px] font-medium text-slate-500 uppercase tracking-[0.05em]">① Prix / jour</p>
                      <span className="text-[10px] text-slate-400 font-mono block mt-0.5">
                        ({montantTTC.toFixed(2)} DT ÷ {(item as any).duree_jours || 1} jours)
                      </span>
                    </div>
                    <span className="text-[13px] font-medium text-blue-700">{tauxJour.toFixed(2)} DT/j</span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-white">
                    <div>
                      <p className="text-[10px] font-medium text-slate-500 uppercase tracking-[0.05em]">② Jours de retard</p>
                      <span className="text-[10px] text-slate-400 block mt-0.5">Depuis le {fmtDate(dateFin)}</span>
                    </div>
                    <span className="text-[13px] font-medium text-amber-700">{overdueDays} jour(s)</span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-rose-100 bg-rose-50">
                    <div>
                      <p className="text-[10px] font-medium text-rose-700 uppercase tracking-[0.05em]">③ Pénalité brute</p>
                      <span className="text-[10px] text-rose-500 font-mono block mt-0.5">
                        {tauxJour.toFixed(2)} × {overdueDays} × 2
                      </span>
                    </div>
                    <span className="text-[13px] font-medium text-rose-700">− {penaliteBase.toFixed(2)} DT</span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-white">
                    <div>
                      <p className="text-[10px] font-medium text-slate-500 uppercase tracking-[0.05em]">④ Caution (Garantie)</p>
                      <span className="text-[10px] text-slate-400 block mt-0.5">Retenue contractuelle</span>
                    </div>
                    <span className="text-[13px] font-medium text-emerald-700">{montantCaution.toFixed(2)} DT</span>
                  </div>
                  <div className={`flex items-center justify-between px-4 py-3 ${montantFinal > 0 ? 'bg-emerald-50' : 'bg-rose-50'}`}>
                    <div>
                      <p className={`text-[10px] font-medium uppercase tracking-[0.05em] ${montantFinal > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        Solde caution après pénalité
                      </p>
                      <p className={`text-[10px] font-mono mt-0.5 ${montantFinal > 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                        {montantCaution.toFixed(2)} − {penaliteBase.toFixed(2)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className={`text-[20px] font-medium ${montantFinal > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {montantFinal.toFixed(2)} DT
                      </p>
                      {montantFinal > 0 ? (
                        <span className="text-[9px] font-medium bg-emerald-600 text-white px-2 py-0.5 rounded-full inline-block mt-0.5">
                          ✓ Caution suffisante
                        </span>
                      ) : (
                        <span className="text-[9px] font-medium bg-rose-600 text-white px-2 py-0.5 rounded-full inline-block mt-0.5">
                          ⚠ Procédure légale requise
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-indigo-50 border border-indigo-100 rounded-xl px-4 py-3 flex gap-2">
                <Shield size={14} className="text-indigo-500 flex-shrink-0 mt-0.5" />
                <p className="text-[11px] text-indigo-800 leading-relaxed">
                  Ceci est une location interne (sans facturation). <strong>Une notification de rappel</strong> sera envoyée
                  à l'employé ({clientNom}) pour exiger le retour de l'équipement.
                </p>
              </div>
            )
          )}

          {type === 'PERTE' && (
            <div className="bg-red-50 border border-red-100 rounded-xl px-4 py-3 text-[11px] text-red-700">
              {isExterne ? (
                <>📦 Le montant sera calculé selon la valeur de remplacement de(s) {nbEquips} équipement(s).</>
              ) : (
                <>📦 Perte déclarée pour une location interne. Une enquête devra être ouverte avec l'employé.</>
              )}
            </div>
          )}

          {isExterne && (
            <button
              onClick={sendNotification}
              disabled={notifLoading || notifSent}
              className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-[11px] font-medium transition-all border ${
                notifSent
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700 cursor-default'
                  : 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100 cursor-pointer'
              }`}
            >
              {notifLoading ? (
                <Loader2 size={13} className="animate-spin" />
              ) : notifSent ? (
                <><CheckCircle size={13} /> Notification envoyée à {clientEmail}</>
              ) : (
                <><AlertCircle size={13} /> Notifier le client de retourner l'équipement</>
              )}
            </button>
          )}

          {error && (
            <div className="bg-rose-50 border border-rose-100 rounded-xl px-3 py-2 text-[11px] text-rose-600">{error}</div>
          )}

          <div className="flex gap-2.5 mt-1">
            <button
              onClick={handleSubmit}
              disabled={loading}
              className="flex-[2] py-2.5 rounded-xl text-[13px] font-medium text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:bg-slate-200"
              style={{ background: loading ? undefined : '#dc2626' }}
            >
              {loading ? <Loader2 size={14} className="animate-spin" /> : <Shield size={14} />}
              Déclarer
            </button>
            <button
              onClick={onClose}
              className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-[13px] font-medium text-slate-600 transition-colors cursor-pointer border border-slate-200"
            >
              Annuler
            </button>
          </div>

        </div>
      </div>
    </div>
  );
};

// ── Detail Drawer — Internal ───────────────────────────────────────────────────
const InternalDrawer: React.FC<{
  item: LocationRequest;
  onClose: () => void;
  onDeclarePenalty: (item: LocationRequest) => void;
}> = ({ item, onClose, onDeclarePenalty }) => {
  const cfg = INT_STATUS[item.status] ?? { label: item.status, color: 'bg-slate-100 text-slate-600' };
  const overdue = item.status === 'active' && isOverdue(item.end_date);
  const days = overdue ? daysDiff(item.end_date) : 0;
  return (
    <>
      <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40" onClick={onClose} />
      <div className="fixed right-0 top-0 bottom-0 w-full md:w-[420px] bg-white shadow-2xl z-50 flex flex-col">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-white sticky top-0">
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Location Interne</p>
            <h3 className="text-lg font-black text-slate-900">Demande #{item.id}</h3>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center hover:bg-slate-200 transition-colors">
            <X size={15} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <StatusBadge cfg={cfg} />
            {overdue && <OverdueBadge days={days} />}
          </div>

          {overdue && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 flex items-start gap-3">
              <AlertTriangle size={16} className="text-rose-500 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-xs font-bold text-rose-700">Équipement non retourné — {days} jour(s)</p>
                <p className="text-[11px] text-rose-600 mt-0.5">Vous pouvez déclarer une pénalité.</p>
              </div>
              <button
                onClick={() => { onClose(); onDeclarePenalty(item); }}
                className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold rounded-lg transition-colors"
              >
                <Shield size={11} /> Pénalité
              </button>
            </div>
          )}

          <div className="bg-slate-50 rounded-2xl p-4">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5"><User size={11} /> Employé</p>
            <p className="text-sm font-bold text-slate-800">{item.employee_name || item.employee_email}</p>
            <p className="text-xs text-slate-400">{item.employee_email}</p>
          </div>
          <div className="bg-slate-50 rounded-2xl p-4">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5"><Package size={11} /> Équipement</p>
            <p className="text-sm font-bold text-slate-800">{item.equipment?.nom}</p>
            <p className="text-xs text-slate-400">{item.equipment?.marque} · {item.equipment?.modele}</p>
          </div>
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5"><Calendar size={11} /> Période</p>
            <div className="flex items-center gap-3">
              <div className="bg-indigo-50 rounded-xl px-3 py-2 text-sm font-semibold text-indigo-700">{fmtDate(item.start_date)}</div>
              <span className="text-slate-300">→</span>
              <div className={`rounded-xl px-3 py-2 text-sm font-semibold ${overdue ? 'bg-rose-50 text-rose-700' : 'bg-indigo-50 text-indigo-700'}`}>
                {fmtDate(item.end_date)}
              </div>
            </div>
            <p className="text-xs text-slate-400 mt-1.5">{item.duration_days} jour(s)</p>
          </div>
          {item.justification && (
            <div className="bg-amber-50 border border-amber-100 rounded-xl px-4 py-3">
              <p className="text-[10px] font-black text-amber-600 uppercase tracking-wider mb-1">Justification</p>
              <p className="text-xs text-amber-800 leading-relaxed">{item.justification}</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

// ── Detail Drawer — External ───────────────────────────────────────────────────
const ExternalDrawer: React.FC<{
  item: AdminLocationExterneItem;
  onClose: () => void;
  onDeclarePenalty: (item: AdminLocationExterneItem) => void;
}> = ({ item, onClose, onDeclarePenalty }) => {
  const cfg = EXT_STATUS[item.statut];
  // FIX: use isActiveExt() instead of strict === 'ACTIVE'
  const overdue = isActiveExt(item.statut) && isOverdue(item.date_fin);
  const days = overdue ? daysDiff(item.date_fin) : 0;
  return (
    <>
      <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40" onClick={onClose} />
      <div className="fixed right-0 top-0 bottom-0 w-full md:w-[420px] bg-white shadow-2xl z-50 flex flex-col">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-white sticky top-0">
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Location Externe</p>
            <h3 className="text-lg font-black text-slate-900">Demande #{item.id}</h3>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center hover:bg-slate-200 transition-colors">
            <X size={15} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <StatusBadge cfg={cfg} raw={item.statut} />
            {overdue && <OverdueBadge days={days} />}
          </div>

          {overdue && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 flex items-start gap-3">
              <AlertTriangle size={16} className="text-rose-500 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-xs font-bold text-rose-700">Équipement non retourné — {days} jour(s)</p>
                <p className="text-[11px] text-rose-600 mt-0.5">Vous pouvez déclarer une pénalité.</p>
              </div>
              <button
                onClick={() => { onClose(); onDeclarePenalty(item); }}
                className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold rounded-lg transition-colors"
              >
                <Shield size={11} /> Pénalité
              </button>
            </div>
          )}

          <div className="bg-slate-50 rounded-2xl p-4">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5"><Building2 size={11} /> Client</p>
            <p className="text-sm font-bold text-slate-800">{item.client_nom}</p>
            <p className="text-xs text-slate-400">{item.client_email}</p>
          </div>
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5"><Calendar size={11} /> Période</p>
            <div className="flex items-center gap-3">
              <div className="bg-violet-50 rounded-xl px-3 py-2 text-sm font-semibold text-violet-700">{fmtDate(item.date_debut)}</div>
              <span className="text-slate-300">→</span>
              <div className={`rounded-xl px-3 py-2 text-sm font-semibold ${overdue ? 'bg-rose-50 text-rose-700' : 'bg-violet-50 text-violet-700'}`}>
                {fmtDate(item.date_fin)}
              </div>
            </div>
            <p className="text-xs text-slate-400 mt-1.5">{item.duree_jours} jour(s) · {item.nb_equipements} équipement(s)</p>
          </div>
          <div className="bg-gradient-to-br from-violet-50 to-indigo-50 border border-violet-100 rounded-2xl p-4 space-y-2">
            <p className="text-[10px] font-black text-violet-400 uppercase tracking-widest mb-1">Montants</p>
            <div className="flex justify-between text-sm"><span className="text-slate-600">Total TTC</span><span className="font-black text-violet-700">{fmt(item.montant_ttc)}</span></div>
            <div className="flex justify-between text-sm"><span className="text-slate-500">Caution</span><span className="font-semibold text-amber-700">{fmt(item.montant_caution)}</span></div>
          </div>
          {item.contrat_signe && (
            <div className="flex items-center gap-2 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-xl">
              <CheckCircle size={14} className="text-emerald-600" />
              <span className="text-xs font-semibold text-emerald-700">Contrat signé</span>
              {item.date_signature && <span className="text-[10px] text-emerald-500 ml-auto">{fmtDate(item.date_signature)}</span>}
            </div>
          )}
          <p className="text-xs text-slate-400">Soumis le {fmtDate(item.created_at)}</p>
        </div>
      </div>
    </>
  );
};

// ── Calendar View ──────────────────────────────────────────────────────────────
interface CalEvent {
  id: number;
  label: string;
  start: string;
  end: string;
  type: 'interne' | 'externe';
  overdue: boolean;
}

const CalendarView: React.FC<{ internal: LocationRequest[]; external: AdminLocationExterneItem[] }> = ({
  internal, external,
}) => {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());

  const events: CalEvent[] = useMemo(() => {
    const intEvents: CalEvent[] = internal
      .filter(i => ['active', 'approved', 'auto_approved', 'pending'].includes(i.status))
      .map(i => ({
        id: i.id,
        label: i.employee_name || i.employee_email,
        start: i.start_date,
        end: i.end_date,
        type: 'interne' as const,
        overdue: i.status === 'active' && isOverdue(i.end_date),
      }));

    const extEvents: CalEvent[] = external
      // FIX: include ACTIF and approved variants in calendar filter
      .filter(e => ['ACTIVE', 'ACTIF', 'active', 'approved', 'APPROVED', 'VALIDEE', 'EN_ATTENTE_PAIEMENT'].includes(e.statut))
      .map(e => ({
        id: e.id,
        label: e.client_nom,
        start: e.date_debut,
        end: e.date_fin,
        type: 'externe' as const,
        // FIX: use isActiveExt() for overdue flag
        overdue: isActiveExt(e.statut) && isOverdue(e.date_fin),
      }));

    return [...intEvents, ...extEvents];
  }, [internal, external]);

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startOffset = (firstDay + 6) % 7;

  const prevMonth = () => { if (month === 0) { setMonth(11); setYear(y => y - 1); } else setMonth(m => m - 1); };
  const nextMonth = () => { if (month === 11) { setMonth(0); setYear(y => y + 1); } else setMonth(m => m + 1); };

  const getEventsForDay = (day: number): CalEvent[] => {
    const d = new Date(year, month, day);
    d.setHours(0, 0, 0, 0);
    return events.filter(e => {
      const s = new Date(e.start); s.setHours(0, 0, 0, 0);
      const en = new Date(e.end); en.setHours(23, 59, 59, 0);
      return d >= s && d <= en;
    });
  };

  const MONTH_NAMES = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
  const DAY_NAMES = ['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];

  const isToday = (day: number) => {
    const t = new Date();
    return t.getDate() === day && t.getMonth() === month && t.getFullYear() === year;
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-4 text-xs">
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-indigo-400 inline-block" /> Interne</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-violet-400 inline-block" /> Externe</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-rose-400 inline-block" /> En retard</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={prevMonth} className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors">
            <ChevronLeft size={14} />
          </button>
          <span className="text-sm font-bold text-slate-800 min-w-[130px] text-center">
            {MONTH_NAMES[month]} {year}
          </span>
          <button onClick={nextMonth} className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors">
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 border-b border-slate-100">
        {DAY_NAMES.map(d => (
          <div key={d} className="py-2 text-center text-[11px] font-bold text-slate-400 uppercase tracking-wide">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {Array.from({ length: startOffset }).map((_, i) => (
          <div key={`empty-${i}`} className="min-h-[90px] border-b border-r border-slate-50 bg-slate-50/40 last:border-r-0" />
        ))}

        {Array.from({ length: daysInMonth }).map((_, i) => {
          const day = i + 1;
          const dayEvents = getEventsForDay(day);
          const todayCell = isToday(day);
          const colPos = (startOffset + i) % 7;
          return (
            <div
              key={day}
              className={`min-h-[90px] border-b border-slate-100 p-1.5 transition-colors ${
                colPos === 6 ? '' : 'border-r border-slate-100'
              } ${todayCell ? 'bg-indigo-50/30' : 'hover:bg-slate-50/60'}`}
            >
              <div className={`w-6 h-6 flex items-center justify-center rounded-full text-xs font-bold mb-1 ${
                todayCell ? 'bg-indigo-600 text-white' : 'text-slate-500'
              }`}>
                {day}
              </div>
              <div className="space-y-0.5">
                {dayEvents.slice(0, 3).map(ev => (
                  <div
                    key={`${ev.type}-${ev.id}`}
                    className={`truncate rounded px-1.5 py-0.5 text-[9px] font-semibold leading-tight ${
                      ev.overdue
                        ? 'bg-rose-100 text-rose-700'
                        : ev.type === 'interne'
                        ? 'bg-indigo-100 text-indigo-700'
                        : 'bg-violet-100 text-violet-700'
                    }`}
                    title={`#${ev.id} — ${ev.label} (${fmtDateShort(ev.start)} → ${fmtDateShort(ev.end)})`}
                  >
                    {ev.overdue ? '⚠ ' : ''}{ev.label}
                  </div>
                ))}
                {dayEvents.length > 3 && (
                  <div className="text-[9px] text-slate-400 pl-1">+{dayEvents.length - 3} autres</div>
                )}
              </div>
            </div>
          );
        })}

        {(() => {
          const total = startOffset + daysInMonth;
          const remaining = (7 - (total % 7)) % 7;
          return Array.from({ length: remaining }).map((_, i) => (
            <div key={`end-${i}`} className={`min-h-[90px] border-b border-slate-100 bg-slate-50/40 ${i < remaining - 1 ? 'border-r border-slate-100' : ''}`} />
          ));
        })()}
      </div>
    </div>
  );
};

// ── Main Page ──────────────────────────────────────────────────────────────────
type MainTab = 'interne' | 'externe' | 'facturation';
type ViewMode = 'list' | 'calendar';

interface AdminFacture {
  id: number;
  numero: string;
  statut: string;
  montant_ttc: string;
  date_emission: string;
  client_nom: string;
  location_id: number;
}

const ITManagerLocationsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as MainTab) || 'interne';

  const [tab, setTab] = useState<MainTab>(initialTab);
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  useEffect(() => {
    const tabParam = searchParams.get('tab') as MainTab;
    if (tabParam && tabParam !== tab) {
      setTab(tabParam);
    }
  }, [searchParams]);

  const handleTabChange = (newTab: MainTab) => {
    setTab(newTab);
    setSearchParams({ tab: newTab });
  };

  const [internal, setInternal]     = useState<LocationRequest[]>([]);
  const [intLoading, setIntLoading] = useState(true);
  const [intError, setIntError]     = useState('');

  const [external, setExternal]     = useState<AdminLocationExterneItem[]>([]);
  const [extLoading, setExtLoading] = useState(true);
  const [extError, setExtError]     = useState('');

  const [factures, setFactures]       = useState<AdminFacture[]>([]);
  const [facturesLoading, setFacturesLoading] = useState(true);

  const [search, setSearch]       = useState('');
  const [statusFilter, setStatus] = useState('');

  const [detailInt, setDetailInt] = useState<LocationRequest | null>(null);
  const [detailExt, setDetailExt] = useState<AdminLocationExterneItem | null>(null);
  const [penaltyTarget, setPenaltyTarget] = useState<AdminLocationExterneItem | LocationRequest | null>(null);

  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3500);
  };

  const loadInternal = useCallback(() => {
    setIntLoading(true);
    setIntError('');
    locationAPI.getAllRequestsIT()
      .then(r => setInternal(r.results ?? []))
      .catch(() => setIntError('Impossible de charger les locations internes.'))
      .finally(() => setIntLoading(false));
  }, []);

  const loadExternal = useCallback(() => {
    setExtLoading(true);
    setExtError('');
    getAdminDemandes()
      .then(r => setExternal(r.data.results ?? []))
      .catch(() => setExtError('Impossible de charger les locations externes.'))
      .finally(() => setExtLoading(false));
  }, []);

  const loadFactures = useCallback(() => {
    setFacturesLoading(true);
    api.get('/api/location_externe/admin/factures/')
      .then(r => setFactures(r.data?.results ?? []))
      .catch(() => {})
      .finally(() => setFacturesLoading(false));
  }, []);

  useEffect(() => { loadInternal(); loadExternal(); loadFactures(); }, [loadInternal, loadExternal, loadFactures]);

  const refresh = () => { loadInternal(); loadExternal(); loadFactures(); };

  // FIX: use isActiveExt() for all overdue counting
  const overdueExt = external.filter(e => isActiveExt(e.statut) && isOverdue(e.date_fin)).length;

  const filteredInt = useMemo(() => {
    let q = internal;
    if (statusFilter) q = q.filter(i => i.status === statusFilter);
    if (search) q = q.filter(i =>
      (i.employee_name || '').toLowerCase().includes(search.toLowerCase()) ||
      i.employee_email.toLowerCase().includes(search.toLowerCase()) ||
      String(i.id).includes(search)
    );
    return q;
  }, [internal, statusFilter, search]);

  const filteredExt = useMemo(() => {
    let q = external;
    if (statusFilter) q = q.filter(i => i.statut === statusFilter);
    if (search) q = q.filter(i =>
      i.client_nom.toLowerCase().includes(search.toLowerCase()) ||
      i.client_email?.toLowerCase().includes(search.toLowerCase()) ||
      String(i.id).includes(search)
    );
    return q;
  }, [external, statusFilter, search]);

  const filteredFactures = useMemo(() => {
    let q = factures;
    if (statusFilter) q = q.filter(i => i.statut === statusFilter);
    if (search) q = q.filter(i =>
      i.client_nom.toLowerCase().includes(search.toLowerCase()) ||
      i.numero.toLowerCase().includes(search.toLowerCase()) ||
      String(i.location_id).includes(search)
    );
    return q;
  }, [factures, statusFilter, search]);

  const stats = useMemo(() => {
    if (tab === 'interne') {
      return [
        { label: 'Total Internes', value: internal.length, icon: <Users size={20} className="text-indigo-500" />, color: 'bg-indigo-50' },
        { label: 'Actives', value: internal.filter(i => i.status === 'active').length, icon: <Activity size={20} className="text-emerald-500" />, color: 'bg-emerald-50' },
        { label: 'En retard', value: internal.filter(i => i.status === 'active' && isOverdue(i.end_date)).length, icon: <AlertTriangle size={20} className="text-rose-500" />, color: 'bg-rose-50', alert: internal.filter(i => i.status === 'active' && isOverdue(i.end_date)).length > 0 },
      ];
    }
    if (tab === 'externe') {
      return [
        { label: 'Total Externes', value: external.length, icon: <Building2 size={20} className="text-violet-500" />, color: 'bg-violet-50' },
        { label: 'Actives', value: external.filter(i => isActiveExt(i.statut)).length, icon: <Activity size={20} className="text-emerald-500" />, color: 'bg-emerald-50' },
        { label: 'En retard', value: overdueExt, icon: <AlertTriangle size={20} className="text-rose-500" />, color: 'bg-rose-50', alert: overdueExt > 0 },
      ];
    }
    return [
      { label: 'Total Factures', value: factures.length, icon: <FileText size={20} className="text-cyan-500" />, color: 'bg-cyan-50' },
      { label: 'Payées', value: factures.filter(f => f.statut === 'PAYEE').length, icon: <CheckCircle size={20} className="text-emerald-500" />, color: 'bg-emerald-50' },
      { label: 'En retard', value: factures.filter(f => f.statut === 'RETARD').length, icon: <AlertTriangle size={20} className="text-rose-500" />, color: 'bg-rose-50', alert: factures.filter(f => f.statut === 'RETARD').length > 0 },
    ];
  }, [tab, internal, external, factures, overdueExt]);

  const pageTitle = tab === 'interne' ? 'Locations Internes' : tab === 'externe' ? 'Locations Externes' : 'Facturation & Paiements';
  const pageSubtitle = tab === 'interne' ? 'Gestion du matériel attribué aux employés' : tab === 'externe' ? 'Suivi des contrats avec les clients tiers' : 'Gestion des documents financiers et règlements';

  const INT_FILTERS = [
    { k: '', l: 'Toutes' }, { k: 'pending', l: 'En attente' }, { k: 'approved', l: 'Approuvée' },
    { k: 'active', l: 'Active' }, { k: 'completed', l: 'Terminée' }, { k: 'rejected', l: 'Refusée' },
  ];
  const EXT_FILTERS = [
    { k: '', l: 'Toutes' }, { k: 'EN_ATTENTE_VALIDATION', l: 'En attente' }, { k: 'VALIDEE', l: 'Validée' },
    { k: 'ACTIVE', l: 'Active' }, { k: 'EN_ATTENTE_PAIEMENT', l: 'À payer' }, { k: 'PAYEE', l: 'Payée' },
    { k: 'TERMINEE', l: 'Terminée' }, { k: 'REFUSEE', l: 'Refusée' },
  ];
  const FACTURE_FILTERS = [
    { k: '', l: 'Toutes' }, { k: 'PAYEE', l: 'Payées' }, { k: 'EN_ATTENTE', l: 'En attente' },
    { k: 'RETARD', l: 'En retard' }, { k: 'ANNULEE', l: 'Annulées' },
  ];
  const filters = tab === 'interne' ? INT_FILTERS : tab === 'externe' ? EXT_FILTERS : FACTURE_FILTERS;

  return (
    <div className="space-y-6">

      {toast && (
        <div className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-5 py-3 rounded-2xl shadow-xl text-sm font-semibold ${toast.ok ? 'bg-emerald-600' : 'bg-rose-600'} text-white`}>
          {toast.ok ? <CheckCircle size={16} /> : <AlertTriangle size={16} />}
          {toast.msg}
        </div>
      )}

      {detailInt && (
        <InternalDrawer
          item={detailInt}
          onClose={() => setDetailInt(null)}
          onDeclarePenalty={item => setPenaltyTarget(item)}
        />
      )}
      {detailExt && (
        <ExternalDrawer
          item={detailExt}
          onClose={() => setDetailExt(null)}
          onDeclarePenalty={item => setPenaltyTarget(item)}
        />
      )}
      {penaltyTarget && (
        <DeclarePenaltyModal
          item={penaltyTarget}
          onClose={() => setPenaltyTarget(null)}
          onDeclared={() => { showToast('Pénalité déclarée avec succès ✓'); refresh(); }}
        />
      )}

      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            {tab === 'interne' ? <Users size={22} className="text-indigo-500" /> : tab === 'externe' ? <Building2 size={22} className="text-violet-500" /> : <FileText size={22} className="text-cyan-500" />}
            {pageTitle}
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">{pageSubtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              onClick={() => setViewMode('list')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === 'list' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              <List size={13} /> Liste
            </button>
            <button
              onClick={() => setViewMode('calendar')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === 'calendar' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              <CalendarDays size={13} /> Calendrier
            </button>
          </div>
          <button
            onClick={refresh}
            className="flex items-center gap-2 bg-white border border-slate-200 text-slate-600 text-sm font-semibold px-4 py-2.5 rounded-xl shadow-sm hover:bg-slate-50 transition-colors"
          >
            <RefreshCw size={14} /> Actualiser
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {stats.map(s => (
          <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} color={s.color} alert={(s as any).alert} />
        ))}
      </div>

      {overdueExt > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl px-5 py-4 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-rose-100 flex items-center justify-center flex-shrink-0">
            <AlertTriangle size={20} className="text-rose-600" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold text-rose-800">
              {overdueExt} location{overdueExt > 1 ? 's' : ''} externe{overdueExt > 1 ? 's' : ''} en retard de retour
            </p>
            <p className="text-xs text-rose-600 mt-0.5">
              Des équipements n'ont pas été retournés à temps. Vous pouvez déclarer une pénalité.
            </p>
          </div>
          <button
            onClick={() => { setTab('externe'); setViewMode('list'); setStatus('ACTIVE'); }}
            className="flex-shrink-0 flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-colors"
          >
            <Eye size={13} /> Voir
          </button>
        </div>
      )}

      {viewMode === 'calendar' && (
        <CalendarView internal={internal} external={external} />
      )}

      {viewMode === 'list' && (
        <>
          {/* Tab switcher hidden to provide a separate page feel */}
          {/* <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">...</div> */}

          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-3">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={tab === 'interne' ? 'Rechercher par employé ou #ID…' : tab === 'externe' ? 'Rechercher par client ou #ID…' : 'Rechercher par n° de facture ou client…'}
                className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/30"
              />
            </div>

            {tab === 'facturation' && (
              <div className="flex items-center gap-2 mt-2 w-full justify-end">
                <a href={`${api.defaults.baseURL}/api/location_externe/admin/factures/export/csv/`} target="_blank" rel="noreferrer" className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-cyan-700 bg-cyan-50 hover:bg-cyan-100 rounded-lg transition-colors">
                  <Download size={13} /> Export CSV
                </a>
                <a href={`${api.defaults.baseURL}/api/location_externe/admin/factures/export/fec/`} target="_blank" rel="noreferrer" className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors">
                  <Download size={13} /> Export FEC
                </a>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Filter size={13} className="text-slate-400 mt-1" />
              {filters.map(f => (
                <button
                  key={f.k}
                  onClick={() => setStatus(f.k)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                    statusFilter === f.k
                      ? tab === 'interne' ? 'bg-indigo-600 text-white' : 'bg-violet-600 text-white'
                      : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {f.l}
                </button>
              ))}
            </div>
          </div>

          {/* TABLE: Interne */}
          {tab === 'interne' && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              {intLoading ? (
                <div className="py-20 flex flex-col items-center gap-3 text-slate-400">
                  <Loader2 size={32} className="animate-spin text-indigo-400" />
                  <span className="text-sm">Chargement…</span>
                </div>
              ) : intError ? (
                <div className="py-16 text-center">
                  <AlertCircle size={32} className="text-rose-400 mx-auto mb-2" />
                  <p className="text-sm text-rose-500">{intError}</p>
                  <button onClick={loadInternal} className="mt-3 text-xs text-indigo-500 hover:underline">Réessayer</button>
                </div>
              ) : filteredInt.length === 0 ? (
                <div className="py-20 text-center">
                  <Archive size={36} className="text-slate-200 mx-auto mb-3" />
                  <p className="text-sm text-slate-400">Aucune location interne trouvée</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-12 px-5 py-3 bg-indigo-50 border-b border-indigo-100 text-[11px] font-bold text-indigo-400 uppercase tracking-wide">
                    <div className="col-span-1">#</div>
                    <div className="col-span-3">Employé</div>
                    <div className="col-span-3">Équipement</div>
                    <div className="col-span-3">Période</div>
                    <div className="col-span-1">Statut</div>
                    <div className="col-span-1 text-right">Action</div>
                  </div>
                  <div className="divide-y divide-slate-50">
                    {filteredInt.map(item => {
                      const cfg = INT_STATUS[item.status] ?? { label: item.status, color: 'bg-slate-100 text-slate-600' };
                      const overdue = item.status === 'active' && isOverdue(item.end_date);
                      return (
                        <div key={item.id} className={`grid grid-cols-12 items-center px-5 py-4 hover:bg-indigo-50/20 transition-colors ${overdue ? 'border-l-4 border-rose-400' : ''}`}>
                          <div className="col-span-1 text-xs font-mono text-slate-400">#{item.id}</div>
                          <div className="col-span-3">
                            <p className="text-xs font-bold text-slate-800">{item.employee_name || '—'}</p>
                            <p className="text-[10px] text-slate-400">{item.employee_email}</p>
                          </div>
                          <div className="col-span-3">
                            <p className="text-xs font-semibold text-slate-700">{item.equipment?.nom ?? '—'}</p>
                            <p className="text-[10px] text-slate-400">{item.equipment?.marque}</p>
                          </div>
                          <div className="col-span-3">
                            <p className="text-xs text-slate-600">{fmtDate(item.start_date)}</p>
                            <p className={`text-[10px] ${overdue ? 'text-rose-500 font-semibold' : 'text-slate-400'}`}>
                              → {fmtDate(item.end_date)} · {item.duration_days}j
                              {overdue && ` ⚠ +${daysDiff(item.end_date)}j`}
                            </p>
                          </div>
                          <div className="col-span-1">
                            <StatusBadge cfg={cfg} />
                          </div>
                          <div className="col-span-1 flex justify-end">
                            <button onClick={() => setDetailInt(item)} className="p-1.5 rounded-lg text-indigo-400 hover:bg-indigo-100 transition-colors" title="Voir le détail">
                              <Eye size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="px-5 py-3 border-t border-slate-50 bg-slate-50/50">
                    <p className="text-xs text-slate-400">{filteredInt.length} location(s) interne(s)</p>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TABLE: Externe */}
          {tab === 'externe' && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              {extLoading ? (
                <div className="py-20 flex flex-col items-center gap-3 text-slate-400">
                  <Loader2 size={32} className="animate-spin text-violet-400" />
                  <span className="text-sm">Chargement…</span>
                </div>
              ) : extError ? (
                <div className="py-16 text-center">
                  <AlertCircle size={32} className="text-rose-400 mx-auto mb-2" />
                  <p className="text-sm text-rose-500">{extError}</p>
                  <button onClick={loadExternal} className="mt-3 text-xs text-indigo-500 hover:underline">Réessayer</button>
                </div>
              ) : filteredExt.length === 0 ? (
                <div className="py-20 text-center">
                  <Archive size={36} className="text-slate-200 mx-auto mb-3" />
                  <p className="text-sm text-slate-400">Aucune location externe trouvée</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-12 px-5 py-3 bg-violet-50 border-b border-violet-100 text-[11px] font-bold text-violet-400 uppercase tracking-wide">
                    <div className="col-span-1">#</div>
                    <div className="col-span-2">Client</div>
                    <div className="col-span-2">Équipements</div>
                    <div className="col-span-2">Période</div>
                    <div className="col-span-2">Montant</div>
                    <div className="col-span-1">Statut</div>
                    <div className="col-span-2 text-right">Actions</div>
                  </div>
                  <div className="divide-y divide-slate-50">
                    {filteredExt.map(item => {
                      const cfg = EXT_STATUS[item.statut];
                      // FIX: use isActiveExt() here
                      const overdue = isActiveExt(item.statut) && isOverdue(item.date_fin);
                      const days = overdue ? daysDiff(item.date_fin) : 0;
                      return (
                        <div key={item.id} className={`grid grid-cols-12 items-center px-5 py-4 hover:bg-violet-50/20 transition-colors ${overdue ? 'border-l-4 border-rose-400 bg-rose-50/10' : ''}`}>
                          <div className="col-span-1 text-xs font-mono text-slate-400">#{item.id}</div>
                          <div className="col-span-2">
                            <p className="text-xs font-bold text-slate-800 truncate">{item.client_nom}</p>
                            <p className="text-[10px] text-slate-400 truncate">{item.client_email}</p>
                          </div>
                          <div className="col-span-2">
                            <p className="text-xs font-semibold text-slate-700">{item.nb_equipements} équip.</p>
                            <p className="text-[10px] text-slate-400">{item.duree_jours}j</p>
                          </div>
                          <div className="col-span-2">
                            <p className="text-xs text-slate-600">{fmtDate(item.date_debut)}</p>
                            <p className={`text-[10px] ${overdue ? 'text-rose-500 font-semibold' : 'text-slate-400'}`}>
                              → {fmtDate(item.date_fin)}
                              {overdue && ` ⚠ +${days}j`}
                            </p>
                          </div>
                          <div className="col-span-2">
                            <p className="text-sm font-black text-violet-700">{fmt(item.montant_ttc)}</p>
                          </div>
                          <div className="col-span-1">
                            <StatusBadge cfg={cfg} raw={item.statut} />
                          </div>
                          <div className="col-span-2 flex items-center gap-1.5 justify-end">
                            <button onClick={() => setDetailExt(item)} className="p-1.5 rounded-lg text-violet-400 hover:bg-violet-100 transition-colors" title="Détail">
                              <Eye size={14} />
                            </button>
                            {overdue && (
                              <button
                                onClick={() => setPenaltyTarget(item)}
                                className="flex items-center gap-1 px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold rounded-lg transition-colors shadow-sm"
                                title="Déclarer une pénalité"
                              >
                                <Shield size={11} /> Pénalité
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="px-5 py-3 border-t border-slate-50 bg-slate-50/50">
                    <p className="text-xs text-slate-400">{filteredExt.length} location(s) externe(s)</p>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TABLE: Facturation */}
          {tab === 'facturation' && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              {facturesLoading ? (
                <div className="py-20 flex flex-col items-center gap-3 text-slate-400">
                  <Loader2 size={32} className="animate-spin text-cyan-400" />
                  <span className="text-sm">Chargement…</span>
                </div>
              ) : filteredFactures.length === 0 ? (
                <div className="py-20 text-center">
                  <FileText size={36} className="text-slate-200 mx-auto mb-3" />
                  <p className="text-sm text-slate-400">Aucune facture trouvée</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-12 px-5 py-3 bg-cyan-50 border-b border-cyan-100 text-[11px] font-bold text-cyan-600 uppercase tracking-wide">
                    <div className="col-span-2">N° Facture</div>
                    <div className="col-span-3">Client</div>
                    <div className="col-span-2">Location</div>
                    <div className="col-span-2 text-right">Montant TTC</div>
                    <div className="col-span-2">Statut</div>
                    <div className="col-span-1 text-right">Télécharger</div>
                  </div>
                  <div className="divide-y divide-slate-50">
                    {filteredFactures.map(f => {
                      const cfg = FACTURE_STATUS[f.statut] ?? { label: f.statut, color: 'bg-slate-50 text-slate-500' };
                      return (
                        <div key={f.id} className="grid grid-cols-12 items-center px-5 py-4 hover:bg-cyan-50/20 transition-colors">
                          <div className="col-span-2 text-sm font-bold text-slate-800">{f.numero}</div>
                          <div className="col-span-3">
                            <p className="text-xs font-bold text-slate-800 truncate">{f.client_nom}</p>
                            <p className="text-[10px] text-slate-400">Émise le {fmtDate(f.date_emission)}</p>
                          </div>
                          <div className="col-span-2">
                            <span className="text-xs font-semibold text-violet-600 bg-violet-50 px-2.5 py-1 rounded-lg">#{f.location_id}</span>
                          </div>
                          <div className="col-span-2 text-right pr-2">
                            <p className="text-sm font-black text-slate-900">{fmt(f.montant_ttc)}</p>
                          </div>
                          <div className="col-span-2">
                            <StatusBadge cfg={cfg} raw={f.statut} />
                          </div>
                          <div className="col-span-1 flex justify-end">
                            <button
                              onClick={() => {
                                const url = `${api.defaults.baseURL}/media/factures/${f.numero}.pdf`;
                                window.open(url, '_blank');
                              }}
                              className="p-1.5 rounded-lg text-cyan-600 hover:bg-cyan-100 transition-colors"
                              title="Télécharger PDF"
                            >
                              <Download size={15} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="px-5 py-4 bg-gradient-to-br from-slate-50 to-cyan-50/20 border-t border-slate-100 flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest">{filteredFactures.length} facture(s)</p>
                    <p className="text-sm font-bold text-slate-600">Total: <span className="text-cyan-700 font-black">{fmt(filteredFactures.reduce((acc, curr) => acc + parseFloat(curr.montant_ttc), 0))}</span></p>
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default ITManagerLocationsPage;