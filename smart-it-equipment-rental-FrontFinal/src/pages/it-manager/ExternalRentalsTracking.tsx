import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Package, Search, RefreshCw, Clock, AlertTriangle,
  Calendar, User, Building2, Eye, Shield, Loader2,
  ArrowRight, CheckCircle, Timer,
  X, FileText, AlertCircle, CreditCard, MapPin, Tag, Hash
} from 'lucide-react';
import { getAdminDemandes, type AdminLocationExterneItem } from '@/services/locationExterneApi';
import { formatDate, cn } from '@/lib/utils';
import { PageHeader, StatusBadge, EmptyState } from '@/components/ui';
import axios from 'axios';

// ── Axios instance ─────────────────────────────────────────────────────────────
const api = axios.create({ baseURL: 'http://localhost:8000' });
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

// ── Helpers ────────────────────────────────────────────────────────────────────
const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
const daysDiff = (dateStr: string) =>
  Math.floor((new Date().getTime() - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24));

const FACTURE_STATUT_LABEL: Record<string, string> = {
  PAYEE: 'Payée', EN_ATTENTE: 'En attente', RETARD: 'En retard', ANNULEE: 'Annulée',
};
const FACTURE_STATUT_COLOR: Record<string, string> = {
  PAYEE: 'text-emerald-700', EN_ATTENTE: 'text-amber-700', RETARD: 'text-rose-700', ANNULEE: 'text-slate-500',
};

