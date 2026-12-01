// src/pages/client/ClientNonDeliveryClaimPage.tsx
// Réclamation pour équipement non livré — Sprint 4
// Flow :
//   1. Étape 1 — Affiche la situation (jours perdus, montant payé)
//   2. Étape 2 — Le client choisit ce qu'il veut :
//      a. Remboursement des jours perdus
//      b. Prolongation de la location
//      c. Annulation totale + remboursement intégral
//   3. Étape 3 — Récapitulatif + confirmation
//   4. Succès — Dossier soumis

import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, AlertTriangle, Calendar, DollarSign,
  RefreshCw, XCircle, CheckCircle, Loader2,
  AlertCircle, Info, ArrowRight, FileText,
} from 'lucide-react';
import axios from 'axios';

// ── Instance Axios ─────────────────────────────────────────────────────────────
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

// ── Types ──────────────────────────────────────────────────────────────────────
interface LocationMini {
  id: number;
  date_debut: string;
  date_fin: string;
  montant_ttc: string;
  montant_caution: string;
  frais_livraison: string;
  taux_tva: string;
  statut: string;
}

// Choix possibles pour la demande client
type ClaimType = 'REMBOURSEMENT_JOURS' | 'PROLONGATION' | 'ANNULATION_TOTALE';

// ── Helpers ────────────────────────────────────────────────────────────────────
const fmt = (n: number | string) =>
  `${parseFloat(String(n)).toFixed(2)} DT`;

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

// Compte les jours calendaires entre deux dates (inclusif)
const countDays = (from: Date, to: Date): number => {
  const diff = to.getTime() - from.getTime();
  return Math.max(0, Math.ceil(diff / 86_400_000));
};

// ── Indicateur d'étapes ────────────────────────────────────────────────────────
const StepDot: React.FC<{
  n: number;
  active: boolean;
  done: boolean;
  label: string;
}> = ({ n, active, done, label }) => (
  <div className="flex flex-col items-center gap-1">
    <div
      className={`
        w-8 h-8 rounded-full flex items-center justify-center text-xs font-black transition-all duration-300
        ${done
          ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-200'
          : active
          ? 'bg-orange-500 text-white shadow-sm shadow-orange-200 ring-4 ring-orange-100'
          : 'bg-slate-100 text-slate-400'}
      `}
    >
      {done ? <CheckCircle size={14} /> : n}
    </div>
    <span
      className={`text-[10px] font-bold uppercase tracking-wide hidden sm:block ${
        active ? 'text-orange-600' : done ? 'text-emerald-600' : 'text-slate-400'
      }`}
    >
      {label}
    </span>
  </div>
);

