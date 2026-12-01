// src/pages/it-manager/RetoursList.tsx
import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  RotateCcw, CheckCircle2, QrCode, Eye,
  Search, RefreshCw, Clock, Monitor,
  Filter, Loader2, AlertCircle, ChevronRight,
} from 'lucide-react';
import { PageHeader, SectionCard, Button } from '@/components/ui';
import { getRetoursList } from '@/services/retourApi';
import { getAdminDemandes, AdminLocationExterneItem } from '@/services/locationExterneApi';
import type { RetourDetail } from '@/types/retour.types';
import { cn } from '@/lib/utils';

// ── Status helpers ─────────────────────────────────────────────
const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; dot: string }> = {
  active:       { label: 'Active',        color: 'text-sky-700',     bg: 'bg-sky-50 border-sky-100',         dot: 'bg-sky-500'     },
  approved:     { label: 'Approuvée',     color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-100', dot: 'bg-emerald-500' },
  auto_approved:{ label: 'Auto-approuvé', color: 'text-violet-700',  bg: 'bg-violet-50 border-violet-100',   dot: 'bg-violet-500'  },
  returned:     { label: 'Retourné',      color: 'text-amber-700',   bg: 'bg-amber-50 border-amber-100',     dot: 'bg-amber-500'   },
  terminated:   { label: 'Terminé',       color: 'text-slate-600',   bg: 'bg-slate-50 border-slate-100',     dot: 'bg-slate-400'   },
};

const ETAT_CONFIG: Record<string, { label: string; color: string }> = {
  bon:     { label: 'Bon état',     color: 'text-emerald-700 bg-emerald-50 border-emerald-100' },
  reparer: { label: 'À réparer',    color: 'text-amber-700 bg-amber-50 border-amber-100'       },
  hs:      { label: 'Hors service', color: 'text-red-700 bg-red-50 border-red-100'             },
};

const StatusChip: React.FC<{ status: string }> = ({ status }) => {
  const cfg = STATUS_CONFIG[status] ?? {
    label: status, color: 'text-slate-600', bg: 'bg-slate-50 border-slate-100', dot: 'bg-slate-400',
  };
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold uppercase tracking-wide', cfg.bg, cfg.color)}>
      <span className={cn('w-1.5 h-1.5 rounded-full flex-shrink-0', cfg.dot)} />
      {cfg.label}
    </span>
  );
};

const EtatChip: React.FC<{ etat: string }> = ({ etat }) => {
  const cfg = ETAT_CONFIG[etat] ?? { label: etat, color: 'text-slate-600 bg-slate-50 border-slate-100' };
  return (
    <span className={cn('inline-flex items-center px-2.5 py-1 rounded-lg border text-[11px] font-bold uppercase tracking-wide', cfg.color)}>
      {cfg.label}
    </span>
  );
};

// ── Date helpers ───────────────────────────────────────────────
const formatDate = (d: string) => {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
};

const isOverdue = (endDate: string) => !!endDate && new Date(endDate) < new Date();

