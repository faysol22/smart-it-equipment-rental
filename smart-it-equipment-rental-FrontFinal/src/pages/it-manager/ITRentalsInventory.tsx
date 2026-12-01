import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, RefreshCw,  Monitor,
  Filter, Loader2, AlertCircle, ChevronRight,
 CalendarDays, ArrowRight,

 Eye,

} from 'lucide-react';
import { PageHeader, SectionCard } from '@/components/ui';
import { locationAPI} from '@/lib/api';
import { cn } from '@/lib/utils';
import { LocationRequest } from '@/types/location';

const STATUS_FILTERS = [
  { value: '',             label: 'Tous les statuts' },
  { value: 'active',       label: 'En cours (Actives)' },
  { value: 'approved',     label: 'Approuvées' },
  { value: 'auto_approved',label: 'Auto-approuvées' },
  { value: 'pending_return',label: 'Retour Confirmé' },
  { value: 'returned',      label: 'Retournée (En cours validation)' },
  { value: 'terminated',    label: 'Terminée' },
  { value: 'rejected',      label: 'Refusée' },
  { value: 'cancelled',     label: 'Annulée' },
];

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; dot: string }> = {
  active:         { label: 'Active',        color: 'text-sky-700',     bg: 'bg-sky-50 border-sky-100',          dot: 'bg-sky-500'     },
  approved:       { label: 'Approuvée',     color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-100',  dot: 'bg-emerald-500' },
  auto_approved:  { label: 'Auto-approuvé', color: 'text-violet-700',  bg: 'bg-violet-50 border-violet-100',    dot: 'bg-violet-500'  },
  pending_return: { label: 'Retour Confirmé', color: 'text-amber-700', bg: 'bg-amber-50 border-amber-100',    dot: 'bg-amber-500'   },
  returned:       { label: 'Retournée',     color: 'text-orange-700',  bg: 'bg-orange-50 border-orange-100',    dot: 'bg-orange-500'  },
  terminated:     { label: 'Terminée',      color: 'text-slate-600',   bg: 'bg-slate-50 border-slate-100',      dot: 'bg-slate-400'   },
  rejected:       { label: 'Refusée',       color: 'text-rose-600',    bg: 'bg-rose-50 border-rose-100',      dot: 'bg-rose-500'    },
  cancelled:      { label: 'Annulée',       color: 'text-slate-400',   bg: 'bg-slate-50 border-slate-100',      dot: 'bg-slate-300'   },
};

const StatusChip: React.FC<{ status: string }> = ({ status }) => {
  const cfg = STATUS_CONFIG[status] ?? {
    label: status, color: 'text-slate-600', bg: 'bg-slate-50 border-slate-100', dot: 'bg-slate-400',
  };
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-bold uppercase tracking-wide', cfg.bg, cfg.color)}>
      <span className={cn('w-1.5 h-1.5 rounded-full flex-shrink-0', cfg.dot)} />
      {cfg.label}
    </span>
  );
};

const formatDate = (d: string) => {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
};

const ITRentalsInventory: React.FC = () => {
  const navigate = useNavigate();
  const [requests, setRequests] = useState<LocationRequest[]>([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [search, setSearch]     = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const fetchList = async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setError('');
    try {
      const data = await locationAPI.getAllRequestsIT(statusFilter || undefined);
      setRequests(data.results);
    } catch (err: any) {
      setError(err.message || 'Impossible de charger l\'inventaire.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchList(); }, [statusFilter]);

  const filtered = requests.filter((r) => {
    const q = search.toLowerCase();
    return (
      !q ||
      (r.employee_name    || '').toLowerCase().includes(q) ||
      (r.equipment.nom    || '').toLowerCase().includes(q) ||
      (r.equipment.modele || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title="Inventaire Global des Locations"
        subtitle="Suivi de tout le parc matériel loué"
        breadcrumb={['IT Management', 'Locations', 'Inventaire']}
      />

      {/* ── Search + FilterBar ──────────────────────────────── */}
      <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
        <div className="relative flex-1 w-full lg:max-w-sm">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher employé, équipement..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm transition-all"
          />
        </div>

        <div className="flex flex-wrap gap-2 items-center">
          <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl border border-slate-200">
            <Filter size={14} className="text-slate-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-transparent text-xs font-bold text-slate-700 focus:outline-none cursor-pointer"
            >
              {STATUS_FILTERS.map(f => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </select>
          </div>

          <button
            onClick={() => fetchList(true)}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-500 hover:border-indigo-300 hover:text-indigo-600 transition-all bg-white shadow-sm disabled:opacity-50"
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            Actualiser
          </button>
        </div>
      </div>

      {/* ── Table ─────────────────────────────────────────── */}
      <SectionCard
        title={`${filtered.length} location${filtered.length > 1 ? 's' : ''} trouvée${filtered.length > 1 ? 's' : ''}`}
        subtitle="État actuel des locations internes"
      >
        {loading && (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <Loader2 size={24} className="text-indigo-600 animate-spin" />
            <p className="text-sm text-slate-400">Chargement de l'inventaire...</p>
          </div>
        )}

        {!loading && error && (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
            <AlertCircle size={22} className="text-rose-500" />
            <p className="text-sm text-slate-600 font-medium max-w-xs">{error}</p>
            <button onClick={() => fetchList()} className="text-xs text-indigo-600 hover:underline font-bold mt-2">
              Réessayer
            </button>
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <div className="w-14 h-14 rounded-3xl bg-slate-50 flex items-center justify-center text-2xl">🔍</div>
            <p className="text-base font-bold text-slate-700">Aucun résultat</p>
            <p className="text-sm text-slate-400">Essayez de modifier vos filtres ou votre recherche.</p>
          </div>
        )}

        {!loading && !error && filtered.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 font-semibold">
                  {['Id', 'Employé', 'Équipement', 'Période', 'Statut', ''].map((h) => (
                    <th key={h} className="text-left text-[10px] font-black text-slate-400 uppercase tracking-widest px-5 py-4">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filtered.map((loc) => (
                  <tr key={loc.id} className="hover:bg-indigo-50/30 transition-colors group">
                    <td className="px-5 py-4">
                      <span className="text-xs font-mono text-slate-400">#{loc.id}</span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 text-[10px] font-black">
                          {(loc.employee_name || '??')
                            .split(/\s+/).filter(Boolean).slice(0, 2).map((w: string) => w[0]).join('').toUpperCase() || '??'}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-800">{loc.employee_name || '—'}</p>
                          <p className="text-[10px] text-slate-400">{loc.employee_email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2.5">
                        <Monitor size={14} className="text-slate-400" />
                        <div>
                          <p className="text-xs font-bold text-slate-800">{loc.equipment.nom}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{loc.equipment.modele}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1.5 text-xs text-slate-600">
                        <CalendarDays size={12} className="text-slate-400" />
                        <span>{formatDate(loc.start_date)}</span>
                        <ArrowRight size={10} className="text-slate-300" />
                        <span>{formatDate(loc.end_date)}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <StatusChip status={loc.status} />
                    </td>

                    

                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  );
};

export default ITRentalsInventory;
