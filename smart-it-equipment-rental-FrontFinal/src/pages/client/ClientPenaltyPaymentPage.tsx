// src/pages/client/ClientPenaltyPaymentPage.tsx
// Page de paiement dédiée pour une pénalité (retard, dégradation, perte)
import React from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, CreditCard, Loader2, CheckCircle,
  ArrowLeft, Shield, Clock, Package, AlertCircle,
} from 'lucide-react';
import axios from 'axios';
import { loadStripe } from '@stripe/stripe-js';

const STRIPE_PUBLIC_KEY = import.meta.env.VITE_STRIPE_PUBLIC_KEY || '';
const BACKEND_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api').replace(/\/api\/?$/, '');

const api = axios.create({ baseURL: BACKEND_BASE });
api.interceptors.request.use(cfg => {
  try {
    const auth = localStorage.getItem('it-park-auth');
    if (auth) {
      const token = JSON.parse(auth)?.state?.accessToken;
      if (token) cfg.headers.Authorization = `Bearer ${token}`;
    }
  } catch {}
  return cfg;
});

const fmt = (v: number | string) => `${parseFloat(String(v)).toFixed(2)} DT`;

const TYPE_CONFIG: Record<string, { label: string; icon: React.ReactNode; color: string; bg: string }> = {
  RETARD:      { label: 'Retard de restitution', icon: <Clock size={20} />,        color: 'text-amber-600', bg: 'bg-amber-50' },
  DEGRADATION: { label: 'Dégradation',           icon: <AlertTriangle size={20} />, color: 'text-orange-600', bg: 'bg-orange-50' },
  PERTE:       { label: 'Perte / Non-retour',    icon: <Package size={20} />,       color: 'text-rose-600',   bg: 'bg-rose-50' },
  AUTRE:       { label: 'Autre pénalité',         icon: <AlertCircle size={20} />,   color: 'text-slate-600',  bg: 'bg-slate-50' },
};

