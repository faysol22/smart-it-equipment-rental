// src/pages/it-manager/ITManagerProlongationsPage.tsx
// Gestion des demandes de prolongation de location — vue IT Manager

import React, { useEffect, useState, useMemo } from 'react';
import {
  CalendarPlus, Clock, CheckCircle, XCircle, Loader2,
  RefreshCw, Search, User, CalendarDays, ChevronDown, X,
  AlertCircle, ThumbsUp, ThumbsDown, BadgeCheck, Ban,
} from 'lucide-react';
import {
  getAdminProlongations,
  adminProlongationDecision,
  DemandeProlongation,
} from '@/services/locationExterneApi';

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });

const STATUT_CFG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  EN_ATTENTE: { label: 'En attente',  color: 'bg-amber-100 text-amber-700 border-amber-200',   icon: <Clock size={12} /> },
  ACCEPTEE:   { label: 'Acceptée ✓', color: 'bg-emerald-100 text-emerald-700 border-emerald-200', icon: <CheckCircle size={12} /> },
  REFUSEE:    { label: 'Refusée',     color: 'bg-rose-100 text-rose-700 border-rose-200',       icon: <XCircle size={12} /> },
};

// ── Decision Modal ─────────────────────────────────────────────────────────────
const DecisionModal: React.FC<{
  demande: DemandeProlongation;
  onClose: () => void;
  onDecision: (id: number, decision: 'ACCEPTEE' | 'REFUSEE', note: string) => void;
  loading: boolean;
}> = ({ demande, onClose, onDecision, loading }) => {
  const [decision, setDecision] = useState<'ACCEPTEE' | 'REFUSEE' | ''>('');
  const [note, setNote] = useState('');

  const jours = Math.ceil(
    (new Date(demande.nouvelle_date_fin).getTime() - new Date(demande.date_fin_actuelle!).getTime())
    / (1000 * 60 * 60 * 24)
  );

  return (
    <>
      <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg animate-slideUp">
          {/* Header */}
          <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
                Demande #{demande.id} · Location #{demande.location_id}
              </p>
              <h2 className="text-lg font-black text-slate-900">Traiter la prolongation</h2>
            </div>
            <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200">
              <X size={16} />
            </button>
          </div>

          <div className="p-6 space-y-5">
            {/* Info */}
            <div className="bg-slate-50 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 font-semibold flex items-center gap-1.5"><User size={12} /> Client</span>
                <span className="text-xs font-bold text-slate-800">{demande.client_nom}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 font-semibold flex items-center gap-1.5"><CalendarDays size={12} /> Fin actuelle</span>
                <span className="text-xs font-bold text-slate-800">{fmtDate(demande.date_fin_actuelle!)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 font-semibold flex items-center gap-1.5"><CalendarPlus size={12} /> Nouvelle fin souhaitée</span>
                <span className="text-sm font-black text-violet-700">{fmtDate(demande.nouvelle_date_fin)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 font-semibold">Extension</span>
                <span className="px-2 py-0.5 bg-violet-100 text-violet-700 rounded-full text-xs font-bold">+{jours} jour{jours > 1 ? 's' : ''}</span>
              </div>
            </div>

            {/* Motif client */}
            {demande.motif && (
              <div className="bg-blue-50 border border-blue-100 rounded-xl px-4 py-3">
                <p className="text-[11px] font-bold text-blue-500 uppercase tracking-wide mb-1">Motif du client</p>
                <p className="text-xs text-blue-800 leading-relaxed whitespace-pre-line">{demande.motif}</p>
              </div>
            )}

            {/* Décision */}
            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-2 block">Décision *</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setDecision('ACCEPTEE')}
                  className={`flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold border transition-all ${
                    decision === 'ACCEPTEE'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                      : 'bg-white text-emerald-700 border-emerald-200 hover:border-emerald-400 hover:bg-emerald-50'
                  }`}
                >
                  <ThumbsUp size={15} /> Accepter
                </button>
                <button
                  onClick={() => setDecision('REFUSEE')}
                  className={`flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold border transition-all ${
                    decision === 'REFUSEE'
                      ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                      : 'bg-white text-rose-700 border-rose-200 hover:border-rose-400 hover:bg-rose-50'
                  }`}
                >
                  <ThumbsDown size={15} /> Refuser
                </button>
              </div>
            </div>

            {/* Note */}
            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-1.5 block">Note admin (optionnel)</label>
              <textarea
                rows={3}
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="Explication de la décision…"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-400/30"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-100 flex gap-3">
            <button onClick={onClose} className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold rounded-xl transition-colors">
              Annuler
            </button>
            <button
              disabled={!decision || loading}
              onClick={() => decision && onDecision(demande.id, decision, note)}
              className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle size={15} />}
              Confirmer la décision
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

// ── Stat Card ─────────────────────────────────────────────────────────────────
const Stat: React.FC<{ label: string; value: number; color: string; icon: React.ReactNode }> = ({ label, value, color, icon }) => (
  <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 flex items-center gap-3">
    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color}`}>{icon}</div>
    <div>
      <p className="text-xl font-black text-slate-900">{value}</p>
      <p className="text-xs text-slate-400 font-medium">{label}</p>
    </div>
  </div>
);

// ── Main Page ─────────────────────────────────────────────────────────────────
const ITManagerProlongationsPage: React.FC = () => {
  const [demandes, setDemandes]     = useState<DemandeProlongation[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [filter, setFilter]         = useState('');
  const [search, setSearch]         = useState('');
  const [selected, setSelected]     = useState<DemandeProlongation | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast]           = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    getAdminProlongations(filter || undefined)
      .then(r => setDemandes(r.data.results ?? []))
      .catch(() => setError('Erreur lors du chargement des demandes de prolongation.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [filter]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const handleDecision = async (id: number, decision: 'ACCEPTEE' | 'REFUSEE', note: string) => {
    setActionLoading(true);
    try {
      const r = await adminProlongationDecision(id, decision, note);
      showToast((r.data as any).message ?? `Demande ${decision === 'ACCEPTEE' ? 'acceptée' : 'refusée'}.`);
      setSelected(null);
      load();
    } catch (e: any) {
      alert(e?.response?.data?.error ?? 'Erreur lors du traitement.');
    } finally {
      setActionLoading(false);
    }
  };

  const filtered = useMemo(() => {
    if (!search) return demandes;
    const q = search.toLowerCase();
    return demandes.filter(d =>
      d.client_nom?.toLowerCase().includes(q) ||
      String(d.location_id).includes(q)
    );
  }, [demandes, search]);

  const enAttente    = demandes.filter(d => d.statut === 'EN_ATTENTE').length;
  const acceptees    = demandes.filter(d => d.statut === 'ACCEPTEE').length;
  const refusees     = demandes.filter(d => d.statut === 'REFUSEE').length;

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 bg-emerald-600 text-white text-sm font-semibold px-5 py-3 rounded-xl shadow-lg flex items-center gap-2 animate-slideUp">
          <BadgeCheck size={16} /> {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Demandes de prolongation</h1>
          <p className="text-sm text-slate-400 mt-0.5">Examinez et validez les extensions de location demandées par les clients</p>
        </div>
        <button onClick={load} className="p-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 transition-colors" title="Rafraîchir">
          <RefreshCw size={15} className="text-slate-500" />
        </button>
      </div>

      {/* Hero banner */}
      <div className="bg-gradient-to-r from-violet-600 to-indigo-600 rounded-2xl p-5 text-white">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
            <CalendarPlus size={20} />
          </div>
          <div>
            <p className="font-black text-lg">Prolongations de location</p>
            <p className="text-violet-200 text-xs">Workflow d'approbation — Responsable IT</p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'En attente', value: enAttente, color: 'bg-amber-400/30' },
            { label: 'Acceptées',  value: acceptees, color: 'bg-emerald-400/30' },
            { label: 'Refusées',   value: refusees,  color: 'bg-rose-400/30' },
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
        {/* Status pills */}
        <div className="flex flex-wrap gap-2 flex-1">
          {[
            { k: '',           l: 'Toutes' },
            { k: 'EN_ATTENTE', l: '⏳ En attente' },
            { k: 'ACCEPTEE',   l: '✅ Acceptées' },
            { k: 'REFUSEE',    l: '❌ Refusées' },
          ].map(f => (
            <button
              key={f.k}
              onClick={() => setFilter(f.k)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                filter === f.k ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {f.l}
              {f.k === 'EN_ATTENTE' && enAttente > 0 && (
                <span className="ml-1.5 inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-500 text-white text-[9px] font-black">{enAttente}</span>
              )}
            </button>
          ))}
        </div>
        {/* Search */}
        <div className="relative min-w-52">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Client ou n° location…"
            className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/30"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center gap-3 text-slate-400">
            <Loader2 size={32} className="animate-spin text-indigo-400" />
            <span className="text-sm">Chargement…</span>
          </div>
        ) : error ? (
          <div className="py-16 text-center">
            <AlertCircle size={32} className="text-rose-400 mx-auto mb-2" />
            <p className="text-sm text-rose-500">{error}</p>
            <button onClick={load} className="mt-3 text-xs text-indigo-500 hover:underline">Réessayer</button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center">
            <CalendarPlus size={40} className="text-slate-200 mx-auto mb-4" />
            <p className="text-sm font-semibold text-slate-500">Aucune demande trouvée</p>
            <p className="text-xs text-slate-400 mt-1">Les demandes de prolongation des clients apparaîtront ici</p>
          </div>
        ) : (
          <>
            {/* Header row */}
            <div className="grid grid-cols-12 px-5 py-3 bg-slate-50 border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wide">
              <div className="col-span-1">#</div>
              <div className="col-span-2">Client</div>
              <div className="col-span-1">Location</div>
              <div className="col-span-2">Fin actuelle</div>
              <div className="col-span-2">Nouvelle fin</div>
              <div className="col-span-1">Extension</div>
              <div className="col-span-2">Statut</div>
              <div className="col-span-1 text-right">Action</div>
            </div>

            <div className="divide-y divide-slate-50">
              {filtered.map(d => {
                const cfg = STATUT_CFG[d.statut] ?? { label: d.statut, color: 'bg-slate-100 text-slate-600 border-slate-200', icon: null };
                const jours = d.date_fin_actuelle
                  ? Math.ceil((new Date(d.nouvelle_date_fin).getTime() - new Date(d.date_fin_actuelle).getTime()) / (1000 * 60 * 60 * 24))
                  : '?';
                const isPending = d.statut === 'EN_ATTENTE';

                return (
                  <div
                    key={d.id}
                    className={`grid grid-cols-12 items-center px-5 py-4 transition-colors ${isPending ? 'hover:bg-amber-50/30' : 'hover:bg-slate-50/50'}`}
                  >
                    <div className="col-span-1 text-xs text-slate-400 font-mono">#{d.id}</div>
                    <div className="col-span-2">
                      <p className="text-xs font-bold text-slate-800 truncate">{d.client_nom || '—'}</p>
                      <p className="text-[10px] text-slate-400 truncate">{d.client_email}</p>
                    </div>
                    <div className="col-span-1">
                      <span className="text-xs font-semibold text-slate-600">#{d.location_id}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-xs text-slate-600">{d.date_fin_actuelle ? fmtDate(d.date_fin_actuelle) : '—'}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-xs font-bold text-violet-700">{fmtDate(d.nouvelle_date_fin)}</span>
                    </div>
                    <div className="col-span-1">
                      <span className="px-2 py-0.5 bg-violet-100 text-violet-700 rounded-full text-[10px] font-bold">+{jours}j</span>
                    </div>
                    <div className="col-span-2">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${cfg.color}`}>
                        {cfg.icon} {cfg.label}
                      </span>
                      {d.note_admin && (
                        <p className="text-[10px] text-slate-400 mt-0.5 truncate max-w-[120px]" title={d.note_admin}>{d.note_admin}</p>
                      )}
                    </div>
                    <div className="col-span-1 flex justify-end">
                      {isPending ? (
                        <button
                          onClick={() => setSelected(d)}
                          className="flex items-center gap-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold rounded-lg transition-colors shadow-sm"
                        >
                          <ChevronDown size={12} /> Traiter
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-400 italic">
                          {d.traite_at ? fmtDate(d.traite_at) : '—'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Decision Modal */}
      {selected && (
        <DecisionModal
          demande={selected}
          onClose={() => setSelected(null)}
          onDecision={handleDecision}
          loading={actionLoading}
        />
      )}
    </div>
  );
};

export default ITManagerProlongationsPage;
