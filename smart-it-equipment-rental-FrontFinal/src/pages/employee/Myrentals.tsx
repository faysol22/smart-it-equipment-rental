/**
 *  Mes demandes | Prolongation | Annulation | Retour
 */

 import React, { useState, useEffect } from 'react';
 import { useNavigate } from 'react-router-dom';
 import {
   Plus, Computer, Calendar, Clock, XCircle,
   ArrowRight, Loader, RefreshCw, CheckCircle,

   AlertTriangle, PackageCheck, Trash2
 } from 'lucide-react';
 import { PageHeader, Button, SectionCard, StatusBadge, EmptyState } from '@/components/ui';
 import { locationAPI } from '@/lib/api';
 import { formatDate } from '@/lib/utils';
import { LocationRequest } from '@/types/location';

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
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-[2px]" onClick={onClose} />

      {/* Card */}
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Top accent */}
        <div className="h-1.5 w-full bg-gradient-to-r from-rose-500 to-red-400" />

        <div className="p-6 text-center space-y-4">
          {/* Icon */}
          <div className="relative w-16 h-16 mx-auto">
            <div className="absolute inset-0 rounded-full bg-rose-100 animate-ping opacity-30" />
            <div className="w-16 h-16 bg-gradient-to-br from-rose-100 to-red-100 rounded-full flex items-center justify-center">
              <Trash2 size={28} className="text-rose-500" />
            </div>
          </div>

          {/* Text */}
          <div className="space-y-1.5">
            <h3 className="text-lg font-black text-slate-800">Annuler la demande ?</h3>
            <p className="text-sm text-slate-500 leading-relaxed">
              Cette action est <span className="font-semibold text-slate-700">irréversible</span>.<br />
              Voulez-vous vraiment annuler cette demande ?
            </p>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-1">
            <button
              onClick={onClose}
              disabled={loading}
              className="flex-1 py-3 rounded-xl font-bold text-sm text-slate-500 bg-slate-100 hover:bg-slate-200 transition-all duration-150 disabled:opacity-50"
            >
              Non, garder
            </button>
            <button
              onClick={onConfirm}
              disabled={loading}
              className="flex-[1.5] flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-rose-500 to-red-500 hover:from-rose-600 hover:to-red-600 shadow-lg shadow-rose-200 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60 disabled:scale-100"
            >
              {loading ? <Loader size={15} className="animate-spin" /> : <><XCircle size={15} /> Oui, annuler</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

 // ─── Modal Prolongation ────────────────────────────────────────────────────────
 
 interface ProlongationModalProps {
   request: LocationRequest;
   onClose: () => void;
   onSuccess: () => void;
 }
 
 const ProlongationModal: React.FC<ProlongationModalProps> = ({ request, onClose, onSuccess }) => {
   const [newEndDate, setNewEndDate] = useState('');
   const [checking, setChecking] = useState(false);
   const [checkResult, setCheckResult] = useState<{ is_available: boolean; message: string } | null>(null);
   const [loading, setLoading] = useState(false);
   const [error, setError] = useState('');
   const [success, setSuccess] = useState('');
 
   const minDate = new Date(request.end_date);
   minDate.setDate(minDate.getDate() + 1);
   const minDateStr = minDate.toISOString().split('T')[0];
 
   const handleCheck = async () => {
     if (!newEndDate) return;
     setChecking(true);
     try {
       const result = await locationAPI.checkProlongation(request.id, newEndDate);
       setCheckResult(result);
     } catch { setCheckResult(null); }
     finally { setChecking(false); }
   };
 
   const handleSubmit = async () => {
     if (!newEndDate) return;
     setLoading(true); setError('');
     try {
       const result = await locationAPI.prolongRequest(request.id, newEndDate);
       setSuccess(result.message);
       setTimeout(() => { onSuccess(); onClose(); }, 2000);
     } catch (err) {
       setError(err instanceof Error ? err.message : 'Erreur lors de la prolongation');
     } finally { setLoading(false); }
   };
 
   return (

     <div 
       className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
       onClick={(e) => e.target === e.currentTarget && onClose()}
     >

       <div className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 p-6 space-y-4">
         <div className="flex items-center justify-between">
           <h3 className="text-base font-bold text-slate-800">Prolonger la location</h3>
           <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><XCircle size={20} /></button>
         </div>
         <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1">
           <p className="font-semibold text-slate-700">{request.equipment.nom}</p>
           <p className="text-slate-500">Fin actuelle : <span className="font-medium text-slate-700">{formatDate(request.end_date)}</span></p>
         </div>
         <div>
           <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nouvelle date de fin</label>
           <div className="flex gap-2">
             <input type="date" min={minDateStr} value={newEndDate}
               onChange={e => { setNewEndDate(e.target.value); setCheckResult(null); }}
               className="flex-1 px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
             />
             <Button size="sm" variant="secondary" onClick={handleCheck} disabled={!newEndDate || checking}>
               {checking ? <Loader size={13} className="animate-spin" /> : 'Vérifier'}
             </Button>
           </div>
         </div>
         {checkResult && (
           <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium ${checkResult.is_available ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
             {checkResult.is_available ? <CheckCircle size={13} /> : <AlertTriangle size={13} />}
             {checkResult.message}
           </div>
         )}
         {error && <div className="flex items-center gap-2 px-3 py-2 bg-rose-50 rounded-lg text-xs text-rose-700"><XCircle size={13} />{error}</div>}
         {success && <div className="flex items-center gap-2 px-3 py-2 bg-emerald-50 rounded-lg text-xs text-emerald-700"><CheckCircle size={13} />{success}</div>}
         <div className="flex gap-3 pt-2">
           <Button variant="secondary" onClick={onClose} className="flex-1">Annuler</Button>
           <Button onClick={handleSubmit} disabled={!newEndDate || loading || (checkResult !== null && !checkResult.is_available)} className="flex-1">
             {loading ? <Loader size={13} className="animate-spin" /> : 'Prolonger'}
           </Button>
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async () => {
    setLoading(true); setError('');
    try {
      const result = await locationAPI.returnEquipment(request.id);
      setSuccess(result.message);
      setTimeout(() => { onSuccess(); onClose(); }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la déclaration du retour');
    } finally { setLoading(false); }
  };

  return (

    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >

      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm mx-4 p-6 space-y-4 text-center">
        <div className="w-14 h-14 bg-indigo-50 rounded-2xl flex items-center justify-center mx-auto text-indigo-600 mb-2">
          <PackageCheck size={28} />
        </div>
        
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-slate-800">Confirmer le retour</h3>
          <p className="text-xs text-slate-500 px-4">
            Voulez-vous déclarer que vous avez rendu l'équipement <strong>{request.equipment.nom}</strong> ?
          </p>
        </div>

        <div className="bg-slate-50 rounded-xl p-3 text-[11px] text-left space-y-1 border border-slate-100">
          <p className="font-semibold text-slate-700">{request.equipment.nom}</p>
          <p className="text-slate-500">Modèle : {request.equipment.modele}</p>
        </div>

        {error && <div className="flex items-center gap-2 px-3 py-2 bg-rose-50 rounded-lg text-xs text-rose-700 text-left"><XCircle size={13} /> {error}</div>}
        {success && <div className="flex items-center gap-2 px-3 py-2 bg-emerald-50 rounded-lg text-xs text-emerald-700 text-left"><CheckCircle size={13} /> {success}</div>}

        <div className="flex gap-3 pt-2">
          <Button variant="secondary" onClick={onClose} className="flex-1 rounded-xl">Annuler</Button>
          <button onClick={handleSubmit} disabled={loading || success !== ''}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-all shadow-md shadow-indigo-100 disabled:opacity-50">
            {loading ? <Loader size={14} className="animate-spin" /> : 'Oui, Confirmer'}
          </button>
        </div>
      </div>
    </div>
  );
};
 
 // ─── Request Card ──────────────────────────────────────────────────────────────
 
 interface RequestCardProps {
   r: LocationRequest;
   onProlong: (r: LocationRequest) => void;
   onCancel: (id: number) => void;
   onReturn: (r: LocationRequest) => void;
   cancelingId: number | null;
   showProlongedBadge?: boolean;
 }
 
 const RequestCard: React.FC<RequestCardProps> = ({
   r, onProlong, onCancel, onReturn, cancelingId, showProlongedBadge = false
 }) => {
   const navigate = useNavigate();
 
   const getStatusColor = (status: string) => {
     const colors: Record<string, string> = {
       pending:       'bg-amber-50 border-amber-200',
       auto_approved: 'bg-emerald-50 border-emerald-200',
       approved:      'bg-emerald-50 border-emerald-200',
       rejected:      'bg-rose-50 border-rose-200',
       cancelled:     'bg-slate-50 border-slate-200',
       active:        'bg-indigo-50 border-indigo-200',
       returned:      'bg-slate-50 border-slate-200',
     };
     return colors[status] || 'bg-slate-50 border-slate-200';
   };
 
   const canCancel  = (s: string) => ['pending', 'approved', 'auto_approved'].includes(s);
   const canProlong = (s: string) => ['approved', 'auto_approved', 'active'].includes(s);

   const canReturn  = (s: string) => [ 'active'].includes(s);

 
   return (
     <div className={`mx-4 my-2 border rounded-xl p-4 ${getStatusColor(r.status)}`}>
       <div className="flex items-start gap-3">
         <div className="w-10 h-10 rounded-xl bg-white border border-slate-100 flex items-center justify-center flex-shrink-0">
           <Computer size={18} className="text-indigo-500" />
         </div>
         <div className="flex-1 min-w-0">
           <div className="flex items-start justify-between gap-2">
             <div>
               <p className="text-sm font-semibold text-slate-800">{r.equipment.nom}</p>
               <p className="text-xs text-slate-400">{r.equipment.marque} — {r.equipment.modele}</p>
             </div>
             <div className="flex items-center gap-1.5 flex-shrink-0">
               {showProlongedBadge && r.is_prolonged && (
                 <span className="px-2 py-0.5 text-[10px] font-semibold bg-indigo-100 text-indigo-700 rounded-full">Prolongée</span>
               )}
               <StatusBadge status={r.status} />
             </div>
           </div>
 
           <div className="flex items-center gap-4 mt-2 text-xs text-slate-500">
             <span className="flex items-center gap-1"><Calendar size={11} />{formatDate(r.start_date)} → {formatDate(r.end_date)}</span>
             <span className="flex items-center gap-1"><Clock size={11} />{r.duration_days} jour{r.duration_days > 1 ? 's' : ''}</span>
           </div>
 
           {r.justification && <p className="text-xs text-slate-500 mt-1.5 line-clamp-1">Motif : {r.justification}</p>}
 
           {r.rejection_reason && r.status === 'rejected' && (
             <div className="mt-2 px-3 py-2 bg-rose-50 rounded-lg">
               <p className="text-xs text-rose-700"><span className="font-semibold">Motif de refus :</span> {r.rejection_reason}</p>
             </div>
           )}
 
           <div className="flex items-center gap-2 mt-3 flex-wrap">
             <button onClick={() => navigate(`/employee/rentals/${r.id}`)}
               className="flex items-center gap-1 text-xs text-indigo-600 font-medium hover:underline">
               Détails <ArrowRight size={11} />
             </button>
 
             {canReturn(r.status) && (
               <button onClick={() => onReturn(r)}
                 className="flex items-center gap-1 px-2.5 py-1 text-xs bg-emerald-50 text-emerald-700 rounded-lg font-medium hover:bg-emerald-100 transition-colors">
                 <PackageCheck size={11} />
                 Retourner
               </button>
             )}
 
             {canProlong(r.status) && !r.is_prolonged && (
               <button onClick={() => onProlong(r)}
                 className="flex items-center gap-1 px-2.5 py-1 text-xs bg-indigo-50 text-indigo-700 rounded-lg font-medium hover:bg-indigo-100 transition-colors">
                 <RefreshCw size={11} />
                 Prolonger
               </button>
             )}
 
             {canCancel(r.status) && (
               <button onClick={() => onCancel(r.id)} disabled={cancelingId === r.id}
                 className="flex items-center gap-1 px-2.5 py-1 text-xs bg-rose-50 text-rose-600 rounded-lg font-medium hover:bg-rose-100 transition-colors disabled:opacity-50">
                 {cancelingId === r.id ? <Loader size={11} className="animate-spin" /> : <XCircle size={11} />}
                 Annuler
               </button>
             )}
           </div>
         </div>
       </div>
     </div>
   );
 };
 
 // ─── Main Page ─────────────────────────────────────────────────────────────────
 
 type MainTab = 'demandes' | 'prolongations';
 
 const MyRentals: React.FC = () => {
   const navigate = useNavigate();
   const [allRequests, setAllRequests]   = useState<LocationRequest[]>([]);
   const [loading, setLoading]           = useState(true);
   const [statusFilter, setStatusFilter] = useState('');
   const [mainTab, setMainTab]           = useState<MainTab>('demandes');
   const [prolongingRequest, setProlongingRequest] = useState<LocationRequest | null>(null);
   const [returningRequest, setReturningRequest]   = useState<LocationRequest | null>(null);
   const [cancelingId, setCancelingId]   = useState<number | null>(null);

   const [cancelConfirmId, setCancelConfirmId] = useState<number | null>(null);

 
   const loadRequests = async () => {
     setLoading(true);
     try {
       const data = await locationAPI.getMyRequests(statusFilter || undefined);
       setAllRequests(data.results);
     } catch { setAllRequests([]); }
     finally { setLoading(false); }
   };
 
   useEffect(() => { loadRequests(); }, [statusFilter]);
 
   const demandesNormales   = allRequests.filter(r => !r.is_prolonged);
   const demandesProlongees = allRequests.filter(r => r.is_prolonged);
   const activeList = mainTab === 'demandes' ? demandesNormales : demandesProlongees;
 

   const handleCancel = (id: number) => {
     setCancelConfirmId(id);
   };

   const handleCancelConfirmed = async () => {
     if (!cancelConfirmId) return;
     setCancelingId(cancelConfirmId);
     try {
       await locationAPI.cancelRequest(cancelConfirmId);
       setCancelConfirmId(null);
       await loadRequests();
     } catch (err) {
       setCancelConfirmId(null);

       alert(err instanceof Error ? err.message : "Erreur lors de l'annulation");
     } finally { setCancelingId(null); }
   };
 
   const statusFilters = [
     { value: '',             label: 'Toutes' },
     { value: 'pending',      label: 'En attente' },
     { value: 'auto_approved',label: 'Auto-approuvées' },
     { value: 'approved',     label: 'Approuvées' },
     { value: 'active',       label: 'En cours' },
     { value: 'rejected',     label: 'Refusées' },
     { value: 'cancelled',    label: 'Annulées' },
     { value: 'returned',     label: 'Retournées' },

    { value: 'terminated',     label: 'Terminée' },

   ];
 
   return (
     <div className="space-y-6">
       <PageHeader
         title="Mes demandes de location"
         subtitle="Suivez et gérez toutes vos demandes"
         breadcrumb={['Espace Employé', 'Mes demandes']}
         actions={
           <Button icon={<Plus size={15} />} onClick={() => navigate('/employee/new-request')}>
             Nouvelle demande
           </Button>
         }
       />
 
       {/* ── Tabs ── */}
       <div className="flex gap-1 p-1 bg-slate-100 rounded-xl w-fit">
         <button onClick={() => setMainTab('demandes')}
           className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-colors ${mainTab === 'demandes' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
           Mes demandes
           {demandesNormales.length > 0 && (
             <span className="ml-1.5 px-1.5 py-0.5 text-[10px] bg-indigo-100 text-indigo-600 rounded-full">{demandesNormales.length}</span>
           )}
         </button>
         <button onClick={() => setMainTab('prolongations')}
           className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-colors ${mainTab === 'prolongations' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
           Mes prolongations
           {demandesProlongees.length > 0 && (
             <span className="ml-1.5 px-1.5 py-0.5 text-[10px] bg-indigo-100 text-indigo-600 rounded-full">{demandesProlongees.length}</span>
           )}
         </button>
       </div>
 
       {/* ── Filtres ── */}
       <div className="flex gap-2 flex-wrap">
         {statusFilters.map(f => (
           <button key={f.value} onClick={() => setStatusFilter(f.value)}
             className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${statusFilter === f.value ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:border-indigo-300'}`}>
             {f.label}
           </button>
         ))}
         <button onClick={loadRequests}
           className="px-3 py-1.5 text-xs font-medium rounded-lg bg-white border border-slate-200 text-slate-600 hover:border-indigo-300 flex items-center gap-1">
           <RefreshCw size={11} />
           Actualiser
         </button>
       </div>
 
       {/* ── Liste ── */}
       <SectionCard title={`${activeList.length} ${mainTab === 'demandes' ? 'demande' : 'prolongation'}${activeList.length > 1 ? 's' : ''}`}>
         {loading ? (
           <div className="py-12 flex items-center justify-center gap-2 text-slate-400">
             <Loader size={18} className="animate-spin" />
             <span className="text-sm">Chargement...</span>
           </div>
         ) : activeList.length === 0 ? (
           <EmptyState
             icon={<Computer size={28} />}
             title={mainTab === 'demandes' ? 'Aucune demande' : 'Aucune prolongation'}
             description={mainTab === 'demandes' ? "Vous n'avez pas encore de demande de location" : "Vous n'avez pas encore de demande prolongée"}
             action={mainTab === 'demandes' ? (
               <Button icon={<Plus size={14} />} onClick={() => navigate('/employee/new-request')}>Nouvelle demande</Button>
             ) : undefined}
           />
         ) : (
           <div className="divide-y divide-slate-50">
             {activeList.map(r => (
               <RequestCard key={r.id} r={r}
                 onProlong={setProlongingRequest}
                 onCancel={handleCancel}
                 onReturn={setReturningRequest}
                 cancelingId={cancelingId}
                 showProlongedBadge={mainTab === 'demandes'}
               />
             ))}
           </div>
         )}
       </SectionCard>
 
       {prolongingRequest && (
         <ProlongationModal request={prolongingRequest} onClose={() => setProlongingRequest(null)} onSuccess={loadRequests} />
       )}
       {returningRequest && (
         <ReturnModal request={returningRequest} onClose={() => setReturningRequest(null)} onSuccess={loadRequests} />
       )}

       <CancelConfirmModal
         isOpen={cancelConfirmId !== null}
         onClose={() => setCancelConfirmId(null)}
         onConfirm={handleCancelConfirmed}
         loading={cancelingId !== null}
       />

     </div>
   );
 };
 
 export default MyRentals;