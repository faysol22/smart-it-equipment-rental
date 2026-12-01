/**
 * src/pages/it-manager/ITHistory.tsx
 * Historique de toutes les demandes — IT Manager
 * Tabs: Demandes / Prolongations
 * Filtres: statut
 */

 import React, { useState, useEffect } from 'react';
 import {
   Computer, Calendar, Clock, User, Star,
   Loader, RefreshCw, Filter, History
 } from 'lucide-react';
 import { PageHeader, SectionCard, StatusBadge, EmptyState, Badge } from '@/components/ui';
 import { LocationRequest } from '@/types/location';
 import { formatDate, timeAgo } from '@/lib/utils';
import { locationAPI } from '@/lib/api';
 
 // ─── Types ─────────────────────────────────────────────────────────────────────
 
 type ExtendedRequest = LocationRequest & {
   employee_score?: number;
   employee_niveau?: string;
   employee_department?: string;
 };
 
 type MainTab = 'demandes' | 'prolongations';
 
 // ─── Niveau Badge ──────────────────────────────────────────────────────────────
 
 const getNiveauBadge = (niveau: string) => {
   const badges: Record<string, string> = {
     excellent: 'bg-emerald-100 text-emerald-700',
     bon:       'bg-indigo-100 text-indigo-700',
     moyen:     'bg-amber-100 text-amber-700',
     faible:    'bg-rose-100 text-rose-700',
   };
   return badges[niveau] || 'bg-slate-100 text-slate-600';
 };
 
 // ─── History Table ─────────────────────────────────────────────────────────────
 
 interface HistoryTableProps {
   requests: ExtendedRequest[];
   showProlongedInfo?: boolean;
 }
 
 const HistoryTable: React.FC<HistoryTableProps> = ({ requests, showProlongedInfo = false }) => {
   if (requests.length === 0) return null;
 
   return (
     <div className="overflow-x-auto">
       <table className="w-full text-sm">
         <thead>
           <tr className="border-b border-slate-100 bg-slate-50/50">
             {[
               'Demandeur', 'Score', 'Équipement', 'Période',
               'Durée', 'Justification', 'Statut', 'Traité le'
             ].map(h => (
               <th key={h} className="text-left text-xs font-semibold text-slate-500 px-4 py-3 whitespace-nowrap">
                 {h}
               </th>
             ))}
           </tr>
         </thead>
         <tbody className="divide-y divide-slate-50">
           {requests.map(r => {
             const scoreValue = r.employee_score;
             const niveau = r.employee_niveau || 'bon';
 
             return (
               <tr key={r.id} className="hover:bg-slate-50/50 transition-colors">
 
                 {/* Demandeur */}
                 <td className="px-4 py-3">
                   <div className="flex items-center gap-2">
                     <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 text-xs font-bold flex-shrink-0">
                       {r.employee_email?.[0]?.toUpperCase()}
                     </div>
                     <div>
                       <p className="text-xs font-medium text-slate-800 whitespace-nowrap">
                         {r.employee_name || r.employee_email}
                       </p>
                       <p className="text-[10px] text-slate-400">{r.employee_email}</p>
                     </div>
                   </div>
                 </td>
 
                 {/* Score */}
                 <td className="px-4 py-3">
                   {scoreValue !== undefined ? (
                     <div className="flex flex-col gap-1">
                       <div className="flex items-center gap-1">
                         <Star size={10} className="text-amber-400" />
                         <span className="text-xs font-bold text-slate-700">{scoreValue}/100</span>
                       </div>
                       <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-medium ${getNiveauBadge(niveau)}`}>
                         {niveau}
                       </span>
                     </div>
                   ) : (
                     <span className="text-xs text-slate-400">N/A</span>
                   )}
                 </td>
 
                 {/* Équipement */}
                 <td className="px-4 py-3">
                   <div className="flex items-center gap-2">
                     <Computer size={13} className="text-slate-400 flex-shrink-0" />
                     <div>
                       <p className="text-xs font-medium text-slate-700 whitespace-nowrap">
                         {r.equipment?.nom}
                       </p>
                       <p className="text-[10px] text-slate-400">{r.equipment?.marque}</p>
                     </div>
                   </div>
                 </td>
 
                 {/* Période */}
                 <td className="px-4 py-3 whitespace-nowrap">
                   <div className="flex items-center gap-1 text-xs text-slate-500">
                     <Calendar size={11} />
                     {formatDate(r.start_date)} → {formatDate(r.end_date)}
                   </div>
                   {showProlongedInfo && r.original_end_date && (
                     <p className="text-[10px] text-indigo-500 mt-0.5">
                       Était : {formatDate(r.original_end_date)}
                     </p>
                   )}
                   <p className="text-[10px] text-slate-400 mt-0.5">{timeAgo(r.created_at)}</p>
                 </td>
 
                 {/* Durée */}
                 <td className="px-4 py-3">
                   <div className="flex items-center gap-1 text-xs text-slate-600">
                     <Clock size={11} />
                     {r.duration_days}j
                   </div>
                 </td>
 
                 {/* Justification */}
                 <td className="px-4 py-3">
                   <p className="text-xs text-slate-500 max-w-[140px] truncate">
                     {r.justification || (
                       <span className="text-slate-300 italic">Aucune</span>
                     )}
                   </p>
                 </td>
 
                 {/* Statut */}
                 <td className="px-4 py-3">
                   <StatusBadge status={r.status} />
                 </td>
 
                 {/* Traité le */}
                 <td className="px-4 py-3">
                   {r.processed_at ? (
                     <div>
                       <p className="text-xs text-slate-600">{formatDate(r.processed_at)}</p>
                       {r.processed_by_name && (
                         <div className="flex items-center gap-1 mt-0.5">
                           <User size={9} className="text-slate-400" />
                           <p className="text-[10px] text-slate-400">{r.processed_by_name}</p>
                         </div>
                       )}
                     </div>
                   ) : (
                     <span className="text-xs text-slate-400">—</span>
                   )}
                 </td>
 
               </tr>
             );
           })}
         </tbody>
       </table>
     </div>
   );
 };
 
 // ─── Constants ─────────────────────────────────────────────────────────────────
 
 const STATUS_FILTERS = [
   { value: 'treated',       label: 'Traitées' },
   { value: 'approved',      label: 'Approuvées' },
   { value: 'auto_approved', label: 'Auto-approuvées' },
   { value: 'rejected',      label: 'Refusées' },
   { value: 'cancelled',     label: 'Annulées' },
 ];
 
 const TREATED_STATUSES = ['approved', 'auto_approved', 'rejected', 'cancelled'];
 
 // ─── Main Page ─────────────────────────────────────────────────────────────────
 
 const ITHistory: React.FC = () => {
   const [allRequests, setAllRequests]   = useState<ExtendedRequest[]>([]);
   const [allTreated, setAllTreated]     = useState<ExtendedRequest[]>([]); // stats fixes
   const [loading, setLoading]           = useState(true);
   const [statusFilter, setStatusFilter] = useState('treated');
   const [mainTab, setMainTab]           = useState<MainTab>('demandes');
 
   // ── Fetch ────────────────────────────────────────────────────────────────
   const loadRequests = async () => {
     setLoading(true);
     try {
       // Fetch toujours TOUT pour calculer les stats correctement
       const allData = await locationAPI.getAllRequestsIT(undefined);
       const allResults = allData.results as ExtendedRequest[];
 
       // Stats — fixes, toujours basées sur toutes les demandes traitées
       const treated = allResults.filter(r => TREATED_STATUSES.includes(r.status));
       setAllTreated(treated);
 
       // Display — filtré selon le filtre choisi
       if (statusFilter === 'treated') {
         setAllRequests(treated);
       } else {
         setAllRequests(allResults.filter(r => r.status === statusFilter));
       }
     } catch {
       setAllRequests([]);
       setAllTreated([]);
     } finally {
       setLoading(false);
     }
   };
 
   useEffect(() => { loadRequests(); }, [statusFilter]);
 
   // ── Split demandes / prolongations ───────────────────────────────────────
   const demandesNormales   = allRequests.filter(r => !r.is_prolonged);
   const demandesProlongees = allRequests.filter(r => r.is_prolonged);
   const activeList = mainTab === 'demandes' ? demandesNormales : demandesProlongees;
 
   // ── Stats — toujours basées sur allTreated (jamais affectées par le filtre) ──
   const stats = [
     {
       label: 'Total traités',
       value: allTreated.length,
       color: 'bg-slate-50 text-slate-700 border-slate-200',
     },
     {
       label: 'Approuvées',
       value: allTreated.filter(r => ['approved', 'auto_approved'].includes(r.status)).length,
       color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
     },
     {
       label: 'Refusées',
       value: allTreated.filter(r => r.status === 'rejected').length,
       color: 'bg-rose-50 text-rose-700 border-rose-200',
     },
     {
       label: 'Prolongations',
       value: allTreated.filter(r => r.is_prolonged).length,
       color: 'bg-indigo-50 text-indigo-700 border-indigo-200',
     },
   ];
 
   // ─────────────────────────────────────────────────────────────────────────
   return (
     <div className="space-y-6">
       <PageHeader
         title="Historique des demandes"
         subtitle="Toutes les demandes traitées"
         breadcrumb={['IT Management', 'Historique']}
         actions={
           <button
             onClick={loadRequests}
             className="px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-white text-slate-600 hover:border-indigo-300 flex items-center gap-1.5"
           >
             <RefreshCw size={13} />
             Actualiser
           </button>
         }
       />
 
       {/* ── Stats — toujours fixes ── */}
       <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
         {stats.map(s => (
           <div key={s.label} className={`rounded-xl border p-4 ${s.color}`}>
             <p className="text-2xl font-bold">{s.value}</p>
             <p className="text-xs font-medium mt-1 opacity-80">{s.label}</p>
           </div>
         ))}
       </div>
 
       {/* ── Tabs ── */}
       <div className="flex gap-1 p-1 bg-slate-100 rounded-xl w-fit">
         <button
           onClick={() => setMainTab('demandes')}
           className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-colors ${
             mainTab === 'demandes'
               ? 'bg-white text-slate-800 shadow-sm'
               : 'text-slate-500 hover:text-slate-700'
           }`}
         >
           Demandes
           {demandesNormales.length > 0 && (
             <span className="ml-1.5 px-1.5 py-0.5 text-[10px] bg-indigo-100 text-indigo-600 rounded-full">
               {demandesNormales.length}
             </span>
           )}
         </button>
         <button
           onClick={() => setMainTab('prolongations')}
           className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-colors ${
             mainTab === 'prolongations'
               ? 'bg-white text-slate-800 shadow-sm'
               : 'text-slate-500 hover:text-slate-700'
           }`}
         >
           Prolongations
           {demandesProlongees.length > 0 && (
             <span className="ml-1.5 px-1.5 py-0.5 text-[10px] bg-amber-100 text-amber-600 rounded-full">
               {demandesProlongees.length}
             </span>
           )}
         </button>
       </div>
 
       {/* ── Filtres statut ── */}
       <div className="flex gap-2 flex-wrap items-center">
         <Filter size={13} className="text-slate-400" />
         {STATUS_FILTERS.map(f => (
           <button
             key={f.value}
             onClick={() => setStatusFilter(f.value)}
             className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
               statusFilter === f.value
                 ? 'bg-indigo-600 text-white'
                 : 'bg-white border border-slate-200 text-slate-600 hover:border-indigo-300'
             }`}
           >
             {f.label}
           </button>
         ))}
       </div>
 
       {/* ── Table ── */}
       <SectionCard
         title={
           mainTab === 'demandes'
             ? `Demandes (${demandesNormales.length})`
             : `Prolongations (${demandesProlongees.length})`
         }
         action={
           <Badge variant="default">
             {activeList.length} résultat{activeList.length > 1 ? 's' : ''}
           </Badge>
         }
       >
         {loading ? (
           <div className="py-12 flex items-center justify-center gap-2 text-slate-400">
             <Loader size={18} className="animate-spin" />
             <span className="text-sm">Chargement...</span>
           </div>
         ) : activeList.length === 0 ? (
           <EmptyState
             icon={<History size={28} />}
             title="Aucun résultat"
             description={
               statusFilter !== 'treated'
                 ? `Aucune ${mainTab === 'demandes' ? 'demande' : 'prolongation'} avec ce statut`
                 : 'Aucun historique disponible'
             }
           />
         ) : (
           <HistoryTable
             requests={activeList}
             showProlongedInfo={mainTab === 'prolongations'}
           />
         )}
       </SectionCard>
     </div>
   );
 };
 
 export default ITHistory;