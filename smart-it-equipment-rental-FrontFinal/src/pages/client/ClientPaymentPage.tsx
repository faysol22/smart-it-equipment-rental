import React from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CreditCard, Loader2, AlertCircle, CheckCircle, ArrowLeft, Shield, FileText } from 'lucide-react';
import axios from 'axios';
import { loadStripe } from '@stripe/stripe-js';

// ── Config Stripe SANDBOX ─────────────────────────────────────────────────────
const STRIPE_PUBLIC_KEY = import.meta.env.VITE_STRIPE_PUBLIC_KEY || '';
const BACKEND_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api').replace(/\/api\/?$/, '');

// ── Axios instance ────────────────────────────────────────────────────────────
const api = axios.create({ baseURL: BACKEND_BASE });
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

const ClientPaymentPage: React.FC = () => {
  const { id }           = useParams<{ id: string }>();
  const [searchParams]   = useSearchParams();
  const navigate         = useNavigate();

  const [demande, setDemande]               = React.useState<any>(null);
  const [loadingDemande, setLoadingDemande] = React.useState(true);
  const [paying, setPaying]                 = React.useState(false);
  const [error, setError]                   = React.useState('');
  const [successMsg, setSuccessMsg]         = React.useState('');

  // ── Résultat retour Stripe ────────────────────────────────────────────────
  React.useEffect(() => {
    const payResult = searchParams.get('payment');
    if (payResult === 'success') {
      setSuccessMsg('✅ Paiement effectué avec succès ! Votre location est maintenant active.');
    } else if (payResult === 'fail') {
      setError('❌ Le paiement a échoué. Veuillez réessayer.');
    }
  }, [searchParams]);

  // ── Charger la demande ────────────────────────────────────────────────────
  React.useEffect(() => {
    api.get(`/api/location_externe/demandes/${id}/`)
      .then(r => setDemande(r.data))
      .catch(() => setError('Impossible de charger les détails de la demande.'))
      .finally(() => setLoadingDemande(false));
  }, [id]);

  // ── Lancer le paiement Stripe ─────────────────────────────────────────────
  const handlePay = async () => {
    if (!demande) return;
    setPaying(true);
    setError('');

    try {
      // 1. Demander le client_secret au backend
      const { data } = await api.post(
        `/api/location_externe/demandes/${id}/paiement/initier/`,
        { methode: 'CB' }
      );

      const clientSecret = data.client_secret;
      if (!clientSecret) {
        setError('Erreur : client_secret non reçu.');
        return;
      }

      // 2. Charger Stripe et confirmer le paiement
      const stripe = await loadStripe(STRIPE_PUBLIC_KEY);
      if (!stripe) {
        setError('Erreur : Stripe non chargé.');
        return;
      }

      const { error: stripeError } = await stripe.confirmCardPayment(clientSecret, {
        payment_method: {
          card: {
            // Stripe Elements — carte de test
            token: 'tok_visa', // token de test Stripe
          },
        },
      });
      if (stripeError) {
        setError(stripeError.message || 'Erreur lors du paiement.');
      } else {
        // Redirection automatique vers le reçu
        navigate(`/client/rentals/${id}/facture?print=1`);
      }
    } catch (e: any) {
      const msg =
        e?.response?.data?.error   ||
        e?.response?.data?.message ||
        e?.message                 ||
        'Erreur de connexion.';
      setError(msg);
    } finally {
      setPaying(false);
    }
  };

  if (loadingDemande) return (
    <div className="flex items-center justify-center py-32">
      <Loader2 size={32} className="animate-spin text-indigo-400" />
    </div>
  );

  const montantTotal = demande
    ? parseFloat(demande.montant_ttc) + parseFloat(demande.montant_caution)
    : 0;

  const alreadyPaid = demande?.statut === 'PAYEE' || demande?.statut === 'ACTIVE';

  return (
    <div className="max-w-md mx-auto space-y-6 py-8 px-4">

      <button
        onClick={() => navigate(`/client/rentals/${id}`)}
        className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-800 transition-colors"
      >
        <ArrowLeft size={16} /> Retour
      </button>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-6">

        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center">
            <CreditCard size={24} className="text-indigo-500" />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-900">Paiement</h1>
            <p className="text-xs text-slate-400">Demande #{id}</p>
          </div>
          <span className="ml-auto px-2 py-1 bg-indigo-50 text-indigo-600 text-[10px] font-bold rounded-lg border border-indigo-200">
            STRIPE TEST
          </span>
        </div>

        {/* Montants */}
        {demande && (
          <div className="bg-slate-50 rounded-xl p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Montant TTC</span>
              <span className="font-bold text-slate-900">
                {parseFloat(demande.montant_ttc).toFixed(2)} dt
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Caution</span>
              <span className="font-bold text-slate-900">
                {parseFloat(demande.montant_caution).toFixed(2)} dt
              </span>
            </div>
            <div className="border-t border-slate-200 pt-2 flex justify-between">
              <span className="text-sm font-semibold text-slate-700">Total</span>
              <span className="text-base font-black text-indigo-600">
                {montantTotal.toFixed(2)} dt
              </span>
            </div>
          </div>
        )}

        {/* Carte test Stripe */}
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 space-y-1">
          <p className="text-xs font-bold text-indigo-700">🧪 Carte de test Stripe</p>
          <p className="text-xs text-indigo-600">Numéro : <span className="font-mono font-bold">4242 4242 4242 4242</span></p>
          <p className="text-xs text-indigo-600">Date : <span className="font-mono font-bold">12/29</span> · CVC : <span className="font-mono font-bold">123</span></p>
        </div>

        {/* Success */}
        {successMsg && (
          <div className="flex flex-col gap-3 bg-emerald-50 border border-emerald-200 rounded-xl p-4">
            <div className="flex items-start gap-2">
              <CheckCircle size={16} className="text-emerald-500 mt-0.5 flex-shrink-0" />
              <p className="text-xs text-emerald-700 font-medium">{successMsg}</p>
            </div>
            <button
              onClick={() => navigate(`/client/rentals/${id}/facture`)}
              className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2 rounded-lg transition-colors"
            >
              <FileText size={14} /> Voir mon reçu
            </button>
            <button
              onClick={() => navigate('/client/rentals')}
              className="w-full flex items-center justify-center gap-2 bg-white border border-emerald-200 text-emerald-700 text-xs font-bold py-2 rounded-lg hover:bg-emerald-50 transition-colors"
            >
              Suivant (Mes locations) →
            </button>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="flex items-start gap-2 bg-rose-50 border border-rose-200 rounded-xl p-3">
            <AlertCircle size={16} className="text-rose-500 mt-0.5 flex-shrink-0" />
            <p className="text-xs text-rose-600">{error}</p>
          </div>
        )}

        {/* Bouton paiement */}
        {alreadyPaid ? (
          <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl p-4">
            <CheckCircle size={20} className="text-emerald-500" />
            <p className="text-sm font-bold text-emerald-700">Cette demande est déjà payée ✅</p>
          </div>
        ) : (
          <button
            onClick={handlePay}
            disabled={paying || !demande}
            className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold py-3.5 rounded-xl transition-colors shadow-sm text-sm"
          >
            {paying
              ? <><Loader2 size={18} className="animate-spin" /> Traitement en cours…</>
              : <><CreditCard size={18} /> Payer {montantTotal.toFixed(2)} dt </>
            }
          </button>
        )}

        <div className="flex items-center justify-center gap-1.5 text-slate-400">
          <Shield size={12} />
          <p className="text-[11px]">Paiement sécurisé via Stripe</p>
        </div>
      </div>
    </div>
  );
};

export default ClientPaymentPage;