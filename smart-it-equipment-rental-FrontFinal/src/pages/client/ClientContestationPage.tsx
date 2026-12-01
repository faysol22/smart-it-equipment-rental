// src/pages/client/ClientContestPenaltyPage.tsx
// Penalty contestation — Sprint 4
// Flow:
//   1. Choose penalty type (retard livraison | dégradation équipement)
//   2a. Retard livraison  → pick return date → system calculates extra days + frais → shows caution impact → submit
//   2b. Dégradation       → redirects to equipment degradation contestation page

import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, ShieldAlert, Truck, Wrench,
  Calendar, Calculator, AlertCircle, CheckCircle,
  Loader2, ChevronRight, Info, ArrowRight,
} from 'lucide-react';
import axios from 'axios';

// ── Axios instance ────────────────────────────────────────────────────────────
const api = axios.create({ baseURL: 'http://localhost:8000' });
api.interceptors.request.use((cfg) => {
  try {
    const auth = localStorage.getItem('it-park-auth');
    if (auth) {
      const token = JSON.parse(auth)?.state?.accessToken;
      if (token) cfg.headers.Authorization = `Bearer ${token}`;
    }
  } catch {}
  return cfg;
});

// ── Types ─────────────────────────────────────────────────────────────────────
interface LocationMini {
  id: number;
  date_fin: string;
  montant_caution: string;
  frais_livraison: string;
  montant_ht: string;
  taux_tva: string;
  statut: string;
  penalite_retard?: string | null;
  penalite_retard_jours?: number | null;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmt = (n: number | string) =>
  `${parseFloat(String(n)).toFixed(2)} DT`;

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });

