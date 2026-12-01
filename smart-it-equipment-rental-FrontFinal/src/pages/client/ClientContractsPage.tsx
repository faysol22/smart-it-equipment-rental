import React from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FileText, Search, Download, Eye, Loader2, AlertCircle, 
  CheckCircle, Calendar, ShieldCheck, X, Printer, Share2
} from 'lucide-react';
import { getMesDemandes, getDemande, LocationExterneItem, LocationExterneDetail } from '@/services/locationExterneApi';
import { generateContractPDF } from '@/utils/pdfUtils';

/**
 * Modal to view the signed contract in a professional layout.
 */
const ContractViewModal: React.FC<{ 
  locationId: number; 
  onClose: () => void 
}> = ({ locationId, onClose }) => {
  const [location, setLocation] = React.useState<LocationExterneDetail | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    const fetchDetail = async () => {
      setLoading(true);
      try {
        const res = await getDemande(locationId);
        setLocation(res.data);
      } catch (err) {
        setError("Impossible de charger les détails du contrat.");
      } finally {
        setLoading(false);
      }
    };
    fetchDetail();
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
        <p className="font-bold text-slate-800">{error || "Erreur"}</p>
        <button onClick={onClose} className="px-6 py-2 bg-slate-100 rounded-xl font-bold text-slate-600 hover:bg-slate-200 transition-colors">Fermer</button>
      </div>
    </div>
  );

  const fmtMoney = (n: string | number) => `${parseFloat(String(n)).toFixed(2)} DT`;
  const fmtDate = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4">
      <div className="bg-slate-50 w-full max-w-4xl max-h-[90vh] rounded-[2.5rem] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">
        {/* Modal Header */}
        <div className="px-8 py-4 bg-white border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600">
              <ShieldCheck size={24} />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-800">Visualisation du Contrat</h2>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Contrat #{location.id} — Certifié</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => generateContractPDF(location as any)}
              className="p-3 hover:bg-slate-100 rounded-2xl text-slate-400 hover:text-indigo-600 transition-all"
              title="Imprimer / PDF"
            >
              <Printer size={20} />
            </button>
            <button 
              onClick={onClose}
              className="p-3 hover:bg-rose-50 rounded-2xl text-slate-400 hover:text-rose-600 transition-all"
            >
              <X size={24} />
            </button>
          </div>
        </div>

        {/* Modal Body - The "Paper" */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 scrollbar-hide">
          <div className="bg-white w-full max-w-3xl mx-auto shadow-sm border border-slate-100 rounded-[2rem] overflow-hidden">
            {/* Contract Content */}
            <div className="p-8 md:p-12 space-y-10">
              {/* Branding */}
              <div className="flex justify-between items-start border-b border-slate-50 pb-8">
                <div className="space-y-1">
                  <h3 className="text-2xl font-black text-indigo-600">IT PARK RENTAL</h3>
                  <p className="text-xs text-slate-400 font-bold uppercase tracking-tighter">Services de Location Équipement</p>
                  <p className="text-xs text-slate-400">Tunis, Tunisie</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-black text-slate-300 uppercase tracking-widest mb-1">Date Document</p>
                  <p className="text-sm font-bold text-slate-700">{fmtDate(location.created_at)}</p>
                </div>
              </div>

              {/* Title */}
              <div className="text-center">
                <h1 className="text-2xl font-black text-slate-900 border-b-2 border-indigo-600 inline-block pb-1">CONTRAT DE LOCATION</h1>
              </div>

              {/* Parties */}
              <div className="grid grid-cols-2 gap-12 bg-slate-50 p-6 rounded-3xl border border-slate-100">
                <div className="space-y-2">
                  <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">Le Loueur</p>
                  <p className="text-sm font-black text-slate-800 underline underline-offset-4">IT PARK SERVICES SA</p>
                  <p className="text-xs text-slate-500 leading-relaxed">Représenté par son IT Manager, responsable de la conformité technique.</p>
                </div>
                <div className="space-y-2 text-right">
                  <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">Le Locataire</p>
                  <p className="text-sm font-black text-slate-800 underline underline-offset-4">{location.client_nom}</p>
                  <p className="text-xs text-slate-500 leading-relaxed">{location.client_email}</p>
                </div>
              </div>

              {/* Articles */}
              <div className="space-y-8">
                <section>
                  <h4 className="text-xs font-black text-indigo-600 uppercase tracking-widest mb-3 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-indigo-50 flex items-center justify-center">1</span>
                    Objet du contrat
                  </h4>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Le présent contrat a pour objet la location d'équipements informatiques pour la période
                    du <span className="font-bold text-slate-800">{fmtDate(location.date_debut)}</span> au <span className="font-bold text-slate-800">{fmtDate(location.date_fin)}</span>,
                    soit une durée de <span className="font-bold text-indigo-600">{location.duree_jours} jour(s)</span>.
                  </p>
                </section>

                <section>
                  <h4 className="text-xs font-black text-indigo-600 uppercase tracking-widest mb-3 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-indigo-50 flex items-center justify-center">2</span>
                    Équipements loués
                  </h4>
                  <div className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 border-b border-slate-100">
                        <tr>
                          <th className="px-4 py-3 text-left font-black text-slate-400 uppercase tracking-widest">Désignation</th>
                          <th className="px-4 py-3 text-center font-black text-slate-400 uppercase tracking-widest">Qté</th>
                          <th className="px-4 py-3 text-right font-black text-slate-400 uppercase tracking-widest">Prix/J</th>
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

                <section>
                  <h4 className="text-xs font-black text-indigo-600 uppercase tracking-widest mb-3 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-indigo-50 flex items-center justify-center">3</span>
                    Obligations du locataire
                  </h4>
                  <ul className="text-sm text-slate-600 leading-relaxed space-y-2 list-none">
                    <li className="flex gap-2">
                      <span className="font-bold text-indigo-400">1.</span>
                      <span>Utiliser les équipements conformément à leur destination normale.</span>
                    </li>
                    <li className="flex gap-2">
                      <span className="font-bold text-indigo-400">2.</span>
                      <span>Restituer les équipements en bon état à la date de fin de contrat.</span>
                    </li>
                    <li className="flex gap-2">
                      <span className="font-bold text-indigo-400">3.</span>
                      <span>Signaler immédiatement tout incident, panne ou dommage constaté.</span>
                    </li>
                    <li className="flex gap-2">
                      <span className="font-bold text-indigo-400">4.</span>
                      <span>Ne pas sous-louer, céder ou transférer les équipements à un tiers.</span>
                    </li>
                    <li className="flex gap-2">
                      <span className="font-bold text-indigo-400">5.</span>
                      <span>Assumer les pénalités en cas de retard de restitution (5 % / jour, plafonné à 200 %).</span>
                    </li>
                  </ul>
                </section>

                <section>
                  <h4 className="text-xs font-black text-indigo-600 uppercase tracking-widest mb-3 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-indigo-50 flex items-center justify-center">4</span>
                    Résiliation et pénalités
                  </h4>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Le présent contrat peut être résilié de plein droit en cas de non-paiement, de non-respect des obligations contractuelles ou de dommages intentionnels. La société IT Park se réserve le droit de retenir la caution en cas de litige.
                  </p>
                </section>

                <section>
                  <h4 className="text-xs font-black text-indigo-600 uppercase tracking-widest mb-3 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-indigo-50 flex items-center justify-center">5</span>
                    Engagements & Signatures
                  </h4>
                  <p className="text-xs text-slate-500 leading-relaxed mb-6">
                    En signant ce document, les parties s'engagent à respecter les Conditions Générales de Location. 
                    Le locataire reconnaît avoir reçu le matériel en bon état de fonctionnement.
                  </p>

                  {/* Visual Signatures */}
                  <div className="grid grid-cols-2 gap-6 mt-8">
                    {/* Client Signature */}
                    <div className="space-y-3">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Le Client (Locataire)</p>
                      <div className="h-40 bg-slate-50 border-2 border-dashed border-slate-100 rounded-3xl flex items-center justify-center relative group overflow-hidden">
                        {location.client_signature ? (
                          <img 
                            src={location.client_signature} 
                            alt="Signature Client" 
                            className="max-h-32 max-w-full object-contain mix-blend-multiply" 
                          />
                        ) : (
                          <div className="text-center text-slate-300">
                            <CheckCircle size={24} className="mx-auto mb-2 opacity-20" />
                            <p className="text-[10px] font-bold">Signé Électroniquement</p>
                          </div>
                        )}
                        <div className="absolute top-2 left-2 px-2 py-0.5 bg-emerald-500 text-white text-[8px] font-black uppercase rounded shadow-sm opacity-0 group-hover:opacity-100 transition-opacity">Certifié</div>
                      </div>
                      <p className="text-center text-[10px] text-slate-400 font-bold">{location.client_nom}</p>
                    </div>

                    {/* Admin Signature/Seal */}
                    <div className="space-y-3 text-right">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">IT Manager (IT PARK)</p>
                      <div className="h-40 bg-slate-50 border-2 border-dashed border-slate-100 rounded-3xl flex items-center justify-center relative group overflow-hidden">
                        {location.admin_signature ? (
                          <img 
                            src={location.admin_signature} 
                            alt="Signature Admin" 
                            className="max-h-32 max-w-full object-contain mix-blend-multiply scale-110" 
                          />
                        ) : (
                          <div className="text-center text-slate-300">
                            <ShieldCheck size={24} className="mx-auto mb-2 opacity-20" />
                            <p className="text-[10px] font-bold">Sceau Officiel</p>
                          </div>
                        )}
                        <div className="absolute top-2 right-2 px-2 py-0.5 bg-indigo-500 text-white text-[8px] font-black uppercase rounded shadow-sm opacity-0 group-hover:opacity-100 transition-opacity">Validé</div>
                      </div>
                      <p className="text-center text-[10px] text-slate-400 font-bold italic">Validation Responsable IT</p>
                    </div>
                  </div>
                </section>
              </div>

              {/* Footer Hash */}
              <div className="pt-12 border-t border-slate-50 text-center">
                <p className="text-[9px] font-bold text-slate-300 uppercase tracking-[0.2em]">
                  Document Certifié par Système IT Park — ID: {location.id}-{Math.random().toString(36).substring(7).toUpperCase()}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer Buttons */}
        <div className="px-8 py-6 bg-white border-t border-slate-100 flex gap-3 shrink-0">
          <button 
            onClick={onClose}
            className="flex-1 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-black text-sm rounded-2xl transition-all"
          >
            Fermer l'aperçu
          </button>
          <button 
            onClick={() => generateContractPDF(location as any)}
            className="flex-[2] py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm rounded-2xl shadow-lg shadow-indigo-100 flex items-center justify-center gap-2 transition-all active:scale-95"
          >
            <Download size={18} />
            Télécharger le PDF Officiel
          </button>
        </div>
      </div>
    </div>
  );
};

