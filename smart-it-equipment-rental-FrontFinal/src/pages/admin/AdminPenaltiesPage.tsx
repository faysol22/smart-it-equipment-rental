// src/pages/admin/AdminPenaltiesPage.tsx
// Gestion des pénalités — Retards, Dégradations, Pertes/Vol + Workflow de recouvrement

import React, { useEffect, useState, useMemo } from 'react';
import {
  AlertTriangle, Clock, Wrench, Package2, CheckCircle,
  XCircle, Loader2, AlertCircle, Plus, Eye, ChevronDown,
  TrendingUp, Shield, RefreshCw, FileText, User, X,
  ThumbsUp, ThumbsDown, Search,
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

// ── Config ────────────────────────────────────────────────────────────────────
const fmt = (n: string | number) => `${parseFloat(String(n)).toFixed(2)} DT`;
const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });

const TYPE_CFG = {
  RETARD:      { label: 'Retard',      icon: <Clock size={13} />,        color: 'text-amber-700',  bg: 'bg-amber-50 border-amber-200' },
  DEGRADATION: { label: 'Dégradation', icon: <Wrench size={13} />,       color: 'text-rose-700',   bg: 'bg-rose-50 border-rose-200' },
  PERTE:       { label: 'Perte / Vol', icon: <Package2 size={13} />,     color: 'text-red-700',    bg: 'bg-red-50 border-red-200' },
  AUTRE:       { label: 'Autre',       icon: <AlertTriangle size={13} />, color: 'text-slate-700', bg: 'bg-slate-50 border-slate-200' },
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


// ── Contestation Decision Panel ───────────────────────────────────────────────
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
        onClick={() => setExpanded((v) => !v)}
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
          {/* Motif */}
          <div className="bg-slate-50 rounded-xl px-4 py-3">
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-1">Motif</p>
            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">{contestation.motif}</p>
          </div>

          {/* Pieces jointes */}
          {contestation.pieces_jointes.length > 0 && (
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-1.5">Pièces jointes ({contestation.pieces_jointes.length})</p>
              <div className="flex flex-wrap gap-2">
                {contestation.pieces_jointes.map((pj) => (
                  <a key={pj.id} href={`http://localhost:8000${pj.fichier}`} target="_blank" rel="noreferrer"
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 border border-indigo-100 rounded-lg text-[11px] text-indigo-600 font-semibold hover:bg-indigo-100 transition-colors">
                    <FileText size={11} /> {pj.nom_fichier}
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Decision note */}
          {contestation.decision_note && (
            <div className="bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
              <p className="text-[11px] text-amber-700">{contestation.decision_note}</p>
            </div>
          )}

          {/* Actions */}
          {contestation.statut === 'SOUMIS' && (
            <button
              onClick={() => onAnalyse(contestation.id)}
              className="w-full py-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              <Eye size={13} /> Passer en analyse
            </button>
          )}

          {(contestation.statut === 'SOUMIS' || contestation.statut === 'EN_ANALYSE') && (
            <div className="space-y-2">
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Note de décision (optionnel)…"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-400/30"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => onDecision(contestation.id, 'ACCEPTE', note)}
                  className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5"
                >
                  <ThumbsUp size={12} /> Accepter
                </button>
                <button
                  onClick={() => onDecision(contestation.id, 'REFUSE', note)}
                  className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5"
                >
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
      <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40 transition-opacity" onClick={onClose} />
      <div className="fixed right-0 top-0 bottom-0 w-full md:w-[450px] bg-white shadow-2xl z-50 flex flex-col animate-slideInRight">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-white/80 backdrop-blur-xl sticky top-0 z-10">
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
              LOCATION #{penalite.location_id}
            </p>
            <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              Pénalité #{penalite.id}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Statut Badge */}
          <div className="flex items-center gap-3">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${statutCls}`}>
              <div className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />
              {penalite.statut.replace('_', ' ')}
            </span>
            <div className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${cfg.bg} ${cfg.color}`}>
              {cfg.icon} {cfg.label}
            </div>
          </div>

          {/* Client Info */}
          <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2">
              <User size={12} /> Client
            </p>
            <div>
              <p className="font-bold text-slate-900">{penalite.client_nom || 'Client Inconnu'}</p>
              {penalite.client_email && <p className="text-sm text-slate-500 mt-0.5">{penalite.client_email}</p>}
            </div>
          </div>

          {/* Penalty Details */}
          <div className="space-y-4">
            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-2">
              Détails de la Pénalité
            </h3>

            {penalite.type_penalite === 'RETARD' && (() => {
              const taux      = parseFloat(penalite.taux_retard_pct);
              const plafond   = parseFloat(penalite.montant_plafond);
              // montant_plafond = montant_ht × 2  → montant_ht = plafond / 2
              const montant_ht_est = plafond > 0 ? plafond / 2 : null;
              const montantJour    = montant_ht_est !== null
                ? (montant_ht_est * taux) / 100
                : null;
              const estPlafonne = parseFloat(penalite.montant) >= plafond && plafond > 0;

              return (
                <div className="space-y-3">
                  {/* Formula boxes */}
                  <div className="grid grid-cols-3 gap-2 items-center text-center">
                    <div className="bg-amber-50 border border-amber-100 rounded-xl p-3">
                      <p className="text-[10px] font-bold text-amber-600/70 uppercase tracking-wider mb-1">Jours de retard</p>
                      <p className="text-2xl font-black text-amber-700">{penalite.jours_retard}</p>
                      <p className="text-[10px] text-amber-500">jour{penalite.jours_retard > 1 ? 's' : ''}</p>
                    </div>
                    <div className="flex flex-col items-center justify-center">
                      <span className="text-slate-300 text-2xl font-light">×</span>
                    </div>
                    <div className="bg-amber-50 border border-amber-100 rounded-xl p-3">
                      <p className="text-[10px] font-bold text-amber-600/70 uppercase tracking-wider mb-1">Montant / jour</p>
                      <p className="text-base font-black text-amber-700">
                        {montantJour !== null ? `${montantJour.toFixed(2)} DT` : `${taux}%`}
                      </p>
                      {montant_ht_est !== null && (
                        <p className="text-[9px] text-amber-500">({taux}% × {(montant_ht_est).toFixed(2)} DT HT)</p>
                      )}
                    </div>
                  </div>

                  {/* Formula = result */}
                  <div className="bg-amber-100 border border-amber-200 rounded-xl px-4 py-3 flex items-center justify-between">
                    <span className="text-xs font-semibold text-amber-800">
                      {penalite.jours_retard} j × {montantJour !== null ? `${montantJour.toFixed(2)} DT/j` : `${taux}%/j`}
                    </span>
                    <span className="text-sm font-black text-rose-600">
                      {estPlafonne && <span className="text-[10px] text-rose-500 mr-1">(plafonné)</span>}
                      = {fmt(penalite.montant)}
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

          {/* Montant (similar to Location panel) */}
          <div className="space-y-4">
            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-2">
              Montants
            </h3>
            <div className="bg-indigo-50/50 border border-indigo-100 rounded-2xl p-5 space-y-3">
              <div className="flex justify-between items-end">
                <span className="text-sm font-semibold text-slate-600">Montant total dû</span>
                <span className="text-2xl font-black text-rose-600 tracking-tight">{fmt(penalite.montant)}</span>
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

        {/* Footer Actions ("je confirme or refuse") */}
        <div className="p-6 border-t border-slate-100 bg-slate-50/50">
          <div className="flex gap-3">
            {penalite.statut === 'EN_ATTENTE' && (
              <>
                <button
                  onClick={() => {
                     onUpdateStatus(penalite.id, 'RECOUVREMENT'); 
                     onClose();
                  }}
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2"
                >
                  <CheckCircle size={16} /> Confirmer
                </button>
                <button
                  onClick={() => {
                     if(window.confirm('Voulez-vous vraiment refuser / supprimer cette pénalité ?')) {
                       onDelete(penalite.id);
                       onClose();
                     }
                  }}
                  className="flex-1 py-3 bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2"
                >
                  <XCircle size={16} /> Refuser
                </button>
              </>
            )}
            {penalite.statut === 'RECOUVREMENT' && (
              <button
                onClick={() => {
                   onUpdateStatus(penalite.id, 'SOLDEE'); 
                   onClose();
                }}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2"
              >
                <CheckCircle size={16} /> Confirmer Paiement (Soldée)
              </button>
            )}
            {(penalite.statut === 'SOLDEE' || penalite.statut === 'CONTESTEE') && (
              <p className="text-xs text-slate-500 font-semibold w-full text-center">
                Aucune action disponible pour ce statut.
              </p>
            )}
          </div>
        </div>
      </div>
      <style>{`
        @keyframes slideInRight {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        .animate-slideInRight { animation: slideInRight 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
      `}</style>
    </>
  );
};


// ── Main Admin Page ───────────────────────────────────────────────────────────
const AdminPenaltiesPage: React.FC = () => {
  const [penalites, setPenalites]         = useState<Penalite[]>([]);
  const [contestations, setContestations] = useState<Contestation[]>([]);
  const [loading, setLoading]             = useState(true);
  const [filter, setFilter]               = useState('');
  const [typeFilter, setTypeFilter]       = useState('');
  const [search, setSearch]               = useState('');
  const [tab, setTab]                     = useState<'penalites' | 'contestations'>('penalites');
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [selectedPenalty, setSelectedPenalty] = useState<Penalite | null>(null);

  const load = () => {
    setLoading(true);
    Promise.all([
      api.get('/api/location_externe/admin/penalites/'),
      api.get('/api/location_externe/admin/contestations/'),
    ])
      .then(([r1, r2]) => {
        setPenalites(r1.data.results ?? []);
        setContestations(r2.data.results ?? []);
      })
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
    } finally {
      setActionLoading(null);
    }
  };

  const handleAnalyse = async (id: number) => {
    setActionLoading(id);
    try {
      await api.post(`/api/location_externe/admin/contestations/${id}/analyser/`);
      load();
    } finally {
      setActionLoading(null);
    }
  };

  // Computed stats
  const totalMontant = penalites.reduce((s, p) => s + parseFloat(p.montant), 0);
  const enAttente    = penalites.filter((p) => p.statut === 'EN_ATTENTE').length;
  const contestees   = penalites.filter((p) => p.statut === 'CONTESTEE').length;
  const soldees      = penalites.filter((p) => p.statut === 'SOLDEE').length;
  const pendingContest = contestations.filter((c) => c.statut === 'SOUMIS').length;

  const filteredPenalites = useMemo(() => {
    let q = penalites;
    if (filter)     q = q.filter((p) => p.statut === filter);
    if (typeFilter) q = q.filter((p) => p.type_penalite === typeFilter);
    if (search)     q = q.filter((p) => String(p.location_id).includes(search) || p.description.toLowerCase().includes(search.toLowerCase()));
    return q;
  }, [penalites, filter, typeFilter, search]);

  const filteredContestations = useMemo(() => {
    if (filter === 'SOUMIS' || filter === 'EN_ANALYSE') return contestations.filter((c) => c.statut === filter);
    return contestations;
  }, [contestations, filter]);

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Gestion des pénalités</h1>
          <p className="text-sm text-slate-400 mt-0.5">Retards · Dégradations · Pertes/Vol · Recouvrement</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="p-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 transition-colors" title="Rafraîchir">
            <RefreshCw size={15} className="text-slate-500" />
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Stat label="Total dû (DT)"      value={fmt(totalMontant)}  color="bg-rose-50 text-rose-500"      icon={<TrendingUp size={18} />} />
        <Stat label="En attente"         value={enAttente}          color="bg-amber-50 text-amber-500"    icon={<Clock size={18} />} />
        <Stat label="Contestées"         value={contestees}         color="bg-indigo-50 text-indigo-500"  icon={<Shield size={18} />} />
        <Stat label="Contestations actives" value={pendingContest} color="bg-purple-50 text-purple-500" icon={<AlertCircle size={18} />} />
      </div>

      {/* Règles rappel */}
      <div className="grid sm:grid-cols-3 gap-3">
        {[
          { title: 'Retard', icon: '⏱', desc: 'X% par jour · Plafonné à 200% du montant HT', color: 'border-amber-200 bg-amber-50', text: 'text-amber-800' },
          { title: 'Dégradation', icon: '🔧', desc: 'Déduction sur la caution versée (30% du HT)', color: 'border-rose-200 bg-rose-50', text: 'text-rose-800' },
          { title: 'Perte / Vol', icon: '📦', desc: 'Facturation de la valeur de remplacement', color: 'border-red-200 bg-red-50', text: 'text-red-800' },
        ].map((r) => (
          <div key={r.title} className={`border rounded-xl px-4 py-3 ${r.color}`}>
            <p className={`text-xs font-bold ${r.text}`}>{r.icon} {r.title}</p>
            <p className={`text-[11px] mt-0.5 ${r.text} opacity-80`}>{r.desc}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
        {([['penalites', `Pénalités (${penalites.length})`], ['contestations', `Contestations (${contestations.length})`]] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${tab === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── PÉNALITÉS TAB ── */}
      {tab === 'penalites' && (
        <>
          {/* Filters */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              {[
                { k: '', l: 'Tous statuts' },
                { k: 'EN_ATTENTE', l: 'En attente' },
                { k: 'NOTIFIEE', l: 'Notifiée' },
                { k: 'CONTESTEE', l: 'Contestée' },
                { k: 'RECOUVREMENT', l: 'Recouvrement' },
                { k: 'SOLDEE', l: 'Soldée' },
              ].map((f) => (
                <button key={f.k} onClick={() => setFilter(f.k)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${filter === f.k ? 'bg-indigo-600 text-white' : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'}`}>
                  {f.l}
                </button>
              ))}
            </div>
            <div className="flex gap-3">
              <div className="flex-1 relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={search} onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher par location ID ou description…"
                  className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/30"
                />
              </div>
              <select
                value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none"
              >
                <option value="">Tous types</option>
                <option value="RETARD">⏱ Retard</option>
                <option value="DEGRADATION">🔧 Dégradation</option>
                <option value="PERTE">📦 Perte/Vol</option>
                <option value="AUTRE">Autre</option>
              </select>
            </div>
          </div>

          {/* Table */}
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
                {/* Table header */}
                <div className="grid grid-cols-12 px-5 py-3 bg-slate-50 border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                  <div className="col-span-1">#</div>
                  <div className="col-span-2">Type</div>
                  <div className="col-span-2">Client</div>
                  <div className="col-span-2">Détails</div>
                  <div className="col-span-2">Montant</div>
                  <div className="col-span-1">Statut</div>
                  <div className="col-span-1">Date</div>
                  <div className="col-span-1 text-right">Actions</div>
                </div>
                <div className="divide-y divide-slate-50">
                  {filteredPenalites.map((p) => {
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
                          <p className="text-xs font-bold text-slate-800">{p.client_nom || `Client inconnu`}</p>
                          <p className="text-[10px] text-slate-400">Loc #{p.location_id}</p>
                        </div>

                        <div className="col-span-2 text-xs text-slate-500 pr-2">
                          {p.type_penalite === 'RETARD' && (() => {
                            const taux = parseFloat(p.taux_retard_pct);
                            const plafond = parseFloat(p.montant_plafond);
                            const montant_ht_est = plafond > 0 ? plafond / 2 : null;
                            const montantJour = montant_ht_est !== null ? (montant_ht_est * taux) / 100 : null;
                            return (
                              <span className="text-amber-700 font-semibold">
                                {p.jours_retard}j × {montantJour !== null ? `${montantJour.toFixed(2)} DT/j` : `${taux}%/j`}
                              </span>
                            );
                          })()}
                          {p.description && (
                            <p className="line-clamp-1 text-slate-400">{p.description}</p>
                          )}
                        </div>

                        <div className="col-span-2">
                          <p className="text-sm font-black text-rose-600">{fmt(p.montant)}</p>
                          {parseFloat(p.montant_plafond) > 0 && (
                            <p className="text-[10px] text-slate-400">Plaf. {fmt(p.montant_plafond)}</p>
                          )}
                        </div>

                        <div className="col-span-1">
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-[10px] font-bold ${statutCls}`}>
                            {p.statut.replace('_', ' ')}
                          </span>
                        </div>

                        <div className="col-span-1 text-[11px] text-slate-400">{fmtDate(p.created_at)}</div>

                        <div className="col-span-1 flex justify-end gap-2">
                          <button
                            onClick={() => setSelectedPenalty(p)}
                            className="p-2 rounded-lg bg-slate-50 hover:bg-slate-200 text-slate-500 transition-colors group"
                            title="Voir et agir"
                          >
                            <Eye size={14} className="group-hover:scale-110 transition-transform" />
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
            <div className="py-16 flex flex-col items-center gap-3 text-slate-400">
              <Loader2 size={28} className="animate-spin text-indigo-400" />
            </div>
          ) : filteredContestations.length === 0 ? (
            <div className="py-16 text-center">
              <FileText size={36} className="text-slate-200 mx-auto mb-3" />
              <p className="text-sm text-slate-400">Aucune contestation</p>
            </div>
          ) : (
            <div className="p-4 space-y-3">
              {/* Pending badge */}
              {pendingContest > 0 && (
                <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5">
                  <AlertCircle size={14} className="text-amber-500" />
                  <p className="text-xs font-bold text-amber-700">{pendingContest} contestation{pendingContest > 1 ? 's' : ''} en attente de traitement</p>
                </div>
              )}
              {filteredContestations.map((c) => (
                <ContestationPanel
                  key={c.id}
                  contestation={c}
                  onDecision={handleDecision}
                  onAnalyse={handleAnalyse}
                />
              ))}
            </div>
          )}
        </div>
      )}


      {/* SlideOver Panel */}
      {selectedPenalty && (
        <PenaltySlideOver
          penalite={selectedPenalty}
          onClose={() => setSelectedPenalty(null)}
          onUpdateStatus={async (id, statut) => {
            try {
              await api.patch(`/api/location_externe/admin/penalites/${id}/`, { statut });
              load();
            } catch (e: any) {
              alert(e?.response?.data?.error ?? 'Erreur lors de la mise à jour.');
            }
          }}
          onDelete={async (id) => {
            try {
              await api.delete(`/api/location_externe/admin/penalites/${id}/`);
              load();
            } catch (e: any) {
              alert(e?.response?.data?.error ?? 'Erreur lors de la suppression.');
            }
          }}
        />
      )}
    </div>
  );
};

export default AdminPenaltiesPage;
