import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  LayoutGrid, Users, RefreshCw, Search, Filter,
  Clock, CheckCircle, Package, Calendar, User,
  Loader2, AlertCircle, Eye, Activity, Archive,
  AlertTriangle, List, CalendarDays, ChevronRight, X, FileText, Hash, Shield, Building2
} from 'lucide-react';
import { locationAPI } from '@/lib/api';
import type { LocationRequest } from '@/types/location';
import { formatDate, cn } from '@/lib/utils';
import { PageHeader, StatusBadge, EmptyState, StatCard } from '@/components/ui';

// Status configs for internal rentals
const INT_STATUS: Record<string, { label: string; color: string }> = {
  pending:       { label: 'En attente',     color: 'bg-amber-50 text-amber-700 border border-amber-200' },
  approved:      { label: 'Approuvée',      color: 'bg-indigo-50 text-indigo-700 border border-indigo-200' },
  auto_approved: { label: 'Auto-approuvée', color: 'bg-indigo-50 text-indigo-600 border border-indigo-200' },
  active:        { label: 'Active',         color: 'bg-emerald-50 text-emerald-700 border border-emerald-200' },
  completed:     { label: 'Terminée',       color: 'bg-slate-50 text-slate-600 border border-slate-200' },
  rejected:      { label: 'Refusée',        color: 'bg-rose-50 text-rose-700 border border-rose-200' },
  cancelled:     { label: 'Annulée',        color: 'bg-slate-50 text-slate-400 border border-slate-200' },
  returned:      { label: 'Retournée',      color: 'bg-teal-50 text-teal-700 border border-teal-200' },
  pending_return:{ label: 'Retour en attente', color: 'bg-violet-50 text-violet-700 border border-violet-200' },
  terminated:    { label: 'Terminée',       color: 'bg-slate-50 text-slate-600 border border-slate-200' },
};

const isOverdue = (dateStr: string) => new Date(dateStr) < new Date();
const daysDiff = (dateStr: string) =>
  Math.floor((new Date().getTime() - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24));

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });

