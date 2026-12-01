import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { Calendar, Info, CheckCircle, XCircle, Loader, Computer } from 'lucide-react';
import { Button, StatusBadge } from './ui';
import { locationAPI } from '@/lib/api';
import { createDemande, checkDisponibilite } from '@/services/locationExterneApi';
import { useAuthStore } from '@/store/authStore';
import { formatCurrency, formatDate } from '@/lib/utils';


interface ReservationModalProps {
  equipment: any;
  isOpen: boolean;
  onClose: () => void;
  isFixedRange?: boolean;
  fixedStart?: string | null;
  
  fixedEnd?: string | null;
}

type SubmitState = 'idle' | 'loading' | 'success' | 'error';

export const ReservationModal: React.FC<ReservationModalProps> = ({ 
  equipment, 
  isOpen, 

  onClose,
  isFixedRange = false,
  fixedStart = null,
  fixedEnd = null
}) => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const isClient = user?.role === 'CLIENT';
  

  const [startDate, setStartDate] = useState(fixedStart || '');
  const [endDate, setEndDate] = useState(fixedEnd || '');
  const [justification, setJustification] = useState('');
  const [submitState, setSubmitState] = useState<SubmitState>('idle');
  const [submitResult, setSubmitResult] = useState<{
    message: string;
    decision: string;
    reason: string;

    abusId?: number | null;

  } | null>(null);

  if (!isOpen || !equipment) return null;

  // ─── Calcul jours ouvrés ───────────────────────────────────────────────────
  const countWorkdays = (start: string, end: string): number => {
    let count = 0;
    const cur = new Date(start);
    const endD = new Date(end);
    while (cur <= endD) {
      const d = cur.getDay();
      if (d !== 0 && d !== 6) count++;
      cur.setDate(cur.getDate() + 1);
    }
    return count;
  };

const getAutoDiscount = (days: number): { pct: number; label: string } => {
  if (days >= 20) return { pct: 20, label: 'Remise mensuelle (20%)' };
  if (days >= 5)  return { pct: 10, label: 'Remise hebdomadaire (10%)' };
  return { pct: 0, label: 'Remise (0%)' };
};

const calculateDevis = () => {
  const sStr = isFixedRange ? fixedStart : startDate;
  const eStr = isFixedRange ? fixedEnd : endDate;

  const empty = { days: 0, baseHT: 0, discPct: 0, discLabel: 'Remise (0%)', discAmt: 0, livraison: 8, montantHT: 0, tva: 0, totalTTC: 0, caution: 0 };
  if (!sStr || !eStr || !equipment.prix) return empty;

  try {
    const s = new Date(sStr);
    const e = new Date(eStr);
    if (isNaN(s.getTime()) || isNaN(e.getTime()) || e < s) return empty;

    const days = countWorkdays(sStr, eStr);
    const { pct: discPct, label: discLabel } = getAutoDiscount(days);
    const baseHT   = equipment.prix * days;
    const discAmt  = baseHT * (discPct / 100);
    const livraison = 8;
    const montantHT = baseHT - discAmt + livraison;
    const tva       = montantHT * 0.02;
    const totalTTC  = montantHT + tva;
    const caution   = totalTTC * 0.3;

    return { days, baseHT, discPct, discLabel, discAmt, livraison, montantHT, tva, totalTTC, caution };
  } catch {
    return empty;
  }
};