const StepBar: React.FC<{ step: number }> = ({ step }) => (
  <div className="flex items-center gap-2 mb-8">
    <StepDot n={1} active={step === 1} done={step > 1} label="Situation" />
    <div className={`flex-1 h-0.5 rounded-full transition-all duration-500 ${step > 1 ? 'bg-emerald-400' : 'bg-slate-100'}`} />
    <StepDot n={2} active={step === 2} done={step > 2} label="Demande" />
    <div className={`flex-1 h-0.5 rounded-full transition-all duration-500 ${step > 2 ? 'bg-emerald-400' : 'bg-slate-100'}`} />
    <StepDot n={3} active={step === 3} done={step > 3} label="Confirmation" />
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// Page principale
// ─────────────────────────────────────────────────────────────────────────────
const ClientNonDeliveryClaimPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [loc, setLoc]         = useState<LocationMini | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');

  // Machine d'états : étapes 1 → 2 → 3 → succès
  const [step, setStep]           = useState(1);
  const [claimType, setClaimType] = useState<ClaimType | ''>('');
  const [comment, setComment]     = useState('');
  const [submitLoading, setSubmit] = useState(false);
  const [submitMsg, setSubmitMsg]  = useState('');
  const [submitOk, setSubmitOk]    = useState(false);

  // ── Chargement de la location ──────────────────────────────────────────────
  useEffect(() => {
    if (!id) return;
    api
      .get(`/api/location_externe/demandes/${id}/`)
      .then((r) => setLoc(r.data))
      .catch(() => setError('Location introuvable.'))
      .finally(() => setLoading(false));
  }, [id]);

  // ── Calculs : jours non livrés et montants ─────────────────────────────────
  const calcul = useMemo(() => {
    if (!loc) return null;

    const today       = new Date();
    const dateDebut   = new Date(loc.date_debut);
    const dateFin     = new Date(loc.date_fin);
    const montantTotal     = parseFloat(loc.montant_ttc);
    const fraisLivraison   = parseFloat(loc.frais_livraison || '0');
    const montantLocation  = montantTotal - fraisLivraison; // On isole le prix de la location seule
    
    const dureeTotale  = countDays(dateDebut, dateFin) || 1;

    // Jours perdus = depuis le début jusqu'à aujourd'hui (non livrés)
    const joursNonLivres = countDays(dateDebut, today > dateFin ? dateFin : today);

    // Montant journalier = montant de la location / durée totale
    const montantJour = montantLocation / dureeTotale;

    // Montant à rembourser pour les jours perdus (uniquement sur le prix de la location)
    const montantJoursPerdus = parseFloat((montantJour * joursNonLivres).toFixed(2));

    // Nouvelle date de fin si prolongation
    const newDateFin = new Date(dateFin);
    newDateFin.setDate(newDateFin.getDate() + joursNonLivres);

    return {
      joursNonLivres,
      montantJoursPerdus,
      montantTotal,
      fraisLivraison,
      montantLocation,
      dureeTotale,
      montantJour,
      newDateFin,
    };
  }, [loc]);

  // ── Libellés et montants selon le choix ───────────────────────────────────
  const claimDetails = useMemo(() => {
    if (!calcul) return null;
    switch (claimType) {
      case 'REMBOURSEMENT_JOURS':
        return {
          label: 'Remboursement des jours perdus',
          montant: fmt(calcul.montantJoursPerdus),
          description: `Remboursement de ${calcul.joursNonLivres} jour(s) non utilisé(s)`,
        };
      case 'PROLONGATION':
        return {
          label: 'Prolongation de la location',
          montant: '—',
          description: `Nouvelle date de fin : ${fmtDate(calcul.newDateFin.toISOString())}`,
        };
      case 'ANNULATION_TOTALE':
        return {
          label: 'Annulation + remboursement total',
          montant: fmt(calcul.montantTotal),
          description: 'Annulation du contrat et remboursement intégral',
        };
      default:
        return null;
    }
  }, [claimType, calcul]);

  // ── Soumission ─────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!id || !calcul || !claimType) return;
    setSubmit(true);
    try {
      let rawMontant = 0;
      if (claimType === 'REMBOURSEMENT_JOURS') rawMontant = calcul.montantJoursPerdus;
      else if (claimType === 'ANNULATION_TOTALE') rawMontant = calcul.montantTotal;

      await api.post(`/api/location_externe/demandes/${id}/reclamer_non_livraison/`, {
        type_reclamation: claimType,
        jours_non_livres: calcul.joursNonLivres,
        montant_reclame: rawMontant,
        commentaire: comment,
      });
      setSubmitOk(true);
      setSubmitMsg('Votre réclamation a été soumise avec succès.');
    } catch (e: any) {
      setSubmitMsg(e?.response?.data?.error ?? 'Erreur lors de la soumission.');
    } finally {
      setSubmit(false);
    }
  };

  // ── Gardes ────────────────────────────────────────────────────────────────
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <Loader2 size={32} className="animate-spin text-orange-400" />
    </div>
  );

  if (error || !loc || !calcul) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4">
      <AlertCircle size={36} className="text-rose-400" />
      <p className="text-sm text-rose-500 font-medium">{error || 'Location introuvable.'}</p>
      <button
        onClick={() => navigate(-1)}
        className="text-sm text-indigo-600 hover:underline font-semibold"
      >
        ← Retour
      </button>
    </div>
  );

  // ── Rendu ─────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-orange-50/20 to-amber-50/20 px-4 py-8 sm:px-8">
      <div className="max-w-2xl mx-auto">

        {/* Retour */}
        <button
          onClick={() => navigate(`/client/rentals/${id}`)}
          className="flex items-center gap-2 text-sm text-slate-400 hover:text-slate-700 font-semibold mb-6 transition-colors"
        >
          <ArrowLeft size={15} /> Retour à la location
        </button>

        {/* En-tête */}
        <div className="flex items-center gap-4 mb-8">
          <div className="w-12 h-12 rounded-2xl bg-orange-100 flex items-center justify-center shrink-0">
            <AlertTriangle size={22} className="text-orange-600" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Équipement non livré
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Location <span className="font-bold text-slate-700">#{loc.id}</span> · Signaler un problème de livraison
            </p>
          </div>
        </div>

        {/* Barre d'étapes */}
        <StepBar step={submitOk ? 4 : step} />

        {/* ── ÉTAPE 1 — Situation ──────────────────────────────────────────── */}
        {step === 1 && !submitOk && (
          <div className="space-y-4 animate-fadeIn">

            {/* Résumé de la location */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="bg-gradient-to-r from-slate-50 to-white px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                <Calendar size={15} className="text-slate-400" />
                <h3 className="text-sm font-bold text-slate-800">Votre location</h3>
              </div>
              <div className="p-5 space-y-2">
                <div className="bg-slate-50 rounded-xl px-4 py-3 flex items-center justify-between">
                  <span className="text-xs text-slate-500 flex items-center gap-2">
                    <Calendar size={12} className="text-slate-400" /> Date de début prévue
                  </span>
                  <span className="text-xs font-black text-indigo-700">{fmtDate(loc.date_debut)}</span>
                </div>
                <div className="bg-slate-50 rounded-xl px-4 py-3 flex items-center justify-between">
                  <span className="text-xs text-slate-500 flex items-center gap-2">
                    <Calendar size={12} className="text-slate-400" /> Date de fin prévue
                  </span>
                  <span className="text-xs font-black text-indigo-700">{fmtDate(loc.date_fin)}</span>
                </div>
                <div className="bg-slate-50 rounded-xl px-4 py-3 flex items-center justify-between">
                  <span className="text-xs text-slate-500 flex items-center gap-2">
                    <DollarSign size={12} className="text-slate-400" /> Montant total payé
                  </span>
                  <span className="text-xs font-black text-slate-700">{fmt(loc.montant_ttc)}</span>
                </div>
              </div>
            </div>

            {/* Alerte — jours perdus */}
            <div className="bg-orange-50 border border-orange-200 rounded-xl px-4 py-3 flex items-start gap-3">
              <AlertTriangle size={15} className="text-orange-500 shrink-0 mt-0.5" />
              <p className="text-xs text-orange-800 leading-relaxed">
                La location a débuté le{' '}
                <strong>{fmtDate(loc.date_debut)}</strong> mais l'équipement
                n'a toujours pas été livré. Vous avez perdu{' '}
                <strong>{calcul.joursNonLivres} jour(s) payé(s)</strong> sans
                pouvoir utiliser le matériel.
              </p>
            </div>

            {/* Compteur de jours perdus */}
            <div className="bg-white border border-orange-200 rounded-2xl p-6 flex flex-col items-center gap-2">
              <span className="text-6xl font-black text-orange-500 leading-none">
                {calcul.joursNonLivres}
              </span>
              <span className="text-sm font-semibold text-orange-700">
                jour{calcul.joursNonLivres > 1 ? 's' : ''} payé{calcul.joursNonLivres > 1 ? 's' : ''} sans livraison
              </span>
              <span className="text-xs text-slate-400 mt-1">
                ≈ {fmt(calcul.montantJoursPerdus)} non utilisés
              </span>
            </div>

            {/* Note info */}
            <div className="bg-indigo-50 border border-indigo-100 rounded-xl px-4 py-3 flex items-start gap-3">
              <Info size={15} className="text-indigo-500 shrink-0 mt-0.5" />
              <p className="text-xs text-indigo-700">
                Toute réclamation sera examinée par l'administration dans un délai
                de <strong>5 jours ouvrés</strong>. Munissez-vous de vos justificatifs
                avant de continuer.
              </p>
            </div>

            <button
              onClick={() => setStep(2)}
              className="w-full py-3 bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              Continuer <ArrowRight size={14} />
            </button>
          </div>
        )}

        {/* ── ÉTAPE 2 — Choix de la demande ───────────────────────────────── */}
        {step === 2 && !submitOk && (
          <div className="space-y-4 animate-fadeIn">

            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="bg-gradient-to-r from-slate-50 to-white px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                <FileText size={15} className="text-slate-400" />
                <h3 className="text-sm font-bold text-slate-800">Que souhaitez-vous ?</h3>
              </div>
              <div className="p-5 space-y-3">

                {/* Option A — Remboursement des jours perdus */}
                <button
                  onClick={() => setClaimType('REMBOURSEMENT_JOURS')}
                  className={`w-full text-left group rounded-xl p-4 border-2 transition-all duration-200 flex items-start gap-4
                    ${claimType === 'REMBOURSEMENT_JOURS'
                      ? 'border-emerald-400 bg-emerald-50 shadow-sm shadow-emerald-100'
                      : 'border-slate-100 hover:border-emerald-300 hover:bg-emerald-50/50'}`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors
                    ${claimType === 'REMBOURSEMENT_JOURS' ? 'bg-emerald-100' : 'bg-slate-50 group-hover:bg-emerald-100'}`}>
                    <DollarSign size={18} className="text-emerald-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-black text-slate-800">
                      Remboursement des jours perdus
                    </p>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      Récupérer le montant correspondant aux{' '}
                      <strong className="text-slate-700">{calcul.joursNonLivres} jour(s)</strong> non utilisés.
                    </p>
                    <span className="inline-block mt-2 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                      ≈ {fmt(calcul.montantJoursPerdus)} remboursés
                    </span>
                  </div>
                  {claimType === 'REMBOURSEMENT_JOURS' && (
                    <CheckCircle size={16} className="text-emerald-500 shrink-0 mt-1" />
                  )}
                </button>

                {/* Option B — Prolongation */}
                <button
                  onClick={() => setClaimType('PROLONGATION')}
                  className={`w-full text-left group rounded-xl p-4 border-2 transition-all duration-200 flex items-start gap-4
                    ${claimType === 'PROLONGATION'
                      ? 'border-indigo-400 bg-indigo-50 shadow-sm shadow-indigo-100'
                      : 'border-slate-100 hover:border-indigo-300 hover:bg-indigo-50/50'}`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors
                    ${claimType === 'PROLONGATION' ? 'bg-indigo-100' : 'bg-slate-50 group-hover:bg-indigo-100'}`}>
                    <RefreshCw size={18} className="text-indigo-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-black text-slate-800">
                      Prolonger la location de {calcul.joursNonLivres} jour(s)
                    </p>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      Décaler la date de fin jusqu'au{' '}
                      <strong className="text-slate-700">{fmtDate(calcul.newDateFin.toISOString())}</strong>.
                    </p>
                    <span className="inline-block mt-2 text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-full">
                      Sans frais supplémentaires
                    </span>
                  </div>
                  {claimType === 'PROLONGATION' && (
                    <CheckCircle size={16} className="text-indigo-500 shrink-0 mt-1" />
                  )}
                </button>

                {/* Option C — Annulation totale */}
                <button
                  onClick={() => setClaimType('ANNULATION_TOTALE')}
                  className={`w-full text-left group rounded-xl p-4 border-2 transition-all duration-200 flex items-start gap-4
                    ${claimType === 'ANNULATION_TOTALE'
                      ? 'border-rose-400 bg-rose-50 shadow-sm shadow-rose-100'
                      : 'border-slate-100 hover:border-rose-300 hover:bg-rose-50/50'}`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors
                    ${claimType === 'ANNULATION_TOTALE' ? 'bg-rose-100' : 'bg-slate-50 group-hover:bg-rose-100'}`}>
                    <XCircle size={18} className="text-rose-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-black text-slate-800">
                      Annuler le contrat et remboursement total
                    </p>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      L'équipement n'a jamais été livré — vous souhaitez récupérer
                      la totalité du montant payé.
                    </p>
                    <span className="inline-block mt-2 text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-full">
                      {fmt(calcul.montantTotal)} remboursés
                    </span>
                  </div>
                  {claimType === 'ANNULATION_TOTALE' && (
                    <CheckCircle size={16} className="text-rose-500 shrink-0 mt-1" />
                  )}
                </button>

                {/* Commentaire optionnel */}
                <div className="pt-2">
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">
                    Commentaire (optionnel)
                  </label>
                  <textarea
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Décrivez la situation, tentatives de contact, etc."
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Navigation */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => setStep(1)}
                className="px-5 py-3 bg-white border border-slate-200 text-slate-600 text-xs font-bold rounded-xl hover:bg-slate-50 transition-colors"
              >
                ← Retour
              </button>
              <button
                onClick={() => setStep(3)}
                disabled={!claimType}
                className="flex-1 py-3 bg-orange-500 hover:bg-orange-600 disabled:bg-slate-100 disabled:text-slate-400 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                Continuer <ArrowRight size={14} />
              </button>
            </div>
          </div>
        )}

        {/* ── ÉTAPE 3 — Récapitulatif + confirmation ───────────────────────── */}
        {step === 3 && !submitOk && (
          <div className="space-y-4 animate-fadeIn">

            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="bg-gradient-to-r from-slate-50 to-white px-5 py-4 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-800">Récapitulatif de votre demande</h3>
              </div>
              <div className="p-5 space-y-2">

                <div className="flex justify-between items-center py-2 border-b border-slate-50">
                  <span className="text-xs text-slate-500">Location</span>
                  <span className="text-xs font-semibold text-slate-700">#{loc.id}</span>
                </div>

                <div className="flex justify-between items-center py-2 border-b border-slate-50">
                  <span className="text-xs text-slate-500">Jours non livrés</span>
                  <span className="text-xs font-black text-orange-600">
                    {calcul.joursNonLivres} jour{calcul.joursNonLivres > 1 ? 's' : ''}
                  </span>
                </div>

                <div className="flex justify-between items-center py-2 border-b border-slate-50">
                  <span className="text-xs text-slate-500">Montant total payé</span>
                  <span className="text-xs font-semibold text-slate-700">{fmt(calcul.montantTotal)}</span>
                </div>

                {claimDetails && (
                  <>
                    <div className="flex justify-between items-center py-2 border-b border-slate-50">
                      <span className="text-xs text-slate-500">Type de demande</span>
                      <span className="text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-full">
                        {claimDetails.label}
                      </span>
                    </div>

                    <div className="flex justify-between items-center py-2 border-b border-slate-50">
                      <span className="text-xs text-slate-500">Détail</span>
                      <span className="text-xs font-semibold text-slate-600">{claimDetails.description}</span>
                    </div>

                    {claimDetails.montant !== '—' && (
                      <div className="flex justify-between items-center py-3">
                        <span className="text-sm font-bold text-slate-700">Montant réclamé</span>
                        <span className="text-base font-black text-emerald-600">
                          {claimDetails.montant}
                        </span>
                      </div>
                    )}
                  </>
                )}

                {comment && (
                  <div className="bg-slate-50 rounded-xl px-4 py-3 mt-2">
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-1">
                      Commentaire
                    </p>
                    <p className="text-xs text-slate-600">{comment}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Avertissement */}
            <div className="bg-amber-50 border border-amber-100 rounded-xl px-4 py-3 flex items-start gap-3">
              <AlertCircle size={15} className="text-amber-500 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-800">
                En confirmant, votre dossier sera transmis à l'administration qui statuera
                dans un délai de <strong>5 jours ouvrés</strong>. Vous serez notifié par
                email dès qu'une décision sera prise.
              </p>
            </div>

            {/* Message d'erreur éventuel */}
            {submitMsg && !submitOk && (
              <p className="text-xs font-semibold text-rose-500 text-center">{submitMsg}</p>
            )}

            {/* Navigation */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => setStep(2)}
                className="px-5 py-3 bg-white border border-slate-200 text-slate-600 text-xs font-bold rounded-xl hover:bg-slate-50 transition-colors"
              >
                ← Modifier
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitLoading}
                className="flex-1 py-3 bg-rose-600 hover:bg-rose-700 disabled:bg-slate-100 disabled:text-slate-400 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {submitLoading
                  ? <Loader2 size={14} className="animate-spin" />
                  : <AlertTriangle size={14} />
                }
                Soumettre la réclamation
              </button>
            </div>
          </div>
        )}

        {/* ── SUCCÈS ────────────────────────────────────────────────────────── */}
        {submitOk && (
          <div className="animate-fadeIn">
            <div className="bg-white rounded-2xl border border-emerald-200 shadow-sm overflow-hidden">
              <div className="px-6 py-10 flex flex-col items-center gap-4 text-center">
                <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center">
                  <CheckCircle size={32} className="text-emerald-500" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-800">Réclamation soumise !</h3>
                  <p className="text-sm text-slate-500 mt-2 max-w-sm">
                    Votre dossier a été transmis à l'administration.
                    Vous recevrez une réponse dans un délai de{' '}
                    <strong>5 jours ouvrés</strong>.
                  </p>
                </div>
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 w-full text-left">
                  <p className="text-xs text-emerald-700 font-semibold">{submitMsg}</p>
                </div>
                <button
                  onClick={() => navigate(`/client/penalties`)}
                  className="mt-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-colors"
                >
                  Voir dans mes réclamations
                </button>
              </div>
            </div>
          </div>
        )}

      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn { animation: fadeIn 0.25s ease-out both; }
      `}</style>
    </div>
  );
};

export default ClientNonDeliveryClaimPage;