// src/pages/it-manager/ITManagerPenaltiesPage.tsx
// Pénalités + Contestations + Réclamations Équipement non livré — vue IT Manager

import React, { useEffect, useState, useMemo } from 'react';
import {
  AlertTriangle, Clock, Wrench, Package2, CheckCircle,
  XCircle, Loader2, AlertCircle, Eye, ChevronDown,
  TrendingUp, Shield, RefreshCw, FileText, User, X,
  ThumbsUp, ThumbsDown, Search, Truck, RotateCcw,
  BadgeCheck, Ban, CalendarX2,
} from 'lucide-react';
import axios from 'axios';

// ── Axios ─────────────────────────────────────────────────────────────────────
const api = axios.create({ baseURL: 'http://localhost:8000' });
api.interceptors.request.use((cfg) => {
  try {
    const auth = localStorage.getItem('it-park-auth');
    if (auth) {
      const token = JSON.parse(auth)?.state?.accessToken;
      if (token) cfg.headers.Authorization = `Bearer ${token}`;
    }
  } catch {}
  return cfg;
});

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const originalRequest = err.config;
    if (err.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const auth = localStorage.getItem('it-park-auth');
        if (auth) {
          const parsed = JSON.parse(auth);
          const refresh = parsed?.state?.refreshToken;
          if (refresh) {
            const res = await axios.post('http://localhost:8000/api/auth/token/refresh/', { refresh });
            const newAccess = res.data.access;
            const newRefresh = res.data.refresh || refresh;
            
            // Update localStorage (Zustand will pick it up or we just update the object)
            parsed.state.accessToken = newAccess;
            parsed.state.refreshToken = newRefresh;
            localStorage.setItem('it-park-auth', JSON.stringify(parsed));
            
            originalRequest.headers.Authorization = `Bearer ${newAccess}`;
            return api(originalRequest);
          }
        }
      } catch (refreshErr) {
        return Promise.reject(refreshErr);
      }
    }
    return Promise.reject(err);
  }
);

// ── Types ─────────────────────────────────────────────────────────────────────
interface Penalite {
  id: number;
  location_id: number;
  client_nom?: string;
  client_email?: string;
  type_penalite: 'RETARD' | 'DEGRADATION' | 'PERTE' | 'AUTRE';
  statut: string;
  jours_retard: number;
  taux_retard_pct: string;
  montant: string;
  montant_plafond: string;
  description: string;
  recu_url?: string | null;
  created_at: string;
}

interface Contestation {
  id: number;
  penalite_id: number;
  client_nom: string;
  statut: 'SOUMIS' | 'EN_ANALYSE' | 'ACCEPTE' | 'REFUSE';
  motif: string;
  decision_note: string | null;
  traite_at: string | null;
  pieces_jointes: { id: number; fichier: string; nom_fichier: string }[];
  created_at: string;
}

interface Reclamation {
  id: number;
  location_id: number;
  client_nom: string;
  client_email: string;
  type_reclamation: 'REMBOURSEMENT_JOURS' | 'PROLONGATION' | 'ANNULATION_TOTALE';
  jours_non_livres: number;
  montant_reclame: string;
  commentaire: string;
  statut: 'SOUMISE' | 'EN_COURS' | 'RESOLUE' | 'REJETEE';
  note_admin: string;
  decision: string | null;
  montant_rembourse: string | null;
  avoir_url: string | null;
  traite_at: string | null;
  created_at: string;
  updated_at: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmt = (n: string | number) => `${parseFloat(String(n)).toFixed(2)} DT`;
const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });

// ── Config ────────────────────────────────────────────────────────────────────
const TYPE_CFG = {
  RETARD:      { label: 'Retard',      icon: <Clock size={13} />,        color: 'text-amber-700',  bg: 'bg-amber-50 border-amber-200' },
  DEGRADATION: { label: 'Dégradation', icon: <Wrench size={13} />,       color: 'text-rose-700',   bg: 'bg-rose-50 border-rose-200' },
  PERTE:       { label: 'Perte / Vol', icon: <Package2 size={13} />,     color: 'text-red-700',    bg: 'bg-red-50 border-red-200' },
  AUTRE:       { label: 'Autre',       icon: <AlertTriangle size={13} />, color: 'text-slate-700',  bg: 'bg-slate-50 border-slate-200' },
} as const;

const STATUT_CFG: Record<string, string> = {
  EN_ATTENTE:   'bg-slate-100 text-slate-600',
  NOTIFIEE:     'bg-amber-100 text-amber-700',
  CONTESTEE:    'bg-indigo-100 text-indigo-700',
  ACCEPTEE:     'bg-emerald-100 text-emerald-700',
  RECOUVREMENT: 'bg-rose-100 text-rose-700',
  SOLDEE:       'bg-emerald-50 text-emerald-600',
};