// ── Internal Location Details Modal ──────────────────────────────────────────
const InternalLocationDetailsModal: React.FC<{
  location: LocationRequest;
  onClose: () => void;
}> = ({ location, onClose }) => {
  const eq = location.equipment as any;

  const today = new Date();
  const dateDebut = new Date(location.start_date);
  const dateFin = new Date(location.end_date);
  const daysLeft = Math.ceil((dateFin.getTime() - today.getTime()) / 86400000);
  const isPending = dateDebut > today;
  const isLate = daysLeft < 0 && !isPending && !['completed', 'returned', 'terminated'].includes(location.status);

  const STATUT_LABEL: Record<string, string> = {
    pending: 'En attente', approved: 'Approuvée', auto_approved: 'Auto-approuvée',
    active: 'Active', completed: 'Terminée', rejected: 'Refusée',
    cancelled: 'Annulée', returned: 'Retournée', pending_return: 'Retour en attente',
    terminated: 'Terminée'
  };

  const Row = ({ icon, label, value, valueClass = '' }: { icon: React.ReactNode; label: string; value: React.ReactNode; valueClass?: string }) => (
    <div className="flex items-start justify-between gap-3 py-2.5 border-b border-slate-50 last:border-0">
      <div className="flex items-center gap-2 text-[11px] text-slate-400 min-w-[130px]">{icon}{label}</div>
      <div className={`text-[12px] font-semibold text-right ${valueClass || 'text-slate-800'}`}>{value}</div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[560px] max-h-[92vh] overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="px-6 py-4 flex items-center justify-between" style={{ background: 'linear-gradient(135deg,#3b82f6,#6366f1)' }}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.2)' }}>
              <Building2 size={16} className="text-white" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Location Interne #{location.id}</p>
              <p className="text-[11px]" style={{ color: 'rgba(255,255,255,0.75)' }}>
                {STATUT_LABEL[location.status] ?? location.status}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center border-none cursor-pointer text-white" style={{ background: 'rgba(255,255,255,0.2)' }}>
            <X size={14} />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-5 space-y-5">
          <div className={`rounded-xl px-4 py-3 flex items-center justify-between text-xs font-bold ${
            isLate ? 'bg-rose-50 text-rose-700 border border-rose-200'
            : isPending ? 'bg-amber-50 text-amber-700 border border-amber-200'
            : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
          }`}>
            <span className="flex items-center gap-1.5">
              <Calendar size={13} />
              {fmtDate(location.start_date)} → {fmtDate(location.end_date)}
              <span className="ml-1 opacity-60">({location.duration_days} j)</span>
            </span>
            <span>
              {isLate ? `⚠ ${Math.abs(daysLeft)} j de retard` : isPending ? `⏳ Démarre dans ${Math.ceil((dateDebut.getTime()-today.getTime())/86400000)} j` : `✅ ${daysLeft} j restants`}
            </span>
          </div>

          <section>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5"><User size={11}/>Employé</p>
            <div className="bg-slate-50 rounded-xl px-4 divide-y divide-slate-100">
              <Row icon={<User size={11}/>} label="Nom" value={location.employee_name || 'Inconnu'} />
              <Row icon={<AlertCircle size={11}/>} label="Email" value={location.employee_email} valueClass="text-indigo-700" />
            </div>
          </section>

          <section>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5"><Package size={11}/>Équipement</p>
            <div className="bg-slate-50 rounded-xl p-3 flex items-center gap-3">
              {eq?.photos?.[0] ? (
                <img src={eq.photos[0]} alt={eq.nom} className="w-14 h-14 rounded-lg object-cover border border-slate-200 flex-shrink-0" />
              ) : (
                <div className="w-14 h-14 rounded-lg bg-slate-200 flex items-center justify-center flex-shrink-0">
                  <Package size={20} className="text-slate-400" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-bold text-slate-800 truncate">{eq?.nom || '—'}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{eq?.marque} · {eq?.modele}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] text-slate-400">ID #{eq?.id}</span>
                </div>
              </div>
            </div>
          </section>

          {location.justification && (
            <section>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5"><FileText size={11}/>Justification</p>
              <div className="bg-slate-50 rounded-xl px-4 py-3 text-sm text-slate-700 italic">
                "{location.justification}"
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

const InternalLocationsPage: React.FC = () => {
  const [internal, setInternal]     = useState<LocationRequest[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [search, setSearch]         = useState('');
  const [statusFilter, setStatus]   = useState('');
  const [viewMode, setViewMode]     = useState<'list' | 'calendar'>('list');
  const [detailLocation, setDetailLocation] = useState<LocationRequest | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await locationAPI.getAllRequestsIT();
      setInternal(r.results ?? []);
    } catch {
      setError('Impossible de charger les locations internes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const filtered = useMemo(() => {
    let q = internal;
    if (statusFilter) q = q.filter(i => i.status === statusFilter);
    if (search) q = q.filter(i =>
      (i.employee_name || '').toLowerCase().includes(search.toLowerCase()) ||
      i.employee_email.toLowerCase().includes(search.toLowerCase()) ||
      String(i.id).includes(search)
    );
    return q;
  }, [internal, statusFilter, search]);

  const stats = [
    { label: 'Total Employés', value: internal.length, icon: <Users size={20} className="text-indigo-500" />, color: 'bg-indigo-50' },
    { label: 'Locations Actives', value: internal.filter(i => i.status === 'active').length, icon: <Activity size={20} className="text-emerald-500" />, color: 'bg-emerald-50' },
    { label: 'À démarrer', value: internal.filter(i => (i.status === 'active' || i.status === 'approved') && new Date(i.start_date) > new Date()).length, icon: <Clock size={20} className="text-amber-500" />, color: 'bg-amber-50' },
    { label: 'En retard', value: internal.filter(i => i.status === 'active' && isOverdue(i.end_date)).length, icon: <AlertTriangle size={20} className="text-rose-500" />, color: 'bg-rose-50', alert: internal.filter(i => i.status === 'active' && isOverdue(i.end_date)).length > 0 },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Parc Employés & Locations Internes"
        subtitle="Suivi du matériel informatique attribué au personnel de l'entreprise"
        breadcrumb={['Gestion Interne', 'Suivi du Parc']}
        actions={
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              <button onClick={() => setViewMode('list')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === 'list' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                <List size={13} className="inline mr-1.5" /> Liste
              </button>
              <button onClick={() => setViewMode('calendar')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === 'calendar' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                <CalendarDays size={13} className="inline mr-1.5" /> Calendrier
              </button>
            </div>
            <button onClick={loadData} className="p-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 transition-colors">
              <RefreshCw size={15} className="text-slate-500" />
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(s => (
          <StatCard key={s.label} title={s.label} value={s.value} icon={s.icon} iconBg={s.color} />
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher par employé ou #ID..." className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/30" />
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { k: '', l: 'Tous' }, 
              { k: 'pending', l: 'En attente' }, 
              { k: 'active', l: 'Actives' },
              { k: 'pending_return', l: 'Retours en attente' },
              { k: 'completed', l: 'Terminées' }, 
              { k: 'rejected', l: 'Refusées' },
            ].map(f => (
              <button key={f.k} onClick={() => setStatus(f.k)} className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${statusFilter === f.k ? 'bg-indigo-600 text-white shadow-md' : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'}`}>
                {f.l}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-20 flex flex-col items-center gap-3 text-slate-400">
            <Loader2 size={32} className="animate-spin text-indigo-400" />
            <span className="text-sm font-medium">Chargement des données...</span>
          </div>
        ) : error ? (
          <div className="py-16 text-center">
            <AlertCircle size={32} className="text-rose-400 mx-auto mb-2" />
            <p className="text-sm text-rose-500">{error}</p>
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={<Archive size={36} />} title="Aucune location trouvée" description="Ajustez vos filtres ou effectuez une nouvelle recherche." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filtered.map(item => {
              const overdue = item.status === 'active' && isOverdue(item.end_date);
              const isPendingStart = (item.status === 'active' || item.status === 'approved') && new Date(item.start_date) > new Date();
              
              const today = new Date();
              const dateDebut = new Date(item.start_date);
              const dateFin = new Date(item.end_date);
              const daysLeft = Math.ceil((dateFin.getTime() - today.getTime()) / 86400000);
              
              const isLate = daysLeft < 0 && !isPendingStart && !['completed', 'returned', 'terminated'].includes(item.status);
              const totalDays = Math.max(1, Math.ceil((dateFin.getTime() - dateDebut.getTime()) / 86400000));
              const elapsedDays = Math.max(0, Math.ceil((today.getTime() - dateDebut.getTime()) / 86400000));
              
              let progress = isPendingStart ? 0 : Math.min(100, Math.max(0, (elapsedDays / totalDays) * 100));
              if (isLate) progress = 100;

              return (
                <div key={item.id} className="relative bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-indigo-200 transition-all overflow-hidden flex flex-col group">
                  <div className={`absolute top-0 left-0 w-full h-1 ${
                    isLate ? 'bg-rose-500' : isPendingStart ? 'bg-amber-400' : 'bg-indigo-500'
                  }`} />
                  
                  <div className="p-4 flex-1 flex flex-col">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <div className="flex items-center gap-1.5 mb-1">
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">#{item.id}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                            isLate ? 'bg-rose-100 text-rose-700' :
                            isPendingStart ? 'bg-amber-100 text-amber-700' :
                            'bg-slate-100 text-slate-600'
                          }`}>
                            {INT_STATUS[item.status]?.label || item.status}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-800 line-clamp-1">{item.employee_name || 'Inconnu'}</h3>
                      </div>
                      <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500 border border-slate-200 flex-shrink-0">
                        {(item.employee_name?.[0] || 'U').toUpperCase()}
                      </div>
                    </div>

                    <div className="bg-slate-50 rounded-xl p-2.5 mb-4 flex items-center gap-2.5 border border-slate-100/50">
                      <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center flex-shrink-0">
                        <Package size={14} className="text-slate-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-slate-700 truncate">{item.equipment?.nom}</p>
                        <p className="text-[10px] text-slate-400 truncate">{item.equipment?.marque}</p>
                      </div>
                    </div>

                    <div className="mt-auto space-y-3">
                      <div className="flex items-center justify-between text-[11px] font-semibold">
                        <span className="text-slate-500 flex items-center gap-1.5">
                          <Calendar size={12} /> {fmtDate(item.start_date)}
                        </span>
                        <span className="text-slate-500 text-right">
                          {fmtDate(item.end_date)}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div 
                            className={`h-full rounded-full transition-all duration-500 ${
                              isLate ? 'bg-rose-500' :
                              isPendingStart ? 'bg-amber-400' :
                              'bg-indigo-500'
                            }`}
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        <div className="flex justify-between items-center text-[10px] font-bold">
                          {isLate ? (
                            <span className="text-rose-600 flex items-center gap-1"><AlertTriangle size={10} /> {Math.abs(daysLeft)} jours de retard</span>
                          ) : isPendingStart ? (
                            <span className="text-amber-600 flex items-center gap-1"><Clock size={10} /> Démarre dans {Math.ceil((dateDebut.getTime()-today.getTime())/86400000)}j</span>
                          ) : (
                            <span className="text-slate-400">{daysLeft} jours restants</span>
                          )}
                          <span className={isLate ? 'text-rose-600' : 'text-slate-400'}>{Math.round(progress)}%</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center gap-2 border-t border-slate-50 p-3 bg-slate-50/50">
                    <button
                      onClick={() => setDetailLocation(item)}
                      className="flex-1 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-lg text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Eye size={12} /> Détails
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {detailLocation && (
        <InternalLocationDetailsModal
          location={detailLocation}
          onClose={() => setDetailLocation(null)}
        />
      )}
    </div>
  );
};

export default InternalLocationsPage;