const ClientContractsPage: React.FC = () => {
  const navigate = useNavigate();
  const [items, setItems] = React.useState<LocationExterneItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [viewingId, setViewingId] = React.useState<number | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getMesDemandes();
      // Only keep rentals that have a signed contract
      const signed = (res.data.results ?? []).filter((i: LocationExterneItem) => i.contrat_signe);
      setItems(signed);
    } catch (err: any) {
      setError("Impossible de charger vos contrats. Veuillez réessayer.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const filteredItems = items.filter(i => 
    i.noms_equipements?.toLowerCase().includes(search.toLowerCase()) ||
    String(i.id).includes(search)
  );

  const fmtDate = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Mes Contrats</h1>
          <p className="text-sm text-slate-400 mt-1 flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-emerald-500" />
            Accédez à tous vos documents contractuels signés électroniquement
          </p>
        </div>
        
        <div className="relative w-full md:w-64 group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors" size={16} />
          <input
            type="text"
            placeholder="Rechercher un contrat..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm"
          />
        </div>
      </div>

      {/* Content */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-24 flex flex-col items-center gap-4">
            <div className="relative">
              <Loader2 size={40} className="animate-spin text-indigo-500" />
              <div className="absolute inset-0 flex items-center justify-center">
                <FileText size={16} className="text-indigo-300" />
              </div>
            </div>
            <p className="text-sm font-medium text-slate-400">Chargement de vos documents sécurisés...</p>
          </div>
        ) : error ? (
          <div className="py-20 text-center">
            <div className="w-16 h-16 bg-rose-50 rounded-2xl flex items-center justify-center mx-auto text-rose-500 mb-4">
              <AlertCircle size={32} />
            </div>
            <p className="text-slate-600 font-bold">{error}</p>
            <button onClick={load} className="mt-4 text-sm text-indigo-600 font-bold hover:underline">Réessayer</button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-24 text-center">
            <div className="w-20 h-20 bg-slate-50 rounded-3xl flex items-center justify-center mx-auto text-slate-200 mb-6">
              <FileText size={40} />
            </div>
            <h3 className="text-lg font-bold text-slate-800">Aucun contrat trouvé</h3>
            <p className="text-sm text-slate-400 mt-2 max-w-xs mx-auto leading-relaxed">
              {search ? "Aucun résultat ne correspond à votre recherche." : "Vous n'avez pas encore de contrat signé électroniquement."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-100">
                  <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Document / ID</th>
                  <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Période de location</th>
                  <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Équipements</th>
                  <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Statut</th>
                  <th className="px-6 py-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-widest">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredItems.map(item => (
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
                        <p className="text-xs font-bold text-slate-700 line-clamp-1">{item.noms_equipements}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">{item.nb_equipements} équipement{item.nb_equipements > 1 ? 's' : ''}</p>
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 text-[10px] font-black uppercase tracking-wider rounded-full border border-emerald-100 shadow-sm shadow-emerald-50/50">
                        <CheckCircle size={10} />
                        Signé
                      </span>
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setViewingId(item.id)}
                          className="p-2.5 bg-white border border-slate-200 text-slate-500 hover:text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50 rounded-xl transition-all shadow-sm active:scale-95"
                          title="Visualiser le contrat signé"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          onClick={() => generateContractPDF(item)}
                          className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-all shadow-lg shadow-indigo-100 active:scale-95"
                        >
                          <Download size={14} />
                          Télécharger
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Info Banner */}
      <div className="bg-indigo-900 rounded-3xl p-6 text-white relative overflow-hidden shadow-xl shadow-indigo-200/50">
        <div className="absolute top-0 right-0 p-8 opacity-10 rotate-12">
          <ShieldCheck size={120} />
        </div>
        <div className="relative z-10 max-w-lg">
          <h4 className="text-lg font-black flex items-center gap-2">
            Signature Électronique Certifiée
          </h4>
          <p className="text-indigo-100 text-xs mt-2 leading-relaxed opacity-80">
            Tous les contrats listés ici ont été signés à l'aide de notre système de signature électronique sécurisé. 
            Ils ont la même valeur juridique qu'un contrat signé manuellement. 
            Vous pouvez les télécharger à tout moment pour vos archives.
          </p>
        </div>
      </div>

      {/* Contract Viewer Modal */}
      {viewingId && (
        <ContractViewModal 
          locationId={viewingId} 
          onClose={() => setViewingId(null)} 
        />
      )}
    </div>
  );
};

export default ClientContractsPage;
