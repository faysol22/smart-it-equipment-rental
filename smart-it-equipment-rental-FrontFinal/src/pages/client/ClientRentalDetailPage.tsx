// src/pages/client/ClientRentalDetailPage.tsx
// Sprint 4 — US 4.1 / 4.4 / 4.5 — Détail d'une location externe

import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Package, Calendar, CreditCard, FileText,
  CheckCircle, Clock, AlertCircle, Loader2, Send,
  PenLine, Euro, CalendarPlus, ShieldAlert,
  ImageOff, Computer,
} from 'lucide-react';
import { getMediaUrl } from '@/lib/utils';
import {
  getDemande, genererContrat, signerContrat, initierPaiement,
  prolongerLocation,
  LocationExterneDetail,
} from '@/services/locationExterneApi';

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmt  = (n: string | number) => `${parseFloat(String(n)).toFixed(2)} dt`;
const fmtD = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });

const STATUT_COLOR: Record<string, string> = {
  EN_ATTENTE_VALIDATION: 'bg-amber-100 text-amber-800',
  VALIDEE:               'bg-indigo-100 text-indigo-800',
  REFUSEE:               'bg-rose-100 text-rose-700',
  ACTIVE:                'bg-emerald-100 text-emerald-800',
  TERMINEE:              'bg-slate-100 text-slate-600',
  ANNULEE:               'bg-slate-100 text-slate-400',
  EN_ATTENTE_PAIEMENT:   'bg-amber-100 text-amber-800',
  PAYEE:                 'bg-emerald-100 text-emerald-800',
};
const STATUT_LABEL: Record<string, string> = {
  EN_ATTENTE_VALIDATION: '⏳ En attente de validation',
  VALIDEE:               '✅ Validée',
  REFUSEE:               '❌ Refusée',
  ACTIVE:                '🟢 Active',
  TERMINEE:              '✔ Terminée',
  ANNULEE:               '🚫 Annulée',
  EN_ATTENTE_PAIEMENT:   '💳 En attente de paiement',
  PAYEE:                 '💚 Payée',
};

// ── Section card ──────────────────────────────────────────────────────────────
const Section: React.FC<{
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  accent?: string;
}> = ({ title, icon, children, accent = 'from-indigo-50' }) => (
  <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
    <div className={`bg-gradient-to-r ${accent} to-white px-5 py-4 border-b border-slate-100 flex items-center gap-2`}>
      <span className="text-indigo-500">{icon}</span>
      <h3 className="text-sm font-bold text-slate-800">{title}</h3>
    </div>
    <div className="p-5">{children}</div>
  </div>
);

// ── Row ───────────────────────────────────────────────────────────────────────
const Row: React.FC<{ label: string; value: React.ReactNode; highlight?: boolean }> = ({ label, value, highlight }) => (
  <div className="flex justify-between items-center py-2 border-b border-slate-50 last:border-0">
    <span className="text-xs text-slate-500">{label}</span>
    <span className={`text-xs font-semibold ${highlight ? 'text-indigo-700' : 'text-slate-800'}`}>{value}</span>
  </div>
);

