// src/pages/admin/AdminContractsPage.tsx
import React, { useCallback } from 'react';
import {
  FileText, Search, Download, Eye, RefreshCw,
  CheckCircle, Calendar, ShieldCheck, X, Printer,
  Loader2, AlertCircle, Users, Clock
} from 'lucide-react';
import { PageHeader, Button } from '@/components/ui';
import apiClient from '@/lib/apiClient';
import { getMesDemandes, getDemande, LocationExterneItem, LocationExterneDetail } from '@/services/locationExterneApi';
import { generateContractPDF } from '@/utils/pdfUtils';

// ── Types ──────────────────────────────────────────────────────────────────────
interface AdminLocation {
  id: number;
  statut: string;
  client_nom?: string;
  client_email?: string;
  date_debut: string;
  date_fin: string;
  duree_jours: number;
  noms_equipements?: string;
  nb_equipements?: number;
  contrat_signe: boolean;
  created_at: string;
}

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });

// ── Contract View Modal ────────────────────────────────────────────────────────
const ContractViewModal: React.FC<{ locationId: number; onClose: () => void }> = ({ locationId, onClose }) => {
  const [location, setLocation] = React.useState<LocationExterneDetail | null>(null);
  const [loading, setLoading]   = React.useState(true);
  const [error, setError]       = React.useState('');

  React.useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      try {
        const res = await getDemande(locationId);
        setLocation(res.data);
      } catch {
        setError('Impossible de charger les détails du contrat.');
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, [locationId]);

  if (loading) return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm">
      <div className="bg-white p-8 rounded-3xl shadow-2xl flex flex-col items-center gap-4">
        <Loader2 className="animate-spin text-indigo-600" size={40} />
        <p className="text-sm font-bold text-slate-600">Préparation du document...</p>
      </div>
    </div>
  );

  if (error || !location) return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm">
      <div className="bg-white p-8 rounded-3xl shadow-2xl text-center space-y-4 max-w-sm">
        <AlertCircle size={40} className="text-rose-500 mx-auto" />
        <p className="font-bold text-slate-800">{error || 'Erreur'}</p>
        <button onClick={onClose} className="px-6 py-2 bg-slate-100 rounded-xl font-bold text-slate-600">Fermer</button>
      </div>
    </div>
  );

  const fmtMoney = (n: string | number) => `${parseFloat(String(n)).toFixed(2)} DT`;
  const fmtLong  = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4">
      <div className="bg-slate-50 w-full max-w-4xl max-h-[90vh] rounded-[2.5rem] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">
        <div className="px-8 py-4 bg-white border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600">
              <ShieldCheck size={24} />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-800">Contrat #{location.id}</h2>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Client: {location.client_nom}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => generateContractPDF(location as any)} className="p-3 hover:bg-slate-100 rounded-2xl text-slate-400 hover:text-indigo-600 transition-all" title="Imprimer / PDF">
              <Printer size={20} />
            </button>
            <button onClick={onClose} className="p-3 hover:bg-rose-50 rounded-2xl text-slate-400 hover:text-rose-600 transition-all">
              <X size={24} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="bg-white w-full max-w-3xl mx-auto shadow-sm border border-slate-100 rounded-[2rem] overflow-hidden">
            <div className="p-8 md:p-12 space-y-10">
              <div className="flex justify-between items-start border-b border-slate-50 pb-8">
                <div className="space-y-1">
                  <h3 className="text-2xl font-black text-indigo-600">IT PARK RENTAL</h3>
                  <p className="text-xs text-slate-400 font-bold uppercase tracking-tighter">Services de Location Équipement</p>
                  <p className="text-xs text-slate-400">Tunis, Tunisie</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-black text-slate-300 uppercase tracking-widest mb-1">Date Document</p>
                  <p className="text-sm font-bold text-slate-700">{fmtLong(location.created_at)}</p>
                </div>
              </div>

              <div className="text-center">
                <h1 className="text-2xl font-black text-slate-900 border-b-2 border-indigo-600 inline-block pb-1">CONTRAT DE LOCATION</h1>
              </div>

              <div className="grid grid-cols-2 gap-12 bg-slate-50 p-6 rounded-3xl border border-slate-100">
                <div className="space-y-2">
                  <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">Le Loueur</p>
                  <p className="text-sm font-black text-slate-800 underline underline-offset-4">IT PARK SERVICES SA</p>
                </div>
                <div className="space-y-2 text-right">
                  <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">Le Locataire</p>
                  <p className="text-sm font-black text-slate-800 underline underline-offset-4">{location.client_nom}</p>
                  <p className="text-xs text-slate-500">{location.client_email}</p>
                </div>
              </div>

              <section>
                <h4 className="text-xs font-black text-indigo-600 uppercase tracking-widest mb-3">Objet du contrat</h4>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Location du <span className="font-bold text-slate-800">{fmtLong(location.date_debut)}</span> au{' '}
                  <span className="font-bold text-slate-800">{fmtLong(location.date_fin)}</span> —{' '}
                  <span className="font-bold text-indigo-600">{location.duree_jours} jour(s)</span>.
                </p>
              </section>

              <section>
                <h4 className="text-xs font-black text-indigo-600 uppercase tracking-widest mb-3">Équipements loués</h4>
                <div className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 border-b border-slate-100">
                      <tr>
                        <th className="px-4 py-3 text-left font-black text-slate-400 uppercase">Désignation</th>
                        <th className="px-4 py-3 text-center font-black text-slate-400 uppercase">Qté</th>
                        <th className="px-4 py-3 text-right font-black text-slate-400 uppercase">Prix/J</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {location.location_equipements?.map((le, i) => (
                        <tr key={i}>
                          <td className="px-4 py-3 font-bold text-slate-700">{le.equipement.nom}</td>
                          <td className="px-4 py-3 text-center font-bold text-indigo-600">{le.quantite}</td>
                          <td className="px-4 py-3 text-right font-bold text-slate-500">{fmtMoney(le.prix_unitaire_jour)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <div className="grid grid-cols-2 gap-6 mt-8">
                <div className="space-y-3">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Le Client (Locataire)</p>
                  <div className="h-32 bg-slate-50 border-2 border-dashed border-slate-100 rounded-3xl flex items-center justify-center">
                    {location.client_signature ? (
                      <img src={location.client_signature} alt="Signature Client" className="max-h-24 max-w-full object-contain mix-blend-multiply" />
                    ) : (
                      <div className="text-center text-slate-300">
                        <CheckCircle size={20} className="mx-auto mb-1 opacity-30" />
                        <p className="text-[10px] font-bold">Non signé</p>
                      </div>
                    )}
                  </div>
                </div>
                <div className="space-y-3 text-right">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">IT Manager (IT PARK)</p>
                  <div className="h-32 bg-slate-50 border-2 border-dashed border-slate-100 rounded-3xl flex items-center justify-center">
                    {location.admin_signature ? (
                      <img src={location.admin_signature} alt="Signature Admin" className="max-h-24 max-w-full object-contain mix-blend-multiply" />
                    ) : (
                      <div className="text-center text-slate-300">
                        <ShieldCheck size={20} className="mx-auto mb-1 opacity-30" />
                        <p className="text-[10px] font-bold">Sceau Officiel</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="px-8 py-6 bg-white border-t border-slate-100 flex gap-3 shrink-0">
          <button onClick={onClose} className="flex-1 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-black text-sm rounded-2xl transition-all">
            Fermer
          </button>
          <button onClick={() => generateContractPDF(location as any)} className="flex-[2] py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm rounded-2xl shadow-lg shadow-indigo-100 flex items-center justify-center gap-2 transition-all">
            <Download size={18} /> Télécharger PDF
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Main Page ─────────────────────────────────────────────────────────────────
const AdminContractsPage: React.FC = () => {
  const [items, setItems]     = React.useState<AdminLocation[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError]     = React.useState('');
  const [search, setSearch]   = React.useState('');
  const [viewingId, setViewingId] = React.useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get('/location_externe/admin/demandes/');
      const all: AdminLocation[] = res.data?.results ?? res.data ?? [];
      // Only show contracts that have been signed
      setItems(all.filter(i => i.contrat_signe));
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Impossible de charger les contrats.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const filtered = items.filter(i =>
    (i.client_nom || '').toLowerCase().includes(search.toLowerCase()) ||
    (i.client_email || '').toLowerCase().includes(search.toLowerCase()) ||
    (i.noms_equipements || '').toLowerCase().includes(search.toLowerCase()) ||
    String(i.id).includes(search)
  );

  const total  = items.length;
  const recent = items.filter(i => {
    const d = new Date(i.created_at);
    const now = new Date();
    return (now.getTime() - d.getTime()) < 30 * 24 * 60 * 60 * 1000;
  }).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gestion des Contrats"
        subtitle="Tous les contrats signés électroniquement par les clients"
        breadcrumb={['Administration', 'Contrats']}
        actions={
          <Button
            variant="secondary"
            icon={<RefreshCw size={14} className={loading ? 'animate-spin' : ''} />}
            size="sm"
            onClick={load}
            disabled={loading}
          >
            Actualiser
          </Button>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {[
          { label: 'Contrats signés',     value: String(total),  icon: <FileText size={18} />,    bg: 'bg-indigo-50',  text: 'text-indigo-600',  border: 'border-indigo-100' },
          { label: 'Ce mois',             value: String(recent), icon: <Calendar size={18} />,    bg: 'bg-emerald-50', text: 'text-emerald-600', border: 'border-emerald-100' },
          { label: 'Clients concernés',   value: String(new Set(items.map(i => i.client_email)).size), icon: <Users size={18} />, bg: 'bg-violet-50', text: 'text-violet-600', border: 'border-violet-100' },
        ].map(s => (
          <div key={s.label} className={`bg-white rounded-xl border ${s.border} p-4 flex items-center gap-3`}>
            <div className={`w-10 h-10 rounded-xl ${s.bg} flex items-center justify-center ${s.text} flex-shrink-0`}>{s.icon}</div>
            <div>
              <p className="text-2xl font-black text-slate-900">{s.value}</p>
              <p className="text-xs text-slate-500">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Rechercher par client, équipement, ID..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400 bg-slate-50 focus:bg-white transition-colors"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-24 flex flex-col items-center gap-4">
            <Loader2 size={40} className="animate-spin text-indigo-500" />
            <p className="text-sm font-medium text-slate-400">Chargement des contrats...</p>
          </div>
        ) : error ? (
          <div className="py-20 text-center">
            <AlertCircle size={36} className="text-rose-400 mx-auto mb-3" />
            <p className="text-slate-600 font-bold">{error}</p>
            <button onClick={load} className="mt-3 text-sm text-indigo-600 font-bold hover:underline">Réessayer</button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-24 text-center">
            <FileText size={40} className="text-slate-200 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-slate-800">Aucun contrat trouvé</h3>
            <p className="text-sm text-slate-400 mt-2">{search ? 'Aucun résultat ne correspond à votre recherche.' : 'Aucun contrat signé pour le moment.'}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-100">
                  <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Contrat / ID</th>
                  <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Client</th>
                  <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Période de location</th>
                  <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Équipements</th>
                  <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Statut</th>
                  <th className="px-6 py-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-widest">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filtered.map(item => (
                  <tr key={item.id} className="hover:bg-indigo-50/20 transition-colors group">
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 group-hover:bg-indigo-100 transition-colors">
                          <FileText size={20} />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-800">CONTRAT-#{item.id}</p>
                          <p className="text-[10px] text-slate-400 font-medium">Réf: LOC-{String(item.id).padStart(6, '0')}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <p className="text-xs font-bold text-slate-700">{item.client_nom || '—'}</p>
                      <p className="text-[10px] text-slate-400">{item.client_email || '—'}</p>
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-1.5 text-xs text-slate-600 font-bold">
                          <Calendar size={12} className="text-slate-400" />
                          {fmtDate(item.date_debut)}
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="h-px w-3 bg-slate-300" />
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">{item.duree_jours}j</span>
                          <div className="h-px w-3 bg-slate-300" />
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-600 font-bold">
                          <Calendar size={12} className="text-slate-400" />
                          {fmtDate(item.date_fin)}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <div className="max-w-[200px]">
                        <p className="text-xs font-bold text-slate-700 line-clamp-1">{item.noms_equipements || '—'}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">{item.nb_equipements} équipement{(item.nb_equipements ?? 0) > 1 ? 's' : ''}</p>
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 text-[10px] font-black uppercase tracking-wider rounded-full border border-emerald-100">
                        <CheckCircle size={10} /> Signé
                      </span>
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setViewingId(item.id)}
                          className="p-2.5 bg-white border border-slate-200 text-slate-500 hover:text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50 rounded-xl transition-all shadow-sm"
                          title="Visualiser"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          onClick={() => generateContractPDF(item as any)}
                          className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-all shadow-lg shadow-indigo-100"
                        >
                          <Download size={14} /> Télécharger
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-6 py-4 bg-slate-50/50 border-t border-slate-100">
          <p className="text-[11px] text-slate-400 font-medium">{filtered.length} contrat{filtered.length !== 1 ? 's' : ''} affiché{filtered.length !== 1 ? 's' : ''}</p>
        </div>
      </div>

      {/* Info Banner */}
      <div className="bg-indigo-900 rounded-3xl p-6 text-white relative overflow-hidden shadow-xl shadow-indigo-200/50">
        <div className="absolute top-0 right-0 p-8 opacity-10 rotate-12"><ShieldCheck size={120} /></div>
        <div className="relative z-10 max-w-lg">
          <h4 className="text-lg font-black flex items-center gap-2"><ShieldCheck size={20} /> Signature Électronique Certifiée</h4>
          <p className="text-indigo-100 text-xs mt-2 leading-relaxed opacity-80">
            Tous les contrats listés ici ont été signés à l'aide de notre système de signature électronique sécurisé.
            Ils ont la même valeur juridique qu'un contrat signé manuellement.
          </p>
        </div>
      </div>

      {viewingId && <ContractViewModal locationId={viewingId} onClose={() => setViewingId(null)} />}
    </div>
  );
};

export default AdminContractsPage;