// ── Declare Penalty Modal (from ITManagerLocationsPage) ────────────────────────
const DeclarePenaltyModal: React.FC<{
  location: AdminLocationExterneItem;
  onClose: () => void;
  onSuccess: () => void;
}> = ({ location, onClose, onSuccess }) => {
  const dateFin = location.date_fin;
  const clientEmail = location.client_email ?? '';
  const clientNom = location.client_nom;
  const nbEquips = location.nb_equipements;

  const montantTTC     = parseFloat((location as any).montant_ttc     || '0');
  const montantCaution = parseFloat((location as any).montant_caution || '0');
  const factureNumero  = (location as any).facture_numero || `FAC-2026-${String(location.id).padStart(4, '0')}`;
  const factureStatut  = (location as any).facture_statut || 'RETARD';

  const overdueDays  = daysDiff(dateFin) || 1;
  const tauxJour     = montantTTC > 0 ? (montantTTC / ((location as any).duree_jours || 1)) : 0;
  const penaliteBase = tauxJour * overdueDays * 2;
  const montantFinal = montantCaution - penaliteBase;

  const [type, setType]                 = useState<'RETARD' | 'PERTE'>('RETARD');
  const [loading, setLoading]           = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifSent, setNotifSent]       = useState(false);
  const [error, setError]               = useState('');

  const sendNotification = async () => {
    setNotifLoading(true);
    try {
      await api.post(`/api/location_externe/admin/locations/${location.id}/notifier_retour/`, {
        montant_penalite: penaliteBase.toFixed(2),
        jours_retard: overdueDays,
      });
    } catch (e: any) {
      console.warn('[notifier_retour] non-bloquant:', e?.response?.status, e?.response?.data);
    } finally {
      setNotifSent(true);
      setNotifLoading(false);
    }
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError('');
    try {
      if (type === 'RETARD') {
        await api.post('/api/location_externe/admin/penalites/retard/', {
          location_id: location.id,
          jours_retard: overdueDays,
          taux_pct: 200,
        });
      } else {
        await api.post('/api/location_externe/admin/penalites/autre/', {
          location_id: location.id,
          type_penalite: 'PERTE',
          description: `المعدة لم يتم إرجاعها — ${nbEquips} معدة — ${overdueDays} يوم تأخير.`,
        });
      }
      await sendNotification().catch(() => {});
      onSuccess();
      onClose();
    } catch (e: any) {
      setError(e?.response?.data?.error ?? JSON.stringify(e?.response?.data) ?? 'Erreur');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[480px] overflow-hidden text-left font-sans border border-slate-200/50">

        {/* Header */}
        <div className="px-6 py-5" style={{ background: 'linear-gradient(135deg, #dc2626, #ea580c)' }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.2)' }}>
                <Shield size={18} className="text-white" />
              </div>
              <div>
                <p className="text-[15px] font-medium text-white">Déclarer une pénalité</p>
                <p className="text-[11px] mt-0.5" style={{ color: 'rgba(255,255,255,0.75)' }}>
                  {clientEmail || clientNom} · Location #{location.id}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-7 h-7 rounded-lg flex items-center justify-center border-none cursor-pointer text-white text-sm"
              style={{ background: 'rgba(255,255,255,0.2)' }}
            >
              <X size={14} />
            </button>
          </div>
        </div>

        <div className="px-6 py-5 flex flex-col gap-3.5 max-h-[75vh] overflow-y-auto">

          {/* Overdue alert */}
          <div className="bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-3 flex items-start gap-2.5">
            <AlertTriangle size={14} className="text-rose-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-[12px] font-medium text-rose-700">Équipement non retourné</p>
              <p className="text-[11px] text-rose-600 mt-0.5">
                Échéance : {fmtDate(dateFin)} · <strong>{overdueDays} jour(s) de retard</strong>
              </p>
            </div>
          </div>

          {/* Invoice details */}
          <div>
            <p className="text-[10px] font-medium text-slate-400 uppercase tracking-[0.06em] mb-1.5">Facture liée</p>
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-slate-800 px-4 py-2.5 flex items-center gap-2">
                <FileText size={13} className="text-slate-400" />
                <span className="text-[10px] font-medium text-slate-400 uppercase tracking-[0.08em]">
                  Facture {factureNumero}
                </span>
              </div>
              <div className="grid grid-cols-2 divide-x divide-slate-100">
                <div className="px-3.5 py-2.5 border-b border-slate-100">
                  <p className="text-[10px] text-slate-400 uppercase tracking-[0.05em]">N° Facture</p>
                  <p className="text-[12px] font-medium text-violet-700 mt-0.5">{factureNumero}</p>
                </div>
                <div className="px-3.5 py-2.5 border-b border-slate-100">
                  <p className="text-[10px] text-slate-400 uppercase tracking-[0.05em]">Statut</p>
                  <p className={`text-[12px] font-medium mt-0.5 ${FACTURE_STATUT_COLOR[factureStatut] ?? 'text-slate-700'}`}>
                    {FACTURE_STATUT_LABEL[factureStatut] ?? factureStatut}
                  </p>
                </div>
                <div className="px-3.5 py-2.5">
                  <p className="text-[10px] text-slate-400 uppercase tracking-[0.05em]">Montant TTC</p>
                  <p className="text-[12px] font-medium text-slate-800 mt-0.5">{montantTTC.toFixed(2)} DT</p>
                </div>
                <div className="px-3.5 py-2.5">
                  <p className="text-[10px] text-slate-400 uppercase tracking-[0.05em]">Caution</p>
                  <p className="text-[12px] font-medium text-amber-700 mt-0.5">{montantCaution.toFixed(2)} DT</p>
                </div>
              </div>
            </div>
          </div>

          {/* Penalty type */}
          <div>
            <p className="text-[10px] font-medium text-slate-400 uppercase tracking-[0.06em] mb-1.5">Type de pénalité</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setType('RETARD')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-[11px] font-medium cursor-pointer transition-all ${
                  type === 'RETARD'
                    ? 'border-2 border-amber-500 bg-amber-50 text-amber-800'
                    : 'border border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300'
                }`}
              >
                <Clock size={13} /> Retard de retour
              </button>
              <button
                onClick={() => setType('PERTE')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-[11px] font-medium cursor-pointer transition-all ${
                  type === 'PERTE'
                    ? 'border-2 border-rose-500 bg-rose-50 text-rose-800'
                    : 'border border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300'
                }`}
              >
                <Package size={13} /> Perte / Non-retour
              </button>
            </div>
          </div>

          {/* Automatic calculation (RETARD) */}
          {type === 'RETARD' && (
            <div>
              <p className="text-[10px] font-medium text-slate-400 uppercase tracking-[0.06em] mb-1.5">Calcul automatique de la pénalité</p>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-800 py-2 text-center">
                  <p className="text-[10px] font-medium text-slate-400 uppercase tracking-[0.08em]">
                    Détail du calcul — Location #{location.id}
                  </p>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-white">
                  <div>
                    <p className="text-[10px] font-medium text-slate-500 uppercase tracking-[0.05em]">① Prix / jour</p>
                    <span className="text-[10px] text-slate-400 font-mono block mt-0.5">
                      ({montantTTC.toFixed(2)} DT ÷ {(location as any).duree_jours || 1} jours)
                    </span>
                  </div>
                  <span className="text-[13px] font-medium text-blue-700">{tauxJour.toFixed(2)} DT/j</span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-white">
                  <div>
                    <p className="text-[10px] font-medium text-slate-500 uppercase tracking-[0.05em]">② Jours de retard</p>
                    <span className="text-[10px] text-slate-400 block mt-0.5">Depuis le {fmtDate(dateFin)}</span>
                  </div>
                  <span className="text-[13px] font-medium text-amber-700">{overdueDays} jour(s)</span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-rose-100 bg-rose-50">
                  <div>
                    <p className="text-[10px] font-medium text-rose-700 uppercase tracking-[0.05em]">③ Pénalité brute</p>
                    <span className="text-[10px] text-rose-500 font-mono block mt-0.5">
                      {tauxJour.toFixed(2)} × {overdueDays} × 2
                    </span>
                  </div>
                  <span className="text-[13px] font-medium text-rose-700">− {penaliteBase.toFixed(2)} DT</span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-white">
                  <div>
                    <p className="text-[10px] font-medium text-slate-500 uppercase tracking-[0.05em]">④ Caution (Garantie)</p>
                    <span className="text-[10px] text-slate-400 block mt-0.5">Retenue contractuelle</span>
                  </div>
                  <span className="text-[13px] font-medium text-emerald-700">{montantCaution.toFixed(2)} DT</span>
                </div>
                <div className={`flex items-center justify-between px-4 py-3 ${montantFinal > 0 ? 'bg-emerald-50' : 'bg-rose-50'}`}>
                  <div>
                    <p className={`text-[10px] font-medium uppercase tracking-[0.05em] ${montantFinal > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      Solde caution après pénalité
                    </p>
                    <p className={`text-[10px] font-mono mt-0.5 ${montantFinal > 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                      {montantCaution.toFixed(2)} − {penaliteBase.toFixed(2)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`text-[20px] font-medium ${montantFinal > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {montantFinal.toFixed(2)} DT
                    </p>
                    {montantFinal > 0 ? (
                      <span className="text-[9px] font-medium bg-emerald-600 text-white px-2 py-0.5 rounded-full inline-block mt-0.5">
                        ✓ Caution suffisante
                      </span>
                    ) : (
                      <span className="text-[9px] font-medium bg-rose-600 text-white px-2 py-0.5 rounded-full inline-block mt-0.5">
                        ⚠ Procédure légale requise
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Loss info */}
          {type === 'PERTE' && (
            <div className="bg-red-50 border border-red-100 rounded-xl px-4 py-3 text-[11px] text-red-700">
              📦 Le montant sera calculé selon la valeur de remplacement de(s) {nbEquips} équipement(s).
            </div>
          )}

          {/* Notify client button */}
          <button
            onClick={sendNotification}
            disabled={notifLoading || notifSent}
            className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-[11px] font-medium transition-all border ${
              notifSent
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700 cursor-default'
                : 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100 cursor-pointer'
            }`}
          >
            {notifLoading ? (
              <Loader2 size={13} className="animate-spin" />
            ) : notifSent ? (
              <><CheckCircle size={13} /> Notification envoyée à {clientEmail}</>
            ) : (
              <><AlertCircle size={13} /> Notifier le client de retourner l'équipement</>
            )}
          </button>

          {error && (
            <div className="bg-rose-50 border border-rose-100 rounded-xl px-3 py-2 text-[11px] text-rose-600">{error}</div>
          )}

          {/* Actions */}
          <div className="flex gap-2.5 mt-1">
            <button
              onClick={handleSubmit}
              disabled={loading}
              className="flex-[2] py-2.5 rounded-xl text-[13px] font-medium text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:bg-slate-200"
              style={{ background: loading ? undefined : '#dc2626' }}
            >
              {loading ? <Loader2 size={14} className="animate-spin" /> : <Shield size={14} />}
              Déclarer
            </button>
            <button
              onClick={onClose}
              className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-[13px] font-medium text-slate-600 transition-colors cursor-pointer border border-slate-200"
            >
              Annuler
            </button>
          </div>

        </div>
      </div>
    </div>
  );
};

// ── Location Details Modal ─────────────────────────────────────────────────────
const LocationDetailsModal: React.FC<{
  location: AdminLocationExterneItem;
  onClose: () => void;
}> = ({ location, onClose }) => {
  const loc = location as any;
  const equipements: Array<{ id: number; nom: string; marque?: string; modele?: string; photos: string[]; quantite: number }> =
    loc.equipements_details ?? [];

  const STATUT_LABEL: Record<string, string> = {
    EN_ATTENTE_VALIDATION: 'En attente de validation',
    VALIDEE: 'Validée',
    EN_ATTENTE_PAIEMENT: 'En attente de paiement',
    PAYEE: 'Payée',
    ACTIVE: 'Active',
    TERMINEE: 'Terminée',
    REFUSEE: 'Refusée',
    ANNULEE: 'Annulée',
  };
  const CAUTION_LABEL: Record<string, string> = {
    NON_PRELEVE: 'Non prélevée', BLOQUE: 'Bloquée',
    PREAUTHORISE: 'Pré-autorisée', LIBERE: 'Libérée', ENCAISSE: 'Encaissée',
  };
  const METHODE_LABEL: Record<string, string> = {
    CB: 'Carte bancaire', VIREMENT: 'Virement SEPA', PRELEVEMENT: 'Prélèvement auto',
  };

  const today     = new Date();
  const dateDebut = new Date(location.date_debut);
  const dateFin   = new Date(location.date_fin);
  const daysLeft  = Math.ceil((dateFin.getTime() - today.getTime()) / 86400000);
  const isPending = dateDebut > today;
  const isLate    = daysLeft < 0 && !isPending;

  const Row = ({ icon, label, value, valueClass = '' }: { icon: React.ReactNode; label: string; value: React.ReactNode; valueClass?: string }) => (
    <div className="flex items-start justify-between gap-3 py-2.5 border-b border-slate-50 last:border-0">
      <div className="flex items-center gap-2 text-[11px] text-slate-400 min-w-[130px]">{icon}{label}</div>
      <div className={`text-[12px] font-semibold text-right ${valueClass || 'text-slate-800'}`}>{value}</div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-[560px] max-h-[92vh] overflow-hidden flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* ── Header ── */}
        <div className="px-6 py-4 flex items-center justify-between" style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.2)' }}>
              <FileText size={16} className="text-white" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Location #{location.id}</p>
              <p className="text-[11px]" style={{ color: 'rgba(255,255,255,0.75)' }}>
                {STATUT_LABEL[location.statut] ?? location.statut}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center border-none cursor-pointer text-white" style={{ background: 'rgba(255,255,255,0.2)' }}>
            <X size={14} />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-5 space-y-5">

          {/* ── Timeline pill ── */}
          <div className={`rounded-xl px-4 py-3 flex items-center justify-between text-xs font-bold ${
            isLate ? 'bg-rose-50 text-rose-700 border border-rose-200'
            : isPending ? 'bg-amber-50 text-amber-700 border border-amber-200'
            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          }`}>
            <span className="flex items-center gap-1.5">
              <Calendar size={13} />
              {fmtDate(location.date_debut)} → {fmtDate(location.date_fin)}
              <span className="ml-1 opacity-60">({location.duree_jours} j)</span>
            </span>
            <span>
              {isLate
                ? `⚠ ${Math.abs(daysLeft)} j de retard`
                : isPending
                ? `⏳ Démarre dans ${Math.ceil((dateDebut.getTime()-today.getTime())/86400000)} j`
                : `✅ ${daysLeft} j restants`}
            </span>
          </div>

          {/* ── Client info ── */}
          <section>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5"><User size={11}/>Client</p>
            <div className="bg-slate-50 rounded-xl px-4 divide-y divide-slate-100">
              <Row icon={<User size={11}/>} label="Nom" value={location.client_nom} />
              <Row icon={<AlertCircle size={11}/>} label="Email" value={loc.client_email ?? '—'} valueClass="text-indigo-700" />
              {loc.client_telephone && (
                <Row icon={<MapPin size={11}/>} label="Téléphone" value={loc.client_telephone} />
              )}
            </div>
          </section>

          {/* ── Equipment list ── */}
          <section>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5"><Package size={11}/>Équipements ({location.nb_equipements})</p>
            {equipements.length > 0 ? (
              <div className="space-y-2">
                {equipements.map(eq => (
                  <div key={eq.id} className="bg-slate-50 rounded-xl p-3 flex items-center gap-3">
                    {eq.photos?.[0] ? (
                      <img src={eq.photos[0]} alt={eq.nom} className="w-14 h-14 rounded-lg object-cover border border-slate-200 flex-shrink-0" />
                    ) : (
                      <div className="w-14 h-14 rounded-lg bg-slate-200 flex items-center justify-center flex-shrink-0">
                        <Package size={20} className="text-slate-400" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-bold text-slate-800 truncate">{eq.nom}</p>
                      {(eq.marque || eq.modele) && (
                        <p className="text-[11px] text-slate-500 mt-0.5">{[eq.marque, eq.modele].filter(Boolean).join(' · ')}</p>
                      )}
                      <div className="flex items-center gap-2 mt-1">
                        <span className="px-2 py-0.5 bg-indigo-100 text-indigo-700 rounded-full text-[10px] font-bold">x{eq.quantite}</span>
                        <span className="text-[10px] text-slate-400">ID #{eq.id}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-slate-50 rounded-xl px-4 py-3 text-[12px] text-slate-500">
                {loc.noms_equipements ?? `${location.nb_equipements} équipement(s)`}
              </div>
            )}
          </section>

          {/* ── Financial summary ── */}
          <section>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5"><CreditCard size={11}/>Financement</p>
            <div className="bg-slate-50 rounded-xl px-4 divide-y divide-slate-100">
              {loc.montant_ht  && <Row icon={<Tag size={11}/>} label="Montant HT"  value={`${parseFloat(loc.montant_ht).toFixed(2)} DT`} />}
              {loc.montant_tva && <Row icon={<Tag size={11}/>} label="TVA"          value={`${parseFloat(loc.montant_tva).toFixed(2)} DT`} />}
              <Row icon={<Tag size={11}/>} label="Total TTC" value={`${parseFloat(location.montant_ttc).toFixed(2)} DT`} valueClass="text-indigo-700 font-bold" />
              <Row icon={<Shield size={11}/>} label="Caution" value={
                <span className="flex items-center gap-1.5">
                  <span>{parseFloat(location.montant_caution).toFixed(2)} DT</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                    loc.caution_statut === 'BLOQUE' ? 'bg-amber-100 text-amber-700'
                    : loc.caution_statut === 'LIBERE' ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-slate-200 text-slate-600'
                  }`}>{CAUTION_LABEL[loc.caution_statut] ?? loc.caution_statut}</span>
                </span>
              } />
              {location.paiement_methode && (
                <Row icon={<CreditCard size={11}/>} label="Méthode" value={METHODE_LABEL[location.paiement_methode] ?? location.paiement_methode} />
              )}
            </div>
          </section>

          {/* ── Contract / signature ── */}
          <section>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5"><FileText size={11}/>Contrat</p>
            <div className="bg-slate-50 rounded-xl px-4 divide-y divide-slate-100">
              <Row icon={<Hash size={11}/>} label="Contrat signé" value={
                location.contrat_signe
                  ? <span className="text-emerald-600">✓ Signé</span>
                  : <span className="text-slate-400">Non signé</span>
              } />
              {loc.date_signature && (
                <Row icon={<Calendar size={11}/>} label="Date signature" value={fmtDate(loc.date_signature)} />
              )}
              {loc.date_paiement && (
                <Row icon={<Calendar size={11}/>} label="Date paiement" value={fmtDate(loc.date_paiement)} />
              )}
              <Row icon={<Hash size={11}/>} label="Créée le" value={fmtDate(location.created_at)} />
            </div>
          </section>

        </div>
      </div>
    </div>
  );
};

// ── Main Component ─────────────────────────────────────────────────────────────
const ExternalRentalsTracking: React.FC = () => {
  const [items, setItems] = useState<AdminLocationExterneItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'pending_start' | 'overdue'>('all');
  const [selectedLocation, setSelectedLocation] = useState<AdminLocationExterneItem | null>(null);
  const [detailLocation, setDetailLocation] = useState<AdminLocationExterneItem | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const r = await getAdminDemandes();
      setItems(r.data.results ?? []);
    } catch (err) {
      console.error("Error loading rentals:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const filteredItems = useMemo(() => {
    let result = items.filter(i =>
      ['ACTIVE', 'ACTIF', 'PAYEE', 'VALIDEE', 'EN_ATTENTE_PAIEMENT', 'pending_return'].includes(i.statut)
    );

    if (filter === 'active') {
      // Only truly running: ACTIVE and start date has passed
      result = result.filter(i => {
        const start = new Date((i as any).date_debut || i.date_fin);
        const end   = new Date(i.date_fin);
        const now   = new Date();
        return start <= now && end >= now;
      });
    } else if (filter === 'pending_start') {
      // Paid but not started yet
      result = result.filter(i => {
        const start = new Date((i as any).date_debut || i.date_fin);
        return start > new Date();
      });
    } else if (filter === 'overdue') {
      result = result.filter(i => new Date(i.date_fin) < new Date());
    }

    if (search) {
      const s = search.toLowerCase();
      result = result.filter(i =>
        i.client_nom.toLowerCase().includes(s) ||
        i.client_email?.toLowerCase().includes(s) ||
        String(i.id).includes(s)
      );
    }
    return result;
  }, [items, filter, search]);

  const stats = useMemo(() => {
    const pool = items.filter(i =>
      ['ACTIVE', 'ACTIF', 'PAYEE', 'VALIDEE', 'EN_ATTENTE_PAIEMENT', 'active', 'payee', 'pending_return'].includes(i.statut)
    );
    const now   = new Date();
    const active       = pool.filter(i => new Date((i as any).date_debut || i.date_fin) <= now && new Date(i.date_fin) >= now).length;
    const pendingStart = pool.filter(i => new Date((i as any).date_debut || i.date_fin) > now  && new Date(i.date_fin) >= now).length;
    const overdue      = pool.filter(i => new Date(i.date_fin) < now).length;
    return { total: pool.length, active, pendingStart, overdue };
  }, [items]);

  const getRemainingDays = (dateFin: string) => {
    return Math.ceil((new Date(dateFin).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
  };

  const getDaysUntilStart = (dateDebut: string) => {
    return Math.ceil((new Date(dateDebut).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
  };

  const getProgressPct = (dateDebut: string, dateFin: string) => {
    const start = new Date(dateDebut).getTime();
    const end   = new Date(dateFin).getTime();
    const now   = new Date().getTime();
    if (now <= start) return 0;
    if (now >= end)   return 100;
    return Math.round(((now - start) / (end - start)) * 100);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {detailLocation && (
        <LocationDetailsModal
          location={detailLocation}
          onClose={() => setDetailLocation(null)}
        />
      )}
      {selectedLocation && (
        <DeclarePenaltyModal
          location={selectedLocation}
          onClose={() => setSelectedLocation(null)}
          onSuccess={() => { setSelectedLocation(null); loadData(); }}
        />
      )}
      <PageHeader 
        title="Suivi Logistique des Locations" 
        subtitle="Contrôle en temps réel du matériel loué et des délais de retour"
        breadcrumb={['Gestion Externe', 'Suivi des Locations']}
        actions={
          <button onClick={loadData} className="p-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 transition-colors">
            <RefreshCw size={15} className={cn("text-slate-500", loading && "animate-spin")} />
          </button>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-4 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
            <Package size={18} />
          </div>
          <div>
            <p className="text-2xl font-black text-slate-900">{stats.total}</p>
            <p className="text-xs text-slate-400 font-medium">Total</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-4 shadow-sm border-l-4 border-l-emerald-500">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
            <CheckCircle size={18} />
          </div>
          <div>
            <p className="text-2xl font-black text-slate-900">{stats.active}</p>
            <p className="text-xs text-slate-400 font-medium">Actives</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-4 shadow-sm border-l-4 border-l-amber-400">
          <div className="w-11 h-11 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
            <Clock size={18} />
          </div>
          <div>
            <p className="text-2xl font-black text-slate-900">{stats.pendingStart}</p>
            <p className="text-xs text-slate-400 font-medium">Pas encore démarrées</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-4 shadow-sm border-l-4 border-l-rose-500">
          <div className="w-11 h-11 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600">
            <AlertTriangle size={18} />
          </div>
          <div>
            <p className="text-2xl font-black text-slate-900">{stats.overdue}</p>
            <p className="text-xs text-slate-400 font-medium">En retard</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-50 flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit flex-wrap">
            {([
              { key: 'all',           label: 'Tous',             active: 'text-slate-900' },
              { key: 'active',        label: '▶ En cours',       active: 'text-emerald-600' },
              { key: 'pending_start', label: '⏳ À démarrer',    active: 'text-amber-600' },
              { key: 'overdue',       label: '⚠ En retard',      active: 'text-rose-600' },
            ] as const).map(tab => (
              <button
                key={tab.key}
                onClick={() => setFilter(tab.key as any)}
                className={cn("px-4 py-2 rounded-lg text-xs font-bold transition-all",
                  filter === tab.key ? `bg-white ${tab.active} shadow-sm` : 'text-slate-500 hover:text-slate-700'
                )}
              >{tab.label}</button>
            ))}
          </div>
          
          <div className="relative w-full md:w-80">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              value={search} 
              onChange={e => setSearch(e.target.value)}
              placeholder="Chercher par client, matériel ou ID..." 
              className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        {loading ? (
          <div className="py-20 flex flex-col items-center gap-3">
            <Loader2 size={32} className="animate-spin text-indigo-500" />
            <p className="text-sm text-slate-400 font-medium">Synchronisation des données...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-20">
            <EmptyState 
              icon={<Package size={32} />} 
              title="Aucune location trouvée" 
              description="Il n'y a aucune location active correspondant à vos critères." 
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 p-4">
            {filteredItems.map(item => {
              const dateDebut  = (item as any).date_debut as string | undefined;
              const daysLeft   = getRemainingDays(item.date_fin);
              const daysToStart = dateDebut ? getDaysUntilStart(dateDebut) : 0;
              const isLate     = daysLeft < 0;
              // Location is paid but rental period hasn't started yet
              const isPending  = !isLate && dateDebut && daysToStart > 0;
              const progressPct = dateDebut ? getProgressPct(dateDebut, item.date_fin) : (isLate ? 100 : 65);

              // Card accent colour
              const accentColor = isLate ? 'bg-rose-500' : isPending ? 'bg-amber-400' : 'bg-emerald-500';

              return (
                <div key={item.id} className="group bg-white rounded-2xl border border-slate-100 hover:border-indigo-200 hover:shadow-md transition-all p-4 space-y-4 relative overflow-hidden">
                  <div className={cn("absolute top-0 right-0 w-16 h-16 -mr-8 -mt-8 rotate-45", accentColor)} />

                  {/* Header */}
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600 group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors">
                        <Package size={18} />
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-slate-800">Location #{item.id}</h4>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                          <Building2 size={10} />
                          <span className="truncate max-w-[120px]">{item.client_nom}</span>
                        </div>
                      </div>
                    </div>
                    <div className="z-10 bg-white/90 backdrop-blur-sm px-2 py-1 rounded-md border border-slate-100">
                      <StatusBadge status={item.statut} />
                    </div>
                  </div>

                  <div className="space-y-3">
                    {/* Start date row — only shown when not yet started */}
                    {dateDebut && (
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2 text-slate-400">
                          <ArrowRight size={11} />
                          <span>Début location</span>
                        </div>
                        <span className={cn("font-bold", isPending ? 'text-amber-600' : 'text-slate-600')}>
                          {fmtDate(dateDebut)}
                        </span>
                      </div>
                    )}

                    {/* Return date */}
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 text-slate-500">
                        <Calendar size={12} />
                        <span>Retour prévu</span>
                      </div>
                      <span className={cn("font-bold", isLate ? 'text-rose-600' : 'text-slate-700')}>
                        {formatDate(item.date_fin)}
                      </span>
                    </div>

                    {/* Progress bar */}
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={cn("h-full rounded-full transition-all duration-700",
                          isLate ? 'bg-rose-500' : isPending ? 'bg-amber-400' : 'bg-emerald-500'
                        )}
                        style={{ width: `${isLate ? 100 : isPending ? 0 : progressPct}%` }}
                      />
                    </div>

                    {/* Countdown chip */}
                    {isPending ? (
                      <div className="flex items-center gap-2">
                        <Clock size={14} className="text-amber-500" />
                        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600">
                          Démarre dans {daysToStart} jour{daysToStart > 1 ? 's' : ''}
                        </span>
                      </div>
                    ) : isLate ? (
                      <div className="flex items-center gap-2">
                        <AlertTriangle size={14} className="text-rose-500" />
                        <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
                          {Math.abs(daysLeft)} jour{Math.abs(daysLeft) > 1 ? 's' : ''} de retard
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Timer size={14} className="text-emerald-500" />
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
                          {daysLeft} jour{daysLeft > 1 ? 's' : ''} restant{daysLeft > 1 ? 's' : ''}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 flex items-center gap-2 border-t border-slate-50">
                    <button
                      onClick={() => setDetailLocation(item)}
                      className="flex-1 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-lg text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Eye size={12} /> Détails
                    </button>
                    {isLate && (
                      <button
                        onClick={() => setSelectedLocation(item)}
                        className="flex-1 py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Shield size={12} /> Pénalité
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default ExternalRentalsTracking;