// ─────────────────────────────────────────────────────────────
const RetoursList: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlParam = searchParams.get('tab');
  const urlTab = (urlParam === 'internal' || urlParam === 'interne') ? 'interne' : (urlParam === 'external' || urlParam === 'externe') ? 'externe' : null;

  const [retours, setRetours]       = useState<RetourDetail[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [search, setSearch]         = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab]   = useState<'interne' | 'externe'>(urlTab || 'interne');

  useEffect(() => {
    if (urlTab) setActiveTab(urlTab);
  }, [urlTab]);

  // ── Fetch ──────────────────────────────────────────────────
  const fetchList = async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setError('');
    try {
      if (activeTab === 'interne') {
        const data = await getRetoursList('interne');
        setRetours(Array.isArray(data) ? data : []);
      } else {
        const data = await getRetoursList('externe');
        setRetours(Array.isArray(data) ? data : []);
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } } };
      setError(e.response?.data?.detail || 'Impossible de charger la liste des retours.');
      setRetours([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchList(); }, [activeTab]);

  // ── Filtered list ──────────────────────────────────────────
  const filtered = retours.filter((r) => {
    const q = search.toLowerCase();
    const info = r.location_info;
    return (
      !q ||
      (info?.employee_name    || '').toLowerCase().includes(q) ||
      (info?.equipment_nom    || '').toLowerCase().includes(q) ||
      (info?.equipment_modele || '').toLowerCase().includes(q)
    );
  });

  const isInterne = activeTab === 'interne';

  // ── Stats ──────────────────────────────────────────────────
  const total        = retours.length;
  const overdueCount = retours.filter((r) => isOverdue(r.location_info?.end_date)).length;
  const bonCount     = retours.filter((r) => r.etat === 'bon').length;
  const degradeCount = retours.filter((r) => r.etat === 'reparer' || r.etat === 'hs').length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title={activeTab === 'interne' ? "Historique des Retours Internes" : "Historique des Locations Externes"}
        subtitle={activeTab === 'interne' ? "Liste des retours d'équipements validés pour les employés" : "Suivi des locations externes terminées"}
        breadcrumb={['IT Management', 'Retours', activeTab === 'interne' ? 'Historique Interne' : 'Historique Externe']}
        actions={
          <Button icon={<QrCode size={15} />} onClick={() => navigate('/it-manager/returns/validate')}>
            Valider un retour
          </Button>
        }
      />

      {/* ── KPI ───────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total retours', value: total,        icon: <RotateCcw size={16} />,    color: 'text-indigo-600',  bg: 'bg-indigo-50'  },
          { label: 'Bon état',      value: bonCount,     icon: <CheckCircle2 size={16} />, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { label: 'Dégradations',  value: degradeCount, icon: <AlertCircle size={16} />,  color: 'text-amber-600',   bg: 'bg-amber-50'   },
          { label: 'En retard',     value: overdueCount, icon: <Clock size={16} />,        color: 'text-rose-600',    bg: 'bg-rose-50'    },
        ].map((stat) => (
          <div key={stat.label} className="bg-white rounded-2xl border border-slate-100 px-5 py-4 flex items-center gap-3 shadow-sm">
            <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0', stat.bg, stat.color)}>
              {stat.icon}
            </div>
            <div>
              <p className="text-2xl font-black text-slate-900">{loading ? '—' : stat.value}</p>
              <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide leading-none mt-0.5">{stat.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Tabs ───────────────────────────────────────────── */}
      {/* Tabs - Hidden if tab is specified in URL */}
      {!urlTab && (
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setActiveTab('interne')}
            className={cn(
              "px-4 py-2 rounded-xl text-sm font-bold transition-all",
              activeTab === 'interne' ? "bg-indigo-600 text-white shadow-md shadow-indigo-200" : "bg-white text-slate-500 border border-slate-200 hover:bg-slate-50"
            )}
          >
            Retours Internes
          </button>
          <button
            onClick={() => setActiveTab('externe')}
            className={cn(
              "px-4 py-2 rounded-xl text-sm font-bold transition-all",
              activeTab === 'externe' ? "bg-indigo-600 text-white shadow-md shadow-indigo-200" : "bg-white text-slate-500 border border-slate-200 hover:bg-slate-50"
            )}
          >
            Retours Externes (Clients)
          </button>
        </div>
      )}

      {/* ── Search + Refresh ──────────────────────────────── */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
        <div className="relative flex-1 max-w-sm">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher employé, équipement..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white shadow-sm"
          />
        </div>

        <button
          onClick={() => fetchList(true)}
          disabled={refreshing}
          className="ml-auto flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-500 hover:border-indigo-300 hover:text-indigo-600 transition-all bg-white shadow-sm disabled:opacity-50"
        >
          <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
          Actualiser
        </button>
      </div>

      {/* ── Table ─────────────────────────────────────────── */}
      <SectionCard
        title={`${filtered.length} retour${filtered.length > 1 ? 's' : ''} trouvé${filtered.length > 1 ? 's' : ''}`}
        subtitle={isInterne ? "Historique complet des retours validés (Interne)" : "Historique complet des retours validés (Externe)"}
      >
        {loading && (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <Loader2 size={24} className="text-indigo-600 animate-spin" />
            <p className="text-sm text-slate-400">Chargement...</p>
          </div>
        )}

        {!loading && error && (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <AlertCircle size={22} className="text-rose-500" />
            <p className="text-sm text-slate-600 font-medium">{error}</p>
            <button onClick={() => fetchList()} className="text-xs text-indigo-600 hover:underline font-semibold">
              Réessayer
            </button>
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <div className="w-14 h-14 rounded-3xl bg-emerald-50 flex items-center justify-center text-2xl">🎉</div>
            <p className="text-base font-bold text-slate-700">Aucun retour</p>
            <p className="text-sm text-slate-400">
              {search ? 'Aucun résultat pour cette recherche.' : 'Aucun retour enregistré.'}
            </p>
          </div>
        )}

        {!loading && !error && filtered.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60">
                  {['#', isInterne ? 'Employé' : 'Client', 'Équipement', 'État', isInterne ? 'Caution' : 'Caution retenue', 'Date retour', 'Statut location', 'Actions'].map((h) => (
                    <th key={h} className="text-left text-[10px] font-black text-slate-400 uppercase tracking-widest px-5 py-3.5">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filtered.map((retour) => {
                  const info    = retour.location_info;
                  const caution = parseFloat(retour.caution_retenue);
                  const cautionTotale = parseFloat(info?.caution_montant || '0');

                  return (
                    <tr key={retour.id} className="hover:bg-slate-50/60 transition-colors group">

                      <td className="px-5 py-4">
                        <span className="text-xs font-mono text-slate-400">#{retour.id}</span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "w-8 h-8 rounded-xl flex items-center justify-center text-white text-[11px] font-black flex-shrink-0",
                            isInterne ? "bg-gradient-to-br from-indigo-400 to-violet-500" : "bg-gradient-to-br from-sky-400 to-indigo-500"
                          )}>
                            {(info?.employee_name || 'U').split(' ').slice(0, 2).map((w: string) => w[0]).join('').toUpperCase()}
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-800">{info?.employee_name || '—'}</p>
                            <p className="text-[10px] text-slate-400">{isInterne ? (info?.employee_email || 'Interne') : 'Client Externe'}</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0">
                            <Monitor size={14} className="text-slate-500" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-800">{info?.equipment_nom || '—'}</p>
                            <p className="text-[10px] text-slate-400 font-mono">{info?.equipment_modele || '—'}</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <EtatChip etat={retour.etat} />
                      </td>

                      <td className="px-5 py-4">
                        {isInterne ? (
                          <span className="text-xs font-bold text-slate-400">—</span>
                        ) : caution > 0 ? (
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-rose-600">Retenue: {caution.toFixed(2)} DT</span>
                            <span className="text-[9px] text-slate-400">sur {cautionTotale.toFixed(2)} DT</span>
                          </div>
                        ) : (
                          <span className="text-xs font-bold text-emerald-600">Libérée (100%)</span>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <p className="text-xs text-slate-600">{formatDate(retour.date_retour)}</p>
                      </td>

                      <td className="px-5 py-4">
                        <StatusChip status={info?.status || '—'} />
                      </td>

                      <td className="px-5 py-4">
                        <button
                          onClick={() => navigate(`/it-manager/returns/list/${retour.id}`)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 text-[11px] font-bold hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-all"
                        >
                          <Eye size={12} />
                          Détails
                        </button>
                      </td>

                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {/* ── Footer action ─────────────────────────────────── */}
      <div className="flex items-center justify-between p-5 bg-gradient-to-r from-indigo-600 to-violet-600 rounded-2xl text-white shadow-xl shadow-indigo-200">
        <div>
          <p className="text-xs font-black uppercase tracking-widest opacity-70">Action rapide</p>
          <p className="text-base font-bold mt-1">Valider un retour par scan QR</p>
          <p className="text-xs opacity-70 mt-0.5">Scannez l'équipement directement</p>
        </div>
        <button
          onClick={() => navigate('/it-manager/returns/validate')}
          className="flex items-center gap-2 px-6 py-3 bg-white/10 rounded-xl border border-white/20 text-sm font-bold hover:bg-white/20 transition-all"
        >
          <QrCode size={16} />
          Ouvrir le scanner
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
};

export default RetoursList;