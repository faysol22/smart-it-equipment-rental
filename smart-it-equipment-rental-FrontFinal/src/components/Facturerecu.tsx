// src/pages/client/FactureRecu.tsx
import React from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle, Printer, ArrowLeft, Loader2 } from 'lucide-react';
import axios from 'axios';

const api = axios.create({ baseURL: 'http://localhost:8000' });
api.interceptors.request.use(cfg => {
  const auth = localStorage.getItem('it-park-auth');
  if (auth) {
    try {
      const parsed = JSON.parse(auth);
      const token = parsed?.state?.accessToken;
      if (token) cfg.headers.Authorization = `Bearer ${token}`;
    } catch (e) {}
  }
  return cfg;
});

const FactureRecu: React.FC = () => {
  const { id }     = useParams<{ id: string }>();
  const navigate   = useNavigate();
  const [searchParams] = useSearchParams();
  const penaltyId = searchParams.get('penaltyId');

  const [data, setData]       = React.useState<any>(null);
  const [penalty, setPenalty] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError]     = React.useState('');

  React.useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await api.get(`/api/location_externe/demandes/${id}/`);
        setData(res.data);
        
        if (penaltyId) {
          const pRes = await api.get(`/api/location_externe/penalites/${penaltyId}/payer/`);
          setPenalty(pRes.data);
        }
      } catch (err) {
        setError('Impossible de charger les données du reçu.');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id, penaltyId]);

  // Auto-print when arriving from payment with ?print=1
  React.useEffect(() => {
    if (!loading && data && searchParams.get('print') === '1') {
      setTimeout(() => window.print(), 400);
    }
  }, [loading, data, searchParams]);

  const handlePrint = () => window.print();

  if (loading) return (
    <div className="flex items-center justify-center py-32">
      <Loader2 size={32} className="animate-spin text-green-500" />
    </div>
  );

  if (error) return (
    <div className="max-w-lg mx-auto py-16 text-center text-rose-500">{error}</div>
  );

  const isPenalty = !!penaltyId && !!penalty;
  
  const facture       = data?.facture;
  const montant_ttc   = isPenalty 
    ? parseFloat(penalty.montant).toFixed(2) 
    : parseFloat(data?.montant_ttc   || 0).toFixed(2);
    
  const date_paiement = isPenalty
    ? (penalty.updated_at ? new Date(penalty.updated_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' }) : '—')
    : (data?.date_paiement ? new Date(data.date_paiement).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' }) : '—');

  const TYPE_LABELS: Record<string, string> = {
    RETARD: 'Retard de restitution',
    DEGRADATION: 'Dégradation matériel',
    PERTE: 'Perte / Vol',
    AUTRE: 'Pénalité diverse'
  };

  return (
    <div className="max-w-lg mx-auto py-8 px-4 space-y-4 print:py-0 print:px-0">

      {/* Print-only styles — hide sidebar/header/footer */}
      <style>{`
        @media print {
          .min-h-screen.bg-slate-50.flex > *:first-child { display: none !important; }
          header { display: none !important; }
          footer { display: none !important; }
          .flex-1.flex.flex-col { margin-left: 0 !important; }
          .print\\:hidden { display: none !important; }
          main { padding: 0 !important; }
          body { background: white !important; }
        }
      `}</style>

      {/* Boutons navigation — masqués à l'impression */}
      <div className="flex items-center justify-between print:hidden">
        <button
          onClick={() => navigate(isPenalty ? '/client/penalties' : `/client/rentals/${id}`)}
          className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-800 transition-colors"
        >
          <ArrowLeft size={16} /> {isPenalty ? 'Mes pénalités' : 'Retour'}
        </button>
        <button
          onClick={handlePrint}
          className="flex items-center gap-2 text-sm bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-xl transition-colors"
        >
          <Printer size={16} /> Imprimer
        </button>
      </div>

      {/* Card principale */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">

        {/* Header vert */}
        <div className={isPenalty ? "bg-rose-600 px-6 py-5 text-white" : "bg-green-600 px-6 py-5 text-white"}>
          <div className="flex items-center gap-3">
            <CheckCircle size={28} />
            <div>
              <h1 className="text-lg font-bold">{isPenalty ? 'Reçu de pénalité' : 'Reçu de paiement'}</h1>
              <p className={isPenalty ? "text-rose-100 text-sm" : "text-green-100 text-sm"}>
                {isPenalty ? 'Règlement de pénalité effectué' : 'Opération de paiement effectuée avec succès'}
              </p>
            </div>
          </div>
        </div>

        {/* Tableau des détails */}
        <div className="divide-y divide-slate-100">

          <Row
            label={isPenalty ? `Pénalité N° : #${penalty.id}` : `Facture N° : ${facture?.numero || '—'}`}
            value={`Montant : ${montant_ttc} dt`}
            labelBold
          />

          {isPenalty && (
            <Row
              label="Type de pénalité"
              value={TYPE_LABELS[penalty.type_penalite] || penalty.type_penalite}
            />
          )}

          {isPenalty && penalty.jours_retard > 0 && (
            <Row
              label="Jours de retard"
              value={`${penalty.jours_retard} jours`}
            />
          )}

          <Row
            label="Client"
            value={data?.client_nom || '—'}
          />

          {!isPenalty && (
            <>
              <Row
                label="Montant HT"
                value={`${parseFloat(data?.montant_ht || 0).toFixed(2)} dt`}
              />
              <Row
                label="TVA"
                value={`${parseFloat(data?.montant_tva || 0).toFixed(2)} dt`}
              />
            </>
          )}

          <Row
            label="Montant réglé"
            value={`${montant_ttc} dt`}
          />

          {!isPenalty && (
            <Row
              label="Caution bloquée"
              value={`${parseFloat(data?.montant_caution || 0).toFixed(2)} dt`}
            />
          )}

          <Row
            label="Date de règlement"
            value={date_paiement}
          />

          <Row
            label="Mode de paiement"
            value="Carte bancaire (Stripe)"
          />

          <Row
            label="Référence location"
            value={`#${id}`}
          />

          <Row
            label="Statut"
            value={
              <span className={`inline-flex items-center gap-1.5 ${isPenalty ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-green-50 text-green-700 border-green-200'} text-xs font-bold px-2.5 py-1 rounded-full border`}>
                <CheckCircle size={12} /> {isPenalty ? 'SOLDÉE' : 'PAYÉE'}
              </span>
            }
          />

        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between print:hidden">
          <p className="text-xs text-slate-400">
            Facture générée automatiquement le {new Date().toLocaleDateString('fr-FR')}
          </p>
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 text-sm bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-xl transition-colors"
          >
            <Printer size={15} /> Imprimer
          </button>
        </div>

      </div>

      {/* Récapitulatif équipements */}
      {data?.equipements && data.equipements.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-700">Équipements loués</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {data.equipements.map((eq: any, i: number) => (
              <div key={i} className="flex justify-between items-center px-6 py-3 text-sm">
                <span className="text-slate-700">{eq.nom || eq.equipement_nom || `Équipement #${eq.id}`}</span>
                <span className="text-slate-500">x{eq.quantite}</span>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
};

const Row: React.FC<{
  label: string;
  value: React.ReactNode;
  labelBold?: boolean;
}> = ({ label, value, labelBold }) => (
  <div className="flex items-center justify-between px-6 py-3.5 text-sm">
    <span className={labelBold ? 'font-bold text-slate-800' : 'text-slate-500'}>{label}</span>
    <span className="font-medium text-slate-800 text-right">{value}</span>
  </div>
);

export default FactureRecu;