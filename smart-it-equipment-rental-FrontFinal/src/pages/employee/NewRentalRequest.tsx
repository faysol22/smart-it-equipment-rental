/**
 * Nouvelle demande de location interne - VERSION FINALE
 */

 import * as React from 'react';
 import { useState, useEffect, useCallback } from 'react';
 import { useNavigate } from 'react-router-dom';
 import {
   Computer,
   Calendar,
   CheckCircle,
   XCircle,
   Clock,
   AlertTriangle,
   Loader,
 } from 'lucide-react';
 
 // ✅ Import correct

 import {locationAPI } from '@/lib/api';
import { Equipment } from '@/types';
import { ConflictCheck } from '@/types/location';

 
 // ─── Types ────────────────────────────────────────────────────────────────────
 

 

 
 // ─── Composants UI ────────────────────────────────────────────────────────────
 
 interface PageHeaderProps {
   title: string;
   subtitle?: string;
   breadcrumb?: string[];
   actions?: React.ReactNode;
 }
 
 const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, breadcrumb, actions }) => (
   <div className="flex items-start justify-between">
     <div>
       {breadcrumb != null ? (
         <p className="text-xs text-slate-400 mb-1">{breadcrumb.join(' › ')}</p>
       ) : null}
       <h1 className="text-xl font-bold text-slate-800">{title}</h1>
       {subtitle != null ? (
         <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>
       ) : null}
     </div>
     {actions != null ? <div>{actions}</div> : null}
   </div>
 );
 
 interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
   variant?: 'primary' | 'secondary';
   children: React.ReactNode;
 }
 
 const Button: React.FC<ButtonProps> = ({ variant = 'primary', children, className = '', ...props }) => (
   <button
     {...props}
     className={`
       px-4 py-2.5 rounded-xl text-sm font-semibold transition-all
       ${variant === 'secondary'
         ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-50'
         : 'bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed'
       }
       ${className}
     `}
   >
     {children}
   </button>
 );
 
 interface SectionCardProps {
   title: string;
   children: React.ReactNode;
 }
 
 const SectionCard: React.FC<SectionCardProps> = ({ title, children }) => (
   <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
     <div className="px-5 py-3 border-b border-slate-50">
       <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">{title}</h3>
     </div>
     {children}
   </div>
 );
 
 // ─── Types état ───────────────────────────────────────────────────────────────
 
 type ValidationState = 'idle' | 'checking' | 'available' | 'conflict';
 type SubmitState = 'idle' | 'loading' | 'success' | 'error';
 
 // ─── Composant principal ──────────────────────────────────────────────────────
 
 const NewRentalRequest: React.FC = () => {
   const navigate = useNavigate();
 
   // Form
   const [equipmentId, setEquipmentId]         = useState<number | ''>('');
   const [startDate, setStartDate]             = useState('');
   const [endDate, setEndDate]                 = useState('');
   const [justification, setJustification]     = useState('');
 
   // Equipements
   const [equipments, setEquipments]               = useState<Equipment[]>([]);
   const [loadingEquipments, setLoadingEquipments] = useState(false);
   const [equipmentError, setEquipmentError]       = useState('');
 
   // Disponibilité
   const [availabilityState, setAvailabilityState] = useState<ValidationState>('idle');
   const [conflictData, setConflictData]           = useState<ConflictCheck | null>(null);
 
   // Soumission
   const [submitState, setSubmitState]   = useState<SubmitState>('idle');
   const [submitResult, setSubmitResult] = useState<{
     message: string;
     decision: string;
     reason: string;
   } | null>(null);
   const [error, setError] = useState('');
 
   const today = new Date().toISOString().split('T')[0];
 
   // ── Chargement équipements — montage uniquement ────────────────────────────
   useEffect(() => {
     const load = async () => {
       console.log('🔄 [Equipements] Chargement depuis @/lib/api → locationAPI.getAvailableEquipments()');
       setLoadingEquipments(true);
       setEquipmentError('');
       try {
         // ✅ Appel sans dates = Django retourne tous les DISPONIBLE
         const data = await locationAPI.getAvailableEquipments();
         console.log('✅ [Equipements] Réponse brute:', data);
         console.log('📦 [Equipements] count:', data?.count, '| results.length:', data?.results?.length);
 
         if (data?.results && Array.isArray(data.results)) {
           setEquipments(data.results);
           if (data.results.length === 0) {
             console.warn('⚠️ [Equipements] Liste vide — vérifiez que des équipements ont statut="DISPONIBLE" en base');
             setEquipmentError('Aucun équipement disponible pour le moment.');
           }
         } else {
           console.error('❌ [Equipements] Format inattendu — data.results absent ou non-tableau:', data);
           setEquipmentError('Format de réponse inattendu.');
           setEquipments([]);
         }
       } catch (err: any) {
         console.error('❌ [Equipements] Erreur fetch:', err);
         // Si 401 → token expiré, si 404 → mauvaise URL
         setEquipmentError(`Erreur de chargement : ${err.message}`);
         setEquipments([]);
       } finally {
         setLoadingEquipments(false);
       }
     };
     load();
   }, []); // ← [] = une seule fois au montage, jamais retriggered par les dates
 
   // ── Vérification disponibilité (debounced 600ms) ───────────────────────────
   const checkAvailability = useCallback(async () => {
     if (!equipmentId || !startDate || !endDate) return;
     if (endDate <= startDate) return;
 
     console.log('🔍 [Dispo] Vérification:', { equipmentId, startDate, endDate });
     setAvailabilityState('checking');
     try {
       const result = await locationAPI.checkAvailability({
         equipment_id: Number(equipmentId),
         start_date: startDate,
         end_date: endDate,
       });
       console.log('🔍 [Dispo] Résultat:', result);
       setConflictData(result);
       setAvailabilityState(result.is_available ? 'available' : 'conflict');
     } catch (err) {
       console.error('❌ [Dispo] Erreur:', err);
       setAvailabilityState('idle');
     }
   }, [equipmentId, startDate, endDate]);
 
   useEffect(() => {
     if (equipmentId && startDate && endDate && endDate > startDate) {
       const timer = setTimeout(checkAvailability, 600);
       return () => clearTimeout(timer);
     } else {
       setAvailabilityState('idle');
     }
   }, [equipmentId, startDate, endDate, checkAvailability]);
 
   // ── Soumission ─────────────────────────────────────────────────────────────
   const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
     e.preventDefault();
     if (!equipmentId || !startDate || !endDate) {
       setError('Veuillez remplir tous les champs obligatoires.');
       return;
     }
     if (availabilityState === 'conflict') {
       setError("L'équipement n'est pas disponible pour cette période.");
       return;
     }
 
     setSubmitState('loading');
     setError('');
     try {
       const result = await locationAPI.createRequest({
         equipment: Number(equipmentId),
         start_date: startDate,
         end_date: endDate,
         justification: justification || undefined,
       });
       console.log('✅ [Submit] Succès:', result);
       setSubmitResult({
         message: result.message,
         decision: result.validation.decision,
         reason: result.validation.reason,
       });
       setSubmitState('success');
     } catch (err: any) {
       console.error('❌ [Submit] Erreur:', err);
       setError(err.message || 'Erreur lors de la soumission');
       setSubmitState('error');
     }
   };
 
   const duration =
     startDate && endDate && endDate > startDate
       ? Math.ceil(
           (new Date(endDate).getTime() - new Date(startDate).getTime()) /
             (1000 * 60 * 60 * 24)
         )
       : 0;
 
   const selectedEquipment = equipments.find((e) => e.id === equipmentId);
 
   // ── Écran succès ───────────────────────────────────────────────────────────
   if (submitState === 'success' && submitResult != null) {
     const isAutoApproved = submitResult.decision === 'auto_approved';
     const isBlocked      = submitResult.decision === 'blocked';
 
     return (
       <div className="space-y-6">
         <PageHeader
           title="Nouvelle demande"
           breadcrumb={['Espace Employé', 'Nouvelle demande']}
         />
         <div className="max-w-lg mx-auto">
           <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-8 text-center space-y-4">
             <div className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center ${
               isAutoApproved ? 'bg-emerald-50' : isBlocked ? 'bg-rose-50' : 'bg-amber-50'
             }`}>
               {isAutoApproved ? (
                 <CheckCircle size={32} className="text-emerald-500" />
               ) : isBlocked ? (
                 <XCircle size={32} className="text-rose-500" />
               ) : (
                 <Clock size={32} className="text-amber-500" />
               )}
             </div>
             <div>
               <h2 className="text-lg font-bold text-slate-800">{submitResult.message}</h2>
               <p className="text-sm text-slate-500 mt-2">{submitResult.reason}</p>
             </div>
             <div className="flex gap-3 justify-center pt-2">
               <Button variant="secondary" onClick={() => navigate('/employee/rentals')}>
                 Voir mes demandes
               </Button>
               <Button onClick={() => window.location.reload()}>
                 Nouvelle demande
               </Button>
             </div>
           </div>
         </div>
       </div>
     );
   }
 
   // ── Formulaire principal ───────────────────────────────────────────────────
   return (
     <div className="space-y-6">
       <PageHeader
         title="Nouvelle demande de location"
         subtitle="Sélectionnez un équipement et définissez la période"
         breadcrumb={['Espace Employé', 'Nouvelle demande']}
         actions={
           <Button variant="secondary" onClick={() => navigate('/employee/rentals')}>
             Mes demandes
           </Button>
         }
       />
 
       <div className="max-w-2xl">
         <form onSubmit={handleSubmit} className="space-y-4">
 
           {/* ── Période ── */}
           <SectionCard title="Période de location">
             <div className="p-5 grid grid-cols-2 gap-4">
               <div>
                 <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                   Date de début <span className="text-rose-500">*</span>
                 </label>
                 <div className="relative">
                   <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                   <input
                     type="date"
                     min={today}
                     value={startDate}
                     onChange={(e) => { setStartDate(e.target.value); setError(''); }}
                     className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/30 focus:outline-none"
                     required
                   />
                 </div>
               </div>
 
               <div>
                 <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                   Date de fin <span className="text-rose-500">*</span>
                 </label>
                 <div className="relative">
                   <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                   <input
                     type="date"
                     min={startDate || today}
                     value={endDate}
                     onChange={(e) => { setEndDate(e.target.value); setError(''); }}
                     className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/30 focus:outline-none"
                     required
                   />
                 </div>
               </div>
 
               {duration > 0 ? (
                 <div className="col-span-2">
                   <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-indigo-50 rounded-lg">
                     <Clock size={13} className="text-indigo-500" />
                     <span className="text-xs font-medium text-indigo-700">
                       Durée : {duration} jour{duration > 1 ? 's' : ''}
                     </span>
                   </div>
                 </div>
               ) : null}
             </div>
           </SectionCard>
 
           {/* ── Équipement ── */}
           <SectionCard title="Sélection équipement">
             <div className="p-5">
               <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                 Équipement <span className="text-rose-500">*</span>
               </label>
 
               {equipmentError !== '' ? (
                 <div className="mb-3 flex items-center gap-2 px-3 py-2 bg-amber-50 border border-amber-100 rounded-lg">
                   <AlertTriangle size={12} className="text-amber-500 flex-shrink-0" />
                   <p className="text-xs text-amber-700">{equipmentError}</p>
                 </div>
               ) : null}
 
               <select
                 key="equipment-select"
                 value={equipmentId}
                 onChange={(e) => {
                   setEquipmentId(e.target.value ? Number(e.target.value) : '');
                   setError('');
                 }}
                 className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/30 focus:outline-none"
                 required
                 disabled={loadingEquipments}
               >
                 <option value="">
                   {loadingEquipments
                     ? 'Chargement...'
                     : equipments.length === 0
                     ? 'Aucun équipement disponible'
                     : '-- Sélectionner un équipement --'}
                 </option>
                 {equipments.map((eq) => (
                   <option key={eq.id} value={eq.id}>
                     {eq.nom} — {eq.marque} {eq.modele}
                   </option>
                 ))}
               </select>
 
               {availabilityState !== 'idle' ? (
                 <div className={`mt-3 flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium ${
                   availabilityState === 'checking'
                     ? 'bg-slate-50 text-slate-500'
                     : availabilityState === 'available'
                     ? 'bg-emerald-50 text-emerald-700'
                     : 'bg-rose-50 text-rose-700'
                 }`}>
                   {availabilityState === 'checking' ? <Loader size={12} className="animate-spin" /> : null}
                   {availabilityState === 'available' ? <CheckCircle size={12} /> : null}
                   {availabilityState === 'conflict'  ? <AlertTriangle size={12} /> : null}
                   {availabilityState === 'checking'
                     ? 'Vérification en cours...'
                     : availabilityState === 'available'
                     ? 'Équipement disponible ✓'
                     : availabilityState === 'conflict'
                     ? conflictData?.message ?? 'Indisponible'
                     : null}
                 </div>
               ) : null}
             </div>
           </SectionCard>
 
           {/* ── Justification ── */}
           <SectionCard title="Justification">
             <div className="p-5">
               <textarea
                 value={justification}
                 onChange={(e) => setJustification(e.target.value)}
                 placeholder="Motif de la demande (optionnel)"
                 className="w-full p-3 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/30 focus:outline-none resize-none"
                 rows={3}
               />
             </div>
           </SectionCard>
 
           {/* ── Résumé équipement sélectionné ── */}
           {selectedEquipment != null ? (
             <div className="bg-slate-50 rounded-xl p-4 flex items-center gap-3 border border-slate-100">
               <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center">
                 <Computer size={18} className="text-indigo-500" />
               </div>
               <div className="flex-1">
                 <p className="text-xs font-semibold text-slate-800">{selectedEquipment.nom}</p>
                 <p className="text-xs text-slate-400">
                   {selectedEquipment.marque} {selectedEquipment.modele}
                 </p>
               </div>
               <div className="text-right">
                 <p className="text-xs font-bold text-indigo-600">
                   {Number(selectedEquipment.prix).toLocaleString()} DZD
                 </p>
               </div>
             </div>
           ) : null}
 
           {/* ── Erreur globale ── */}
           {error !== '' ? (
             <div className="flex items-center gap-2 px-4 py-3 bg-rose-50 border border-rose-100 rounded-xl">
               <XCircle size={14} className="text-rose-500 flex-shrink-0" />
               <p className="text-xs text-rose-700">{error}</p>
             </div>
           ) : null}
 
           {/* ── Actions ── */}
           <div className="flex gap-3">
             <Button
               type="button"
               variant="secondary"
               onClick={() => navigate('/employee/dashboard')}
             >
               Annuler
             </Button>
             <Button
               type="submit"
               disabled={
                 submitState === 'loading' ||
                 availabilityState === 'conflict' ||
                 availabilityState === 'checking'
               }
             >
               {submitState === 'loading' ? 'Envoi...' : 'Soumettre la demande'}
             </Button>
           </div>
 
         </form>
       </div>
     </div>
   );
 };
 
 export default NewRentalRequest;