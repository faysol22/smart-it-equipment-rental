// src/pages/it-manager/LocationsPending.tsx
import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  RotateCcw, Search, RefreshCw, Clock,
  Monitor, Loader2, AlertCircle, ChevronRight,
  QrCode, User, CalendarDays, Banknote, ArrowRight,
  Building2, Users,
} from 'lucide-react';
import { PageHeader, SectionCard, Button } from '@/components/ui';
import { getLocationsPending } from '@/services/retourApi';
import type { LocationSummary } from '@/types/retour.types';
import { cn } from '@/lib/utils';

// ── Status helpers ─────────────────────────────────────────────
const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; dot: string }> = {
  active:         { label: 'Active',        color: 'text-sky-700',     bg: 'bg-sky-50 border-sky-100',          dot: 'bg-sky-500'     },
  ACTIVE:         { label: 'Active',        color: 'text-sky-700',     bg: 'bg-sky-50 border-sky-100',          dot: 'bg-sky-500'     },
  PAYEE:          { label: 'Payée (Active)', color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-100', dot: 'bg-emerald-500' },
  approved:       { label: 'Approuvée',     color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-100',  dot: 'bg-emerald-500' },
  auto_approved:  { label: 'Auto-approuvé', color: 'text-violet-700',  bg: 'bg-violet-50 border-violet-100',    dot: 'bg-violet-500'  },
  pending_return: { label: 'Retour en attente', color: 'text-indigo-700', bg: 'bg-indigo-50 border-indigo-100', dot: 'bg-indigo-500' },
  PENDING_RETURN: { label: 'Retour en attente', color: 'text-indigo-700', bg: 'bg-indigo-50 border-indigo-100', dot: 'bg-indigo-500' },
};

const StatusChip: React.FC<{ status: string; isPaid?: boolean; startDate?: string }> = ({ status, isPaid, startDate }) => {
  const today = new Date();
  today.setHours(0,0,0,0);
  const start = startDate ? new Date(startDate) : null;
  if (start) start.setHours(0,0,0,0);

  let cfg = STATUS_CONFIG[status] ?? {
    label: status, color: 'text-slate-600', bg: 'bg-slate-50 border-slate-100', dot: 'bg-slate-400',
  };

  // Logic override for "Active" vs "Pending Date"
  if (status === 'PAYEE' || status === 'ACTIVE' || status === 'APPROVED' || status === 'auto_approved') {
    if (isPaid && start && today < start) {
       cfg = { label: 'Prête', color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-100', dot: 'bg-emerald-500' };
    } else if (isPaid && start && today >= start) {
       cfg = { label: 'Active', color: 'text-sky-700', bg: 'bg-sky-50 border-sky-100', dot: 'bg-sky-500' };
    }
  }
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold uppercase tracking-wide', cfg.bg, cfg.color)}>
      <span className={cn('w-1.5 h-1.5 rounded-full flex-shrink-0', cfg.dot)} />
      {cfg.label}
    </span>
  );
};

// ── Date helpers ───────────────────────────────────────────────
const formatDate = (d: string) => {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
};

const isOverdue = (endDate: string) =>
  !!endDate && new Date(endDate) < new Date();

const daysLeft = (endDate: string) => {
  if (!endDate) return null;
  const diff = Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000);
  return diff;
};

// ── Type tab ───────────────────────────────────────────────
type TypeFilter = 'all' | 'internal' | 'external';

// ─────────────────────────────────────────────────────────────
const LocationsPending: React.FC = () => {
  const navigate = useNavigate();

  const [searchParams] = useSearchParams();
  const urlParam = searchParams.get('tab');
  const urlTab = (urlParam === 'internal' || urlParam === 'interne') ? 'internal' : (urlParam === 'external' || urlParam === 'externe') ? 'external' : null;

  const [locations, setLocations]     = useState<LocationSummary[]>([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState('');
  const [search, setSearch]           = useState('');
  const [refreshing, setRefreshing]   = useState(false);
  const [typeFilter, setTypeFilter]   = useState<TypeFilter>(urlTab || 'all');

  useEffect(() => {
    if (urlTab) setTypeFilter(urlTab);
  }, [urlTab]);

  // ── Fetch ──────────────────────────────────────────────────
  const fetchList = async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setError('');
    try {
      const data = await getLocationsPending();
      setLocations(data);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } } };
      setError(e.response?.data?.detail || 'Impossible de charger les locations en attente.');
      setLocations([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchList(); }, []);

  // ── Filtered ───────────────────────────────────────────────
  const filtered = locations.filter((l) => {
    const q = search.toLowerCase();
    const matchSearch = (
      !q ||
      (l.employee_name  || '').toLowerCase().includes(q) ||
      (l.client_name    || '').toLowerCase().includes(q) ||
      (l.equipment_nom  || '').toLowerCase().includes(q) ||
      (l.equipment_modele || '').toLowerCase().includes(q)
    );
    const locType = (l.location_type || '').toLowerCase();
    const isExternal = locType === 'external' || locType === 'externe';
    const matchType = (
      typeFilter === 'all' ||
      (typeFilter === 'internal' && !isExternal) ||
      (typeFilter === 'external' && isExternal)
    );
    return matchSearch && matchType;
  });

  // ── Stats ──────────────────────────────────────────────────
  const total         = locations.length;
  const overdueCount  = locations.filter((l) => isOverdue(l.end_date)).length;
  const activeCount   = locations.filter((l) => ['active', 'ACTIVE', 'pending_return'].includes(l.status)).length;
  const approvedCount = locations.filter((l) =>
    l.status === 'approved' || l.status === 'auto_approved'
  ).length;
  const internalCount = locations.filter((l) => {
    const t = (l.location_type || '').toLowerCase();
    return t !== 'external' && t !== 'externe';
  }).length;
  const externalCount = locations.filter((l) => {
    const t = (l.location_type || '').toLowerCase();
    return t === 'external' || t === 'externe';
  }).length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title={typeFilter === 'internal' ? "Récupération Parc Interne" : typeFilter === 'external' ? "Récupération Parc Externe" : "Récupération d'Équipements"}
        subtitle={typeFilter === 'internal' ? "Matériel actuellement utilisé par les employés" : typeFilter === 'external' ? "Matériel actuellement en location chez les clients" : "Matériel actif en cours d'utilisation"}
        breadcrumb={['IT Management', 'Récupération', typeFilter === 'internal' ? 'Internes' : typeFilter === 'external' ? 'Externes' : 'Actifs']}
        actions={
          <Button
            icon={<QrCode size={15} />}
            onClick={() => navigate('/it-manager/returns/validate')}
          >
            Valider un retour
          </Button>
        }
      />

      {/* ── KPI ───────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total en attente', value: total,        icon: <RotateCcw size={16} />, color: 'text-indigo-600', bg: 'bg-indigo-50' },
          { label: 'Actives',          value: activeCount,  icon: <Monitor size={16} />,   color: 'text-sky-600',    bg: 'bg-sky-50'    },
          { label: 'Approuvées',       value: approvedCount,icon: <User size={16} />,      color: 'text-violet-600', bg: 'bg-violet-50' },
          { label: 'En retard',        value: overdueCount, icon: <Clock size={16} />,     color: 'text-rose-600',   bg: 'bg-rose-50'   },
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

      {/* ── Type tabs ─────────────────────────────────────── */}
      {/* Type tabs - Hidden if tab is specified in URL to provide separate page feel */}
      {!urlTab && (
        <div className="flex gap-2 p-1 bg-slate-100 rounded-xl w-fit">
          {([
            { key: 'all',      label: 'Tout',               icon: <RotateCcw size={13} />,   count: total         },
            { key: 'internal', label: 'Internes (Employés)', icon: <Users size={13} />,       count: internalCount },
            { key: 'external', label: 'Externes (Clients)',  icon: <Building2 size={13} />,   count: externalCount },
          ] as const).map((tab) => (
            <button
              key={tab.key}
              onClick={() => setTypeFilter(tab.key)}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all',
                typeFilter === tab.key
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              )}
            >
              {tab.icon}
              {tab.label}
              <span className={cn(
                'ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-black',
                typeFilter === tab.key ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-500'
              )}>{tab.count}</span>
            </button>
          ))}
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
            placeholder="Rechercher employé, client, équipement..."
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
        title={`${filtered.length} location${filtered.length > 1 ? 's' : ''} à récupérer`}
        subtitle="Cliquez sur une ligne pour lancer la validation du retour"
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
            <div className="w-14 h-14 rounded-3xl bg-indigo-50 flex items-center justify-center text-2xl">📭</div>
            <p className="text-base font-bold text-slate-700">Aucune location en attente</p>
            <p className="text-sm text-slate-400">
              {search ? 'Aucun résultat pour cette recherche.' : 'Toutes les locations ont été retournées.'}
            </p>
          </div>
        )}

        {!loading && !error && filtered.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60">
                   {['#', 'Type', 'Utilisateur', 'Équipement', 'Période', 'Délai', 'Caution', 'Statut', 'Action'].map((h) => (
                    <th key={h} className="text-left text-[10px] font-black text-slate-400 uppercase tracking-widest px-5 py-3.5">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filtered.map((loc) => {
                  const overdue = isOverdue(loc.end_date);
                  const days    = daysLeft(loc.end_date);

                  return (
                    <tr
                      key={loc.id}
                      className="hover:bg-slate-50/60 transition-colors group cursor-pointer"
                      onClick={() =>
                        navigate('/it-manager/returns/validate', {
                          state: { locationData: loc, prefillQr: loc.qr_code_url ?? '' },
                        })
                      }
                    >
                      {/* ID */}
                      <td className="px-5 py-4">
                        <span className="text-xs font-mono text-slate-400">#{loc.id}</span>
                      </td>

                      {/* Type badge */}
                      <td className="px-5 py-4">
                        {(l => (l === 'external' || l === 'externe'))(((loc.location_type || '').toLowerCase())) ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-700">
                            <Building2 size={10} /> Client
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-[10px] font-bold text-indigo-700">
                            <Users size={10} /> Interne
                          </span>
                        )}
                      </td>

                      {/* Utilisateur (employé ou client) */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            'w-8 h-8 rounded-xl flex items-center justify-center text-white text-[11px] font-black flex-shrink-0',
                            ((loc.location_type || '').toLowerCase() === 'external' || (loc.location_type || '').toLowerCase() === 'externe')
                              ? 'bg-gradient-to-br from-amber-400 to-orange-500'
                              : 'bg-gradient-to-br from-indigo-400 to-violet-500'
                          )}>
                            {(((loc.location_type || '').toLowerCase() === 'external' || (loc.location_type || '').toLowerCase() === 'externe')
                              ? (loc.client_name || 'C')
                              : (loc.employee_name || 'U')
                            ).split(' ').slice(0, 2).map((w: string) => w[0]).join('').toUpperCase()}
                          </div>
                          <div>
                          <p className="text-xs font-bold text-slate-800">
                              {(loc.location_type || '').toLowerCase() === 'external' || (loc.location_type || '').toLowerCase() === 'externe'
                                ? (loc.client_name || '—')
                                : (loc.employee_name || '—')}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              {(loc.location_type || '').toLowerCase() === 'external' || (loc.location_type || '').toLowerCase() === 'externe' ? 'Client externe' : 'Employé interne'}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Équipement */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0">
                            <Monitor size={14} className="text-slate-500" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-800">{loc.equipment_nom || '—'}</p>
                            <p className="text-[10px] text-slate-400 font-mono">{loc.equipment_modele || '—'}</p>
                          </div>
                        </div>
                      </td>

                      {/* Période */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5 text-xs text-slate-500">
                          <CalendarDays size={12} className="text-slate-400" />
                          <span>{formatDate(loc.start_date)}</span>
                          <ArrowRight size={10} className="text-slate-300" />
                          <span className={overdue ? 'text-rose-600 font-bold' : ''}>
                            {formatDate(loc.end_date)}
                          </span>
                        </div>
                      </td>

                      {/* Délai */}
                      <td className="px-5 py-4">
                        {days === null ? (
                          <span className="text-xs text-slate-400">—</span>
                        ) : overdue ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 border border-rose-100 text-[11px] font-bold text-rose-600">
                            <Clock size={10} />
                            {Math.abs(days)}j de retard
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-100 text-[11px] font-bold text-emerald-600">
                            <Clock size={10} />
                            {days}j restants
                          </span>
                        )}
                      </td>

                      {/* Caution */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5">
                          <Banknote size={13} className="text-indigo-400" />
                          <span className="text-xs font-bold text-slate-700">
                            {parseFloat(loc.caution_montant || '0').toFixed(2)} DT
                          </span>
                        </div>
                      </td>

                      {/* Statuts (Loc + Paie) */}
                      <td className="px-5 py-4">
                        <div className="flex flex-col gap-1.5">
                          <StatusChip status={loc.status} isPaid={loc.is_paid} startDate={loc.start_date} />
                          {((loc.location_type || '').toLowerCase() === 'external' || (loc.location_type || '').toLowerCase() === 'externe') && (
                            <span className={cn(
                              "inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-tighter border",
                              loc.is_paid 
                                ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                                : "bg-rose-50 text-rose-700 border-rose-100"
                            )}>
                              {loc.is_paid ? 'PAIEMENT OK' : 'PAIEMENT EN ATTENTE'}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Action */}
                      <td className="px-5 py-4">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate('/it-manager/returns/validate', {
                              state: { locationData: loc },
                            });
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-bold hover:bg-indigo-100 hover:border-indigo-300 transition-all"
                        >
                          <QrCode size={12} />
                          Valider
                          <ChevronRight size={11} />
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

      {/* ── Footer ────────────────────────────────────────── */}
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

export default LocationsPending;