const CONTEST_CFG: Record<string, { label: string; color: string }> = {
  SOUMIS:     { label: 'Soumis',     color: 'bg-indigo-100 text-indigo-700' },
  EN_ANALYSE: { label: 'En analyse', color: 'bg-amber-100 text-amber-700' },
  ACCEPTE:    { label: 'Accepté ✓',  color: 'bg-emerald-100 text-emerald-700' },
  REFUSE:     { label: 'Refusé',     color: 'bg-rose-100 text-rose-700' },
};

const RECLAM_STATUT: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  SOUMISE:  { label: 'Soumise',        color: 'bg-indigo-100 text-indigo-700',  icon: <FileText size={12} /> },
  EN_COURS: { label: 'En cours',       color: 'bg-amber-100 text-amber-700',    icon: <Clock size={12} /> },
  RESOLUE:  { label: 'Résolue ✓',     color: 'bg-emerald-100 text-emerald-700', icon: <BadgeCheck size={12} /> },
  REJETEE:  { label: 'Rejetée',        color: 'bg-rose-100 text-rose-700',      icon: <Ban size={12} /> },
};

const RECLAM_TYPE: Record<string, { label: string; color: string }> = {
  REMBOURSEMENT_JOURS: { label: 'Rembt. jours perdus', color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  PROLONGATION:        { label: 'Prolongation demandée', color: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
  ANNULATION_TOTALE:   { label: 'Annulation totale', color: 'text-rose-700 bg-rose-50 border-rose-200' },
};

const DECISION_LABELS: Record<string, string> = {
  REMBOURSEMENT_PARTIEL: 'Remboursement partiel',
  REMBOURSEMENT_TOTAL:   'Remboursement total',
  PROLONGATION:          'Prolongation accordée',
  ANNULATION:            'Annulation + remboursement',
  REFUSE:                'Refusée',
};

// ── Stat card ─────────────────────────────────────────────────────────────────
const Stat: React.FC<{ label: string; value: string | number; color: string; icon: React.ReactNode }> = ({ label, value, color, icon }) => (
  <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 flex items-center gap-3">
    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color}`}>{icon}</div>
    <div>
      <p className="text-xl font-black text-slate-900">{value}</p>
      <p className="text-xs text-slate-400 font-medium">{label}</p>
    </div>
  </div>
);

// ── Contestation Panel ────────────────────────────────────────────────────────
const ContestationPanel: React.FC<{
  contestation: Contestation;
  onDecision: (id: number, decision: 'ACCEPTE' | 'REFUSE', note: string) => void;
  onAnalyse: (id: number) => void;
}> = ({ contestation, onDecision, onAnalyse }) => {
  const [note, setNote]       = useState('');
  const [expanded, setExpanded] = useState(false);
  const cfg = CONTEST_CFG[contestation.statut] ?? { label: contestation.statut, color: 'bg-slate-100 text-slate-600' };

  return (
    <div className="border border-slate-100 rounded-xl overflow-hidden">
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 hover:bg-slate-100 transition-colors"
      >
        <div className="flex items-center gap-3">
          <User size={14} className="text-slate-400" />
          <span className="text-sm font-semibold text-slate-700">{contestation.client_nom}</span>
          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${cfg.color}`}>{cfg.label}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-400">{fmtDate(contestation.created_at)}</span>
          <ChevronDown size={14} className={`text-slate-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </div>
      </button>
      {expanded && (
        <div className="px-4 pb-4 pt-3 space-y-3">
          <div className="bg-slate-50 rounded-xl px-4 py-3">
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-1">Motif</p>
            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">{contestation.motif}</p>
          </div>
          {contestation.pieces_jointes.length > 0 && (
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-1.5">Pièces jointes ({contestation.pieces_jointes.length})</p>
              <div className="flex flex-wrap gap-2">
                {contestation.pieces_jointes.map(pj => (
                  <a key={pj.id} href={`http://localhost:8000${pj.fichier}`} target="_blank" rel="noreferrer"
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 border border-indigo-100 rounded-lg text-[11px] text-indigo-600 font-semibold hover:bg-indigo-100 transition-colors">
                    <FileText size={11} /> {pj.nom_fichier}
                  </a>
                ))}
              </div>
            </div>
          )}
          {contestation.decision_note && (
            <div className="bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
              <p className="text-[11px] text-amber-700">{contestation.decision_note}</p>
            </div>
          )}
          {contestation.statut === 'SOUMIS' && (
            <button onClick={() => onAnalyse(contestation.id)}
              className="w-full py-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2">
              <Eye size={13} /> Passer en analyse
            </button>
          )}
          {(contestation.statut === 'SOUMIS' || contestation.statut === 'EN_ANALYSE') && (
            <div className="space-y-2">
              <textarea rows={2} value={note} onChange={e => setNote(e.target.value)}
                placeholder="Note de décision (optionnel)…"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-400/30" />
              <div className="flex gap-2">
                <button onClick={() => onDecision(contestation.id, 'ACCEPTE', note)}
                  className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5">
                  <ThumbsUp size={12} /> Accepter
                </button>
                <button onClick={() => onDecision(contestation.id, 'REFUSE', note)}
                  className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5">
                  <ThumbsDown size={12} /> Refuser
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ── Reclamation Decision Modal ─────────────────────────────────────────────────
const ReclamationModal: React.FC<{
  reclamation: Reclamation;
  onClose: () => void;
  onDecision: (
    id: number,
    decision: string,
    note: string,
    montantRembourse?: number,
    joursOfferts?: number
  ) => void;
}> = ({ reclamation, onClose, onDecision }) => {
  const [decision, setDecision]   = useState('');
  const [note, setNote]           = useState('');
  const [montant, setMontant]     = useState('');
  const [jours, setJours]         = useState('');

  const typeCfg = RECLAM_TYPE[reclamation.type_reclamation];

  return (
    <>
      <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg animate-slideUp">
          {/* Header */}
          <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Réclamation #{reclamation.id} · Location #{reclamation.location_id}</p>
              <h2 className="text-lg font-black text-slate-900">Traiter la réclamation</h2>
            </div>
            <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200">
              <X size={16} />
            </button>
          </div>

          <div className="p-6 space-y-5">
            {/* Info */}
            <div className="bg-slate-50 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 font-semibold">Client</span>
                <span className="text-xs font-bold text-slate-800">{reclamation.client_nom}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 font-semibold">Type</span>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border ${typeCfg?.color}`}>
                  {typeCfg?.label ?? reclamation.type_reclamation}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 font-semibold">Montant réclamé</span>
                <span className="text-sm font-black text-rose-600">{fmt(reclamation.montant_reclame)}</span>
              </div>
              {reclamation.jours_non_livres > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500 font-semibold">Jours non livrés</span>
                  <span className="text-xs font-bold text-slate-800">{reclamation.jours_non_livres} jour(s)</span>
                </div>
              )}
            </div>

            {/* Commentaire client */}
            {reclamation.commentaire && (
              <div className="bg-blue-50 border border-blue-100 rounded-xl px-4 py-3">
                <p className="text-[11px] font-bold text-blue-500 uppercase tracking-wide mb-1">Commentaire client</p>
                <p className="text-xs text-blue-800 leading-relaxed whitespace-pre-line">{reclamation.commentaire}</p>
              </div>
            )}

            {/* Décision */}
            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-2 block">Décision *</label>
              <div className="grid grid-cols-1 gap-2">
                {[
                  { v: 'REMBOURSEMENT_PARTIEL', label: '💰 Remboursement partiel', extra: 'montant' },
                  { v: 'REMBOURSEMENT_TOTAL',   label: '💰 Remboursement total (100% TTC)', extra: '' },
                  { v: 'PROLONGATION',          label: '📅 Prolongation de la location', extra: 'jours' },
                  { v: 'ANNULATION',            label: '❌ Annulation + remboursement total', extra: '' },
                  { v: 'REFUSE',                label: '🚫 Refuser la réclamation', extra: '' },
                ].map(opt => (
                  <button
                    key={opt.v}
                    onClick={() => setDecision(opt.v)}
                    className={`text-left px-4 py-2.5 rounded-xl text-xs font-semibold border transition-all ${
                      decision === opt.v
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Extra fields */}
            {decision === 'REMBOURSEMENT_PARTIEL' && (
              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-1.5 block">Montant à rembourser (DT) *</label>
                <input type="number" step="0.01" value={montant} onChange={e => setMontant(e.target.value)}
                  placeholder={`Max : ${fmt(reclamation.montant_reclame)}`}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/30" />
              </div>
            )}
            {decision === 'PROLONGATION' && (
              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-1.5 block">Jours offerts *</label>
                <input type="number" min="1" value={jours} onChange={e => setJours(e.target.value)}
                  placeholder="Ex: 2"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/30" />
              </div>
            )}

            {/* Note */}
            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-1.5 block">Note admin (optionnel)</label>
              <textarea rows={3} value={note} onChange={e => setNote(e.target.value)}
                placeholder="Explication de la décision…"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-400/30" />
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-100 flex gap-3">
            <button onClick={onClose}
              className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold rounded-xl transition-colors">
              Annuler
            </button>
            <button
              disabled={
                !decision || 
                (decision === 'REMBOURSEMENT_PARTIEL' && !montant) || 
                (decision === 'PROLONGATION' && !jours)
              }
              onClick={() => {
                if (!decision) return;
                onDecision(
                  reclamation.id,
                  decision,
                  note,
                  decision === 'REMBOURSEMENT_PARTIEL' ? parseFloat(montant) : undefined,
                  decision === 'PROLONGATION' ? parseInt(jours) : undefined
                );
              }}
              className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              <CheckCircle size={15} /> Confirmer la décision
            </button>
          </div>
        </div>
      </div>
      <style>{`
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .animate-slideUp { animation: slideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
      `}</style>
    </>
  );
};

// ── Penalty SlideOver ─────────────────────────────────────────────────────────
const PenaltySlideOver: React.FC<{
  penalite: Penalite;
  onClose: () => void;
  onUpdateStatus: (id: number, statut: string) => void;
  onDelete: (id: number) => void;
}> = ({ penalite, onClose, onUpdateStatus, onDelete }) => {
  const cfg = TYPE_CFG[penalite.type_penalite] ?? TYPE_CFG.AUTRE;
  const statutCls = STATUT_CFG[penalite.statut] ?? 'bg-slate-100 text-slate-600';

  return (
    <>
      <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40" onClick={onClose} />
      <div className="fixed right-0 top-0 bottom-0 w-full md:w-[450px] bg-white shadow-2xl z-50 flex flex-col animate-slideInRight">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-white/80 backdrop-blur-xl sticky top-0 z-10">
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">LOCATION #{penalite.location_id}</p>
            <h2 className="text-xl font-black text-slate-900">Pénalité #{penalite.id}</h2>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200"><X size={16} /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="flex items-center gap-3">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${statutCls}`}>
              <div className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />{penalite.statut.replace('_', ' ')}
            </span>
            <div className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${cfg.bg} ${cfg.color}`}>
              {cfg.icon} {cfg.label}
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2"><User size={12} /> Client</p>
            <p className="font-bold text-slate-900">{penalite.client_nom || 'Client Inconnu'}</p>
            {penalite.client_email && <p className="text-sm text-slate-500 mt-0.5">{penalite.client_email}</p>}
          </div>
          <div className="space-y-4">
            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-2">Détails</h3>
            {penalite.type_penalite === 'RETARD' && (() => {
              const taux = parseFloat(penalite.taux_retard_pct);
              const plafond = parseFloat(penalite.montant_plafond);
              const montant_ht_est = plafond > 0 ? plafond / 2 : null;
              const montantJour = montant_ht_est !== null ? (montant_ht_est * taux) / 100 : null;
              const estPlafonne = parseFloat(penalite.montant) >= plafond && plafond > 0;
              return (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2 items-center text-center">
                    <div className="bg-amber-50 border border-amber-100 rounded-xl p-3">
                      <p className="text-[10px] font-bold text-amber-600/70 uppercase tracking-wider mb-1">Jours de retard</p>
                      <p className="text-2xl font-black text-amber-700">{penalite.jours_retard}</p>
                    </div>
                    <div className="flex flex-col items-center justify-center"><span className="text-slate-300 text-2xl font-light">×</span></div>
                    <div className="bg-amber-50 border border-amber-100 rounded-xl p-3">
                      <p className="text-[10px] font-bold text-amber-600/70 uppercase tracking-wider mb-1">Montant / jour</p>
                      <p className="text-base font-black text-amber-700">{montantJour !== null ? `${montantJour.toFixed(2)} DT` : `${taux}%`}</p>
                    </div>
                  </div>
                  <div className="bg-amber-100 border border-amber-200 rounded-xl px-4 py-3 flex items-center justify-between">
                    <span className="text-xs font-semibold text-amber-800">{penalite.jours_retard} j × {montantJour !== null ? `${montantJour.toFixed(2)} DT/j` : `${taux}%/j`}</span>
                    <span className="text-sm font-black text-rose-600">
                      {estPlafonne && <span className="text-[10px] text-rose-500 mr-1">(plafonné)</span>}= {fmt(penalite.montant)}
                    </span>
                  </div>
                </div>
              );
            })()}
            {penalite.description && (
              <div className="bg-slate-50 rounded-2xl p-4">
                <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">{penalite.description}</p>
              </div>
            )}
          </div>
          <div className="space-y-4">
            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-2">Montants</h3>
            <div className="bg-indigo-50/50 border border-indigo-100 rounded-2xl p-5 space-y-3">
              <div className="flex justify-between items-end">
                <span className="text-sm font-semibold text-slate-600">Montant total dû</span>
                <span className="text-2xl font-black text-rose-600">{fmt(penalite.montant)}</span>
              </div>
              {parseFloat(penalite.montant_plafond) > 0 && (
                <div className="flex justify-between items-center pt-2 border-t border-indigo-100">
                  <span className="text-xs text-slate-500">Plafond</span>
                  <span className="text-xs font-bold text-slate-700">{fmt(penalite.montant_plafond)}</span>
                </div>
              )}
            </div>
            <p className="text-[10px] text-slate-400">Créé le {fmtDate(penalite.created_at)}</p>
          </div>
        </div>
        <div className="p-6 border-t border-slate-100 bg-slate-50/50">
          <div className="flex gap-3">
            {penalite.statut === 'EN_ATTENTE' && (
              <>
                <button onClick={() => { onUpdateStatus(penalite.id, 'RECOUVREMENT'); onClose(); }}
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2">
                  <CheckCircle size={16} /> Confirmer
                </button>
                <button onClick={() => { if(window.confirm('Supprimer cette pénalité ?')) { onDelete(penalite.id); onClose(); } }}
                  className="flex-1 py-3 bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2">
                  <XCircle size={16} /> Refuser
                </button>
              </>
            )}
            {penalite.statut === 'RECOUVREMENT' && (
              <button onClick={() => { onUpdateStatus(penalite.id, 'SOLDEE'); onClose(); }}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2">
                <CheckCircle size={16} /> Confirmer Paiement (Soldée)
              </button>
            )}
            {(penalite.statut === 'SOLDEE' || penalite.statut === 'CONTESTEE') && (
              <p className="text-xs text-slate-500 font-semibold w-full text-center">Aucune action disponible pour ce statut.</p>
            )}
          </div>
        </div>
      </div>
      <style>{`
        @keyframes slideInRight { from { transform: translateX(100%); } to { transform: translateX(0); } }
        .animate-slideInRight { animation: slideInRight 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
      `}</style>
    </>
  );
};

// ── Main IT Manager Page ───────────────────────────────────────────────────────
const ITManagerPenaltiesPage: React.FC = () => {
  const [penalites,     setPenalites]     = useState<Penalite[]>([]);
  const [contestations, setContestations] = useState<Contestation[]>([]);
  const [reclamations,  setReclamations]  = useState<Reclamation[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [filter,        setFilter]        = useState('');
  const [typeFilter,    setTypeFilter]    = useState('');
  const [search,        setSearch]        = useState('');
  const [rSearch,       setRSearch]       = useState('');
  const [rStatutFilter, setRStatutFilter] = useState('');
  const [tab,           setTab]           = useState<'penalites' | 'contestations' | 'reclamations'>('penalites');
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [selectedPenalty, setSelectedPenalty] = useState<Penalite | null>(null);
  const [selectedReclamation, setSelectedReclamation] = useState<Reclamation | null>(null);

  const load = () => {
    setLoading(true);
    Promise.all([
      api.get('/api/location_externe/admin/penalites/'),
      api.get('/api/location_externe/admin/contestations/'),
      api.get('/api/location_externe/admin/reclamations/'),
    ])
      .then(([r1, r2, r3]) => {
        setPenalites(r1.data.results ?? []);
        setContestations(r2.data.results ?? []);
        setReclamations(r3.data.results ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleDecision = async (id: number, decision: 'ACCEPTE' | 'REFUSE', note: string) => {
    setActionLoading(id);
    try {
      await api.post(`/api/location_externe/admin/contestations/${id}/decider/`, { decision, note });
      load();
    } catch (e: any) {
      alert(e?.response?.data?.error ?? 'Erreur lors de la décision.');
    } finally { setActionLoading(null); }
  };

  const handleAnalyse = async (id: number) => {
    setActionLoading(id);
    try {
      await api.post(`/api/location_externe/admin/contestations/${id}/analyser/`);
      load();
    } finally { setActionLoading(null); }
  };

  const handleReclamationDecision = async (
    id: number, decision: string, note: string,
    montantRembourse?: number, joursOfferts?: number
  ) => {
    setActionLoading(id);
    try {
      await api.post(`/api/location_externe/admin/reclamations/${id}/decider/`, {
        decision, note,
        ...(montantRembourse != null ? { montant_rembourse: montantRembourse } : {}),
        ...(joursOfferts      != null ? { jours_offerts: joursOfferts }         : {}),
      });
      setSelectedReclamation(null);
      load();
    } catch (e: any) {
      alert(e?.response?.data?.error ?? 'Erreur lors du traitement.');
    } finally { setActionLoading(null); }
  };

  // Stats
  const totalMontant   = penalites.reduce((s, p) => s + parseFloat(p.montant), 0);
  const enAttente      = penalites.filter(p => p.statut === 'EN_ATTENTE').length;
  const pendingContest = contestations.filter(c => c.statut === 'SOUMIS').length;
  const reclamActives  = reclamations.filter(r => r.statut === 'SOUMISE' || r.statut === 'EN_COURS').length;

  const filteredPenalites = useMemo(() => {
    let q = penalites;
    if (filter)     q = q.filter(p => p.statut === filter);
    if (typeFilter) q = q.filter(p => p.type_penalite === typeFilter);
    if (search)     q = q.filter(p => String(p.location_id).includes(search) || p.description.toLowerCase().includes(search.toLowerCase()));
    return q;
  }, [penalites, filter, typeFilter, search]);

  const filteredContestations = useMemo(() => {
    if (filter === 'SOUMIS' || filter === 'EN_ANALYSE') return contestations.filter(c => c.statut === filter);
    return contestations;
  }, [contestations, filter]);

  const filteredReclamations = useMemo(() => {
    let q = reclamations;
    if (rStatutFilter) q = q.filter(r => r.statut === rStatutFilter);
    if (rSearch)       q = q.filter(r =>
      r.client_nom.toLowerCase().includes(rSearch.toLowerCase()) ||
      String(r.location_id).includes(rSearch)
    );
    return q;
  }, [reclamations, rStatutFilter, rSearch]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Pénalités & Réclamations</h1>
          <p className="text-sm text-slate-400 mt-0.5">Retards · Dégradations · Pertes · Équipements non livrés</p>
        </div>
        <button onClick={load} className="p-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 transition-colors" title="Rafraîchir">
          <RefreshCw size={15} className="text-slate-500" />
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Stat label="Total pénalités (DT)" value={fmt(totalMontant)} color="bg-rose-50 text-rose-500"     icon={<TrendingUp size={18} />} />
        <Stat label="Pénalités en attente" value={enAttente}         color="bg-amber-50 text-amber-500"   icon={<Clock size={18} />} />
        <Stat label="Contestations actives" value={pendingContest}   color="bg-indigo-50 text-indigo-500" icon={<Shield size={18} />} />
        <Stat label="Réclamations actives"  value={reclamActives}    color="bg-teal-50 text-teal-500"     icon={<Truck size={18} />} />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
        {([
          ['penalites',     `Pénalités (${penalites.length})`],
          ['contestations', `Contestations (${contestations.length})`],
          ['reclamations',  `Réclamations non-livraison (${reclamations.length})`],
        ] as const).map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${tab === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
            {label}
            {key === 'reclamations' && reclamActives > 0 && (
              <span className="ml-1.5 inline-flex items-center justify-center w-4 h-4 rounded-full bg-teal-500 text-white text-[9px] font-black">{reclamActives}</span>
            )}
          </button>
        ))}
      </div>

      {/* ── PÉNALITÉS TAB ── */}
      {tab === 'penalites' && (
        <>
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              {[
                { k: '', l: 'Tous statuts' },
                { k: 'EN_ATTENTE', l: 'En attente' },
                { k: 'NOTIFIEE', l: 'Notifiée' },
                { k: 'CONTESTEE', l: 'Contestée' },
                { k: 'RECOUVREMENT', l: 'Recouvrement' },
                { k: 'SOLDEE', l: 'Soldée' },
              ].map(f => (
                <button key={f.k} onClick={() => setFilter(f.k)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${filter === f.k ? 'bg-indigo-600 text-white' : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'}`}>
                  {f.l}
                </button>
              ))}
            </div>
            <div className="flex gap-3">
              <div className="flex-1 relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="Rechercher par location ID ou description…"
                  className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/30" />
              </div>
              <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none">
                <option value="">Tous types</option>
                <option value="RETARD">⏱ Retard</option>
                <option value="DEGRADATION">🔧 Dégradation</option>
                <option value="PERTE">📦 Perte/Vol</option>
                <option value="AUTRE">Autre</option>
              </select>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            {loading ? (
              <div className="py-16 flex flex-col items-center gap-3 text-slate-400">
                <Loader2 size={28} className="animate-spin text-indigo-400" />
                <span className="text-sm">Chargement…</span>
              </div>
            ) : filteredPenalites.length === 0 ? (
              <div className="py-16 text-center">
                <Shield size={36} className="text-slate-200 mx-auto mb-3" />
                <p className="text-sm text-slate-400">Aucune pénalité trouvée</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-12 px-5 py-3 bg-slate-50 border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                  <div className="col-span-1">#</div>
                  <div className="col-span-2">Type</div>
                  <div className="col-span-2">Client</div>
                  <div className="col-span-3">Détails</div>
                  <div className="col-span-2">Montant</div>
                  <div className="col-span-1">Statut</div>
                  <div className="col-span-1 text-right">Action</div>
                </div>
                <div className="divide-y divide-slate-50">
                  {filteredPenalites.map(p => {
                    const typeCfg   = TYPE_CFG[p.type_penalite] ?? TYPE_CFG.AUTRE;
                    const statutCls = STATUT_CFG[p.statut] ?? 'bg-slate-100 text-slate-600';
                    return (
                      <div key={p.id} className="grid grid-cols-12 items-center px-5 py-4 hover:bg-slate-50/50 transition-colors">
                        <div className="col-span-1 text-xs text-slate-400 font-mono">#{p.id}</div>
                        <div className="col-span-2">
                          <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold ${typeCfg.bg} ${typeCfg.color}`}>
                            {typeCfg.icon} {typeCfg.label}
                          </div>
                        </div>
                        <div className="col-span-2">
                          <p className="text-xs font-bold text-slate-800">{p.client_nom || 'Inconnu'}</p>
                          <p className="text-[10px] text-slate-400">Loc #{p.location_id}</p>
                        </div>
                        <div className="col-span-3 text-xs text-slate-500 pr-2">
                          {p.type_penalite === 'RETARD' && (() => {
                            const taux = parseFloat(p.taux_retard_pct);
                            const plafond = parseFloat(p.montant_plafond);
                            const mhe = plafond > 0 ? plafond / 2 : null;
                            const mj = mhe !== null ? (mhe * taux) / 100 : null;
                            return <span className="text-amber-700 font-semibold">{p.jours_retard}j × {mj !== null ? `${mj.toFixed(2)} DT/j` : `${taux}%/j`}</span>;
                          })()}
                          {p.description && <p className="line-clamp-1 text-slate-400">{p.description}</p>}
                        </div>
                        <div className="col-span-2">
                          <p className="text-sm font-black text-rose-600">{fmt(p.montant)}</p>
                          {parseFloat(p.montant_plafond) > 0 && <p className="text-[10px] text-slate-400">Plaf. {fmt(p.montant_plafond)}</p>}
                          {p.recu_url && (
                             <a href={p.recu_url} target="_blank" rel="noreferrer" 
                                className="mt-1 flex items-center gap-1 text-[9px] font-black text-emerald-600 hover:text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100 w-fit">
                                <FileText size={10} /> REÇU PDF
                             </a>
                          )}
                        </div>
                        <div className="col-span-1">
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-[10px] font-bold ${statutCls}`}>{p.statut.replace('_', ' ')}</span>
                        </div>
                        <div className="col-span-1 flex justify-end">
                          <button onClick={() => setSelectedPenalty(p)}
                            className="p-2 rounded-lg bg-slate-50 hover:bg-slate-200 text-slate-500 transition-colors">
                            <Eye size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* ── CONTESTATIONS TAB ── */}
      {tab === 'contestations' && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          {loading ? (
            <div className="py-16 flex flex-col items-center gap-3"><Loader2 size={28} className="animate-spin text-indigo-400" /></div>
          ) : filteredContestations.length === 0 ? (
            <div className="py-16 text-center">
              <FileText size={36} className="text-slate-200 mx-auto mb-3" />
              <p className="text-sm text-slate-400">Aucune contestation</p>
            </div>
          ) : (
            <div className="p-4 space-y-3">
              {pendingContest > 0 && (
                <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5">
                  <AlertCircle size={14} className="text-amber-500" />
                  <p className="text-xs font-bold text-amber-700">{pendingContest} contestation{pendingContest > 1 ? 's' : ''} en attente de traitement</p>
                </div>
              )}
              {filteredContestations.map(c => (
                <ContestationPanel key={c.id} contestation={c} onDecision={handleDecision} onAnalyse={handleAnalyse} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── RÉCLAMATIONS NON-LIVRAISON TAB ── */}
      {tab === 'reclamations' && (
        <>
          {/* Hero banner */}
          <div className="bg-gradient-to-r from-teal-600 to-emerald-600 rounded-2xl p-5 text-white">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                <Truck size={20} />
              </div>
              <div>
                <p className="font-black text-lg">Réclamations — Équipement non livré</p>
                <p className="text-teal-100 text-xs">Réclamations soumises par les clients pour non-livraison partielle ou totale</p>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-3 mt-4">
              {[
                { label: 'Total', value: reclamations.length, color: 'bg-white/20' },
                { label: 'Soumises', value: reclamations.filter(r => r.statut === 'SOUMISE').length, color: 'bg-white/20' },
                { label: 'En cours', value: reclamations.filter(r => r.statut === 'EN_COURS').length, color: 'bg-amber-400/30' },
                { label: 'Résolues', value: reclamations.filter(r => r.statut === 'RESOLUE').length, color: 'bg-emerald-400/30' },
              ].map(s => (
                <div key={s.label} className={`rounded-xl p-3 text-center ${s.color}`}>
                  <p className="text-2xl font-black">{s.value}</p>
                  <p className="text-xs text-white/80">{s.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Filters */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 flex flex-wrap gap-3">
            <div className="flex-1 relative min-w-48">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={rSearch} onChange={e => setRSearch(e.target.value)}
                placeholder="Client ou n° location…"
                className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-400/30" />
            </div>
            <select value={rStatutFilter} onChange={e => setRStatutFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none">
              <option value="">Tous statuts</option>
              <option value="SOUMISE">Soumise</option>
              <option value="EN_COURS">En cours</option>
              <option value="RESOLUE">Résolue</option>
              <option value="REJETEE">Rejetée</option>
            </select>
          </div>

          {/* List */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            {loading ? (
              <div className="py-16 flex flex-col items-center gap-3"><Loader2 size={28} className="animate-spin text-teal-400" /></div>
            ) : filteredReclamations.length === 0 ? (
              <div className="py-16 text-center">
                <Truck size={40} className="text-slate-200 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-400">Aucune réclamation non-livraison</p>
                <p className="text-xs text-slate-300 mt-1">Les réclamations clients pour équipement non livré apparaîtront ici</p>
              </div>
            ) : (
              <>
                {/* Table header */}
                <div className="grid grid-cols-12 px-5 py-3 bg-slate-50 border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                  <div className="col-span-1">#</div>
                  <div className="col-span-2">Client</div>
                  <div className="col-span-2">Type demande</div>
                  <div className="col-span-2">Montant réclamé</div>
                  <div className="col-span-2">Détails</div>
                  <div className="col-span-1">Statut</div>
                  <div className="col-span-1">Date</div>
                  <div className="col-span-1 text-right">Action</div>
                </div>
                <div className="divide-y divide-slate-50">
                  {filteredReclamations.map(r => {
                    const sCfg = RECLAM_STATUT[r.statut] ?? { label: r.statut, color: 'bg-slate-100 text-slate-600', icon: null };
                    const tCfg = RECLAM_TYPE[r.type_reclamation];
                    const isPending = r.statut === 'SOUMISE' || r.statut === 'EN_COURS';
                    return (
                      <div key={r.id} className={`grid grid-cols-12 items-center px-5 py-4 hover:bg-slate-50/50 transition-colors ${isPending ? 'border-l-2 border-teal-400' : ''}`}>
                        <div className="col-span-1 text-xs text-slate-400 font-mono">#{r.id}</div>
                        <div className="col-span-2">
                          <p className="text-xs font-bold text-slate-800">{r.client_nom || 'Inconnu'}</p>
                          <p className="text-[10px] text-slate-400">Loc #{r.location_id}</p>
                          {r.client_email && <p className="text-[10px] text-slate-300 truncate">{r.client_email}</p>}
                        </div>
                        <div className="col-span-2">
                          <span className={`inline-flex items-center px-2 py-1 rounded-lg border text-[10px] font-bold ${tCfg?.color ?? 'bg-slate-50 border-slate-200 text-slate-600'}`}>
                            {tCfg?.label ?? r.type_reclamation}
                          </span>
                        </div>
                        <div className="col-span-2">
                          <p className="text-sm font-black text-teal-600">{fmt(r.montant_reclame)}</p>
                          {r.jours_non_livres > 0 && (
                            <p className="text-[10px] text-slate-400 flex items-center gap-1">
                              <CalendarX2 size={10} /> {r.jours_non_livres} j non livrés
                            </p>
                          )}
                        </div>
                        <div className="col-span-2 text-xs text-slate-500 pr-2">
                          {r.commentaire ? (
                            <p className="line-clamp-2 text-slate-400 leading-relaxed">{r.commentaire}</p>
                          ) : (
                            <span className="text-slate-300 italic text-[10px]">Pas de commentaire</span>
                          )}
                          {r.decision && (
                            <p className="text-[10px] font-semibold text-indigo-600 mt-1">→ {DECISION_LABELS[r.decision] ?? r.decision}</p>
                          )}
                          {r.montant_rembourse && (
                            <p className="text-[10px] font-bold text-emerald-600">Rembt : {fmt(r.montant_rembourse)}</p>
                          )}
                        </div>
                        <div className="col-span-1">
                          <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold ${sCfg.color}`}>
                            {sCfg.icon} {sCfg.label}
                          </span>
                        </div>
                        <div className="col-span-1 text-[11px] text-slate-400">
                          {fmtDate(r.created_at)}
                          {r.avoir_url && (
                            <a href={r.avoir_url} target="_blank" rel="noreferrer" 
                              className="mt-1 flex items-center gap-1 text-[9px] font-black text-rose-600 hover:text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-100 w-fit">
                              <FileText size={10} /> AVOIR PDF
                            </a>
                          )}
                        </div>
                        <div className="col-span-1 flex justify-end">
                          {isPending ? (
                            <button
                              onClick={() => setSelectedReclamation(r)}
                              disabled={actionLoading === r.id}
                              className="px-2.5 py-1.5 bg-teal-500 hover:bg-teal-600 text-white text-[10px] font-bold rounded-lg transition-colors flex items-center gap-1 disabled:opacity-50"
                            >
                              {actionLoading === r.id ? <Loader2 size={10} className="animate-spin" /> : <RotateCcw size={10} />}
                              Traiter
                            </button>
                          ) : (
                            <button
                              onClick={() => setSelectedReclamation(r)}
                              className="p-2 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-500 transition-colors"
                            >
                              <Eye size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* Penalty SlideOver */}
      {selectedPenalty && (
        <PenaltySlideOver
          penalite={selectedPenalty}
          onClose={() => setSelectedPenalty(null)}
          onUpdateStatus={async (id, statut) => {
            try {
              await api.patch(`/api/location_externe/admin/penalites/${id}/`, { statut });
              load();
            } catch (e: any) {
              alert(e?.response?.data?.error ?? 'Erreur mise à jour.');
            }
          }}
          onDelete={async (id) => {
            try {
              await api.delete(`/api/location_externe/admin/penalites/${id}/`);
              load();
            } catch (e: any) {
              alert(e?.response?.data?.error ?? 'Erreur suppression.');
            }
          }}
        />
      )}

      {/* Reclamation Decision Modal */}
      {selectedReclamation && (
        <ReclamationModal
          reclamation={selectedReclamation}
          onClose={() => setSelectedReclamation(null)}
          onDecision={handleReclamationDecision}
        />
      )}
    </div>
  );
};

export default ITManagerPenaltiesPage;
