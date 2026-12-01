// src/pages/it-manager/RetoursExternesList.tsx
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RotateCcw, CheckCircle2, QrCode, Eye,
  Search, RefreshCw, Monitor,
  Loader2, AlertCircle, ChevronRight,
  User, Building2,
  Clock
} from 'lucide-react';
import { PageHeader, SectionCard, Button } from '@/components/ui';
import { getRetoursList } from '@/services/retourApi';
import type { RetourDetail } from '@/types/retour.types';
import { cn } from '@/lib/utils';

// ── Status & Etat Config ──────────────────────────────────────────
const ETAT_CONFIG: Record<string, { label: string; color: string }> = {
  bon:     { label: 'Bon état',     color: 'text-emerald-700 bg-emerald-50 border-emerald-100' },
  reparer: { label: 'À réparer',    color: 'text-amber-700 bg-amber-50 border-amber-100'       },
  hs:      { label: 'Hors service', color: 'text-red-700 bg-red-50 border-red-100'             },
};

const EtatChip: React.FC<{ etat: string }> = ({ etat }) => {
  const cfg = ETAT_CONFIG[etat] ?? { label: etat, color: 'text-slate-600 bg-slate-50 border-slate-100' };
  return (
    <span className={cn('inline-flex items-center px-2.5 py-1 rounded-lg border text-[11px] font-bold uppercase tracking-wide', cfg.color)}>
      {cfg.label}
    </span>
  );
};

const formatDate = (d: string) => {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
};

// ─────────────────────────────────────────────────────────────
const RetoursExternesList: React.FC = () => {
  const navigate = useNavigate();

  const [retours, setRetours]       = useState<RetourDetail[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [search, setSearch]         = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const fetchList = async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setError('');
    try {
      // On demande spécifiquement les retours EXTERNES
      const data = await getRetoursList('externe');
      setRetours(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Impossible de charger l\'historique des retours externes.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchList(); }, []);

  const filtered = retours.filter(r => {
    const info = r.location_info;
    const eqNom = info?.equipment_nom || '';
    const cliNom = info?.employee_name || '';
    const searchLower = search.toLowerCase();
    
    return eqNom.toLowerCase().includes(searchLower) || 
           cliNom.toLowerCase().includes(searchLower);
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title="Historique Retours Externes"
        subtitle="Suivi des matériels récupérés auprès des clients"
        breadcrumb={['IT Management', 'Historique', 'Externes']}
        actions={
          <Button
            variant="secondary"
            icon={<RotateCcw size={15} />}
            onClick={() => fetchList(true)}
            disabled={refreshing}
          >
            Actualiser
          </Button>
        }
      />

      {/* ── Search ── */}
      <div className="relative max-w-md">
        <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher par client ou équipement..."
          className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
        />
      </div>

      <SectionCard title={`${filtered.length} retour${filtered.length > 1 ? 's' : ''} enregistré${filtered.length > 1 ? 's' : ''}`}>
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="text-indigo-600 animate-spin" size={24} />
            <p className="text-sm text-slate-400">Chargement de l'historique...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <AlertCircle size={22} className="text-rose-500" />
            <p className="text-sm text-slate-600">{error}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="w-16 h-16 rounded-3xl bg-slate-50 flex items-center justify-center text-3xl">🏜️</div>
            <p className="text-base font-bold text-slate-700">Aucun retour externe trouvé</p>
            <p className="text-sm text-slate-400">Les retours validés apparaîtront ici.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-50 bg-slate-50/50">
                  <th className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">#</th>
                  <th className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Date</th>
                  <th className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Client</th>
                  <th className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Équipement</th>
                  <th className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">État</th>
                  <th className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Validé par</th>
                  <th className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filtered.map((retour) => {
                  const info = retour.location_info;
                  return (
                  <tr key={retour.id} className="hover:bg-slate-50/50 transition-colors group">
                    <td className="px-5 py-4">
                      <span className="text-xs font-mono text-slate-400">#{retour.id}</span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2 text-slate-600">
                        <Clock size={13} className="text-slate-400" />
                        <span className="text-xs font-bold">{formatDate(retour.date_retour)}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                          <Building2 size={14} />
                        </div>
                        <span className="text-xs font-bold text-slate-700">{info?.employee_name || 'Inconnu'}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div>
                        <p className="text-xs font-bold text-slate-800">{info?.equipment_nom || '—'}</p>
                        <p className="text-[10px] text-slate-400 font-mono">{info?.equipment_modele || '—'}</p>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <EtatChip etat={retour.etat} />
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                         <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500">
                           {retour.valide_par_name?.charAt(0) || 'A'}
                         </div>
                         <span className="text-xs text-slate-600">{retour.valide_par_name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-center">
                      <button
                        onClick={() => navigate(`/it-manager/returns/${retour.id}`)}
                        className="p-2 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-all"
                      >
                        <Eye size={16} />
                      </button>
                    </td>
                  </tr>
                );})}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  );
};

export default RetoursExternesList;