// ── Timeline step ─────────────────────────────────────────────────────────────
const TimelineStep: React.FC<{ done: boolean; active?: boolean; label: string; sub?: string }> = ({ done, active, label, sub }) => (
  <div className="flex items-start gap-3">
    <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${
      done ? 'bg-emerald-500' : active ? 'bg-indigo-500 ring-4 ring-indigo-100' : 'bg-slate-200'
    }`}>
      {done
        ? <CheckCircle size={14} className="text-white" />
        : active
          ? <Clock size={14} className="text-white" />
          : <span className="w-2 h-2 rounded-full bg-slate-400" />
      }
    </div>
    <div>
      <p className={`text-xs font-bold ${done ? 'text-emerald-700' : active ? 'text-indigo-700' : 'text-slate-400'}`}>{label}</p>
      {sub && <p className="text-[11px] text-slate-400">{sub}</p>}
    </div>
  </div>
);

// ── Prolongation section ──────────────────────────────────────────────────────
const ProlongationSection: React.FC<{
  loc: LocationExterneDetail;
  onSuccess: () => void;
}> = ({ loc, onSuccess }) => {
  const [newEnd, setNewEnd]   = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [msg, setMsg]         = React.useState('');
  const [done, setDone]       = React.useState(false);

  const currentEndDate = new Date(loc.date_fin);
  const extStart = new Date(loc.date_fin);
  extStart.setDate(extStart.getDate() + 1);

  const countWorkdays = (from: Date, to: Date): number => {
    let count = 0;
    const cur = new Date(from);
    while (cur <= to) {
      const d = cur.getDay();
      if (d !== 0 && d !== 6) count++;
      cur.setDate(cur.getDate() + 1);
    }
    return count;
  };

  const estimate = React.useMemo(() => {
    if (!newEnd) return null;
    const to = new Date(newEnd);
    if (to <= currentEndDate) return null;

    // Sum prix_unitaire_jour × quantite across all equipments
    const prixJourTotal = loc.location_equipements.reduce(
      (acc, le) => acc + parseFloat(le.prix_unitaire_jour) * le.quantite,
      0,
    );
    const days  = countWorkdays(extStart, to);
    if (days <= 0) return null;
    const base  = prixJourTotal * days;
    const tva   = base * (parseFloat(loc.taux_tva) / 100);
    const ttc   = base + tva;
    return { days, base, tva, ttc };
  }, [newEnd, loc]);

  const minDate = extStart.toISOString().split('T')[0];

  const handleProlonger = async () => {
    if (!estimate) return;
    setLoading(true);
    setMsg('');
    try {
      await prolongerLocation(loc.id, newEnd);
      setDone(true);
      setMsg(`Prolongée jusqu'au ${fmtD(newEnd)}`);
      onSuccess();
    } catch (e: any) {
      setMsg(e?.response?.data?.error ?? 'Erreur lors de la prolongation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Section title="Prolonger la location" icon={<CalendarPlus size={16} />} accent="from-violet-50">

      {done ? (
        /* ── Success state ── */
        <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
          <CheckCircle size={20} className="text-emerald-500 flex-shrink-0" />
          <div>
            <p className="text-sm font-bold text-emerald-800">Prolongation confirmée ✓</p>
            <p className="text-xs text-emerald-600">{msg}</p>
          </div>
        </div>
      ) : (
        <>
          {/* Date picker */}
          <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">
            Nouvelle date de fin
          </label>
          <input
            type="date"
            min={minDate}
            value={newEnd}
            onChange={e => { setNewEnd(e.target.value); setMsg(''); }}
            className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
          />
          <p className="text-[11px] text-slate-400 mt-1.5">
            Fin actuelle : <span className="font-semibold text-slate-500">{fmtD(loc.date_fin)}</span>
          </p>

          {/* Cost estimate — only shown when a valid date is picked */}
          {estimate && (
            <div className="mt-4 bg-slate-50 border border-slate-100 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
                <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wide">
                  Estimation prolongation
                </span>
                <span className="ml-auto text-[11px] font-bold bg-violet-100 text-violet-700 px-2.5 py-0.5 rounded-full">
                  +{estimate.days} jour{estimate.days > 1 ? 's' : ''}
                </span>
              </div>
              <div className="px-4 py-3 space-y-0.5">
                <Row label="Montant base HT" value={fmt(estimate.base)} />
                <Row label={`TVA (${loc.taux_tva}%)`} value={fmt(estimate.tva)} />
              </div>
              <div className="px-4 pb-4">
                <div className="flex justify-between items-center bg-indigo-600 rounded-xl px-4 py-2.5">
                  <span className="text-xs font-bold text-white">Supplément TTC</span>
                  <span className="text-sm font-black text-white">{fmt(estimate.ttc)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Error message */}
          {msg && !done && (
            <p className="text-xs mt-3 font-semibold text-rose-500">{msg}</p>
          )}

          {/* Confirm button */}
          <button
            onClick={handleProlonger}
            disabled={!estimate || loading}
            className="mt-4 w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-100 disabled:text-slate-400 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            {loading
              ? <Loader2 size={14} className="animate-spin" />
              : <Send size={14} />
            }
            Confirmer la prolongation
          </button>
        </>
      )}
    </Section>
  );
};

// ── Main page ─────────────────────────────────────────────────────────────────
const ClientRentalDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [loc, setLoc]         = React.useState<LocationExterneDetail | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError]     = React.useState('');

  // Contract signing
  const [tokenInput, setTokenInput]   = React.useState('');
  const [genLoading, setGenLoading]   = React.useState(false);
  const [signLoading, setSignLoading] = React.useState(false);
  const [contractMsg, setContractMsg] = React.useState('');

  // Payment
  const [payMethod, setPayMethod] = React.useState<'CB' | 'VIREMENT' | 'PRELEVEMENT'>('CB');
  const [stripeId, setStripeId]   = React.useState('');
  const [payLoading, setPayLoading] = React.useState(false);
  const [payMsg, setPayMsg]         = React.useState('');

  const reload = () => {
    if (!id) return;
    setLoading(true);
    getDemande(Number(id))
      .then(r => setLoc(r.data))
      .catch(() => setError('Demande introuvable.'))
      .finally(() => setLoading(false));
  };

  React.useEffect(() => { reload(); }, [id]);

  const handleGenererContrat = async () => {
    if (!id) return;
    setGenLoading(true);
    setContractMsg('');
    try {
      const r = await genererContrat(Number(id));
      setContractMsg(`Token de signature reçu : ${r.data.signature_token}`);
      reload();
    } catch (e: any) {
      setContractMsg(e?.response?.data?.error ?? 'Erreur lors de la génération.');
    } finally {
      setGenLoading(false);
    }
  };

  const handleSignerContrat = async () => {
    if (!id || !tokenInput) return;
    setSignLoading(true);
    setContractMsg('');
    try {
      const r = await signerContrat(Number(id), tokenInput);
      setContractMsg(r.data.message);
      setLoc(r.data.location);
      reload();
    } catch (e: any) {
      setContractMsg(e?.response?.data?.error ?? 'Token invalide.');
    } finally {
      setSignLoading(false);
    }
  };

  const handlePaiement = async () => {
    if (!id) return;
    setPayLoading(true);
    setPayMsg('');
    try {
      await initierPaiement(Number(id), payMethod, payMethod === 'CB' ? stripeId : undefined);
      setPayMsg(`Paiement initié via ${payMethod}. En attente de confirmation.`);
      reload();
    } catch (e: any) {
      setPayMsg(e?.response?.data?.error ?? 'Erreur de paiement.');
    } finally {
      setPayLoading(false);
    }
  };

  // ── Loading / error guards ─────────────────────────────────────────────────
  if (loading) return (
    <div className="py-32 flex flex-col items-center gap-3 text-slate-400">
      <Loader2 size={32} className="animate-spin text-indigo-400" />
      <span className="text-sm">Chargement…</span>
    </div>
  );

  if (error || !loc) return (
    <div className="py-24 text-center">
      <AlertCircle size={36} className="text-rose-400 mx-auto mb-3" />
      <p className="text-sm text-rose-500">{error || 'Demande introuvable.'}</p>
      <button
        onClick={() => navigate('/client/rentals')}
        className="mt-5 text-sm text-indigo-600 font-semibold hover:underline"
      >
        ← Retour à mes demandes
      </button>
    </div>
  );

  const isValidee         = loc.statut === 'VALIDEE';
  const hasGlobalContract = loc.contrat_general_signe;
  const needsSign         = isValidee && !loc.contrat_signe && !hasGlobalContract;
  const needsPay          = loc.statut === 'EN_ATTENTE_PAIEMENT' || ((loc.contrat_signe || hasGlobalContract) && isValidee);
  const isPaid            = ['PAYEE', 'ACTIVE', 'TERMINEE'].includes(loc.statut);
  const duree             = loc.duree_jours;
  const isActive          = loc.statut === 'ACTIVE';
  const canContest        = ['ACTIVE', 'TERMINEE', 'PAYEE'].includes(loc.statut);

  return (
    <div className="max-w-5xl mx-auto space-y-6">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate('/client/rentals')}
          className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-500 transition-colors"
        >
          <ArrowLeft size={18} />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-black text-slate-900">Demande #{loc.id}</h1>
            <span className={`text-xs font-bold px-3 py-1 rounded-full ${STATUT_COLOR[loc.statut] ?? 'bg-slate-100 text-slate-600'}`}>
              {STATUT_LABEL[loc.statut] ?? loc.statut}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Créée le {fmtD(loc.created_at)} · {duree} jour{duree > 1 ? 's' : ''}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── Left column ──────────────────────────────────────────────────── */}
        <div className="lg:col-span-2 space-y-4">

          {/* Equipments */}
          <Section title="Équipements loués" icon={<Package size={16} />}>
            <div className="space-y-3">
              {loc.location_equipements.map((le, i) => (
                <div key={i} className="flex items-center gap-4 py-3 border-b border-slate-50 last:border-0">
                  <div className="w-16 h-16 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center overflow-hidden shrink-0">
                    {(() => {
                      // 1. Try first photo of this specific equipment
                      const eqPhoto = le.equipement.photos?.[0]?.image;
                      if (eqPhoto) return <img src={getMediaUrl(eqPhoto)} alt={le.equipement.nom} className="w-full h-full object-cover" />;
                      
                      // 2. Try global assigned photo
                      if (loc.assigned_equipment_photo) return <img src={getMediaUrl(loc.assigned_equipment_photo)} alt={le.equipement.nom} className="w-full h-full object-cover" />;
                      
                      // 3. Try global photo_url (first eq photo fallback)
                      if (loc.photo_url) return <img src={getMediaUrl(loc.photo_url)} alt={le.equipement.nom} className="w-full h-full object-cover" />;
                      
                      return <Computer size={24} className="text-slate-200" />;
                    })()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-800 truncate">{le.equipement.nom}</p>
                    <p className="text-xs text-slate-400">{le.equipement.marque} · {le.equipement.modele}</p>
                    <p className="text-xs text-slate-400">{fmt(le.prix_unitaire_jour)}/j × {le.quantite} × {duree}j</p>
                  </div>
                  <p className="text-sm font-black text-indigo-700">{fmt(le.sous_total)}</p>
                </div>
              ))}
            </div>
          </Section>

          {/* Dates */}
          <Section title="Période" icon={<Calendar size={16} />} accent="from-cyan-50">
            <div className="grid grid-cols-2 gap-4">
              <div className="text-center bg-indigo-50 rounded-xl p-4">
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Début</p>
                <p className="text-sm font-bold text-indigo-700 mt-1">{fmtD(loc.date_debut)}</p>
              </div>
              <div className="text-center bg-indigo-50 rounded-xl p-4">
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Fin</p>
                <p className="text-sm font-bold text-indigo-700 mt-1">{fmtD(loc.date_fin)}</p>
              </div>
            </div>

            {/* ── Lifecycle Progress Bar ── */}
            {['ACTIVE', 'PAYEE'].includes(loc.statut) && (
              <div className="mt-6 space-y-3">
                <div className="flex items-center justify-between text-[11px] font-black text-slate-500 uppercase tracking-widest">
                  <span className="flex items-center gap-2">
                    <Clock size={14} className="text-indigo-400" />
                    {(() => {
                      const end = new Date(loc.date_fin);
                      const now = new Date();
                      end.setHours(0,0,0,0);
                      now.setHours(0,0,0,0);
                      const diff = end.getTime() - now.getTime();
                      const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
                      return days > 0 ? `${days} Jours restants` : 'Restitution aujourd\'hui';
                    })()}
                  </span>
                  <span className="text-slate-400">Progression location</span>
                </div>
                
                <div className="relative">
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    {(() => {
                      const start = new Date(loc.date_debut);
                      const end = new Date(loc.date_fin);
                      const now = new Date();
                      start.setHours(0,0,0,0);
                      end.setHours(0,0,0,0);
                      now.setHours(0,0,0,0);
                      
                      const total = end.getTime() - start.getTime();
                      const elapsed = now.getTime() - start.getTime();
                      const pct = total > 0 ? Math.min(100, Math.max(0, (elapsed / total) * 100)) : 100;
                      
                      return (
                        <div 
                          className="h-full bg-gradient-to-r from-emerald-400 to-emerald-500 rounded-full transition-all duration-1000 shadow-[0_0_12px_rgba(16,185,129,0.4)]"
                          style={{ width: `${pct}%` }}
                        />
                      );
                    })()}
                  </div>
                </div>
                
                <p className="text-[10px] text-center text-slate-400 italic">
                  La période de location s'étend du {fmtD(loc.date_debut)} au {fmtD(loc.date_fin)}.
                </p>
              </div>
            )}
          </Section>

          {/* Contract signed banner */}
          {(loc.contrat_signe || loc.contrat_general_signe) && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-5 py-4 flex items-center gap-3">
              <CheckCircle size={22} className="text-emerald-500 flex-shrink-0" />
              <div>
                <p className="text-sm font-bold text-emerald-800">Contrat signé ✓</p>
                {loc.date_signature && (
                  <p className="text-xs text-emerald-600">Le {fmtD(loc.date_signature)}</p>
                )}
                {loc.contrat_general_signe && !loc.date_signature && (
                  <p className="text-xs text-emerald-600">Contrat général signé</p>
                )}
              </div>
            </div>
          )}

          {/* Payment confirmed banner */}
          {isPaid && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-5 py-4 flex items-center gap-3">
              <CheckCircle size={22} className="text-emerald-500 flex-shrink-0" />
              <div>
                <p className="text-sm font-bold text-emerald-800">Paiement confirmé ✓</p>
                {loc.date_paiement && (
                  <p className="text-xs text-emerald-600">
                    Le {fmtD(loc.date_paiement)} via {loc.paiement_methode ?? '—'}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ── Contestation CTA — visible when rental is paid/active/ended ── */}
          {canContest && (
            <div className="bg-gradient-to-r from-rose-50 to-orange-50 border border-rose-100 rounded-2xl px-5 py-4 flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-rose-100 flex items-center justify-center shrink-0">
                <ShieldAlert size={20} className="text-rose-500" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-800">Pénalité contestable ?</p>
                <p className="text-xs text-slate-500 mt-0.5">Soumettez un dossier de contestation avec vos justificatifs.</p>
              </div>
              <button
                id="btn-contester-penalite"
                onClick={() => navigate(`/client/rentals/${id}/contester`)}
                className="shrink-0 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-colors"
              >
                Contester
              </button>
            </div>
          )}

          {/* ── Prolongation — only when ACTIVE or PAYEE ────────────────────────────── */}
          {['ACTIVE', 'PAYEE'].includes(loc.statut) && (
            <ProlongationSection loc={loc} onSuccess={reload} />
          )}
        </div>

        {/* ── Right column ─────────────────────────────────────────────────── */}
        <div className="space-y-4">

          {/* Financial detail */}
          <Section title="Détail financier" icon={<FileText size={16} />}>
            <Row label="Montant base HT" value={fmt(loc.montant_ht)} />
            <Row
              label={`Remise (${loc.remise_appliquee}%)`}
              value={
                parseFloat(loc.remise_appliquee) > 0
                  ? `-${(parseFloat(loc.montant_ht) * parseFloat(loc.remise_appliquee) / 100).toFixed(2)} dt`
                  : '—'
              }
            />
            <Row label="Frais livraison" value={fmt(loc.frais_livraison)} />
            <Row label={`TVA (${loc.taux_tva}%)`} value={fmt(loc.montant_tva)} />
            <div className="flex justify-between items-center py-3 border-t border-indigo-100 mt-1">
              <span className="text-sm font-bold text-indigo-800">Total TTC</span>
              <span className="text-base font-black text-indigo-700">{fmt(loc.montant_ttc)}</span>
            </div>
            <Row label="Caution" value={<span className="text-amber-700">{fmt(loc.montant_caution)}</span>} />
            <Row label="Statut caution" value={loc.caution_statut} />
          </Section>

          {/* ── Contract signing section ────────────────────────────────── */}
          {needsSign && (
            <Section title="Signature du contrat" icon={<PenLine size={16} />} accent="from-amber-50">
              <div className="space-y-3">
                {!loc.signature_token ? (
                  <>
                    <p className="text-xs text-slate-500">
                      Votre demande a été validée. Cliquez pour générer votre token de signature.
                    </p>
                    {contractMsg && (
                      <p className="text-xs font-semibold text-indigo-600 bg-indigo-50 border border-indigo-100 rounded-lg px-3 py-2 break-all">
                        {contractMsg}
                      </p>
                    )}
                    <button
                      id="btn-generer-contrat"
                      onClick={handleGenererContrat}
                      disabled={genLoading}
                      className="w-full py-3 bg-amber-500 hover:bg-amber-600 disabled:bg-slate-100 disabled:text-slate-400 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
                    >
                      {genLoading ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                      Générer le contrat
                    </button>
                  </>
                ) : (
                  <>
                    <p className="text-xs text-slate-500">
                      Saisissez votre token de signature pour valider le contrat.
                    </p>
                    <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                      <p className="text-[11px] font-bold text-amber-700 mb-0.5">Token reçu :</p>
                      <p className="text-xs font-mono text-amber-800 break-all">{loc.signature_token}</p>
                    </div>
                    <input
                      id="input-signature-token"
                      type="text"
                      placeholder="Collez votre token ici…"
                      value={tokenInput}
                      onChange={e => setTokenInput(e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
                    />
                    {contractMsg && (
                      <p className={`text-xs font-semibold ${contractMsg.toLowerCase().includes('erreur') || contractMsg.toLowerCase().includes('invalide') ? 'text-rose-500' : 'text-emerald-600'}`}>
                        {contractMsg}
                      </p>
                    )}
                    <button
                      id="btn-signer-contrat"
                      onClick={handleSignerContrat}
                      disabled={signLoading || !tokenInput}
                      className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-100 disabled:text-slate-400 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
                    >
                      {signLoading ? <Loader2 size={14} className="animate-spin" /> : <PenLine size={14} />}
                      Signer le contrat
                    </button>
                  </>
                )}
              </div>
            </Section>
          )}

          {/* ── Payment section ─────────────────────────────────────────── */}
          {needsPay && !isPaid && (
            <Section title="Paiement" icon={<Euro size={16} />} accent="from-emerald-50">
              <div className="space-y-3">
                <p className="text-xs text-slate-500">Choisissez votre méthode de paiement :</p>

                {/* Method selector */}
                <div className="grid grid-cols-3 gap-2">
                  {(['CB', 'VIREMENT', 'PRELEVEMENT'] as const).map(m => (
                    <button
                      key={m}
                      id={`btn-pay-${m.toLowerCase()}`}
                      onClick={() => setPayMethod(m)}
                      className={`py-2.5 text-[11px] font-bold rounded-xl border transition-all ${
                        payMethod === m
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-100'
                          : 'bg-slate-50 text-slate-600 border-slate-100 hover:border-indigo-200 hover:text-indigo-600'
                      }`}
                    >
                      {m === 'CB' ? '💳 Carte' : m === 'VIREMENT' ? '🏦 Virement' : '📋 Prélèvement'}
                    </button>
                  ))}
                </div>

                {/* Stripe ID — CB only */}
                {payMethod === 'CB' && (
                  <input
                    id="input-stripe-id"
                    type="text"
                    placeholder="ID transaction Stripe…"
                    value={stripeId}
                    onChange={e => setStripeId(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
                  />
                )}

                {payMsg && (
                  <p className={`text-xs font-semibold ${payMsg.toLowerCase().includes('erreur') ? 'text-rose-500' : 'text-emerald-600'}`}>
                    {payMsg}
                  </p>
                )}

                <button
                  id="btn-confirmer-paiement"
                  onClick={handlePaiement}
                  disabled={payLoading || (payMethod === 'CB' && !stripeId)}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-100 disabled:text-slate-400 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
                >
                  {payLoading ? <Loader2 size={14} className="animate-spin" /> : <CreditCard size={14} />}
                  Confirmer le paiement
                </button>
              </div>
            </Section>
          )}

          {/* Timeline */}
          <Section title="Suivi de la demande" icon={<Clock size={16} />} accent="from-slate-50">
            <div className="space-y-4">
              <TimelineStep done label="Demande soumise" sub={fmtD(loc.created_at)} />
              <TimelineStep
                done={['VALIDEE', 'ACTIVE', 'TERMINEE', 'PAYEE', 'EN_ATTENTE_PAIEMENT'].includes(loc.statut)}
                active={loc.statut === 'EN_ATTENTE_VALIDATION'}
                label="Validation par l'admin"
                sub={loc.statut === 'REFUSEE' ? 'Refusée' : undefined}
              />
              <TimelineStep
                done={loc.contrat_signe || loc.contrat_general_signe}
                active={needsSign}
                label="Signature du contrat"
                sub={
                  loc.date_signature
                    ? fmtD(loc.date_signature)
                    : loc.contrat_general_signe
                      ? 'Contrat général'
                      : undefined
                }
              />
              <TimelineStep
                done={isPaid}
                active={loc.statut === 'EN_ATTENTE_PAIEMENT'}
                label="Paiement confirmé"
                sub={loc.date_paiement ? fmtD(loc.date_paiement) : undefined}
              />
              <TimelineStep
                done={loc.statut === 'TERMINEE'}
                active={loc.statut === 'ACTIVE'}
                label="Location terminée"
              />
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
};

export default ClientRentalDetailPage;