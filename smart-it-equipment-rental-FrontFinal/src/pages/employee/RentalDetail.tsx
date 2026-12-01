/**
 * src/pages/employee/RentalDetail.tsx
 * Détail d'une demande de location — SCRUM-18
 */

 import React, { useState, useEffect } from 'react';
 import { useParams, useNavigate } from 'react-router-dom';
 import {
   ArrowLeft, Computer, Calendar, Clock, CheckCircle,
   XCircle, AlertTriangle, RefreshCw, Loader,

   User, FileText, Info, PackageCheck, Trash2
 } from 'lucide-react';
 import { PageHeader, Button, SectionCard, StatusBadge } from '@/components/ui';
 import { locationAPI } from '@/lib/api';
 import { formatDate } from '@/lib/utils';
import { LocationRequest } from '@/types/location';
 
 import { ProlongationModal } from '@/components/ProlongationModal';

// ─── Cancel Confirm Modal ──────────────────────────────────────────────────────

interface CancelConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  loading?: boolean;
}

const CancelConfirmModal: React.FC<CancelConfirmModalProps> = ({ isOpen, onClose, onConfirm, loading }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="h-1.5 w-full bg-gradient-to-r from-rose-500 to-red-400" />
        <div className="p-6 text-center space-y-4">
          <div className="relative w-16 h-16 mx-auto">
            <div className="absolute inset-0 rounded-full bg-rose-100 animate-ping opacity-30" />
            <div className="w-16 h-16 bg-gradient-to-br from-rose-100 to-red-100 rounded-full flex items-center justify-center">
              <Trash2 size={28} className="text-rose-500" />
            </div>
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-black text-slate-800">Annuler la demande ?</h3>
            <p className="text-sm text-slate-500 leading-relaxed">
              Cette action est <span className="font-semibold text-slate-700">irréversible</span>.<br />
              Voulez-vous vraiment annuler cette demande ?
            </p>
          </div>
          <div className="flex gap-3 pt-1">
            <button onClick={onClose} disabled={loading}
              className="flex-1 py-3 rounded-xl font-bold text-sm text-slate-500 bg-slate-100 hover:bg-slate-200 transition-all disabled:opacity-50">
              Non, garder
            </button>
            <button onClick={onConfirm} disabled={loading}
              className="flex-[1.5] flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-rose-500 to-red-500 hover:from-rose-600 hover:to-red-600 shadow-lg shadow-rose-200 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60 disabled:scale-100">
              {loading ? <Loader size={15} className="animate-spin" /> : <><XCircle size={15} /> Oui, annuler</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

  // ─── Modal Retour ──────────────────────────────────────────────────────────────

 
 interface ReturnModalProps {
   request: LocationRequest;
   onClose: () => void;
   onSuccess: () => void;
 }
 
 const ReturnModal: React.FC<ReturnModalProps> = ({ request, onClose, onSuccess }) => {
   const [condition, setCondition] = useState<'bon' | 'degrade' | 'endommage'>('bon');
   const [notes, setNotes] = useState('');
   const [loading, setLoading] = useState(false);
   const [error, setError] = useState('');
   const [success, setSuccess] = useState('');
 
   const handleSubmit = async () => {
     setLoading(true);
     setError('');
     try {
       const result = await locationAPI.returnEquipment(request.id, condition, notes);
       setSuccess(result.message + (result.is_late ? ` ⚠️ Retard de ${result.days_late} jour(s)` : ' ✅'));
       setTimeout(() => { onSuccess(); onClose(); }, 2500);
     } catch (err) {
       setError(err instanceof Error ? err.message : 'Erreur lors du retour');
     } finally {
       setLoading(false);
     }
   };
 
   const conditions = [
     { value: 'bon',       label: '✅ Bon état',  cls: 'border-emerald-400 bg-emerald-50 text-emerald-700' },
     { value: 'degrade',   label: '⚠️ Dégradé',   cls: 'border-amber-400 bg-amber-50 text-amber-700' },
     { value: 'endommage', label: '❌ Endommagé', cls: 'border-rose-400 bg-rose-50 text-rose-700' },
   ];
 
   return (

     <div 
       className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
       onClick={(e) => e.target === e.currentTarget && onClose()}
     >

       <div className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 p-6 space-y-4">
         <div className="flex items-center justify-between">
           <h3 className="text-base font-bold text-slate-800">Retourner l'équipement</h3>
           <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
             <XCircle size={20} />
           </button>
         </div>
 
         <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1">
           <p className="font-semibold text-slate-700">{request.equipment.nom}</p>
           <p className="text-slate-500">
             Date de fin prévue : <span className="font-medium text-slate-700">{formatDate(request.end_date)}</span>
           </p>
         </div>
 
         <div>
           <p className="text-xs font-semibold text-slate-700 mb-2">État de l'équipement</p>
           <div className="flex gap-2">
             {conditions.map(c => (
               <button key={c.value} onClick={() => setCondition(c.value as any)}
                 className={`flex-1 py-2 text-xs font-medium rounded-xl border-2 transition-all ${
                   condition === c.value ? c.cls : 'border-slate-200 text-slate-500 hover:border-slate-300'
                 }`}>
                 {c.label}
               </button>
             ))}
           </div>
         </div>
 
         <div>
           <label className="block text-xs font-semibold text-slate-700 mb-1.5">
             Notes <span className="text-slate-400 font-normal">(optionnel)</span>
           </label>
           <textarea
             value={notes}
             onChange={e => setNotes(e.target.value)}
             placeholder="Décrivez l'état de l'équipement..."
             rows={3}
             className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-none"
           />
         </div>
 
         {error && (
           <div className="flex items-center gap-2 px-3 py-2 bg-rose-50 rounded-lg text-xs text-rose-700">
             <XCircle size={13} /> {error}
           </div>
         )}
         {success && (
           <div className="flex items-center gap-2 px-3 py-2 bg-emerald-50 rounded-lg text-xs text-emerald-700">
             <CheckCircle size={13} /> {success}
           </div>
         )}
 
         <div className="flex gap-3 pt-2">
           <Button variant="secondary" onClick={onClose} className="flex-1">Annuler</Button>
           <button
             onClick={handleSubmit}
             disabled={loading}
             className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors disabled:opacity-50"
           >
             {loading ? <Loader size={13} className="animate-spin" /> : <PackageCheck size={13} />}
             Confirmer le retour
           </button>
         </div>
       </div>
     </div>
   );
 };
 
 // ─── Status Timeline ───────────────────────────────────────────────────────────
 
 const statusFlow = [
   { key: 'pending',  label: 'En attente', icon: Clock },
   { key: 'approved', label: 'Approuvée',  icon: CheckCircle },
   { key: 'active',   label: 'En cours',   icon: Computer },
   { key: 'returned', label: 'Retournée',  icon: PackageCheck },
 ];
 
 const StatusTimeline: React.FC<{ currentStatus: string }> = ({ currentStatus }) => {
   const cancelledOrRejected = ['cancelled', 'rejected'].includes(currentStatus);
   const currentIdx = statusFlow.findIndex(s =>
     s.key === currentStatus ||
     (currentStatus === 'auto_approved' && s.key === 'approved')
   );
 
   if (cancelledOrRejected) {
     return (
       <div className="flex items-center gap-3 p-4 bg-rose-50 rounded-xl border border-rose-100">
         <XCircle size={20} className="text-rose-500 flex-shrink-0" />
         <div>
           <p className="text-sm font-semibold text-rose-700">
             Demande {currentStatus === 'cancelled' ? 'annulée' : 'refusée'}
           </p>
           <p className="text-xs text-rose-500 mt-0.5">Cette demande ne peut plus être modifiée.</p>
         </div>
       </div>
     );
   }
 
   return (
     <div className="flex items-center gap-0">
       {statusFlow.map((step, idx) => {
         const isDone = idx <= currentIdx;
         const isCurrent = idx === currentIdx;
         const Icon = step.icon;
         return (
           <React.Fragment key={step.key}>
             <div className="flex flex-col items-center gap-1.5">
               <div className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                 isCurrent ? 'bg-indigo-600 text-white ring-4 ring-indigo-100'
                 : isDone   ? 'bg-emerald-500 text-white'
                 : 'bg-slate-100 text-slate-400'
               }`}>
                 <Icon size={14} />
               </div>
               <span className={`text-[10px] font-medium whitespace-nowrap ${
                 isCurrent ? 'text-indigo-600' : isDone ? 'text-emerald-600' : 'text-slate-400'
               }`}>
                 {step.label}
               </span>
             </div>
             {idx < statusFlow.length - 1 && (
               <div className={`flex-1 h-0.5 mb-5 mx-1 ${idx < currentIdx ? 'bg-emerald-400' : 'bg-slate-200'}`} />
             )}
           </React.Fragment>
         );
       })}
     </div>
   );
 };
 
 // ─── Main Page ─────────────────────────────────────────────────────────────────
 
 const RentalDetail: React.FC = () => {
   const { id } = useParams<{ id: string }>();
   const navigate = useNavigate();
   const [request, setRequest]     = useState<LocationRequest | null>(null);
   const [loading, setLoading]     = useState(true);
   const [error, setError]         = useState('');
   const [prolonging, setProlonging] = useState(false);
   const [returning, setReturning]   = useState(false);
   const [cancelingId, setCancelingId] = useState(false);

   const [cancelConfirm, setCancelConfirm] = useState(false);

 
   const loadRequest = async () => {
     if (!id) return;
     setLoading(true);
     try {
       const data = await locationAPI.getRequestById(Number(id));
       setRequest(data);
     } catch {
       setError('Demande introuvable.');
     } finally {
       setLoading(false);
     }
   };
 
   useEffect(() => { loadRequest(); }, [id]);

   const handleCancel = () => {
     if (!request) return;
     setCancelConfirm(true);
   };

   const handleCancelConfirmed = async () => {
     if (!request) return;
     setCancelingId(true);
     try {
       await locationAPI.cancelRequest(request.id);
       setCancelConfirm(false);
       await loadRequest();
     } catch (err) {
       setCancelConfirm(false);

       alert(err instanceof Error ? err.message : "Erreur lors de l'annulation");
     } finally {
       setCancelingId(false);
     }
   };
 
   const canCancel  = (s: string) => ['pending', 'approved', 'auto_approved'].includes(s);
   const canProlong = (s: string) => ['approved', 'auto_approved', 'active'].includes(s);
   const canReturn  = (s: string) => ['approved', 'auto_approved', 'active'].includes(s);
 
   // ── Loading / Error ───────────────────────────────────────────────────────
   if (loading) return (
     <div className="flex items-center justify-center min-h-96 gap-2 text-slate-400">
       <Loader size={20} className="animate-spin" />
       <span className="text-sm">Chargement...</span>
     </div>
   );
 
   if (error || !request) return (
     <div className="flex flex-col items-center justify-center min-h-96 gap-4">
       <div className="w-16 h-16 rounded-2xl bg-rose-50 flex items-center justify-center">
         <AlertTriangle size={28} className="text-rose-400" />
       </div>
       <p className="text-slate-500 text-sm">{error || 'Demande introuvable'}</p>
       <Button variant="secondary" onClick={() => navigate('/employee/rentals')}>
         <ArrowLeft size={14} /> Retour
       </Button>
     </div>
   );
 
   const hasActions = canReturn(request.status) || canProlong(request.status) || canCancel(request.status);
 
   // ─────────────────────────────────────────────────────────────────────────
   return (
     <div className="space-y-6">
       <PageHeader
         title={`Demande #${request.id}`}
         subtitle={request.equipment.nom}
         breadcrumb={['Espace Employé', 'Mes demandes', `#${request.id}`]}
         actions={
           <Button variant="secondary" icon={<ArrowLeft size={14} />} onClick={() => navigate('/employee/rentals')}>
             Retour
           </Button>
         }
       />
 
       {/* ── Timeline statut ── */}
       <SectionCard title="Statut de la demande">
         <div className="p-6">
           <StatusTimeline currentStatus={request.status} />
         </div>
       </SectionCard>
 
       <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
 
         {/* ── Colonne principale ── */}
         <div className="lg:col-span-2 space-y-6">
 
           {/* Équipement */}
           <SectionCard title="Équipement">
             <div className="p-6">
               <div className="flex items-start gap-4">
                 <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center flex-shrink-0">
                   <Computer size={24} className="text-indigo-500" />
                 </div>
                 <div className="flex-1">
                   <p className="text-base font-bold text-slate-800">{request.equipment.nom}</p>
                   <p className="text-sm text-slate-500 mt-0.5">
                     {request.equipment.marque} — {request.equipment.modele}
                   </p>
                   <div className="flex items-center gap-2 mt-3">
                     <span className="px-2.5 py-1 text-xs font-medium bg-slate-100 text-slate-600 rounded-lg">
                       {request.equipment.statut}
                     </span>
                   </div>
                 </div>
               </div>
             </div>
           </SectionCard>
 
           {/* Période */}
           <SectionCard title="Période de location">
             <div className="p-6 space-y-4">
               <div className="grid grid-cols-2 gap-4">
                 <div className="bg-slate-50 rounded-xl p-4">
                   <p className="text-xs text-slate-500 mb-1">Date de début</p>
                   <div className="flex items-center gap-2">
                     <Calendar size={14} className="text-indigo-500" />
                     <p className="text-sm font-semibold text-slate-800">{formatDate(request.start_date)}</p>
                   </div>
                 </div>
                 <div className="bg-slate-50 rounded-xl p-4">
                   <p className="text-xs text-slate-500 mb-1">Date de fin</p>
                   <div className="flex items-center gap-2">
                     <Calendar size={14} className="text-indigo-500" />
                     <p className="text-sm font-semibold text-slate-800">{formatDate(request.end_date)}</p>
                   </div>
                 </div>
               </div>
 
               <div className="flex items-center gap-3 bg-indigo-50 rounded-xl p-4">
                 <Clock size={16} className="text-indigo-500" />
                 <div>
                   <p className="text-xs text-indigo-600">Durée totale</p>
                   <p className="text-sm font-bold text-indigo-800">
                     {request.duration_days} jour{request.duration_days > 1 ? 's' : ''}
                   </p>
                 </div>
                 {request.is_prolonged && request.original_end_date && (
                   <div className="ml-auto text-right">
                     <p className="text-xs text-indigo-400">Date originale</p>
                     <p className="text-xs font-medium text-indigo-600">{formatDate(request.original_end_date)}</p>
                   </div>
                 )}
               </div>
 
               {request.is_prolonged && (
                 <div className="flex items-center gap-2 px-3 py-2 bg-indigo-50 rounded-lg">
                   <RefreshCw size={12} className="text-indigo-500" />
                   <span className="text-xs font-medium text-indigo-700">Cette demande a été prolongée</span>
                 </div>
               )}
             </div>
           </SectionCard>
 
           {/* Justification */}
           {request.justification && (
             <SectionCard title="Justification">
               <div className="p-6">
                 <div className="flex items-start gap-3">
                   <FileText size={16} className="text-slate-400 mt-0.5 flex-shrink-0" />
                   <p className="text-sm text-slate-600 leading-relaxed">{request.justification}</p>
                 </div>
               </div>
             </SectionCard>
           )}
 
           {/* Motif de refus */}
           {request.rejection_reason && request.status === 'rejected' && (
             <SectionCard title="Motif de refus">
               <div className="p-6">
                 <div className="flex items-start gap-3 bg-rose-50 rounded-xl p-4">
                   <AlertTriangle size={16} className="text-rose-500 mt-0.5 flex-shrink-0" />
                   <p className="text-sm text-rose-700 leading-relaxed">{request.rejection_reason}</p>
                 </div>
               </div>
             </SectionCard>
           )}
         </div>
 
         {/* ── Sidebar ── */}
         <div className="space-y-6">
 
           {/* Infos */}
           <SectionCard title="Informations">
             <div className="p-6 space-y-4">
               <div className="flex items-center justify-between">
                 <span className="text-xs text-slate-500">Statut</span>
                 <StatusBadge status={request.status} />
               </div>
               <div className="flex items-center justify-between">
                 <span className="text-xs text-slate-500">Créée le</span>
                 <span className="text-xs font-medium text-slate-700">{formatDate(request.created_at)}</span>
               </div>
               {request.processed_at && (
                 <div className="flex items-center justify-between">
                   <span className="text-xs text-slate-500">Traitée le</span>
                   <span className="text-xs font-medium text-slate-700">{formatDate(request.processed_at)}</span>
                 </div>
               )}
               {request.processed_by_name && (
                 <div className="flex items-center justify-between">
                   <span className="text-xs text-slate-500">Traitée par</span>
                   <div className="flex items-center gap-1.5">
                     <User size={11} className="text-slate-400" />
                     <span className="text-xs font-medium text-slate-700">{request.processed_by_name}</span>
                   </div>
                 </div>
               )}
               {request.is_prolonged && (
                 <div className="flex items-center justify-between">
                   <span className="text-xs text-slate-500">Prolongée</span>
                   <span className="px-2 py-0.5 text-[10px] font-semibold bg-indigo-100 text-indigo-700 rounded-full">Oui</span>
                 </div>
               )}
             </div>
           </SectionCard>
 
           {/* Actions */}
           {hasActions && (
             <SectionCard title="Actions">
               <div className="p-6 space-y-3">
 
                 {/* Retourner */}
                 {canReturn(request.status) && (
                   <button
                     onClick={() => setReturning(true)}
                     className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-emerald-50 text-emerald-700 rounded-xl hover:bg-emerald-100 transition-colors"
                   >
                     <PackageCheck size={14} />
                     Retourner l'équipement
                   </button>
                 )}
 
                 {/* Prolonger */}
                 {canProlong(request.status) && !request.is_prolonged && (
                   <button
                     onClick={() => setProlonging(true)}
                     className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-indigo-50 text-indigo-700 rounded-xl hover:bg-indigo-100 transition-colors"
                   >
                     <RefreshCw size={14} />
                     Prolonger la location
                   </button>
                 )}
 
                 {/* Annuler */}
                 {canCancel(request.status) && (
                   <button
                     onClick={handleCancel}
                     disabled={cancelingId}
                     className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-rose-50 text-rose-600 rounded-xl hover:bg-rose-100 transition-colors disabled:opacity-50"
                   >
                     {cancelingId ? <Loader size={14} className="animate-spin" /> : <XCircle size={14} />}
                     Annuler la demande
                   </button>
                 )}
 
                 <div className="flex items-start gap-2 pt-1">
                   <Info size={11} className="text-slate-400 mt-0.5 flex-shrink-0" />
                   <p className="text-[10px] text-slate-400 leading-relaxed">
                     Une demande approuvée peut être prolongée une seule fois.
                   </p>
                 </div>
               </div>
             </SectionCard>
           )}
         </div>
       </div>
 
       {/* ── Modals ── */}
       {prolonging && (
         <ProlongationModal
           request={request}
           onClose={() => setProlonging(false)}
           onSuccess={loadRequest}
         />
       )}
       {returning && (
         <ReturnModal
           request={request}
           onClose={() => setReturning(false)}
           onSuccess={loadRequest}
         />
       )}

       <CancelConfirmModal
         isOpen={cancelConfirm}
         onClose={() => setCancelConfirm(false)}
         onConfirm={handleCancelConfirmed}
         loading={cancelingId}
       />

     </div>
   );
 };
 
 export default RentalDetail;