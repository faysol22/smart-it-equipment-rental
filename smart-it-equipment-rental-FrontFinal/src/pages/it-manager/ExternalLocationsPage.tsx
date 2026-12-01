import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Building2, RefreshCw, Search, Filter, FileText,
  CreditCard, CheckCircle, Package, Calendar,
  Loader2, AlertCircle, Eye, Activity, Archive,
  AlertTriangle, List, Download, Wallet, User, Trash2
} from 'lucide-react';
import { getAdminDemandes, annulerDemande, type AdminLocationExterneItem } from '@/services/locationExterneApi';
import api from '@/lib/api';
import { formatDate, formatPrice } from '@/lib/utils';
import { PageHeader, StatCard, StatusBadge, EmptyState } from '@/components/ui';

const EXT_STATUS: Record<string, { label: string; color: string }> = {
  EN_ATTENTE_VALIDATION: { label: 'À valider',    color: 'bg-amber-100 text-amber-700 border-amber-200' },
  VALIDEE:               { label: 'Validée',     color: 'bg-indigo-100 text-indigo-700 border-indigo-200' },
  ACTIVE:                { label: 'En cours',    color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  EN_ATTENTE_PAIEMENT:   { label: 'À payer',     color: 'bg-cyan-100 text-cyan-700 border-cyan-200' },
  PAYEE:                 { label: 'Payée',       color: 'bg-blue-100 text-blue-700 border-blue-200' },
  TERMINEE:              { label: 'Terminée',    color: 'bg-slate-100 text-slate-600 border-slate-200' },
  REFUSEE:               { label: 'Refusée',     color: 'bg-rose-100 text-rose-700 border-rose-200' },
  ANNULEE:               { label: 'Annulée',     color: 'bg-slate-100 text-slate-400 border-slate-200' },
};

const ExternalLocationsPage: React.FC = () => {
  const [external, setExternal]     = useState<AdminLocationExterneItem[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [search, setSearch]         = useState('');
  const [statusFilter, setStatus]   = useState('');
  
  // Detail selection
  const [selectedItem, setSelectedItem] = useState<AdminLocationExterneItem | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await getAdminDemandes();
      setExternal(r.data.results ?? []);
    } catch {
      setError('Impossible de charger les locations externes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleDelete = async (id: number) => {
    if (!window.confirm('Voulez-vous vraiment supprimer/annuler ce contrat ?')) return;
    
    try {
      await annulerDemande(id);
      setSelectedItem(null);
      loadData();
      alert('Contrat annulé avec succès.');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Erreur lors de la suppression.');
    }
  };

  const filtered = useMemo(() => {
    let q = external;
    if (statusFilter) q = q.filter(i => i.statut === statusFilter);
    if (search) q = q.filter(i =>
      i.client_nom.toLowerCase().includes(search.toLowerCase()) ||
      i.client_email?.toLowerCase().includes(search.toLowerCase()) ||
      String(i.id).includes(search)
    );
    return q;
  }, [external, statusFilter, search]);

  const stats = [
    { label: 'Contrats Clients', value: external.length, icon: <Building2 size={20} className="text-violet-500" />, color: 'bg-violet-50' },
    { label: 'Total TTC', value: formatPrice(external.reduce((acc, curr) => acc + parseFloat(curr.montant_ttc), 0)), icon: <Wallet size={20} className="text-emerald-500" />, color: 'bg-emerald-50' },
    { label: 'En retard', value: external.filter(i => i.statut === 'ACTIVE' && new Date(i.date_fin) < new Date()).length, icon: <AlertTriangle size={20} className="text-rose-500" />, color: 'bg-rose-50', alert: external.filter(i => i.statut === 'ACTIVE' && new Date(i.date_fin) < new Date()).length > 0 },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gestion des Contrats Externes"
        subtitle="Suivi des locations avec les entreprises tiers et facturation associée"
        breadcrumb={['Gestion Externe', 'Contrats Clients']}
        actions={
          <button onClick={loadData} className="p-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 transition-colors">
            <RefreshCw size={15} className="text-slate-500" />
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {stats.map(s => (
          <StatCard key={s.label} title={s.label} value={s.value} icon={s.icon} iconBg={s.color} />
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher par client, email ou #ID..." className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-violet-400/30" />
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { k: '', l: 'Tous' }, { k: 'ACTIVE', l: 'En cours' }, { k: 'EN_ATTENTE_PAIEMENT', l: 'À payer' },
              { k: 'PAYEE', l: 'Payées' }, { k: 'TERMINEE', l: 'Terminées' }, { k: 'ANNULEE', l: 'Annulées' },
            ].map(f => (
              <button key={f.k} onClick={() => setStatus(f.k)} className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${statusFilter === f.k ? 'bg-violet-600 text-white shadow-md' : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'}`}>
                {f.l}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-20 flex flex-col items-center gap-3 text-slate-400">
            <Loader2 size={32} className="animate-spin text-violet-400" />
            <span className="text-sm font-medium">Chargement des contrats...</span>
          </div>
        ) : error ? (
          <div className="py-16 text-center">
            <AlertCircle size={32} className="text-rose-400 mx-auto mb-2" />
            <p className="text-sm text-rose-500">{error}</p>
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={<FileText size={36} />} title="Aucun contrat trouvé" description="Ajustez vos filtres ou effectuez une nouvelle recherche." />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-50">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-100">
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-slate-400 uppercase tracking-wider">Contrat</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-slate-400 uppercase tracking-wider">Client</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-slate-400 uppercase tracking-wider">Période</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-slate-400 uppercase tracking-wider">Montant TTC</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-slate-400 uppercase tracking-wider">Statut</th>
                  <th className="px-4 py-3 text-right text-[11px] font-bold text-slate-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filtered.map(item => {
                  const cfg = EXT_STATUS[item.statut] ?? { label: item.statut, color: 'bg-slate-100 text-slate-600' };
                  const overdue = item.statut === 'ACTIVE' && new Date(item.date_fin) < new Date();
                  return (
                    <tr key={item.id} className={`hover:bg-violet-50/20 transition-colors ${overdue ? 'bg-rose-50/30' : ''}`}>
                      <td className="px-4 py-4 font-mono text-xs text-slate-400">#{item.id}</td>
                      <td className="px-4 py-4">
                        <div>
                          <p className="font-bold text-slate-800 text-xs">{item.client_nom}</p>
                          <p className="text-[10px] text-slate-400">{item.client_email}</p>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <p className="text-xs text-slate-600 font-medium">{formatDate(item.date_debut)} → {formatDate(item.date_fin)}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">{item.nb_equipements} équipements · {item.duree_jours}j</p>
                      </td>
                      <td className="px-4 py-4">
                        <p className="text-sm font-black text-violet-700">{formatPrice(item.montant_ttc)}</p>
                        <p className="text-[10px] text-slate-400">Caution: {formatPrice(item.montant_caution)}</p>
                      </td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${cfg.color}`}>
                          {cfg.label}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right flex items-center justify-end gap-1">
                        <button 
                          onClick={() => setSelectedItem(item)}
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-violet-600 transition-colors"
                          title="Voir détails"
                        >
                          <Eye size={14} />
                        </button>
                        {['EN_ATTENTE_VALIDATION', 'VALIDEE', 'EN_ATTENTE_PAIEMENT'].includes(item.statut) && (
                          <button 
                            onClick={() => handleDelete(item.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                            title="Supprimer / Annuler"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Side Panel */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-start justify-end bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200" onClick={() => setSelectedItem(null)}>
          <div 
            className="h-full w-full max-w-md bg-white shadow-2xl overflow-y-auto animate-in slide-in-from-right duration-300"
            onClick={e => e.stopPropagation()}
          >
            {/* Panel Header */}
            <div className="sticky top-0 bg-white/80 backdrop-blur-md border-b border-slate-100 px-6 py-5 flex items-center justify-between z-10">
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Détails du Contrat</p>
                <h3 className="text-xl font-black text-slate-900 mt-1">#{selectedItem.id}</h3>
              </div>
              <button 
                onClick={() => setSelectedItem(null)}
                className="w-10 h-10 rounded-2xl bg-slate-50 text-slate-400 hover:bg-slate-100 hover:text-slate-600 flex items-center justify-center transition-all"
              >
                <Activity size={18} />
              </button>
            </div>

            <div className="p-6 space-y-8">
              {/* Status Header */}
              <div className="flex items-center gap-3">
                <span className={`px-4 py-1.5 rounded-2xl text-xs font-black border ${EXT_STATUS[selectedItem.statut]?.color}`}>
                  {EXT_STATUS[selectedItem.statut]?.label}
                </span>
                {new Date(selectedItem.date_fin) < new Date() && selectedItem.statut === 'ACTIVE' && (
                  <span className="px-4 py-1.5 rounded-2xl bg-rose-50 text-rose-600 text-xs font-black border border-rose-100 animate-pulse">
                    En retard
                  </span>
                )}
              </div>

              {/* Client Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-slate-400 uppercase tracking-widest text-[10px] font-black">
                  <User size={12} />
                  <span>Informations Client</span>
                </div>
                <div className="bg-slate-50 rounded-3xl p-5 border border-slate-100">
                  <p className="text-base font-black text-slate-800">{selectedItem.client_nom}</p>
                  <p className="text-sm text-slate-500 font-medium mt-1">{selectedItem.client_email}</p>
                </div>
              </div>

              {/* Period Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-slate-400 uppercase tracking-widest text-[10px] font-black">
                  <Calendar size={12} />
                  <span>Période de Location</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-indigo-50/50 p-4 rounded-3xl border border-indigo-100/50">
                    <p className="text-[10px] font-bold text-indigo-400 uppercase">Début</p>
                    <p className="text-sm font-black text-indigo-700 mt-1">{formatDate(selectedItem.date_debut)}</p>
                  </div>
                  <div className="bg-violet-50/50 p-4 rounded-3xl border border-violet-100/50">
                    <p className="text-[10px] font-bold text-violet-400 uppercase">Fin</p>
                    <p className="text-sm font-black text-violet-700 mt-1">{formatDate(selectedItem.date_fin)}</p>
                  </div>
                </div>
                <p className="text-center text-xs text-slate-400 font-medium">Durée totale : {selectedItem.duree_jours} jours</p>
              </div>

              {/* Financial Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-slate-400 uppercase tracking-widest text-[10px] font-black">
                  <CreditCard size={12} />
                  <span>Récapitulatif Financier</span>
                </div>
                <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-3xl p-6 text-white shadow-xl shadow-slate-200">
                  <div className="flex justify-between items-center mb-6">
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Total TTC</p>
                    <p className="text-2xl font-black text-emerald-400">{formatPrice(selectedItem.montant_ttc)}</p>
                  </div>
                  <div className="h-px bg-slate-700 mb-6" />
                  <div className="flex justify-between items-center">
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Caution retenue</p>
                    <p className="text-base font-black text-white">{formatPrice(selectedItem.montant_caution)}</p>
                  </div>
                </div>
              </div>

              {/* Equipment Summary */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-slate-400 uppercase tracking-widest text-[10px] font-black">
                  <Package size={12} />
                  <span>Inventaire</span>
                </div>
                <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-2xl">
                  <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700 font-black text-sm">
                    {selectedItem.nb_equipements}
                  </div>
                  <p className="text-xs font-bold text-slate-600">Équipements loués pour ce contrat</p>
                </div>
              </div>

              {/* Additional Details */}
              <div className="pt-6 border-t border-slate-100 flex items-center justify-between">
                <p className="text-[10px] text-slate-400">Créé le {formatDate(selectedItem.created_at)}</p>
                {selectedItem.contrat_signe && (
                  <div className="flex items-center gap-1.5 text-emerald-600 font-bold text-[10px] uppercase">
                    <CheckCircle size={12} />
                    <span>Contrat Signé</span>
                  </div>
                )}
              </div>
              {/* Actions Footer */}
              {['EN_ATTENTE_VALIDATION', 'VALIDEE', 'EN_ATTENTE_PAIEMENT'].includes(selectedItem.statut) && (
                <div className="pt-8 border-t border-slate-100">
                  <button
                    onClick={() => handleDelete(selectedItem.id)}
                    className="w-full py-4 rounded-3xl bg-rose-50 text-rose-600 font-black text-xs uppercase tracking-widest hover:bg-rose-100 transition-all flex items-center justify-center gap-2 border border-rose-100"
                  >
                    <Trash2 size={16} />
                    <span>Annuler / Supprimer le Contrat</span>
                  </button>
                  <p className="text-center text-[10px] text-slate-400 mt-3 italic">
                    Cette action est irréversible. Le contrat sera marqué comme "Annulé".
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExternalLocationsPage;