const ClientPenaltyPaymentPage: React.FC = () => {
  const { id }           = useParams<{ id: string }>();
  const [searchParams]   = useSearchParams();
  const navigate         = useNavigate();

  const [penalite, setPenalite]     = React.useState<any>(null);
  const [location, setLocation]     = React.useState<any>(null);
  const [loading, setLoading]       = React.useState(true);
  const [paying, setPaying]         = React.useState(false);
  const [error, setError]           = React.useState('');
  const [successMsg, setSuccessMsg] = React.useState('');

  React.useEffect(() => {
    const result = searchParams.get('payment');
    if (result === 'success') setSuccessMsg('✅ Pénalité réglée avec succès !');
    if (result === 'fail')    setError('❌ Le paiement a échoué. Veuillez réessayer.');
  }, [searchParams]);

  React.useEffect(() => {
    api.get(`/api/location_externe/penalites/${id}/payer/`)
      .then(async (r) => {
        setPenalite(r.data);
        try {
          const locRes = await api.get(`/api/location_externe/demandes/${r.data.location_id}/`);
          setLocation(locRes.data);
        } catch (e) {
          console.error('Erreur récupération location', e);
        }
      })
      .catch(() => setError('Pénalité introuvable ou accès refusé.'))
      .finally(() => setLoading(false));
  }, [id]);

  const handlePay = async () => {
    if (!penalite) return;
    setPaying(true);
    setError('');

    try {
      const { data } = await api.post(`/api/location_externe/penalites/${id}/payer/`);

      // Stripe payment confirm (sandbox)
      const stripe = await loadStripe(STRIPE_PUBLIC_KEY);
      if (stripe && data.client_secret) {
        const { error: stripeError } = await stripe.confirmCardPayment(data.client_secret, {
          payment_method: { card: { token: 'tok_visa' } },
        });

        if (stripeError) {
          setError(stripeError.message || 'Erreur lors du paiement.');
        } else {
          // Rediriger vers le reçu de pénalité
          navigate(`/client/rentals/${penalite.location_id}/facture?penaltyId=${id}&print=1`);
        }
      }
    } catch (e: any) {
      setError(
        e?.response?.data?.error ||
        e?.message ||
        'Erreur lors du paiement.'
      );
    } finally {
      setPaying(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center py-32">
      <Loader2 size={32} className="animate-spin text-rose-400" />
    </div>
  );

  const cfg = penalite ? (TYPE_CONFIG[penalite.type_penalite] ?? TYPE_CONFIG.AUTRE) : TYPE_CONFIG.AUTRE;
  const alreadySoldee = penalite?.statut === 'SOLDEE';
  const isContestee   = penalite?.statut === 'CONTESTEE';

  const formatDate = (dateString: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 py-8 px-4">

      {/* Back */}
      <button
        onClick={() => navigate('/client/penalties')}
        className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-800 transition-colors font-medium"
      >
        <ArrowLeft size={16} /> Mes pénalités
      </button>

      {/* Card */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-lg overflow-hidden">

        {/* Top bar — red for warning */}
        <div className="h-1.5 w-full bg-gradient-to-r from-rose-500 to-orange-500" />

        <div className="p-7 space-y-6">

          {/* Header */}
          <div className="flex items-center gap-4">
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${cfg.bg} ${cfg.color}`}>
              {cfg.icon}
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900">Payer ma pénalité</h1>
              <p className="text-xs text-slate-400 mt-0.5">
                {cfg.label} · Location #{penalite?.location_id}
              </p>
            </div>
            <span className="ml-auto px-2 py-1 bg-indigo-50 text-indigo-600 text-[9px] font-black rounded-lg border border-indigo-200 uppercase tracking-wider">
              Stripe Test
            </span>
          </div>

          {/* Detailed Calculation Section (from mockup) */}
          {penalite && penalite.type_penalite === 'RETARD' && location && (
            <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
              <div className="bg-slate-800 py-3 px-4 text-center">
                <p className="text-xs font-bold text-slate-100 tracking-wider uppercase">
                  Détail du calcul — Location #{location.id}
                </p>
              </div>
              
              <div className="divide-y divide-slate-100">
                {/* Row 1: Prix / Jour */}
                <div className="p-4 flex justify-between items-center bg-white">
                  <div>
                    <p className="text-xs font-bold text-slate-500 mb-1 flex items-center gap-1">
                      <span className="text-[10px] w-3 h-3 rounded-full border border-slate-300 flex items-center justify-center">1</span> PRIX / JOUR
                    </p>
                    <p className="text-xs text-slate-400 font-mono">
                      ({fmt(location.montant_ttc)} ÷ {location.duree_jours} jours)
                    </p>
                  </div>
                  <p className="text-sm font-bold text-indigo-600">
                    {fmt(location.montant_ttc / location.duree_jours)}/j
                  </p>
                </div>

                {/* Row 2: Jours de retard */}
                <div className="p-4 flex justify-between items-center bg-white">
                  <div>
                    <p className="text-xs font-bold text-slate-500 mb-1 flex items-center gap-1">
                      <span className="text-[10px] w-3 h-3 rounded-full border border-slate-300 flex items-center justify-center">2</span> JOURS DE RETARD
                    </p>
                    <p className="text-xs text-slate-400">
                      Depuis le {formatDate(location.date_fin)}
                    </p>
                  </div>
                  <p className="text-sm font-bold text-amber-600">
                    {penalite.jours_retard} jour(s)
                  </p>
                </div>

                {/* Row 3: Pénalité Brute */}
                <div className="p-4 flex justify-between items-center bg-rose-50/50">
                  <div>
                    <p className="text-xs font-bold text-rose-600 mb-1 flex items-center gap-1">
                      <span className="text-[10px] w-3 h-3 rounded-full border border-rose-300 flex items-center justify-center">3</span> PÉNALITÉ BRUTE
                    </p>
                    <p className="text-xs text-rose-500 font-mono">
                      {(location.montant_ttc / location.duree_jours).toFixed(2)} × {penalite.jours_retard} × {(penalite.taux_retard_pct ? parseFloat(penalite.taux_retard_pct) / 100 : 2)}
                    </p>
                  </div>
                  <p className="text-sm font-bold text-rose-600">
                    − {fmt(penalite.montant)}
                  </p>
                </div>

                {/* Row 4: Caution */}
                <div className="p-4 flex justify-between items-center bg-white">
                  <div>
                    <p className="text-xs font-bold text-slate-500 mb-1 flex items-center gap-1">
                      <span className="text-[10px] w-3 h-3 rounded-full border border-slate-300 flex items-center justify-center">4</span> CAUTION (GARANTIE)
                    </p>
                    <p className="text-xs text-slate-400">
                      Retenue contractuelle
                    </p>
                  </div>
                  <p className="text-sm font-bold text-emerald-600">
                    {fmt(location.montant_caution)}
                  </p>
                </div>

                {/* Row 5: Solde */}
                <div className="p-4 flex justify-between items-center bg-rose-50/50">
                  <div>
                    <p className="text-xs font-bold text-rose-600 mb-1">
                      SOLDE CAUTION APRÈS PÉNALITÉ
                    </p>
                    <p className="text-xs text-rose-500 font-mono">
                      {parseFloat(location.montant_caution).toFixed(2)} − {penalite.montant}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-black text-rose-600 mb-1">
                      {parseFloat(location.montant_caution) - parseFloat(penalite.montant) < 0 ? '-' : ''}{fmt(Math.abs(parseFloat(location.montant_caution) - parseFloat(penalite.montant)))}
                    </p>
                    {parseFloat(location.montant_caution) - parseFloat(penalite.montant) < 0 && (
                      <span className="inline-flex items-center gap-1 bg-rose-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider">
                        <AlertTriangle size={10} /> Procédure légale requise
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Fallback detail view for non-retard penalties or loading location */}
          {penalite && (penalite.type_penalite !== 'RETARD' || !location) && (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 space-y-3">
              <p className="text-[10px] font-black text-rose-400 uppercase tracking-widest">Détail de la pénalité</p>

              <div className="flex justify-between items-center">
                <span className="text-sm text-slate-600">Type</span>
                <span className="text-sm font-bold text-slate-800">{cfg.label}</span>
              </div>

              {penalite.jours_retard > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-600">Jours de retard</span>
                  <span className="inline-flex items-center gap-1 text-sm font-black text-rose-700 bg-white border border-rose-200 px-2 py-0.5 rounded-lg">
                    <Clock size={12} /> {penalite.jours_retard} jour{penalite.jours_retard > 1 ? 's' : ''}
                  </span>
                </div>
              )}

              <div className="border-t border-rose-200 pt-3 flex justify-between items-center">
                <span className="text-sm font-semibold text-rose-700">Montant à régler</span>
                <span className="text-2xl font-black text-rose-600">{fmt(penalite.montant)}</span>
              </div>
            </div>
          )}

          {/* Test card */}
          <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 space-y-1">
            <p className="text-xs font-bold text-indigo-700">🧪 Carte de test Stripe</p>
            <p className="text-xs text-indigo-600">Numéro : <span className="font-mono font-bold">4242 4242 4242 4242</span></p>
            <p className="text-xs text-indigo-600">Date : <span className="font-mono font-bold">12/29</span> · CVC : <span className="font-mono font-bold">123</span></p>
          </div>

          {/* Success */}
          {successMsg && (
            <div className="flex items-start gap-3 bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
              <CheckCircle size={18} className="text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-emerald-700">{successMsg}</p>
                <p className="text-xs text-emerald-600 mt-0.5">Redirection vers vos pénalités dans 3 secondes…</p>
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="flex items-start gap-3 bg-rose-50 border border-rose-200 rounded-2xl p-4">
              <AlertCircle size={18} className="text-rose-500 shrink-0 mt-0.5" />
              <p className="text-sm font-medium text-rose-700">{error}</p>
            </div>
          )}

          {/* Already paid / contested */}
          {alreadySoldee && !successMsg && (
            <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
              <CheckCircle size={20} className="text-emerald-500" />
              <p className="text-sm font-bold text-emerald-700">Cette pénalité est déjà soldée ✅</p>
            </div>
          )}

          {isContestee && (
            <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-2xl p-4">
              <AlertTriangle size={20} className="text-amber-500" />
              <p className="text-sm font-bold text-amber-700">Cette pénalité est en cours de contestation.</p>
            </div>
          )}

          {/* Pay button */}
          {!alreadySoldee && !isContestee && !successMsg && (
            <button
              onClick={handlePay}
              disabled={paying || !penalite}
              className="w-full flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-black py-4 rounded-2xl transition-colors shadow-lg shadow-rose-100 text-sm"
            >
              {paying ? (
                <><Loader2 size={18} className="animate-spin" /> Traitement en cours…</>
              ) : (
                <><CreditCard size={18} /> Payer {penalite ? fmt(penalite.montant) : '—'}</>
              )}
            </button>
          )}

          <div className="flex items-center justify-center gap-1.5 text-slate-400">
            <Shield size={12} />
            <p className="text-[11px]">Paiement sécurisé via Stripe</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ClientPenaltyPaymentPage;
