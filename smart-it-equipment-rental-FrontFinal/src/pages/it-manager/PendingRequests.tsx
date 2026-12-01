import React, { useState, useEffect } from 'react';
import {
  CheckCircle, XCircle, MessageCircle, Computer,
  Calendar, Clock, User, Star, Loader, RefreshCw, Filter,
  Package, Eye, Loader2, AlertCircle, CreditCard, Search,
  ChevronDown, FileText, Shield, PenLine,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader, SectionCard, StatusBadge, Button, EmptyState, Badge } from '@/components/ui';
import { locationAPI } from '@/lib/api';
import type { LocationRequest } from '@/types/location';
import { formatDate, timeAgo } from '@/lib/utils';
import {
  getAdminDemandes,
  adminValiderLocation,
  adminReviewContrat,
  type AdminLocationExterneItem,
} from '@/services/locationExterneApi';

const STATUT_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  EN_ATTENTE_VALIDATION: { label: 'En attente',  color: 'bg-amber-50 text-amber-700 border border-amber-200',     icon: <Clock size={11} /> },
  VALIDEE:               { label: 'Validée',     color: 'bg-indigo-50 text-indigo-700 border border-indigo-200',   icon: <CheckCircle size={11} /> },
  REFUSEE:               { label: 'Refusée',     color: 'bg-rose-50 text-rose-700 border border-rose-200',         icon: <XCircle size={11} /> },
  ACTIVE:                { label: 'Active',      color: 'bg-emerald-50 text-emerald-700 border border-emerald-200',icon: <CheckCircle size={11} /> },
  TERMINEE:              { label: 'Terminée',    color: 'bg-slate-50 text-slate-600 border border-slate-200',      icon: <CheckCircle size={11} /> },
  ANNULEE:               { label: 'Annulée',     color: 'bg-slate-50 text-slate-400 border border-slate-200',      icon: <XCircle size={11} /> },
  EN_ATTENTE_PAIEMENT:   { label: 'À payer',     color: 'bg-amber-50 text-amber-700 border border-amber-200',     icon: <CreditCard size={11} /> },
  PAYEE:                 { label: 'Payée',       color: 'bg-emerald-50 text-emerald-700 border border-emerald-200',icon: <CreditCard size={11} /> },
};

const fmtExt      = (n: string | number) => `${parseFloat(String(n)).toFixed(2)} DT`;
const fmtDate     = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
const fmtDateFull = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long',  year: 'numeric' });

interface ValidationModalProps {
  request: LocationRequest;
  initialAction: 'approve' | 'reject' | 'ask_info';
  onClose: () => void;
  onSuccess: () => void;
}

