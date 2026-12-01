// src/pages/client/ClientPenaltiesPage.tsx
// Vue client — Séparation claire entre :
//   Tab 1: Mes Pénalités   → le client a fait une faute (retard, dégradation, perte) → il paie
//   Tab 2: Mes Réclamations → IT Park a fait une faute (retard de livraison) → il rembourse

import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle, Clock, Shield, Wrench, Package2,
  CheckCircle, XCircle, Loader2, AlertCircle,
  FileText, Eye, Info, TrendingUp, RefreshCw,
  ArrowDownLeft, ArrowUpRight, ChevronRight, CreditCard,
} from 'lucide-react';
import {
  getMesPenalites, mesContestations, getMesReclamations,
  Penalite, Contestation, ReclamationNonLivraison,
} from '@/services/locationExterneApi';

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmt = (n: string | number) => `${parseFloat(String(n)).toFixed(2)} DT`;
const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });

const getDelayDays = (endDate: string): number => {
  const end = new Date(endDate);
  end.setHours(0, 0, 0, 0);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  if (now <= end) return 0;
  const diffTime = Math.abs(now.getTime() - end.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

// ── Penalty type config ───────────────────────────────────────────────────────
const TYPE_CONFIG: Record<string, { label: string; icon: React.ReactNode; color: string; bg: string }> = {
  RETARD: { label: 'Retard de restitution', icon: <Clock size={14} />, color: 'text-rose-700', bg: 'bg-rose-50 border-rose-200' },
  DEGRADATION: { label: 'Dégradation', icon: <Wrench size={14} />, color: 'text-rose-700', bg: 'bg-rose-50 border-rose-200' },
  PERTE: { label: 'Perte / Vol', icon: <Package2 size={14} />, color: 'text-red-700', bg: 'bg-red-50 border-red-200' },
  AUTRE: { label: 'Autre', icon: <AlertTriangle size={14} />, color: 'text-slate-700', bg: 'bg-slate-50 border-slate-200' },
};

const STATUT_CONFIG: Record<string, { label: string; color: string }> = {
  EN_ATTENTE: { label: 'En attente', color: 'bg-slate-100 text-slate-600' },
  NOTIFIEE: { label: 'Notifiée', color: 'bg-amber-100 text-amber-700' },
  CONTESTEE: { label: 'En contestation', color: 'bg-indigo-100 text-indigo-700' },
  ACCEPTEE: { label: 'Acceptée', color: 'bg-emerald-100 text-emerald-700' },
  RECOUVREMENT: { label: 'Recouvrement', color: 'bg-rose-100 text-rose-700' },
  SOLDEE: { label: 'Soldée ✓', color: 'bg-emerald-100 text-emerald-700' },
};

// ── Reclamation config ────────────────────────────────────────────────────────
const RECLA_TYPE: Record<string, { label: string; color: string; bg: string }> = {
  REMBOURSEMENT_JOURS: { label: 'Remboursement jours perdus', color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' },
  PROLONGATION: { label: 'Prolongation de la location', color: 'text-indigo-700', bg: 'bg-indigo-50 border-indigo-200' },
  ANNULATION_TOTALE: { label: 'Annulation + remboursement', color: 'text-rose-700', bg: 'bg-rose-50 border-rose-200' },
};

const RECLA_STATUT: Record<string, { label: string; color: string; step: number }> = {
  SOUMISE: { label: 'Soumise', color: 'bg-indigo-100 text-indigo-700', step: 1 },
  EN_COURS: { label: 'En traitement', color: 'bg-amber-100 text-amber-700', step: 2 },
  RESOLUE: { label: 'Résolue ✓', color: 'bg-emerald-100 text-emerald-700', step: 3 },
  REJETEE: { label: 'Rejetée', color: 'bg-rose-100 text-rose-700', step: 3 },
};

// ── Contestation workflow dots ────────────────────────────────────────────────
const CONTEST_STATUT: Record<string, { label: string; color: string; step: number }> = {
  SOUMIS: { label: 'Dossier soumis', color: 'text-indigo-600', step: 1 },
  EN_ANALYSE: { label: 'En analyse', color: 'text-amber-600', step: 2 },
  ACCEPTE: { label: 'Acceptée ✓', color: 'text-emerald-600', step: 3 },
  REFUSE: { label: 'Refusée', color: 'text-rose-600', step: 3 },
};

const WorkflowBar: React.FC<{ statut: string; steps?: string[] }> = ({
  statut,
  steps = ['SOUMIS', 'EN_ANALYSE', 'DECISION'],
}) => {
  const isContestRefused = statut === 'REFUSE';
  const isReclaRefused = statut === 'REJETEE';
  const isRefused = isContestRefused || isReclaRefused;

  const idx =
    statut === 'ACCEPTE' || statut === 'REFUSE' || statut === 'RESOLUE' || statut === 'REJETEE' ? 2
      : statut === 'EN_ANALYSE' || statut === 'EN_COURS' ? 1
        : 0;

  const stepLabels = steps.length === 3
    ? steps
    : ['Soumis', 'En traitement', 'Décision'];

  return (
    <div className="flex items-center gap-1 mt-2">
      {stepLabels.map((label, i) => {
        const done = i < idx || (i === 2 && (statut === 'ACCEPTE' || statut === 'REFUSE' || statut === 'RESOLUE' || statut === 'REJETEE'));
        const active = i === idx;
        const color = done
          ? (isRefused && i === 2 ? 'bg-rose-500' : 'bg-emerald-500')
          : active ? 'bg-indigo-500' : 'bg-slate-200';
        return (
          <React.Fragment key={label}>
            <div className="flex flex-col items-center gap-0.5">
              <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black text-white transition-all ${color}`}>
                {done ? '✓' : i + 1}
              </div>
              <span className={`text-[9px] font-semibold ${active ? 'text-indigo-600' : done ? 'text-emerald-600' : 'text-slate-400'}`}>
                {i === 2 && isRefused ? 'Refusé' : label}
              </span>
            </div>
            {i < 2 && <div className={`flex-1 h-0.5 rounded-full mb-3 ${i < idx ? 'bg-emerald-400' : 'bg-slate-200'}`} />}
          </React.Fragment>
        );
      })}
    </div>
  );
};

// ── Stat card ─────────────────────────────────────────────────────────────────
const StatCard: React.FC<{ label: string; value: string | number; color: string; icon: React.ReactNode }> = ({ label, value, color, icon }) => (
  <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 flex items-center gap-4">
    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color}`}>{icon}</div>
    <div>
      <p className="text-xl font-black text-slate-900">{value}</p>
      <p className="text-xs text-slate-400 font-medium">{label}</p>
    </div>
  </div>
);

// ── Main Page ─────────────────────────────────────────────────────────────────
const ClientPenaltiesPage: React.FC = () => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'penalites' | 'reclamations'>('penalites');

  const [penalites, setPenalites] = useState<Penalite[]>([]);
  const [contestations, setContestations] = useState<Contestation[]>([]);
  const [reclamations, setReclamations] = useState<ReclamationNonLivraison[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    Promise.all([getMesPenalites(), mesContestations(), getMesReclamations()])
      .then(([r1, r2, r3]) => {
        const rawPenalites = r1.data.results ?? [];
        const enrichedPenalites = rawPenalites.map(p => {
          if (p.type_penalite === 'RETARD' && p.statut !== 'SOLDEE' && p.date_fin) {
             const realDays = getDelayDays(p.date_fin);
             const taux = parseFloat(p.taux_retard_pct);
             const plafond = parseFloat(p.montant_plafond);
             const montant_ht_est = plafond > 0 ? plafond / 2 : null;
             let realMontant = parseFloat(p.montant);
             if (montant_ht_est !== null) {
                 const montantJour = (montant_ht_est * taux) / 100;
                 realMontant = realDays * montantJour;
                 if (plafond > 0 && realMontant > plafond) realMontant = plafond;
             }
             return { ...p, jours_retard: realDays, montant: realMontant.toString() };
          }
          return p;
        });

        setPenalites(enrichedPenalites);
        setContestations(r2.data.results ?? []);
        setReclamations(r3.data.results ?? []);
      })
      .catch(() => setError('Impossible de charger vos données.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const contestationMap = useMemo(() => {
    const m: Record<number, Contestation> = {};
    contestations.forEach((c) => { m[c.penalite_id] = c; });
    return m;
  }, [contestations]);

  const filteredPenalites = useMemo(() =>
    typeFilter ? penalites.filter((p) => p.type_penalite === typeFilter) : penalites,
    [penalites, typeFilter]
  );

  // Stats
  const totalDu = penalites.filter((p) => p.statut !== 'SOLDEE').reduce((s, p) => s + parseFloat(p.montant), 0);
  const totalSolde = penalites.filter((p) => p.statut === 'SOLDEE').reduce((s, p) => s + parseFloat(p.montant), 0);
  const nbRecla = reclamations.length;
  const montantRecla = reclamations.reduce((s, r) => s + parseFloat(r.montant_reclame), 0);

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Mes pénalités & réclamations</h1>
          <p className="text-sm text-slate-400 mt-0.5">Suivi de vos pénalités de location et contestations</p>
        </div>
        <button onClick={load} className="p-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 transition-colors" title="Rafraîchir">
          <RefreshCw size={15} className="text-slate-500" />
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard label="Total dû" value={fmt(totalDu)} color="bg-rose-50 text-rose-500" icon={<AlertTriangle size={18} />} />
        <StatCard label="Soldées" value={fmt(totalSolde)} color="bg-emerald-50 text-emerald-500" icon={<CheckCircle size={18} />} />
        <StatCard label="Pénalités" value={penalites.length} color="bg-amber-50 text-amber-500" icon={<Shield size={18} />} />
        <StatCard label="Réclamations" value={nbRecla + contestations.length} color="bg-indigo-50 text-indigo-500" icon={<ArrowUpRight size={18} />} />
      </div>

      {/* Info banners */}
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="bg-rose-50 border border-rose-100 rounded-xl px-4 py-3 flex items-start gap-3">
          <ArrowDownLeft size={16} className="text-rose-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-rose-700 mb-0.5">Pénalités — Vous devez payer</p>
            <p className="text-[11px] text-rose-600/80">Retard de restitution (5%/j), dégradation ou perte d'équipement. Vous pouvez contester dans les 30 jours.</p>
          </div>
        </div>
        <div className="bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-3 flex items-start gap-3">
          <ArrowUpRight size={16} className="text-emerald-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-emerald-700 mb-0.5">Réclamations — IT Park vous rembourse</p>
            <p className="text-[11px] text-emerald-600/80">Équipement livré en retard ou non livré : demandez un remboursement, prolongation ou annulation.</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
        {([
          ['penalites', `⚠️ Mes Pénalités (${penalites.length})`],
          ['reclamations', `🔄 Mes Réclamations & Contestations (${reclamations.length + contestations.length})`],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-5 py-2.5 rounded-lg text-xs font-bold transition-all ${tab === key
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
              }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Loading / Error */}
      {loading && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm py-20 flex flex-col items-center gap-3">
          <Loader2 size={32} className="animate-spin text-indigo-400" />
          <span className="text-sm text-slate-400">Chargement…</span>
        </div>
      )}

      {!loading && error && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm py-16 text-center">
          <AlertCircle size={36} className="text-rose-400 mx-auto mb-2" />
          <p className="text-sm text-rose-500">{error}</p>
        </div>
      )}

      {/* ── TAB 1: PÉNALITÉS ─────────────────────────────────────────────────── */}
      {!loading && !error && tab === 'penalites' && (
        <>
          {/* Type filter */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-3">
            <div className="flex flex-wrap gap-2">
              {[
                { key: '', label: 'Toutes' },
                { key: 'RETARD', label: '⏱ Retard restitution' },
                { key: 'DEGRADATION', label: '🔧 Dégradation' },
                { key: 'PERTE', label: '📦 Perte / Vol' },
                { key: 'AUTRE', label: 'Autre' },
              ].map((f) => (
                <button
                  key={f.key}
                  onClick={() => setTypeFilter(f.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${typeFilter === f.key
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
                    }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            {filteredPenalites.length === 0 ? (
              <div className="py-20 text-center">
                <Shield size={40} className="text-slate-200 mx-auto mb-4" />
                <p className="text-sm font-semibold text-slate-500">Aucune pénalité</p>
                <p className="text-xs text-slate-400 mt-1">Vous n'avez aucune pénalité en cours 🎉</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-50">
                {filteredPenalites.map((p) => {
                  const typeCfg = TYPE_CONFIG[p.type_penalite] ?? TYPE_CONFIG.AUTRE;
                  const statutCfg = STATUT_CONFIG[p.statut] ?? { label: p.statut, color: 'bg-slate-100 text-slate-600' };
                  const contest = contestationMap[p.id];
                  const canContest = !['CONTESTEE', 'SOLDEE', 'RECOUVREMENT'].includes(p.statut);

                  return (
                    <div key={p.id} className="p-5 hover:bg-slate-50/50 transition-colors">
                      <div className="flex items-start gap-4">

                        {/* Icon */}
                        <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${typeCfg.bg}`}>
                          <span className={typeCfg.color}>{typeCfg.icon}</span>
                        </div>

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-bold text-slate-900">
                              Pénalité {typeCfg.label}
                            </p>
                            <span className="text-xs text-slate-400">— Location #{p.location_id}</span>
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${statutCfg.color}`}>
                              {statutCfg.label}
                            </span>
                          </div>

                          <p className="text-xs text-slate-400 mt-0.5">{fmtDate(p.created_at)}</p>

                          {p.type_penalite === 'RETARD' && p.jours_retard > 0 && (() => {
                            const taux = parseFloat(p.taux_retard_pct);
                            const plafond = parseFloat(p.montant_plafond);
                            const montant_ht_est = plafond > 0 ? plafond / 2 : null;
                            const montantJour = montant_ht_est !== null ? (montant_ht_est * taux) / 100 : null;
                            const estPlafonne = parseFloat(p.montant) >= plafond && plafond > 0;
                            return (
                              <div className="mt-2 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 flex items-center justify-between gap-4">
                                <span className="text-xs text-rose-800 font-semibold flex items-center gap-1.5">
                                  <span className="inline-block px-2 py-0.5 rounded-lg text-[10px] font-black bg-white border border-rose-200 text-rose-700 shadow-[2px_2px_0px_0px_rgba(225,29,72,0.2)] transform hover:scale-105 transition-transform cursor-default">
                                    {p.jours_retard} jour{p.jours_retard > 1 ? 's' : ''}
                                  </span>
                                  <span>×</span>
                                  {montantJour !== null
                                    ? `${montantJour.toFixed(2)} DT/j`
                                    : `${taux}%/j`}
                                  {montant_ht_est !== null && (
                                    <span className="text-[10px] text-rose-600/70 ml-1">
                                      ({taux}% × {montant_ht_est.toFixed(2)} DT HT)
                                    </span>
                                  )}
                                </span>
                                <span className="text-xs font-black text-rose-600 shrink-0">
                                  {estPlafonne && <span className="text-[10px] text-rose-400 mr-1">plafonné</span>}
                                  = {fmt(p.montant)}
                                </span>
                              </div>
                            );
                          })()}

                          {p.description && (
                            <p className="text-xs text-slate-500 mt-1 line-clamp-2">{p.description}</p>
                          )}


                        </div>

                        {/* Amount + actions */}
                        <div className="text-right flex-shrink-0 flex flex-col items-end gap-2">
                          <p className={`text-xl font-black ${p.statut === 'SOLDEE' ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {fmt(p.montant)}
                          </p>
                          <div className="flex items-center gap-2 mt-2">
                            <button
                              onClick={() => navigate(`/client/rentals/${p.location_id}`)}
                              className="flex items-center gap-1 text-[11px] text-indigo-500 hover:text-indigo-700 font-semibold px-2 py-1 bg-indigo-50 rounded-md transition-colors"
                            >
                              <Eye size={12} /> Voir location
                            </button>

                            {p.statut !== 'SOLDEE' && !contest && (
                              <button
                                onClick={() => navigate(`/client/penalties/${p.id}/payer`)}
                                className="flex items-center gap-1 text-[11px] text-white bg-rose-500 hover:bg-rose-600 font-semibold px-3 py-1 rounded-md shadow-sm transition-colors animate-pulse"
                              >
                                <CreditCard size={12} /> Payer
                              </button>
                            )}
                            {p.statut === 'SOLDEE' && p.recu_url && (
                              <a
                                href={p.recu_url}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center gap-1 text-[11px] text-emerald-600 hover:text-emerald-700 font-bold px-3 py-1 bg-emerald-50 rounded-md border border-emerald-200 transition-colors"
                              >
                                <FileText size={12} /> REÇU PDF
                              </a>
                            )}
                          </div>
                          {contest && (
                            <span className={`text-[11px] font-bold ${CONTEST_STATUT[contest.statut]?.color ?? 'text-slate-500'}`}>
                              ✓ En contestation
                            </span>
                          )}
                        </div>

                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* ── TAB 2: RÉCLAMATIONS NON-LIVRAISON ────────────────────────────────── */}
      {!loading && !error && tab === 'reclamations' && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          {reclamations.length === 0 && contestations.length === 0 ? (
            <div className="py-20 text-center">
              <ArrowUpRight size={40} className="text-slate-200 mx-auto mb-4" />
              <p className="text-sm font-semibold text-slate-500">Aucune réclamation ou contestation</p>
              <p className="text-xs text-slate-400 mt-1">
                Vos réclamations (livraison en retard) et contestations de pénalités apparaissent ici.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-50">
              {reclamations.map((r) => {
                const typeCfg = RECLA_TYPE[r.type_reclamation] ?? RECLA_TYPE.REMBOURSEMENT_JOURS;
                const statutCfg = RECLA_STATUT[r.statut] ?? { label: r.statut, color: 'bg-slate-100 text-slate-600', step: 1 };

                return (
                  <div key={r.id} className="p-5 hover:bg-slate-50/50 transition-colors">
                    <div className="flex items-start gap-4">

                      {/* Icon */}
                      <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${typeCfg.bg}`}>
                        <ArrowUpRight size={18} className={typeCfg.color} />
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-bold text-slate-900">
                            Réclamation — {typeCfg.label}
                          </p>
                          <span className="text-xs text-slate-400">— Location #{r.location_id}</span>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${statutCfg.color}`}>
                            {statutCfg.label}
                          </span>
                        </div>

                        <p className="text-xs text-slate-400 mt-0.5">{fmtDate(r.created_at)}</p>

                        {/* Details */}
                        <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-600">
                          {r.jours_non_livres > 0 && (
                            <span className="flex items-center gap-1.5 bg-white text-orange-700 border border-orange-200 rounded-lg px-2.5 py-1 shadow-[2px_2px_0px_0px_rgba(249,115,22,0.2)]">
                              <Clock size={11} /> 
                              <span className="font-black text-[10px] uppercase">{r.jours_non_livres} jour{r.jours_non_livres > 1 ? 's' : ''}</span>
                              <span className="text-[10px] font-medium opacity-60">non livré{r.jours_non_livres > 1 ? 's' : ''}</span>
                            </span>
                          )}
                        </div>

                        {r.commentaire && (
                          <p className="text-xs text-slate-500 mt-2 italic line-clamp-2">"{r.commentaire}"</p>
                        )}

                        {/* Workflow tracker */}
                        <div className="mt-3 bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-3">
                          <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wide mb-1">
                            Suivi de votre réclamation
                          </p>
                          <WorkflowBar statut={r.statut} steps={['Soumise', 'En traitement', 'Décision']} />
                          {r.note_admin && (
                            <p className="text-[11px] text-emerald-700 mt-1 italic">
                              Réponse IT Park : {r.note_admin}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Amount + link */}
                      <div className="text-right flex-shrink-0 flex flex-col items-end gap-2">
                        <div>
                          <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wide">Montant réclamé</p>
                          <p className="text-xl font-black text-emerald-600">{fmt(r.montant_reclame)}</p>
                        </div>
                          <button
                            onClick={() => navigate(`/client/rentals/${r.location_id}`)}
                            className="flex items-center gap-1 text-[11px] text-indigo-500 hover:text-indigo-700 font-semibold"
                          >
                            <Eye size={12} /> Voir location
                          </button>
                          {r.avoir_url && (
                            <a
                              href={r.avoir_url}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-2 flex items-center gap-1 text-[11px] text-rose-600 hover:text-rose-700 font-bold px-3 py-1 bg-rose-50 rounded-md border border-rose-200 transition-colors"
                            >
                              <FileText size={12} /> AVOIR PDF
                            </a>
                          )}
                        </div>

                    </div>
                  </div>
                );
              })}

              {/* CONTESTATIONS */}
              {contestations.map((c) => {
                const p = penalites.find((pen) => pen.id === c.penalite_id);
                const typeCfg = p && TYPE_CONFIG[p.type_penalite] ? TYPE_CONFIG[p.type_penalite] : TYPE_CONFIG.AUTRE;
                // Reuse WorkflowBar colors, Contestations have step statuses
                const statutCfg = {
                  label: c.statut === 'SOUMIS' ? 'Soumis' : c.statut === 'EN_ANALYSE' ? 'En analyse' : c.statut === 'ACCEPTE' ? 'Acceptée' : 'Refusée',
                  color: c.statut === 'ACCEPTE' ? 'bg-emerald-100 text-emerald-700' : c.statut === 'REFUSE' ? 'bg-rose-100 text-rose-700' : 'bg-indigo-100 text-indigo-700'
                };

                return (
                  <div key={`contest-${c.id}`} className="p-5 hover:bg-slate-50/50 transition-colors">
                    <div className="flex items-start gap-4">

                      {/* Icon */}
                      <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${typeCfg.bg}`}>
                        <span className={typeCfg.color}>{typeCfg.icon}</span>
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-bold text-slate-900">
                            Contestation — {typeCfg.label}
                          </p>
                          <span className="text-xs text-slate-400">— Location #{p?.location_id ?? '?'}</span>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${statutCfg.color}`}>
                            {statutCfg.label}
                          </span>
                        </div>

                        <p className="text-xs text-slate-400 mt-0.5">{fmtDate(c.created_at)}</p>

                        {/* Motif */}
                        {c.motif && (
                          <p className="text-xs text-slate-500 mt-2 italic line-clamp-2">"{c.motif}"</p>
                        )}

                        {/* Workflow tracker */}
                        <div className="mt-3 bg-indigo-50 border border-indigo-100 rounded-xl px-4 py-3">
                          <p className="text-[11px] font-bold text-indigo-700 uppercase tracking-wide mb-1">
                            Suivi de contestation / déclaration
                          </p>
                          <WorkflowBar statut={c.statut} steps={['Soumis', 'En analyse', 'Décision']} />
                          {c.decision_note && (
                            <p className="text-[11px] text-indigo-700 mt-1 italic">
                              Réponse IT Park : {c.decision_note}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Info + link */}
                      <div className="text-right flex-shrink-0 flex flex-col items-end gap-2">
                        <div>
                          <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wide">Pénalité initiale</p>
                          <p className="text-xl font-black text-rose-600">{p ? fmt(p.montant) : '?'}</p>
                        </div>
                        {p?.location_id && (
                          <button
                            onClick={() => navigate(`/client/rentals/${p.location_id}`)}
                            className="flex items-center gap-1 text-[11px] text-indigo-500 hover:text-indigo-700 font-semibold"
                          >
                            <Eye size={12} /> Voir location
                          </button>
                        )}
                      </div>

                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

    </div>
  );
};

export default ClientPenaltiesPage;