const countWorkdays = (from: Date, to: Date): number => {
  let count = 0;
  const cur = new Date(from);
  cur.setHours(0, 0, 0, 0);
  const end = new Date(to);
  end.setHours(0, 0, 0, 0);
  while (cur <= end) {
    const d = cur.getDay();
    if (d !== 0 && d !== 6) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return count;
};

// ── Step indicator ────────────────────────────────────────────────────────────
const StepDot: React.FC<{ n: number; active: boolean; done: boolean; label: string }> = ({
  n, active, done, label,
}) => (
  <div className="flex flex-col items-center gap-1">
    <div className={`
      w-8 h-8 rounded-full flex items-center justify-center text-xs font-black transition-all duration-300
      ${done  ? 'bg-emerald-500 text-white shadow-md shadow-emerald-200'
       : active ? 'bg-rose-600 text-white shadow-md shadow-rose-200 ring-4 ring-rose-100'
       : 'bg-slate-100 text-slate-400'}
    `}>
      {done ? <CheckCircle size={14} /> : n}
    </div>
    <span className={`text-[10px] font-bold uppercase tracking-wide hidden sm:block ${
      active ? 'text-rose-600' : done ? 'text-emerald-600' : 'text-slate-400'
    }`}>{label}</span>
  </div>
);

const StepBar: React.FC<{ step: number }> = ({ step }) => (
  <div className="flex items-center gap-2 mb-8">
    <StepDot n={1} active={step === 1} done={step > 1} label="Type" />
    <div className={`flex-1 h-0.5 rounded-full transition-all duration-500 ${step > 1 ? 'bg-emerald-400' : 'bg-slate-100'}`} />
    <StepDot n={2} active={step === 2} done={step > 2} label="Détails" />
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────
const ClientContestPenaltyPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [loc, setLoc]       = useState<LocationMini | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState('');

  // Step machine  1 → 2
  const [step, setStep]         = useState(1);
  const [penaltyType, setPenalty] = useState<'RETARD' | 'DEGRADATION' | ''>('');

  // Retard flow
  const [returnDate, setReturnDate] = useState('');
  const [submitLoading, setSubmit]  = useState(false);
  const [submitMsg, setSubmitMsg]   = useState('');
  const [submitOk, setSubmitOk]     = useState(false);
  const [justification, setJustif]  = useState('');

  // ── Fetch location ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!id) return;
    api.get(`/api/location_externe/demandes/${id}/`)
      .then(r => setLoc(r.data))
      .catch(() => setError('Location introuvable.'))
      .finally(() => setLoading(false));
  }, [id]);

  // ── Retard calculation ─────────────────────────────────────────────────────
  const retardCalc = useMemo(() => {
    if (!loc || !returnDate) return null;
    const expectedEnd = new Date(loc.date_fin);
    const actual      = new Date(returnDate);
    if (actual <= expectedEnd) return null;

    const fraisJour   = parseFloat(loc.montant_ht);
    const jourRetard  = countWorkdays(new Date(expectedEnd.getTime() + 86_400_000), actual);
    if (jourRetard <= 0) return null;

    const penalite    = fraisJour * jourRetard;
    const tva         = penalite * (parseFloat(loc.taux_tva) / 100);
    const penaliteTtc = penalite + tva;
    const caution     = parseFloat(loc.montant_caution);
    const restCaution = Math.max(0, caution - penaliteTtc);

    return { jourRetard, fraisJour, penalite, tva, penaliteTtc, caution, restCaution };
  }, [loc, returnDate]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleChooseType = (t: 'RETARD' | 'DEGRADATION') => {
    setPenalty(t);
    if (t === 'DEGRADATION') {
      navigate(`/client/rentals/${id}/contester/degradation`);
      return;
    }
    if (t === 'RETARD') {
      navigate(`/client/rentals/${id}/non-delivery-claim`);
      return;
    }
    setStep(2);
  };

  const handleSubmit = async () => {
    if (!id || !retardCalc) return;
    setSubmit(true);
    try {
      await api.post(`/api/location_externe/demandes/${id}/contester_penalite/`, {
        type_penalite: 'RETARD_LIVRAISON',
        date_retour_reel: returnDate,
        jours_retard: retardCalc.jourRetard,
        montant_penalite: retardCalc.penaliteTtc.toFixed(2),
        justification,
      });
      setSubmitOk(true);
      setSubmitMsg('Votre contestation a été soumise avec succès.');
    } catch (e: any) {
      setSubmitMsg(e?.response?.data?.error ?? 'Erreur lors de la soumission.');
    } finally {
      setSubmit(false);
    }
  };

  // ── Guards ─────────────────────────────────────────────────────────────────
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <Loader2 size={32} className="animate-spin text-rose-400" />
    </div>
  );

  if (error || !loc) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4">
      <AlertCircle size={36} className="text-rose-400" />
      <p className="text-sm text-rose-500 font-medium">{error || 'Location introuvable.'}</p>
      <button onClick={() => navigate(-1)} className="text-sm text-indigo-600 hover:underline font-semibold">
        ← Retour
      </button>
    </div>
  );

  const minReturnDate = new Date(loc.date_fin);
  minReturnDate.setDate(minReturnDate.getDate() + 1);
  const minReturnStr = minReturnDate.toISOString().split('T')[0];

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-rose-50/20 to-indigo-50/30 px-4 py-8 sm:px-8">
      <div className="max-w-2xl mx-auto">

        {/* Back */}
        <button
          onClick={() => navigate(`/client/rentals/${id}`)}
          className="flex items-center gap-2 text-sm text-slate-400 hover:text-slate-700 font-semibold mb-6 transition-colors"
        >
          <ArrowLeft size={15} /> Retour à la location
        </button>

        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <div className="w-12 h-12 rounded-2xl bg-rose-100 flex items-center justify-center shrink-0">
            <ShieldAlert size={22} className="text-rose-600" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Contester une pénalité
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Location <span className="font-bold text-slate-700">#{loc.id}</span>
            </p>
          </div>
        </div>

        {/* Step bar */}
        <StepBar step={step} />

        {/* ── STEP 1 — Choose penalty type ─────────────────────────────────── */}
        {step === 1 && (
          <div className="space-y-4 animate-fadeIn">
            <p className="text-sm font-semibold text-slate-600 mb-4">
              Quel type de pénalité souhaitez-vous contester ?
            </p>

            {/* Card — Retard de livraison */}
            <button
              onClick={() => handleChooseType('RETARD')}
              className="w-full text-left group bg-white border-2 border-slate-100 hover:border-amber-400 rounded-2xl p-5 transition-all duration-200 hover:shadow-lg hover:shadow-amber-100 flex items-start gap-4"
            >
              <div className="w-12 h-12 rounded-xl bg-amber-50 group-hover:bg-amber-100 flex items-center justify-center shrink-0 transition-colors">
                <Truck size={22} className="text-amber-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-black text-slate-800 group-hover:text-amber-700 transition-colors">
                  Retard de restitution
                </p>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Vous avez retourné le matériel après la date prévue. Le système calculera
                  les jours de retard et ajoutera les frais correspondants à votre caution.
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <span className="text-[11px] font-bold text-amber-600 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                    Frais de retard sur caution
                  </span>
                </div>
              </div>
              <ChevronRight size={18} className="text-slate-300 group-hover:text-amber-500 shrink-0 mt-1 transition-colors" />
            </button>

            {/* Card — Dégradation équipement */}
            <button
              onClick={() => handleChooseType('DEGRADATION')}
              className="w-full text-left group bg-white border-2 border-slate-100 hover:border-rose-400 rounded-2xl p-5 transition-all duration-200 hover:shadow-lg hover:shadow-rose-100 flex items-start gap-4"
            >
              <div className="w-12 h-12 rounded-xl bg-rose-50 group-hover:bg-rose-100 flex items-center justify-center shrink-0 transition-colors">
                <Wrench size={22} className="text-rose-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-black text-slate-800 group-hover:text-rose-700 transition-colors">
                  Dégradation d'équipement
                </p>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Une pénalité a été appliquée suite à un dommage constaté sur le matériel loué.
                  Contestez avec vos justificatifs (photos, rapports, etc.).
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <span className="text-[11px] font-bold text-rose-600 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-full">
                    Formulaire dédié équipements
                  </span>
                  <span className="text-[11px] font-bold text-slate-400 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-full">
                    Redirection →
                  </span>
                </div>
              </div>
              <ChevronRight size={18} className="text-slate-300 group-hover:text-rose-500 shrink-0 mt-1 transition-colors" />
            </button>

            {/* Info note */}
            <div className="bg-indigo-50 border border-indigo-100 rounded-xl px-4 py-3 flex items-start gap-3">
              <Info size={15} className="text-indigo-500 shrink-0 mt-0.5" />
              <p className="text-xs text-indigo-700">
                Toute contestation sera examinée par l'administration dans un délai de 5 jours ouvrés.
                Assurez-vous de disposer de tous vos justificatifs avant de soumettre.
              </p>
            </div>
          </div>
        )}

        {/* ── STEP 2 — Details + Summary + Submit ──────────────────────────── */}
        {step === 2 && penaltyType === 'RETARD' && (
          <div className="space-y-5 animate-fadeIn">

            {submitOk ? (
              /* ── Success ── */
              <div className="bg-white rounded-2xl border border-emerald-200 shadow-sm overflow-hidden">
                <div className="px-6 py-8 flex flex-col items-center gap-4 text-center">
                  <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center">
                    <CheckCircle size={32} className="text-emerald-500" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-slate-800">Contestation soumise !</h3>
                    <p className="text-sm text-slate-500 mt-2 max-w-sm">
                      Votre dossier de contestation a été transmis à l'administration.
                      Vous recevrez une réponse dans un délai de <strong>5 jours ouvrés</strong>.
                    </p>
                  </div>
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 w-full text-left">
                    <p className="text-xs text-emerald-700 font-semibold">{submitMsg}</p>
                  </div>
                  <button
                    onClick={() => navigate(`/client/rentals/${id}`)}
                    className="mt-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-colors"
                  >
                    Retour à la location
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Date picker */}
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                  <div className="bg-gradient-to-r from-slate-50 to-white px-5 py-4 border-b border-slate-100">
                    <h3 className="text-sm font-bold text-slate-800">Date de retour réel</h3>
                  </div>
                  <div className="p-5 space-y-4">
                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <Calendar size={14} className="text-amber-500 shrink-0" />
                      Date de fin prévue :
                      <span className="font-bold text-slate-700">{fmtDate(loc.date_fin)}</span>
                    </div>
                    <input
                      type="date"
                      min={minReturnStr}
                      value={returnDate}
                      onChange={e => setReturnDate(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-300 focus:border-rose-400 transition"
                    />
                    {returnDate && !retardCalc && (
                      <p className="text-xs text-amber-600 font-semibold flex items-center gap-2">
                        <AlertCircle size={13} />
                        La date sélectionnée ne génère pas de retard par rapport à la date de fin prévue.
                      </p>
                    )}
                  </div>
                </div>

                {/* Calculation result */}
                {retardCalc && (
                  <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden animate-fadeIn">
                    <div className="bg-gradient-to-r from-amber-50 to-white px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                      <Calculator size={15} className="text-amber-600" />
                      <h3 className="text-sm font-bold text-slate-800">Calcul des pénalités</h3>
                    </div>
                    <div className="p-5 space-y-3">
                      <div className="flex justify-between items-center py-2 border-b border-slate-50">
                        <span className="text-xs text-slate-500">Jours de retard (ouvrés)</span>
                        <span className="text-xs font-bold text-rose-600">{retardCalc.jourRetard} jour{retardCalc.jourRetard > 1 ? 's' : ''}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-slate-50">
                        <span className="text-xs text-slate-500">Frais / jour HT</span>
                        <span className="text-xs font-semibold text-slate-700">{fmt(retardCalc.fraisJour)}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-slate-50">
                        <span className="text-xs text-slate-500">Pénalité HT</span>
                        <span className="text-xs font-semibold text-slate-700">{fmt(retardCalc.penalite)}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-slate-50">
                        <span className="text-xs text-slate-500">TVA ({loc.taux_tva}%)</span>
                        <span className="text-xs font-semibold text-slate-700">{fmt(retardCalc.tva)}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-slate-50">
                        <span className="text-xs text-slate-500">Pénalité TTC</span>
                        <span className="text-xs font-black text-rose-600">{fmt(retardCalc.penaliteTtc)}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-slate-50">
                        <span className="text-xs text-slate-500">Caution initiale</span>
                        <span className="text-xs font-semibold text-slate-700">{fmt(retardCalc.caution)}</span>
                      </div>
                      <div className="flex justify-between items-center py-3">
                        <span className="text-sm font-bold text-slate-700">Caution restituée estimée</span>
                        <span className={`text-base font-black ${retardCalc.restCaution > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {fmt(retardCalc.restCaution)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Justification */}
                {retardCalc && (
                  <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden animate-fadeIn">
                    <div className="bg-gradient-to-r from-slate-50 to-white px-5 py-4 border-b border-slate-100">
                      <h3 className="text-sm font-bold text-slate-800">Justification <span className="text-slate-400 font-normal">(optionnelle)</span></h3>
                    </div>
                    <div className="p-5">
                      <textarea
                        rows={3}
                        value={justification}
                        onChange={e => setJustif(e.target.value)}
                        placeholder="Expliquez brièvement les circonstances du retard…"
                        className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-300 focus:border-rose-400 transition resize-none"
                      />
                    </div>
                  </div>
                )}

                {/* Warning */}
                {retardCalc && (
                  <div className="bg-rose-50 border border-rose-100 rounded-xl px-4 py-3 flex items-start gap-3">
                    <AlertCircle size={15} className="text-rose-500 shrink-0 mt-0.5" />
                    <p className="text-xs text-rose-700">
                      En confirmant, vous acceptez le calcul des pénalités de retard. Cette contestation sera
                      examinée par l'administration qui statuera définitivement.
                    </p>
                  </div>
                )}

                {submitMsg && !submitOk && (
                  <p className="text-xs font-semibold text-rose-500 text-center">{submitMsg}</p>
                )}

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setStep(1)}
                    className="px-5 py-3 bg-white border border-slate-200 text-slate-600 text-xs font-bold rounded-xl hover:bg-slate-50 transition-colors"
                  >
                    ← Retour
                  </button>
                  <button
                    onClick={handleSubmit}
                    disabled={!retardCalc || submitLoading}
                    className="flex-1 py-3 bg-rose-600 hover:bg-rose-700 disabled:bg-slate-100 disabled:text-slate-400 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
                  >
                    {submitLoading
                      ? <Loader2 size={14} className="animate-spin" />
                      : <ShieldAlert size={14} />
                    }
                    Soumettre la contestation
                  </button>
                </div>
              </>
            )}
          </div>
        )}

      </div>

      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fadeIn { animation: fadeIn 0.25s ease-out both; }
      `}</style>
    </div>
  );
};

export default ClientContestPenaltyPage;