const ValidationModal: React.FC<ValidationModalProps> = ({ request, initialAction, onClose, onSuccess }) => {
  const [action, setAction] = useState(initialAction);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const actionConfig = {
    approve:  { label: 'Approuver',     color: 'bg-emerald-600 hover:bg-emerald-700', icon: <CheckCircle size={14} /> },
    reject:   { label: 'Refuser',       color: 'bg-rose-600 hover:bg-rose-700',       icon: <XCircle size={14} /> },
    ask_info: { label: 'Demander info', color: 'bg-indigo-600 hover:bg-indigo-700',   icon: <MessageCircle size={14} /> },
  };

  const handleSubmit = async () => {
    if (action === 'reject' && !comment.trim()) {
      setError('Le commentaire est obligatoire en cas de refus.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const result = await locationAPI.validateRequest(request.id, { action, comment: comment || undefined });
      setSuccess(result.message);
      setTimeout(() => { onSuccess(); onClose(); }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la validation');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg mx-4 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-800">
            Traiter la demande #{request.id}
            {request.is_prolonged && (
              <span className="ml-2 px-2 py-0.5 text-[10px] font-semibold bg-indigo-100 text-indigo-700 rounded-full">Prolongation</span>
            )}
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><XCircle size={20} /></button>
        </div>
        <div className="bg-slate-50 rounded-xl p-4 space-y-2 text-xs">
          <div className="flex items-center gap-2"><User size={12} className="text-slate-400" /><span className="text-slate-600">{request.employee_name || request.employee_email}</span></div>
          <div className="flex items-center gap-2"><Computer size={12} className="text-slate-400" /><span className="text-slate-600">{request.equipment?.nom} — {request.equipment?.marque}</span></div>
          <div className="flex items-center gap-2"><Calendar size={12} className="text-slate-400" /><span className="text-slate-600">{formatDate(request.start_date)} → {formatDate(request.end_date)} ({request.duration_days}j)</span></div>
          {request.is_prolonged && request.original_end_date && (
            <div className="flex items-center gap-2 pt-1 border-t border-slate-200">
              <Clock size={12} className="text-indigo-400" />
              <span className="text-indigo-600 font-medium">Prolongée depuis : {formatDate(request.original_end_date)}</span>
            </div>
          )}
          {request.justification && (
            <div className="pt-1 border-t border-slate-200"><p className="text-slate-500 italic">"{request.justification}"</p></div>
          )}
        </div>
        <div>
          <p className="text-xs font-semibold text-slate-700 mb-2">Action</p>
          <div className="flex gap-2">
            {(['approve', 'reject', 'ask_info'] as const).map(a => (
              <button key={a} onClick={() => setAction(a)}
                className={`flex-1 py-2 text-xs font-medium rounded-xl border-2 transition-all ${
                  action === a
                    ? a === 'approve' ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                    : a === 'reject'  ? 'border-rose-400 bg-rose-50 text-rose-700'
                    : 'border-indigo-400 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 text-slate-500 hover:border-slate-300'
                }`}>
                {a === 'approve' ? '✓ Approuver' : a === 'reject' ? '✗ Refuser' : '? Info'}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Commentaire {action === 'reject' && <span className="text-rose-500 ml-1">*obligatoire</span>}
          </label>
          <textarea value={comment} onChange={e => setComment(e.target.value)}
            placeholder={action === 'approve' ? 'Commentaire optionnel...' : action === 'reject' ? 'Expliquez la raison du refus (obligatoire)...' : 'Quelle information supplémentaire souhaitez-vous ?'}
            rows={3} className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-none" />
        </div>
        {error   && <div className="flex items-center gap-2 px-3 py-2 bg-rose-50 rounded-lg text-xs text-rose-700"><XCircle size={13} /> {error}</div>}
        {success && <div className="flex items-center gap-2 px-3 py-2 bg-emerald-50 rounded-lg text-xs text-emerald-700"><CheckCircle size={13} /> {success}</div>}
        <div className="flex gap-3 pt-1">
          <Button variant="secondary" onClick={onClose} className="flex-1">Annuler</Button>
          <button onClick={handleSubmit} disabled={loading}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white rounded-xl transition-colors disabled:opacity-50 ${actionConfig[action].color}`}>
            {loading ? <Loader size={14} className="animate-spin" /> : actionConfig[action].icon}
            {actionConfig[action].label}
          </button>
        </div>
      </div>
    </div>
  );
};

type ExtendedRequest = LocationRequest & { employee_score?: number; employee_niveau?: string; };

const RequestTable: React.FC<{
  requests: ExtendedRequest[];
  onValidate: (r: LocationRequest, action: 'approve' | 'reject' | 'ask_info') => void;
  showProlongedBadge?: boolean;
}> = ({ requests, onValidate, showProlongedBadge = false }) => {
  const getNiveauBadge = (niveau: string) => {
    const badges: Record<string, string> = { excellent: 'bg-emerald-100 text-emerald-700', bon: 'bg-indigo-100 text-indigo-700', moyen: 'bg-amber-100 text-amber-700', faible: 'bg-rose-100 text-rose-700' };
    return badges[niveau] || 'bg-slate-100 text-slate-600';
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-100 bg-slate-50/50">
            {['Demandeur', 'Score', 'Équipement', 'Période', 'Durée', 'Justification', 'Statut', 'Actions'].map(h => (
              <th key={h} className="text-left text-xs font-semibold text-slate-500 px-4 py-3 whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50">
          {requests.map(r => {
            const scoreValue = r.employee_score;
            const niveau = r.employee_niveau || 'bon';
            return (
              <tr key={r.id} className="hover:bg-slate-50/50 transition-colors">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 text-xs font-bold flex-shrink-0">{r.employee_email?.[0]?.toUpperCase()}</div>
                    <div><p className="text-xs font-medium text-slate-800 whitespace-nowrap">{r.employee_name || r.employee_email}</p><p className="text-[10px] text-slate-400">{r.employee_email}</p></div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  {scoreValue !== undefined ? (
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-1"><Star size={10} className="text-amber-400" /><span className="text-xs font-bold text-slate-700">{scoreValue}/100</span></div>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-medium ${getNiveauBadge(niveau)}`}>{niveau}</span>
                    </div>
                  ) : <span className="text-xs text-slate-400">N/A</span>}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2"><Computer size={13} className="text-slate-400 flex-shrink-0" /><div><p className="text-xs font-medium text-slate-700 whitespace-nowrap">{r.equipment?.nom}</p><p className="text-[10px] text-slate-400">{r.equipment?.marque}</p></div></div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <div className="flex items-center gap-1 text-xs text-slate-500"><Calendar size={11} />{formatDate(r.start_date)} → {formatDate(r.end_date)}</div>
                  {showProlongedBadge && r.is_prolonged && r.original_end_date && <p className="text-[10px] text-indigo-500 mt-0.5">Était : {formatDate(r.original_end_date)}</p>}
                  <p className="text-[10px] text-slate-400 mt-0.5">{timeAgo(r.created_at)}</p>
                </td>
                <td className="px-4 py-3"><div className="flex items-center gap-1 text-xs text-slate-600"><Clock size={11} />{r.duration_days}j</div></td>
                <td className="px-4 py-3"><p className="text-xs text-slate-500 max-w-[150px] truncate">{r.justification || <span className="text-slate-300 italic">Aucune</span>}</p></td>
                <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                <td className="px-4 py-3">
                  {r.status === 'pending' ? (
                    <div className="flex gap-1.5">
                      <button onClick={() => onValidate(r, 'approve')} className="px-2.5 py-1 text-xs bg-emerald-50 text-emerald-700 rounded-lg font-medium hover:bg-emerald-100 transition-colors">✓ Valider</button>
                      <button onClick={() => onValidate(r, 'reject')}  className="px-2.5 py-1 text-xs bg-rose-50 text-rose-600 rounded-lg font-medium hover:bg-rose-100 transition-colors">✗ Refuser</button>
                      <button onClick={() => onValidate(r, 'ask_info')} className="px-2.5 py-1 text-xs bg-indigo-50 text-indigo-600 rounded-lg font-medium hover:bg-indigo-100 transition-colors">? Info</button>
                    </div>
                  ) : <span className="text-xs text-slate-400">Traité</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

const RefusalModal: React.FC<{
  locationId: number;
  onConfirm: (motif: string) => void;
  onCancel: () => void;
  loading: boolean;
}> = ({ onConfirm, onCancel, loading }) => {
  const [motif, setMotif] = React.useState('');
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 p-6 space-y-4">
        <h3 className="text-base font-bold text-slate-800">Motif de refus</h3>
        <textarea value={motif} onChange={e => setMotif(e.target.value)} placeholder="Expliquez la raison du refus…" rows={3} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-rose-300 resize-none" />
        <div className="flex gap-3">
          <button onClick={onCancel} className="flex-1 border border-slate-200 text-slate-600 text-sm font-semibold py-2.5 rounded-xl hover:bg-slate-50">Annuler</button>
          <button onClick={() => onConfirm(motif)} disabled={loading || motif.trim().length < 3}
            className="flex-1 bg-rose-600 text-white text-sm font-bold py-2.5 rounded-xl hover:bg-rose-700 disabled:opacity-60 flex items-center justify-center gap-2">
            {loading ? <Loader2 size={13} className="animate-spin" /> : <XCircle size={13} />} Confirmer le refus
          </button>
        </div>
      </div>
    </div>
  );
};

const ContractReviewModal: React.FC<{
  item: AdminLocationExterneItem;
  onApprove: () => void;
  onRefuse: (motif: string) => void;
  onCancel: () => void;
  loading: boolean;
}> = ({ item, onApprove, onRefuse, onCancel, loading }) => {
  const [mode, setMode] = React.useState<'choose' | 'refuse'>('choose');
  const [motif, setMotif] = React.useState('');
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-md mx-4 overflow-hidden">
        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center"><Shield size={20} className="text-white" /></div>
            <div><h3 className="text-base font-black text-white">Examen du contrat</h3><p className="text-indigo-200 text-xs">Demande #{item.id} — {item.client_nom}</p></div>
          </div>
        </div>
        <div className="p-6 space-y-4">
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
            <div className="flex items-center gap-2 mb-1"><FileText size={14} className="text-emerald-600" /><p className="text-xs font-bold text-emerald-700">Contrat signé électroniquement</p></div>
            <p className="text-xs text-emerald-600">{fmtDate(item.date_debut)} → {fmtDate(item.date_fin)} · {item.duree_jours}j · {fmtExt(item.montant_ttc)}</p>
          </div>
          {mode === 'choose' ? (
            <>
              <p className="text-sm text-slate-600">Le client a signé le contrat. Choisissez une action :</p>
              <div className="flex gap-3">
                <button onClick={onCancel} className="flex-1 border border-slate-200 text-slate-600 text-sm font-semibold py-2.5 rounded-xl hover:bg-slate-50">Fermer</button>
                <button onClick={() => setMode('refuse')} disabled={loading} className="flex-1 bg-rose-50 border border-rose-200 text-rose-600 text-sm font-bold py-2.5 rounded-xl hover:bg-rose-100 disabled:opacity-60 flex items-center justify-center gap-2"><XCircle size={15} /> Refuser</button>
                <button onClick={onApprove} disabled={loading} className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold py-2.5 rounded-xl flex items-center justify-center gap-2 disabled:opacity-60">
                  {loading ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle size={15} />} Approuver
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-slate-600">Indiquez le motif de refus :</p>
              <textarea value={motif} onChange={e => setMotif(e.target.value)} placeholder="Ex: Informations incomplètes…" className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-rose-300" rows={3} />
              <div className="flex gap-3">
                <button onClick={() => setMode('choose')} className="flex-1 border border-slate-200 text-slate-600 text-sm font-semibold py-2.5 rounded-xl hover:bg-slate-50">← Retour</button>
                <button onClick={() => onRefuse(motif)} disabled={loading || motif.trim().length < 3} className="flex-1 bg-rose-600 text-white text-sm font-bold py-2.5 rounded-xl hover:bg-rose-700 disabled:opacity-60 flex items-center justify-center gap-2">
                  {loading ? <Loader2 size={13} className="animate-spin" /> : <XCircle size={13} />} Confirmer le refus
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const DetailPanel: React.FC<{
  item: AdminLocationExterneItem;
  onClose: () => void;
  onApprove: (id: number) => void;
  onRefuse: (id: number) => void;
  actionLoading: number | null;
}> = ({ item, onClose, onApprove, onRefuse, actionLoading }) => {
  const cfg = STATUT_CONFIG[item.statut] ?? { label: item.statut, color: 'bg-slate-100 text-slate-600', icon: null };
  const isPending = item.statut?.toUpperCase() === 'EN_ATTENTE_VALIDATION';
  const isActing  = actionLoading === item.id;

  return (
    <div className="fixed inset-0 z-40 flex items-start justify-end bg-black/30 backdrop-blur-sm" onClick={onClose}>
      <div className="h-full w-full max-w-md bg-white shadow-2xl overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between z-10">
          <div><p className="text-xs text-slate-400 font-medium">DEMANDE EXTERNE</p><h3 className="text-lg font-black text-slate-900">#{item.id}</h3></div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-slate-100 text-slate-400"><XCircle size={20} /></button>
        </div>
        <div className="p-6 space-y-5">
          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold ${cfg.color}`}>{cfg.icon} {cfg.label}</span>
          <div className="bg-slate-50 rounded-xl p-4 space-y-1">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Client</p>
            <p className="text-sm font-semibold text-slate-800">{item.client_nom}</p>
            <p className="text-xs text-slate-400">{item.client_email}</p>
          </div>
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Période</p>
            <div className="flex items-center gap-3 text-sm">
              <div className="bg-indigo-50 rounded-xl px-3 py-2 text-indigo-700 font-semibold">{fmtDateFull(item.date_debut)}</div>
              <span className="text-slate-300">→</span>
              <div className="bg-indigo-50 rounded-xl px-3 py-2 text-indigo-700 font-semibold">{fmtDateFull(item.date_fin)}</div>
            </div>
            <p className="text-xs text-slate-400 mt-2">{item.duree_jours} jour(s)</p>
          </div>
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Montants</p>
            <div className="bg-gradient-to-br from-indigo-50 to-cyan-50 rounded-xl border border-indigo-100 p-4 space-y-2">
              <div className="flex justify-between text-sm"><span className="text-slate-600">Total TTC</span><span className="font-black text-indigo-700">{fmtExt(item.montant_ttc)}</span></div>
              <div className="flex justify-between text-sm"><span className="text-slate-500">Caution</span><span className="font-semibold text-amber-700">{fmtExt(item.montant_caution)}</span></div>
            </div>
          </div>
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Équipement(s)</p>
            <p className="text-sm text-slate-800 font-semibold">{item.noms_equipements || `${item.nb_equipements} ÉQUIPEMENT(S)`}</p>
          </div>
          <p className="text-xs text-slate-400">Soumis le {fmtDate(item.created_at)}</p>
          {item.rejection_reason && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">
              <p className="text-xs font-bold text-rose-600 mb-1">Motif de refus</p>
              <p className="text-sm text-rose-700">{item.rejection_reason}</p>
            </div>
          )}
          {isPending && (
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Action requise</p>
              <div className="flex gap-3">
                <button
                  onClick={() => { onApprove(item.id); onClose(); }}
                  disabled={isActing}
                  className="flex-1 flex items-center justify-center gap-2 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl shadow-sm disabled:opacity-60 transition-colors"
                >
                  {isActing ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle size={15} />}
                  Valider
                </button>
                <button
                  onClick={() => { onRefuse(item.id); onClose(); }}
                  disabled={isActing}
                  className="flex-1 flex items-center justify-center gap-2 py-3 bg-rose-50 hover:bg-rose-100 text-rose-600 text-sm font-bold rounded-xl border border-rose-200 disabled:opacity-60 transition-colors"
                >
                  <XCircle size={15} />
                  Refuser
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const LocationsExternesTab: React.FC = () => {
  const [items, setItems] = React.useState<AdminLocationExterneItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [filter, setFilter] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [activeSubTab, setActiveSubTab] = React.useState<'demandes' | 'contrats'>('demandes');
  const [actionLoading, setActionLoading] = React.useState<number | null>(null);
  const [refusalTarget, setRefusalTarget] = React.useState<number | null>(null);
  const [detailItem, setDetailItem] = React.useState<AdminLocationExterneItem | null>(null);
  const [contractReviewItem, setContractReviewItem] = React.useState<AdminLocationExterneItem | null>(null);
  const [toast, setToast] = React.useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const load = React.useCallback((statut?: string) => {
    setLoading(true);
    setError('');
    getAdminDemandes(statut || undefined)
      .then(r => setItems(r.data.results ?? []))
      .catch((e: any) => {
        const s = e?.response?.status;
        if (s === 403) setError('⛔ Accès refusé.');
        else if (s === 401) setError('🔐 Non authentifié — Veuillez vous reconnecter.');
        else setError(`Erreur ${s ?? 'réseau'} — ${e?.response?.data?.error || e?.message || 'Erreur inconnue'}`);
      })
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => { load(filter || undefined); }, [filter, load]);

  const handleApprove = async (id: number) => {
    setActionLoading(id);
    try {
      await adminValiderLocation(id, 'VALIDEE');
      showToast('Demande validée ✓');
      load(filter || undefined);
    } catch (e: any) {
      showToast(e?.response?.data?.error || 'Erreur lors de la validation', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRefuse = async (motif: string) => {
    if (!refusalTarget) return;
    setActionLoading(refusalTarget);
    try {
      await adminValiderLocation(refusalTarget, 'REFUSEE', motif);
      showToast('Demande refusée.');
      setRefusalTarget(null);
      load(filter || undefined);
    } catch (e: any) {
      showToast(e?.response?.data?.error || 'Erreur', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleApproveContract = async () => {
    if (!contractReviewItem) return;
    setActionLoading(contractReviewItem.id);
    try {
      await adminReviewContrat(contractReviewItem.id, 'APPROUVE');
      showToast('Contrat approuvé ✓');
      setContractReviewItem(null);
      load(filter || undefined);
    } catch (e: any) {
      showToast(e?.response?.data?.error || 'Erreur', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRefuseContract = async (motif: string) => {
    if (!contractReviewItem) return;
    setActionLoading(contractReviewItem.id);
    try {
      await adminReviewContrat(contractReviewItem.id, 'REFUSE', motif);
      showToast('Contrat refusé.');
      setContractReviewItem(null);
      load(filter || undefined);
    } catch (e: any) {
      showToast(e?.response?.data?.error || 'Erreur', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const enAttente      = items.filter(i => i.statut === 'EN_ATTENTE_VALIDATION').length;
  const contratsSignes = items.filter(i => i.statut === 'VALIDEE' && i.contrat_signe).length;

  const FILTERS = ['', 'EN_ATTENTE_VALIDATION', 'VALIDEE', 'REFUSEE', 'ACTIVE', 'EN_ATTENTE_PAIEMENT', 'PAYEE', 'TERMINEE', 'ANNULEE'];

  const filtered = items.filter(item =>
    !search ||
    item.client_nom?.toLowerCase().includes(search.toLowerCase()) ||
    item.client_email?.toLowerCase().includes(search.toLowerCase()) ||
    String(item.id).includes(search)
  );

  return (
    <div className="space-y-4">
      {toast && (
        <div className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-5 py-3 rounded-2xl shadow-xl text-sm font-semibold ${toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'}`}>
          {toast.type === 'success' ? <CheckCircle size={16} /> : <XCircle size={16} />} {toast.msg}
        </div>
      )}

      {refusalTarget !== null && (
        <RefusalModal
          locationId={refusalTarget}
          onConfirm={handleRefuse}
          onCancel={() => setRefusalTarget(null)}
          loading={actionLoading === refusalTarget}
        />
      )}

      {detailItem && (
        <DetailPanel
          item={detailItem}
          onClose={() => setDetailItem(null)}
          onApprove={(id) => { handleApprove(id); setDetailItem(null); }}
          onRefuse={(id) => { setRefusalTarget(id); setDetailItem(null); }}
          actionLoading={actionLoading}
        />
      )}

      {contractReviewItem && (
        <ContractReviewModal
          item={contractReviewItem}
          onApprove={handleApproveContract}
          onRefuse={handleRefuseContract}
          onCancel={() => setContractReviewItem(null)}
          loading={actionLoading === contractReviewItem.id}
        />
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'En attente',      value: items.filter(i => i.statut === 'EN_ATTENTE_VALIDATION').length, color: 'text-amber-600',   icon: <Clock size={18} className="text-amber-500" /> },
          { label: 'Validées',        value: items.filter(i => i.statut === 'VALIDEE').length,               color: 'text-indigo-600',  icon: <CheckCircle size={18} className="text-indigo-500" /> },
          { label: 'Actives',         value: items.filter(i => i.statut === 'ACTIVE').length,                color: 'text-emerald-600', icon: <Package size={18} className="text-emerald-500" /> },
          { label: 'Contrats signés', value: contratsSignes,                                                  color: 'text-purple-600',  icon: <PenLine size={18} className="text-purple-500" /> },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-50 flex items-center justify-center flex-shrink-0">{s.icon}</div>
            <div><p className={`text-xl font-black ${s.color}`}>{s.value}</p><p className="text-[11px] text-slate-400 font-medium">{s.label}</p></div>
          </div>
        ))}
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        <button onClick={() => setActiveSubTab('demandes')}
          className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-all ${activeSubTab === 'demandes' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
          Demandes
          {enAttente > 0 && <span className="ml-2 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[10px] font-black">{enAttente}</span>}
        </button>
        <button onClick={() => setActiveSubTab('contrats')}
          className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-all ${activeSubTab === 'contrats' ? 'border-purple-600 text-purple-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
          Contrats signés
          {contratsSignes > 0 && <span className="ml-2 px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-700 text-[10px] font-black">{contratsSignes}</span>}
        </button>
      </div>

      {activeSubTab === 'demandes' && (
        <>
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher par client ou #ID…"
                  className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-300" />
              </div>
              <div className="relative">
                <select value={filter} onChange={e => setFilter(e.target.value)}
                  className="appearance-none pl-4 pr-8 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-300 text-slate-700 font-medium cursor-pointer">
                  {FILTERS.map(s => <option key={s} value={s}>{s === '' ? 'Tous les statuts' : STATUT_CONFIG[s]?.label ?? s}</option>)}
                </select>
                <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {FILTERS.slice(0, 5).map(s => (
                <button key={s} onClick={() => setFilter(s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${filter === s ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'}`}>
                  {s === '' ? 'Toutes' : STATUT_CONFIG[s]?.label ?? s}
                  {s === 'EN_ATTENTE_VALIDATION' && enAttente > 0 && (
                    <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${filter === s ? 'bg-white text-indigo-600' : 'bg-amber-100 text-amber-700'}`}>{enAttente}</span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            {loading ? (
              <div className="py-16 flex flex-col items-center gap-3 text-slate-400"><Loader2 size={28} className="animate-spin text-indigo-400" /><span className="text-sm">Chargement…</span></div>
            ) : error ? (
              <div className="py-14 text-center"><AlertCircle size={32} className="text-rose-400 mx-auto mb-2" /><p className="text-sm text-rose-500">{error}</p><button onClick={() => load(filter || undefined)} className="mt-3 text-xs text-indigo-500 hover:underline">Réessayer</button></div>
            ) : filtered.length === 0 ? (
              <div className="py-16 text-center"><Package size={36} className="text-slate-200 mx-auto mb-3" /><p className="text-sm font-semibold text-slate-500">Aucune demande trouvée</p></div>
            ) : (
              <>
                <div className="hidden sm:grid grid-cols-12 gap-4 px-5 py-3 bg-slate-50 border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <div className="col-span-1">#</div><div className="col-span-3">Client</div><div className="col-span-2">Période</div>
                  <div className="col-span-2">Statut</div><div className="col-span-2 text-right">Montant TTC</div><div className="col-span-2 text-right">Actions</div>
                </div>
                <div className="divide-y divide-slate-50">
                  {filtered.map(item => {
                    const cfg = STATUT_CONFIG[item.statut] ?? { label: item.statut, color: 'bg-slate-100 text-slate-600', icon: null };
                    const isPending = item.statut?.toUpperCase() === 'EN_ATTENTE_VALIDATION';
                    const isActing  = actionLoading === item.id;
                    return (
                      <div key={item.id} className={`sm:grid sm:grid-cols-12 sm:gap-4 flex flex-col gap-3 items-start px-5 py-4 hover:bg-indigo-50/20 transition-colors ${isPending ? 'border-l-4 border-amber-400' : ''}`}>
                        <div className="col-span-1"><span className="text-xs font-black text-slate-400">#{item.id}</span></div>
                        <div className="col-span-3">
                          <p className="text-sm font-bold text-slate-800 truncate">{item.client_nom}</p>
                          <p className="text-xs text-slate-400 truncate">{item.client_email}</p>
                          <p className="text-[10px] text-slate-400 mt-0.5 truncate max-w-xs" title={item.noms_equipements}>
                            {item.noms_equipements || `${item.nb_equipements} équip.`} · {item.duree_jours}j
                          </p>
                        </div>
                        <div className="col-span-2">
                          <p className="text-xs font-semibold text-slate-700">{fmtDate(item.date_debut)}</p>
                          <p className="text-xs text-slate-400">→ {fmtDate(item.date_fin)}</p>
                        </div>
                        <div className="col-span-2">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${cfg.color}`}>{cfg.icon} {cfg.label}</span>
                        </div>
                        <div className="col-span-2 text-right">
                          <p className="text-sm font-black text-slate-800">{fmtExt(item.montant_ttc)}</p>
                          <p className="text-[10px] text-slate-400">Caution : {fmtExt(item.montant_caution)}</p>
                        </div>
                        <div className="col-span-2 flex items-center gap-2 justify-end flex-wrap">
                          <button onClick={() => setDetailItem(item)} className="p-1.5 rounded-lg text-indigo-400 hover:bg-indigo-100" title="Voir le détail"><Eye size={15} /></button>
                          
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="px-5 py-3 border-t border-slate-50 bg-slate-50/50">
                  <p className="text-xs text-slate-400">{filtered.length} demande{filtered.length !== 1 ? 's' : ''}</p>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {activeSubTab === 'contrats' && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          {loading ? (
            <div className="py-16 flex flex-col items-center gap-3 text-slate-400"><Loader2 size={28} className="animate-spin text-purple-400" /><span className="text-sm">Chargement…</span></div>
          ) : (() => {
            const signed = items.filter(i => i.statut === 'VALIDEE' && i.contrat_signe);
            return signed.length === 0 ? (
              <div className="py-16 text-center"><FileText size={36} className="text-slate-200 mx-auto mb-3" /><p className="text-sm font-semibold text-slate-500">Aucun contrat signé en attente</p><p className="text-xs text-slate-400 mt-1">Les contrats signés apparaîtront ici pour examen.</p></div>
            ) : (
              <>
                <div className="hidden sm:grid grid-cols-12 gap-4 px-5 py-3 bg-purple-50 border-b border-purple-100 text-[11px] font-bold text-purple-400 uppercase tracking-wider">
                  <div className="col-span-1">#</div><div className="col-span-3">Client</div><div className="col-span-2">Période</div>
                  <div className="col-span-2">Signé le</div><div className="col-span-2 text-right">Montant TTC</div><div className="col-span-2 text-right">Action</div>
                </div>
                <div className="divide-y divide-slate-50">
                  {signed.map(item => (
                    <div key={item.id} className="sm:grid sm:grid-cols-12 sm:gap-4 flex flex-col gap-3 items-start px-5 py-4 hover:bg-purple-50/30 transition-colors border-l-4 border-purple-400">
                      <div className="col-span-1"><span className="text-xs font-black text-slate-400">#{item.id}</span></div>
                      <div className="col-span-3"><p className="text-sm font-bold text-slate-800">{item.client_nom}</p><p className="text-xs text-slate-400">{item.client_email}</p></div>
                      <div className="col-span-2"><p className="text-xs font-semibold text-slate-700">{fmtDate(item.date_debut)}</p><p className="text-xs text-slate-400">→ {fmtDate(item.date_fin)}</p></div>
                      <div className="col-span-2">
                        <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-emerald-400"></div><span className="text-xs text-emerald-600 font-semibold">{item.date_signature ? fmtDate(item.date_signature) : 'Signé'}</span></div>
                        <p className="text-[10px] text-slate-400 mt-0.5">Électronique</p>
                      </div>
                      <div className="col-span-2 text-right"><p className="text-sm font-black text-slate-800">{fmtExt(item.montant_ttc)}</p></div>
                      <div className="col-span-2 flex items-center gap-2 justify-end">
                        <button onClick={() => setContractReviewItem(item)} className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-lg shadow-sm">
                          <Eye size={13} /> Examiner
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="px-5 py-3 border-t border-slate-50 bg-slate-50/50">
                  <p className="text-xs text-slate-400">{signed.length} contrat{signed.length !== 1 ? 's' : ''} à examiner</p>
                </div>
              </>
            );
          })()}
        </div>
      )}
    </div>
  );
};

type MainTab = 'demandes' | 'prolongations' | 'externes';

const PendingRequests: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as MainTab) || 'demandes';
  
  const [allRequests, setAllRequests] = useState<ExtendedRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [mainTab, setMainTab] = useState<MainTab>(initialTab);
  const [validatingRequest, setValidatingRequest] = useState<{
    request: LocationRequest;
    action: 'approve' | 'reject' | 'ask_info';
  } | null>(null);

  useEffect(() => {
    const tabParam = searchParams.get('tab') as MainTab;
    if (tabParam && tabParam !== mainTab) {
      setMainTab(tabParam);
    }
  }, [searchParams]);

  const handleTabChange = (tab: MainTab) => {
    setMainTab(tab);
    setSearchParams({ tab });
  };

  const loadRequests = async () => {
    setLoading(true);
    try {
      const data = showAll
        ? await locationAPI.getAllRequestsIT(statusFilter === 'all' ? undefined : statusFilter)
        : await locationAPI.getPendingRequests();
      setAllRequests(data.results as ExtendedRequest[]);
    } catch {
      setAllRequests([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadRequests(); }, [showAll, statusFilter]);

  const demandesNormales   = allRequests.filter(r => !r.is_prolonged);
  const demandesProlongees = allRequests.filter(r =>  r.is_prolonged);
  const activeList = mainTab === 'demandes' ? demandesNormales : demandesProlongees;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Demandes de location"
        subtitle="Validez ou refusez les demandes en attente"
        breadcrumb={['IT Management', 'Demandes']}
        actions={
          mainTab !== 'externes' ? (
            <div className="flex gap-2">
              <button
                onClick={() => setShowAll(!showAll)}
                className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border transition-colors ${showAll ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white border-slate-200 text-slate-600'}`}>
                <Filter size={13} />
                {showAll ? 'En attente seulement' : 'Toutes les demandes'}
              </button>
              <button onClick={loadRequests} className="px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-white text-slate-600 hover:border-indigo-300 flex items-center gap-1">
                <RefreshCw size={13} /> Actualiser
              </button>
            </div>
          ) : null
        }
      />

      <div className="flex gap-1 p-1 bg-slate-100 rounded-xl w-fit">
        {([
          { key: 'demandes',      label: 'Demandes',           count: demandesNormales.length,   countColor: 'bg-indigo-100 text-indigo-600' },
          { key: 'prolongations', label: 'Prolongations',      count: demandesProlongees.length, countColor: 'bg-amber-100 text-amber-600'   },
          { key: 'externes',      label: 'Locations externes', count: 0,                         countColor: ''                               },
        ] as const).map(tab => (
          <button key={tab.key} onClick={() => handleTabChange(tab.key)}
            className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-colors ${mainTab === tab.key ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
            {tab.label}
            {tab.count > 0 && (
              <span className={`ml-1.5 px-1.5 py-0.5 text-[10px] rounded-full ${tab.countColor}`}>{tab.count}</span>
            )}
          </button>
        ))}
      </div>

      {showAll && mainTab !== 'externes' && (
        <div className="flex gap-2 flex-wrap">
          {[
            { value: 'pending',       label: 'En attente' },
            { value: 'approved',      label: 'Approuvées' },
            { value: 'auto_approved', label: 'Auto-approuvées' },
            { value: 'rejected',      label: 'Refusées' },
            { value: 'all',           label: 'Toutes' },
          ].map(f => (
            <button key={f.value} onClick={() => setStatusFilter(f.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${statusFilter === f.value ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:border-indigo-300'}`}>
              {f.label}
            </button>
          ))}
        </div>
      )}

      {mainTab !== 'externes' && (
        <SectionCard
          title={
            mainTab === 'demandes'
              ? (showAll ? 'Toutes les demandes' : 'Demandes en attente de validation')
              : (showAll ? 'Toutes les prolongations' : 'Prolongations en attente de validation')
          }
          action={
            <Badge variant={activeList.length > 0 ? 'warning' : 'default'}>
              {activeList.length} {mainTab === 'demandes' ? 'demande' : 'prolongation'}{activeList.length > 1 ? 's' : ''}
            </Badge>
          }
        >
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-slate-400">
              <Loader size={18} className="animate-spin" /><span className="text-sm">Chargement...</span>
            </div>
          ) : activeList.length === 0 ? (
            <EmptyState
              icon={<CheckCircle size={28} />}
              title={mainTab === 'demandes' ? 'Aucune demande en attente' : 'Aucune prolongation en attente'}
              description={mainTab === 'demandes' ? 'Toutes les demandes ont été traitées 🎉' : 'Aucune prolongation à valider 🎉'}
            />
          ) : (
            <RequestTable
              requests={activeList}
              onValidate={(r, action) => setValidatingRequest({ request: r, action })}
              showProlongedBadge={mainTab === 'prolongations'}
            />
          )}
        </SectionCard>
      )}

      {mainTab === 'externes' && <LocationsExternesTab />}

      {validatingRequest && (
        <ValidationModal
          request={validatingRequest.request}
          initialAction={validatingRequest.action}
          onClose={() => setValidatingRequest(null)}
          onSuccess={loadRequests}
        />
      )}
    </div>
  );
};

export default PendingRequests;
