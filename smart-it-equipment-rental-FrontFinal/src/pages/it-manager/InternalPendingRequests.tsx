import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  ClipboardList, CalendarPlus, RefreshCw, Search,
  Loader2, AlertCircle, CheckCircle, Clock,
  Filter, User, Package, ChevronDown,
} from 'lucide-react';
import { locationAPI } from '@/lib/api';
import type { LocationRequest } from '@/types/location';
import { cn, formatDate } from '@/lib/utils';
import { PageHeader, SectionCard, StatusBadge, EmptyState, StatCard } from '@/components/ui';

// Shared internal components for the table
const RequestRow: React.FC<{
  request: LocationRequest;
  onAction: (r: LocationRequest) => void;
}> = ({ request, onAction }) => (
  <tr className="hover:bg-indigo-50/20 transition-colors border-b border-slate-50 last:border-0">
    <td className="px-4 py-4 font-mono text-xs text-slate-400">#{request.id}</td>
    <td className="px-4 py-4">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-xs">{request.employee_name?.[0] || 'U'}</div>
        <div>
          <p className="font-bold text-slate-800 text-xs">{request.employee_name || 'Inconnu'}</p>
          <p className="text-[10px] text-slate-400">{request.employee_email}</p>
        </div>
      </div>
    </td>
    <td className="px-4 py-4">
      <div className="flex items-center gap-2">
        <Package size={14} className="text-slate-400" />
        <div>
          <span className="text-xs font-semibold text-slate-700">{request.equipment?.nom}</span>
          <p className="text-[9px] text-slate-400">{request.employee_department || 'N/A'}</p>
        </div>
      </div>
    </td>
    <td className="px-4 py-4">
      <div className="flex flex-col">
        <p className="text-xs text-slate-600 font-medium">{formatDate(request.start_date)} → {formatDate(request.end_date)}</p>
        <span className="text-[10px] text-slate-400">{request.duration_days} jours</span>
      </div>
    </td>
    <td className="px-4 py-4">
      <div className={cn(
        "flex flex-col items-center justify-center w-12 h-10 rounded-xl border border-dashed mx-auto",
        (request.employee_score || 0) >= 70 ? "bg-emerald-50/50 border-emerald-200 text-emerald-600" :
        (request.employee_score || 0) >= 50 ? "bg-amber-50/50 border-amber-200 text-amber-600" :
        "bg-rose-50/50 border-rose-200 text-rose-600"
      )}>
        <span className="text-xs font-black">{(request.employee_score || 0).toFixed(0)}</span>
        <span className="text-[7px] font-bold uppercase tracking-tighter opacity-70">{request.employee_niveau}</span>
      </div>
    </td>
    <td className="px-4 py-4 text-right">
      <button
        onClick={() => onAction(request)}
        className="flex items-center gap-1 ml-auto px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black rounded-lg transition-all shadow-sm active:scale-95"
      >
        Traiter
      </button>
    </td>
  </tr>
);