const { days, baseHT, discPct, discLabel, discAmt, livraison, montantHT, tva, totalTTC, caution } = calculateDevis();
  const fmt = (n: number) => `${n.toFixed(2)} DT`;


  const handleConfirm = async () => {
    const sStr = isFixedRange ? fixedStart : startDate;
    const eStr = isFixedRange ? fixedEnd : endDate;
    if (!equipment.id || !sStr || !eStr) return;

    setSubmitState('loading');


    try {
      if (isClient) {
        // ── Vérifier la disponibilité avant d'envoyer ────────────────────
        const dispoRes = await checkDisponibilite([equipment.id], sStr, eStr);
        const disponible = dispoRes.data?.disponibilite?.[equipment.id];
        if (disponible === false) {
          setSubmitResult({
            message: 'Équipement indisponible',
            decision: 'error',
            reason: `L\'équipement "${equipment.nom}" est déjà réservé pour la période du ${sStr} au ${eStr}. Veuillez choisir d\'autres dates.`,
          });
          setSubmitState('error');
          return;
        }

        // ── CLIENT → location_externe ────────────────────────────────────
        await createDemande({
          equipements: [{ equipement_id: equipment.id, quantite: 1 }],
          date_debut: sStr,
          date_fin: eStr,
        });
        setSubmitResult({
          message: 'Demande envoyée !',
          decision: 'pending',
          reason: 'Votre demande a été soumise et est en attente de validation par l\'équipe IT.',
        });
      } else {
        // ── EMPLOYÉ / autre → location_interne (validation automatique) ──
        const result = await locationAPI.createRequest({
          equipment: equipment.id,
          start_date: sStr,
          end_date: eStr,
          justification: justification.trim() || undefined,
        });
        setSubmitResult({
          message: result.message,
          decision: result.validation.decision,
          reason: result.validation.reason,
        });
      }
      setSubmitState('success');
    } catch (err: any) {
      setSubmitResult({
        message: 'Une erreur est survenue',
        decision: 'error',
        reason: err?.response?.data?.error || err.message || 'Veuillez réessayer.',
      });
      setSubmitState('error');

    }
  };


  // ─── Success / Error overlay ───────────────────────────────────────────────
  if (submitState === 'success' || submitState === 'error') {
    return (
      <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in duration-300">
        <div className="bg-white rounded-[2rem] p-10 max-w-md w-full shadow-2xl text-center space-y-8 animate-in zoom-in-95 duration-200">
          {submitState === 'success' ? (
            <>
              <div className="w-24 h-24 bg-emerald-50 text-emerald-500 rounded-full mx-auto flex items-center justify-center shadow-inner">
                <CheckCircle size={56} />
              </div>
              <div className="space-y-2">
                <h2 className="text-3xl font-black text-slate-800 tracking-tight">{submitResult?.message}</h2>
                <p className="text-slate-500 text-sm leading-relaxed">{submitResult?.reason}</p>
              </div>
              <div className="pt-4 space-y-3">
                <Button variant="primary" className="w-full py-6 rounded-2xl font-bold"
                  onClick={() => navigate(isClient ? '/client/rentals' : '/employee/rentals')}
                >
                  Voir mes demandes
                </Button>
                <button onClick={onClose} className="text-sm font-bold text-slate-400 hover:text-slate-600 transition-colors">Fermer</button>
              </div>
            </>
          ) : (
            <>
              <div className="w-24 h-24 bg-red-50 text-red-500 rounded-full mx-auto flex items-center justify-center shadow-inner">
                <XCircle size={56} />
              </div>
              <div className="space-y-2">
                <h2 className="text-3xl font-black text-slate-800 tracking-tight">Oups !</h2>
                <p className="text-red-500/80 text-sm font-medium">{submitResult?.reason}</p>
              </div>
              <Button variant="ghost" className="w-full font-bold py-6 rounded-2xl" onClick={() => setSubmitState('idle')}>Réessayer</Button>
            </>
          )}
        </div>
      </div>
    );
  }

  // ─── Main Modal ────────────────────────────────────────────────────────────
  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      {submitState === 'loading' && (
        <div className="absolute inset-0 z-[10] bg-white/60 backdrop-blur-[2px] flex flex-col items-center justify-center gap-4 rounded-[2.5rem]">
          <Loader size={48} className="animate-spin text-indigo-600" />
          <p className="font-black text-indigo-600 uppercase tracking-widest text-xs">Traitement En cours...</p>
        </div>
      )}

      <div className="bg-white rounded-[2.5rem] p-0 max-w-xl w-full shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 relative max-h-[90vh] overflow-y-auto">
        
        {/* Header */}
        <div className="bg-indigo-600 p-8 text-white relative">
          <div className="relative z-10 flex items-center justify-between">
            <div className="space-y-1">
              <h3 className="text-2xl font-black tracking-tight">Réserver cet équipement</h3>
              <p className="text-indigo-100 text-xs font-medium opacity-80 uppercase tracking-widest">Confirmation de demande interne</p>
            </div>
            <div className="w-14 h-14 bg-white/10 rounded-[1.25rem] border border-white/10 flex items-center justify-center backdrop-blur-md">
              <Computer size={28} />
            </div>
          </div>
          <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16 blur-2xl" />
        </div>

        <div className="p-8 space-y-6">
          
          {/* Appareil */}
          <div className="flex items-center justify-between p-6 bg-slate-50 rounded-[1.5rem] border border-slate-100/50">
            <div className="space-y-1">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-tighter italic">Appareil sélectionné</p>
              <p className="text-base font-black text-slate-800">{equipment.nom}</p>
              <div className="flex gap-2 mt-1">
                <span className="text-[10px] font-bold text-indigo-600 uppercase">{equipment.marque}</span>
                <span className="text-[10px] text-slate-300">•</span>
                <span className="text-[10px] font-bold text-slate-400 uppercase">{equipment.category || equipment.categorie?.nom}</span>
              </div>
            </div>
            {user?.role !== 'EMPLOYEE' && (
              <div className="text-right">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-tighter italic">Tarif Base</p>
                <p className="text-xl font-black text-indigo-600">{equipment.prix} <span className="text-[10px] font-normal text-slate-400">DT/j</span></p>
              </div>
            )}
          </div>

          {/* Dates */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider ml-1">Date de début</label>
              <div className="relative group">
                <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors" size={18} />
                <input 
                  type="date" 
                  value={isFixedRange ? (fixedStart || '') : startDate}
                  onChange={(e) => !isFixedRange && setStartDate(e.target.value)}
                  readOnly={isFixedRange}
                  className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold text-slate-700 focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider ml-1">Date de fin</label>
              <div className="relative group">
                <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors" size={18} />
                <input 
                  type="date" 
                  value={isFixedRange ? (fixedEnd || '') : endDate}
                  onChange={(e) => !isFixedRange && setEndDate(e.target.value)}
                  readOnly={isFixedRange}
                  className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold text-slate-700 focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none"

                />
              </div>
            </div>
          </div>

          {/* Justification */}
          <div className="space-y-2">
            <label className="flex items-center justify-between px-1">
              <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Justification de la demande</span>
              <span className="text-[10px] font-medium text-slate-400 italic">Optionnel</span>
            </label>
            <textarea 
              value={justification}
              onChange={(e) => setJustification(e.target.value)}
              placeholder="Ex: Utilisation pour le projet Delta, remplacement temporaire..."
              className="w-full min-h-[90px] p-5 bg-slate-50 border border-slate-100 rounded-[1.5rem] text-sm text-slate-700 focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none resize-none"
            />
          </div>

          {/* ─── Estimation du devis ─────────────────────────────────────── */}
          {days > 0 && user?.role !== 'EMPLOYEE' && (
            <div className="bg-slate-50 rounded-[1.5rem] border border-slate-100 overflow-hidden animate-in slide-in-from-top-2 duration-300">
              
              {/* Titre */}
              <div className="flex items-center gap-3 px-6 py-4 border-b border-slate-100">
                <div className="w-8 h-8 rounded-xl bg-indigo-100 flex items-center justify-center text-indigo-600">
                  <Info size={16} />
                </div>
                <div>
                  <p className="text-xs font-black text-slate-700 uppercase tracking-wider">Estimation du devis</p>
                  <p className="text-[10px] text-slate-400 font-medium">Calculée sur {days} jours ouvrés</p>
                </div>
              </div>

              {/* Tableau */}
              <div className="px-6 py-4 space-y-2">
                
                <div className="flex justify-between items-center py-1.5">
                  <span className="text-xs text-slate-500">Montant de base HT</span>
                  <span className="text-xs font-bold text-slate-700">{fmt(baseHT)}</span>
                </div>

                {/* Remise — affichée en rouge si active */}
<div className="flex justify-between items-center py-1.5">
  <span className="text-xs text-slate-500">{discLabel}</span>
  <span className={`text-xs font-bold ${discPct > 0 ? 'text-red-500' : 'text-slate-400'}`}>
    {discPct > 0 ? `− ${discAmt.toFixed(2)} DT` : '—'}
  </span>
</div>

                <div className="flex justify-between items-center py-1.5">
                  <span className="text-xs text-slate-500">Frais de livraison</span>
                  <span className="text-xs font-bold text-slate-700">{fmt(livraison)}</span>
                </div>

                <div className="flex justify-between items-center py-1.5 border-t border-slate-200 mt-1 pt-2">
                  <span className="text-xs text-slate-500">Montant HT</span>
                  <span className="text-xs font-bold text-slate-700">{fmt(montantHT)}</span>
                </div>

                <div className="flex justify-between items-center py-1.5">
                  <span className="text-xs text-slate-500">TVA (2%)</span>
                  <span className="text-xs font-bold text-slate-700">{fmt(tva)}</span>
                </div>

                {/* Total TTC */}
                <div className="flex justify-between items-center bg-indigo-600 rounded-2xl px-5 py-3 mt-2">
                  <span className="text-sm font-black text-white uppercase tracking-wider">Total TTC</span>
                  <span className="text-lg font-black text-white">{fmt(totalTTC)}</span>
                </div>

                <div className="flex justify-between items-center py-1.5 pt-2">
                  <span className="text-xs text-slate-500">Caution (30%)</span>
                  <span className="text-xs font-bold text-slate-700">{fmt(caution)}</span>
                </div>

              </div>

            </div>
          )}

          {/* Actions */}
          <div className="flex gap-4 pt-2">
            <Button 
              variant="ghost" 
              className="flex-1 py-7 rounded-2xl font-black uppercase tracking-widest text-slate-400 hover:text-slate-800 transition-colors"
              onClick={onClose}
            >
              Annuler
            </Button>
            <Button 
              variant="primary" 
              className="flex-3 py-7 rounded-2xl font-black uppercase tracking-widest shadow-xl shadow-indigo-100 flex-grow"
              onClick={handleConfirm}
              disabled={
                (!isFixedRange && (!startDate || !endDate)) || 
                (isFixedRange && (!fixedStart || !fixedEnd)) || 
                days <= 0
              }
            >
              Confirmer la réservation
            </Button>
          </div>

        </div>
      </div>
    </div>

  );
};