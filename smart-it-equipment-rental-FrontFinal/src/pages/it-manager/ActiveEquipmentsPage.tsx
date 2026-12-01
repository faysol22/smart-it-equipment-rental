import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Activity, RefreshCw, Search, Package,
  Loader2, AlertCircle, AlertTriangle, Computer,
  User, Calendar, Clock,
} from 'lucide-react';
import { locationAPI } from '@/lib/api';
import type { LocationRequest } from '@/types/location';
import { getAdminDemandes } from '@/services/locationExterneApi';
import { formatDate } from '@/lib/utils';
import { PageHeader, StatCard, EmptyState } from '@/components/ui';

const isOverdue = (dateStr: string) => new Date(dateStr) < new Date();
const daysDiff = (dateStr: string) =>
  Math.floor((new Date().getTime() - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24));

const ActiveEquipmentsPage: React.FC = () => {
  const [internal, setInternal] = useState<LocationRequest[]>([]);
  const [external, setExternal] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [search, setSearch]   = useState('');
  const [typeFilter, setType] = useState<'all' | 'internal' | 'external'>('all');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [intRes, extRes] = await Promise.all([
        locationAPI.getAllRequestsIT(),
        getAdminDemandes('ACTIVE'),
      ]);
      // Only keep actively rented internal items
      const activeStatuses = ['active', 'approved', 'auto_approved', 'pending_return'];
      setInternal((intRes.results ?? []).filter((i: LocationRequest) => activeStatuses.includes(i.status)));
      setExternal(extRes.data.results ?? []);
    } catch {
      setError('Impossible de charger les équipements actifs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const allItems = useMemo(() => {
    const internalMapped = internal.map(i => ({
      id: i.id,
      type: 'internal' as const,
      name: i.equipment?.nom || '—',
      brand: i.equipment?.marque || '',
      user: i.employee_name || i.employee_email,
      email: i.employee_email,
      startDate: i.start_date,
      endDate: i.end_date,
      status: i.status,
      overdue: isOverdue(i.end_date) && i.status === 'active',
    }));

    const externalMapped = external.map(e => ({
      id: e.id,
      type: 'external' as const,
      name: e.noms_equipements || `${e.nb_equipements} équipement(s)`,
      brand: '',
      user: e.client_nom,
      email: e.client_email,
      startDate: e.date_debut,
      endDate: e.date_fin,
      status: 'ACTIVE',
      overdue: new Date(e.date_fin) < new Date(),
    }));

    let combined = [...internalMapped, ...externalMapped];
    if (typeFilter === 'internal') combined = combined.filter(i => i.type === 'internal');
    if (typeFilter === 'external') combined = combined.filter(i => i.type === 'external');
    if (search) {
      const q = search.toLowerCase();
      combined = combined.filter(i =>
        i.name.toLowerCase().includes(q) ||
        i.user.toLowerCase().includes(q) ||
        i.brand.toLowerCase().includes(q)
      );
    }
    return combined;
  }, [internal, external, typeFilter, search]);

  const overdueCount = allItems.filter(i => i.overdue).length;

  const stats = [
    { label: 'Total Actifs', value: allItems.length, icon: <Activity size={20} className="text-emerald-500" />, color: 'bg-emerald-50' },
    { label: 'Locations Internes', value: internal.length, icon: <Computer size={20} className="text-indigo-500" />, color: 'bg-indigo-50' },
    { label: 'Locations Externes', value: external.length, icon: <Package size={20} className="text-violet-500" />, color: 'bg-violet-50' },
    { label: 'En retard', value: overdueCount, icon: <AlertTriangle size={20} className="text-rose-500" />, color: 'bg-rose-50', alert: overdueCount > 0 },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Équipements en Location Active"
        subtitle="Vue consolidée de tous les équipements actuellement loués (internes & externes)"
        breadcrumb={['Inventaire', 'Équipements Actifs']}
        actions={
          <button onClick={loadData} className="p-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 transition-colors">
            <RefreshCw size={15} className="text-slate-500" />
          </button>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {stats.map(s => (
          <StatCard key={s.label} title={s.label} value={s.value} icon={s.icon} iconBg={s.color} />
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-4">
        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Rechercher par équipement, utilisateur..."
              className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-400/30"
            />
          </div>
          <div className="flex gap-2">
            {[
              { k: 'all', l: 'Tous' },
              { k: 'internal', l: 'Internes' },
              { k: 'external', l: 'Externes' },
            ].map(f => (
              <button
                key={f.k}
                onClick={() => setType(f.k as any)}
                className={`px-4 py-2 rounded-xl text-[11px] font-bold transition-all ${
                  typeFilter === f.k
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {f.l}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="py-20 flex flex-col items-center gap-3 text-slate-400">
            <Loader2 size={32} className="animate-spin text-emerald-400" />
            <span className="text-sm font-medium">Chargement des équipements actifs...</span>
          </div>
        ) : error ? (
          <div className="py-16 text-center">
            <AlertCircle size={32} className="text-rose-400 mx-auto mb-2" />
            <p className="text-sm text-rose-500">{error}</p>
          </div>
        ) : allItems.length === 0 ? (
          <EmptyState
            icon={<Activity size={36} />}
            title="Aucun équipement actif"
            description="Aucun équipement n'est actuellement en location."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-50">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50/60 border-b border-slate-100">
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-slate-400 uppercase tracking-wider">#</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-slate-400 uppercase tracking-wider">Équipement</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-slate-400 uppercase tracking-wider">Utilisateur</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-slate-400 uppercase tracking-wider">Type</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-slate-400 uppercase tracking-wider">Période</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-slate-400 uppercase tracking-wider">État</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {allItems.map(item => (
                  <tr
                    key={`${item.type}-${item.id}`}
                    className={`transition-colors ${item.overdue ? 'bg-rose-50/40 hover:bg-rose-50/60' : 'hover:bg-emerald-50/20'}`}
                  >
                    <td className="px-4 py-4 font-mono text-xs text-slate-400">#{item.id}</td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
                          <Computer size={14} className="text-emerald-500" />
                        </div>
                        <div>
                          <p className="font-bold text-slate-800 text-xs">{item.name}</p>
                          {item.brand && <p className="text-[10px] text-slate-400">{item.brand}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold text-[10px]">
                          {item.user?.[0]?.toUpperCase() || '?'}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-700 text-xs">{item.user}</p>
                          <p className="text-[10px] text-slate-400">{item.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        item.type === 'internal'
                          ? 'bg-indigo-50 text-indigo-600 border-indigo-200'
                          : 'bg-violet-50 text-violet-600 border-violet-200'
                      }`}>
                        {item.type === 'internal' ? '🏢 Interne' : '🌐 Externe'}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1.5">
                        <Calendar size={11} className="text-slate-400" />
                        <p className="text-xs text-slate-600 font-medium">
                          {formatDate(item.startDate)} → {formatDate(item.endDate)}
                        </p>
                      </div>
                      {item.overdue && (
                        <p className="text-[10px] font-bold text-rose-500 mt-1 flex items-center gap-1">
                          <Clock size={10} />
                          En retard de {daysDiff(item.endDate)}j
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      {item.overdue ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200 animate-pulse">
                          <AlertTriangle size={10} />
                          En retard
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200">
                          <Activity size={10} />
                          En cours
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default ActiveEquipmentsPage;