const InternalPendingRequests: React.FC = () => {
  const [requests, setRequests]     = useState<LocationRequest[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [tab, setTab]               = useState<'demandes' | 'prolongations'>('demandes');
  const [search, setSearch]         = useState('');

  // Validation state
  const [processingRequest, setProcessingRequest] = useState<LocationRequest | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [refusalMotif, setRefusalMotif] = useState('');
  const [showRefusalInput, setShowRefusalInput] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await locationAPI.getPendingRequests();
      setRequests(r.results ?? []);
    } catch {
      setError('Erreur lors du chargement des demandes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleAction = async (action: 'approve' | 'reject' | 'ask_info') => {
    if (!processingRequest) return;
    
    if (action === 'reject' && !showRefusalInput) {
      setShowRefusalInput(true);
      return;
    }

    try {
      setIsSubmitting(true);
      await locationAPI.validateRequest(processingRequest.id, {
        action,
        comment: refusalMotif
      });
      await loadData();
      setProcessingRequest(null);
      setShowRefusalInput(false);
      setRefusalMotif('');
    } catch (err: any) {
      console.error("Validation error:", err);
      alert("Erreur lors du traitement de la demande : " + (err.response?.data?.error || "Inconnue"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const filtered = useMemo(() => {
    let q = requests;
    if (tab === 'demandes') q = q.filter(r => !r.is_prolonged);
    else q = q.filter(r => r.is_prolonged);

    if (search) {
      const s = search.toLowerCase();
      q = q.filter(r =>
        (r.employee_name || '').toLowerCase().includes(s) ||
        r.employee_email.toLowerCase().includes(s) ||
        String(r.id).includes(s)
      );
    }
    return q;
  }, [requests, tab, search]);

  const stats = [
    { label: 'Demandes', value: requests.filter(r => !r.is_prolonged).length, icon: <ClipboardList size={18} />, color: 'bg-indigo-50 text-indigo-600' },
    { label: 'Prolongations', value: requests.filter(r => r.is_prolonged).length, icon: <CalendarPlus size={18} />, color: 'bg-violet-50 text-violet-600' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Demandes Employés"
        subtitle="Validation des nouvelles locations et des prolongations internes"
        breadcrumb={['Gestion Interne', 'Demandes en attente']}
        actions={
          <button onClick={loadData} className="p-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 transition-colors">
            <RefreshCw size={15} className="text-slate-500" />
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {stats.map(s => (
          <div key={s.label} className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-4 shadow-sm">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${s.color}`}>{s.icon}</div>
            <div>
              <p className="text-2xl font-black text-slate-900">{s.value}</p>
              <p className="text-xs text-slate-400 font-medium">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-50 flex flex-col sm:flex-row gap-4 items-center justify-between">
          <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
            <button onClick={() => setTab('demandes')} className={`px-5 py-2 rounded-lg text-xs font-bold transition-all ${tab === 'demandes' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
              Nouvelles Demandes
            </button>
            <button onClick={() => setTab('prolongations')} className={`px-5 py-2 rounded-lg text-xs font-bold transition-all ${tab === 'prolongations' ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
              Prolongations
            </button>
          </div>
          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Chercher un employé..." className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400/30" />
          </div>
        </div>

        {loading ? (
          <div className="py-20 flex flex-col items-center gap-3">
            <Loader2 size={32} className="animate-spin text-indigo-400" />
            <span className="text-sm text-slate-400">Vérification des demandes...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20">
            <EmptyState icon={<CheckCircle size={32} />} title="Tout est à jour" description={tab === 'demandes' ? 'Aucune nouvelle demande en attente.' : 'Aucune prolongation à valider.'} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/50 text-[11px] font-bold text-slate-400 uppercase tracking-wider text-left">
                <tr>
                  <th className="px-4 py-3">#ID</th>
                  <th className="px-4 py-3">Employé</th>
                  <th className="px-4 py-3">Équipement</th>
                  <th className="px-4 py-3">Période</th>
                  <th className="px-4 py-3 text-center">Score</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filtered.map(r => (
                  <RequestRow key={r.id} request={r} onAction={setProcessingRequest} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de décision */}
      {processingRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
                <AlertCircle size={24} />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-800">Décider sur la demande #{processingRequest.id}</h3>
                <p className="text-xs text-slate-400">L'employé a un score de <b>{processingRequest.employee_score?.toFixed(0)}</b> ({processingRequest.employee_niveau})</p>
              </div>
            </div>

            {processingRequest.justification && (
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 italic text-xs text-slate-600">
                "{processingRequest.justification}"
              </div>
            )}

            {showRefusalInput && (
              <div className="space-y-2 animate-in slide-in-from-top-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1">Motif du refus</label>
                <textarea 
                  value={refusalMotif}
                  onChange={(e) => setRefusalMotif(e.target.value)}
                  placeholder="Pourquoi refusez-vous cette demande ?"
                  className="w-full min-h-[100px] p-4 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:ring-2 focus:ring-rose-500/10 focus:border-rose-500 transition-all outline-none resize-none"
                />
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button 
                disabled={isSubmitting}
                onClick={() => { setProcessingRequest(null); setShowRefusalInput(false); setRefusalMotif(''); }}
                className="flex-1 py-3 text-[11px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 transition-colors"
              >
                Annuler
              </button>
              
              {!showRefusalInput ? (
                <>
                  <button 
                    disabled={isSubmitting}
                    onClick={() => handleAction('reject')}
                    className="flex-1 py-3 bg-rose-50 text-rose-600 rounded-xl text-[11px] font-black uppercase tracking-widest hover:bg-rose-100 transition-colors"
                  >
                    Refuser
                  </button>
                  <button 
                    disabled={isSubmitting}
                    onClick={() => handleAction('approve')}
                    className="flex-1 py-3 bg-indigo-600 text-white rounded-xl text-[11px] font-black uppercase tracking-widest hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-100"
                  >
                    {isSubmitting ? <Loader2 size={14} className="animate-spin mx-auto" /> : 'Approuver'}
                  </button>
                </>
              ) : (
                <button 
                  disabled={isSubmitting || !refusalMotif.trim()}
                  onClick={() => handleAction('reject')}
                  className="flex-[2] py-3 bg-rose-600 text-white rounded-xl text-[11px] font-black uppercase tracking-widest hover:bg-rose-700 transition-colors disabled:opacity-50"
                >
                  {isSubmitting ? <Loader2 size={14} className="animate-spin mx-auto" /> : 'Confirmer le refus'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InternalPendingRequests;
