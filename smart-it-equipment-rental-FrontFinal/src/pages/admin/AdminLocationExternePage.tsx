// src/pages/admin/AdminLocationExternePage.tsx
// Admin — Gestion des réservations externes (confirmer / refuser)

import React from 'react';
import {
  CheckCircle, XCircle, Clock, Package, Eye, Loader2,
  AlertCircle, CreditCard, Search, RefreshCw, ChevronDown,
  PenLine, FileText, Shield,
} from 'lucide-react';
import {
  getAdminDemandes,
  adminValiderLocation,
  adminReviewContrat,
  AdminLocationExterneItem,
} from '@/services/locationExterneApi';

// ── Helpers ──────────────────────────────────────────────────────────────────

const STATUT_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  EN_ATTENTE_VALIDATION: { label: 'En attente', color: 'bg-amber-50 text-amber-700 border border-amber-200', icon: <Clock size={11} /> },
  VALIDEE:               { label: 'Validée',    color: 'bg-indigo-50 text-indigo-700 border border-indigo-200', icon: <CheckCircle size={11} /> },
  REFUSEE:               { label: 'Refusée',    color: 'bg-rose-50 text-rose-700 border border-rose-200', icon: <XCircle size={11} /> },
  ACTIVE:                { label: 'Active',     color: 'bg-emerald-50 text-emerald-700 border border-emerald-200', icon: <CheckCircle size={11} /> },
  TERMINEE:              { label: 'Terminée',   color: 'bg-slate-50 text-slate-600 border border-slate-200', icon: <CheckCircle size={11} /> },
  ANNULEE:               { label: 'Annulée',    color: 'bg-slate-50 text-slate-400 border border-slate-200', icon: <XCircle size={11} /> },
  EN_ATTENTE_PAIEMENT:   { label: 'À payer',    color: 'bg-amber-50 text-amber-700 border border-amber-200', icon: <CreditCard size={11} /> },
  PAYEE:                 { label: 'Payée',      color: 'bg-emerald-50 text-emerald-700 border border-emerald-200', icon: <CreditCard size={11} /> },
};

const fmt      = (n: string | number) => `${parseFloat(String(n)).toFixed(2)} DT`;
const fmtDate  = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
const fmtFull  = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });

// ── Stat card ─────────────────────────────────────────────────────────────────

const Stat: React.FC<{ label: string; value: number; color: string; icon: React.ReactNode }> = ({ label, value, color, icon }) => (
  <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm flex items-center gap-4">
    <div className={`w-11 h-11 rounded-xl ${color} bg-opacity-10 flex items-center justify-center flex-shrink-0`}>
      {icon}
    </div>
    <div>
      <p className={`text-2xl font-black ${color}`}>{value}</p>
      <p className="text-xs text-slate-400 font-medium">{label}</p>
    </div>
  </div>
);

// ── Contract review modal ─────────────────────────────────────────────────────

const ContractReviewModal: React.FC<{
  item: AdminLocationExterneItem;
  onApprove: () => void;
  onRefuse: (motif: string) => void;
  onCancel: () => void;
  loading: boolean;
}> = ({ item, onApprove, onRefuse, onCancel, loading }) => {
  const [mode, setMode] = React.useState<'choose' | 'refuse'>('choose');
  const [motif, setMotif] = React.useState('');
  const fmtDate = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
  const fmt = (n: string | number) => `${parseFloat(String(n)).toFixed(2)} DT`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-md mx-4 overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
              <Shield size={20} className="text-white" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">Examen du contrat</h3>
              <p className="text-indigo-200 text-xs">Demande #{item.id} — {item.client_nom}</p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {/* Contract info */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
            <div className="flex items-center gap-2 mb-1">
              <FileText size={14} className="text-emerald-600" />
              <p className="text-xs font-bold text-emerald-700">Contrat signé électroniquement</p>
            </div>
            <p className="text-xs text-emerald-600">
              {fmtDate(item.date_debut)} → {fmtDate(item.date_fin)} · {item.duree_jours}j · {fmt(item.montant_ttc)}
            </p>
          </div>

          {mode === 'choose' ? (
            <>
              <p className="text-sm text-slate-600">
                Le client a signé le contrat électronique. Choisissez una action :
              </p>
              <div className="flex gap-3">
                <button
                  onClick={onCancel}
                  className="flex-1 border border-slate-200 text-slate-600 text-sm font-semibold py-2.5 rounded-xl hover:bg-slate-50 transition-colors"
                >
                  Fermer
                </button>
                <button
                  onClick={() => setMode('refuse')}
                  disabled={loading}
                  className="flex-1 bg-rose-50 border border-rose-200 text-rose-600 text-sm font-bold py-2.5 rounded-xl hover:bg-rose-100 transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <XCircle size={15} /> Refuser
                </button>
                <button
                  onClick={onApprove}
                  disabled={loading}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold py-2.5 rounded-xl flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
                >
                  {loading ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle size={15} />}
                  Approuver
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-slate-600">Indiquez le motif de refus :</p>
              <textarea
                value={motif}
                onChange={e => setMotif(e.target.value)}
                placeholder="Ex: Informations contractuelles incomplètes, documents manquants…"
                className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-rose-300"
                rows={3}
              />
              <div className="flex gap-3">
                <button
                  onClick={() => setMode('choose')}
                  className="flex-1 border border-slate-200 text-slate-600 text-sm font-semibold py-2.5 rounded-xl hover:bg-slate-50 transition-colors"
                >
                  ← Retour
                </button>
                <button
                  onClick={() => onRefuse(motif)}
                  disabled={loading || motif.trim().length < 3}
                  className="flex-1 bg-rose-600 text-white text-sm font-bold py-2.5 rounded-xl hover:bg-rose-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {loading ? <Loader2 size={13} className="animate-spin" /> : <XCircle size={13} />}
                  Confirmer le refus
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
const RefusalModal: React.FC<{
  locationId: number;
  onConfirm: (motif: string) => void;
  onCancel: () => void;
  loading: boolean;
}> = ({ locationId, onConfirm, onCancel, loading }) => {
  const [motif, setMotif] = React.useState('');
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600">
              <XCircle size={20} />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-800">Refuser la demande</h3>
              <p className="text-[11px] text-slate-400 font-medium">Demande #{locationId}</p>
            </div>
          </div>
          <button onClick={onCancel} className="p-2 hover:bg-slate-100 rounded-xl transition-colors text-slate-400">
            <XCircle size={18} />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-600 leading-relaxed">
            Veuillez indiquer le motif du refus. Ce motif sera visible par le client.
          </p>
          <textarea
            value={motif}
            onChange={e => setMotif(e.target.value)}
            placeholder="Ex: Matériel indisponible pour cette période, profil client incomplet..."
            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all text-sm font-medium h-32 resize-none"
          />
        </div>
        <div className="p-6 bg-slate-50 flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-3 text-sm font-bold text-slate-500 hover:text-slate-700 transition-colors"
          >
            Annuler
          </button>
          <button
            onClick={() => onConfirm(motif)}
            disabled={loading || motif.trim().length < 5}
            className="flex-[2] py-3 bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold rounded-xl transition-all shadow-lg shadow-rose-100 flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <XCircle size={16} />}
            Confirmer le refus
          </button>
        </div>
      </div>
    </div>
  );
};

const ValidationModal: React.FC<{
  item: AdminLocationExterneItem;
  onConfirm: (adminSignature: string) => void;
  onCancel: () => void;
  loading: boolean;
}> = ({ item, onConfirm, onCancel, loading }) => {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = React.useState(false);
  const [isEmpty, setIsEmpty] = React.useState(true);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, []);

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    setIsDrawing(true);
    setIsEmpty(false);
    draw(e);
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.beginPath();
    }
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    let x, y;
    if ('touches' in e) {
      x = (e as React.TouchEvent).touches[0].clientX - rect.left;
      y = (e as React.TouchEvent).touches[0].clientY - rect.top;
    } else {
      x = (e as React.MouseEvent).clientX - rect.left;
      y = (e as React.MouseEvent).clientY - rect.top;
    }

    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const clear = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      setIsEmpty(true);
    }
  };

  const handleConfirm = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      onConfirm(canvas.toDataURL('image/png'));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-indigo-600 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
              <CheckCircle size={20} />
            </div>
            <div>
              <h3 className="text-lg font-black">Approuver la demande</h3>
              <p className="text-[11px] text-indigo-100 font-medium">Demande #{item.id} — {item.client_nom}</p>
            </div>
          </div>
          <button onClick={onCancel} className="p-2 hover:bg-white/10 rounded-xl transition-colors">
            <XCircle size={18} />
          </button>
        </div>
        
        <div className="p-6 space-y-6">
          <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4 flex items-center gap-4">
            <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center text-indigo-600 shadow-sm shrink-0">
              <Package size={24} />
            </div>
            <div>
              <p className="text-xs font-bold text-indigo-400 uppercase tracking-widest">Équipements</p>
              <p className="text-sm font-black text-slate-800 line-clamp-1">{item.noms_equipements}</p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Sceau / Signature IT Manager</label>
              <button onClick={clear} className="text-[10px] font-bold text-indigo-600 hover:underline">Effacer</button>
            </div>
            <div className="relative group">
              <canvas
                ref={canvasRef}
                width={440}
                height={160}
                onMouseDown={startDrawing}
                onMouseUp={stopDrawing}
                onMouseMove={draw}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchEnd={stopDrawing}
                onTouchMove={draw}
                className="w-full bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl cursor-crosshair group-hover:border-indigo-300 transition-colors"
              />
              {isEmpty && (
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-slate-300">
                  <PenLine size={32} className="opacity-20 mb-2" />
                  <p className="text-xs font-medium">Signez ou apposez votre sceau ici</p>
                </div>
              )}
            </div>
            <p className="text-[10px] text-slate-400 text-center italic">Cette signature sera apposée sur le contrat final envoyé au client.</p>
          </div>
        </div>

        <div className="p-6 bg-slate-50 flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-3 text-sm font-bold text-slate-500 hover:text-slate-700 transition-colors"
          >
            Annuler
          </button>
          <button
            onClick={handleConfirm}
            disabled={loading || isEmpty}
            className="flex-[2] py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl transition-all shadow-lg shadow-indigo-100 flex items-center justify-center gap-2 disabled:opacity-50 active:scale-95"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
            Confirmer & Signer
          </button>
        </div>
      </div>
    </div>
  );
};


// ── Detail panel ──────────────────────────────────────────────────────────────

const DetailPanel: React.FC<{ item: AdminLocationExterneItem; onClose: () => void }> = ({ item, onClose }) => {
  const cfg = STATUT_CONFIG[item.statut] ?? { label: item.statut, color: 'bg-slate-100 text-slate-600', icon: null };
  return (
    <div className="fixed inset-0 z-40 flex items-start justify-end bg-black/30 backdrop-blur-sm" onClick={onClose}>
      <div
        className="h-full w-full max-w-md bg-white shadow-2xl overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between z-10">
          <div>
            <p className="text-xs text-slate-400 font-medium">DEMANDE</p>
            <h3 className="text-lg font-black text-slate-900">#{item.id}</h3>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-slate-100 text-slate-400 transition-colors">
            <XCircle size={20} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Status */}
          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold ${cfg.color}`}>
            {cfg.icon} {cfg.label}
          </span>

          {/* Client */}
          <div className="bg-slate-50 rounded-xl p-4 space-y-1">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Client</p>
            <p className="text-sm font-semibold text-slate-800">{item.client_nom}</p>
            <p className="text-xs text-slate-400">{item.client_email}</p>
          </div>

          {/* Période */}
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Période</p>
            <div className="flex items-center gap-3 text-sm">
              <div className="bg-indigo-50 rounded-xl px-3 py-2 text-indigo-700 font-semibold">{fmtFull(item.date_debut)}</div>
              <span className="text-slate-300">→</span>
              <div className="bg-indigo-50 rounded-xl px-3 py-2 text-indigo-700 font-semibold">{fmtFull(item.date_fin)}</div>
            </div>
            <p className="text-xs text-slate-400 mt-2">{item.duree_jours} jour(s)</p>
          </div>

          {/* Montants */}
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Montants</p>
            <div className="bg-gradient-to-br from-indigo-50 to-cyan-50 rounded-xl border border-indigo-100 p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Total TTC</span>
                <span className="font-black text-indigo-700">{fmt(item.montant_ttc)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Caution</span>
                <span className="font-semibold text-amber-700">{fmt(item.montant_caution)}</span>
              </div>
            </div>
          </div>

          {/* Équipements */}
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{item.nb_equipements} Équipement(s)</p>
          </div>

          {/* Soumis le */}
          <p className="text-xs text-slate-400">Soumis le {fmtDate(item.created_at)}</p>

          {/* Refusal reason */}
          {item.rejection_reason && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">
              <p className="text-xs font-bold text-rose-600 mb-1">Motif de refus</p>
              <p className="text-sm text-rose-700">{item.rejection_reason}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ── Main page ─────────────────────────────────────────────────────────────────

const AdminLocationExternePage: React.FC = () => {
  const [items, setItems] = React.useState<AdminLocationExterneItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [filter, setFilter] = React.useState('');
  const [search, setSearch] = React.useState('');

  // Action states
  const [actionLoading, setActionLoading] = React.useState<number | null>(null);
  const [refusalTarget, setRefusalTarget] = React.useState<number | null>(null);
  const [detailItem, setDetailItem] = React.useState<AdminLocationExterneItem | null>(null);
  const [validationTarget, setValidationTarget] = React.useState<AdminLocationExterneItem | null>(null);
  const [contractReviewItem, setContractReviewItem] = React.useState<AdminLocationExterneItem | null>(null);
  const [activeTab, setActiveTab] = React.useState<'demandes' | 'contrats'>('demandes');

  // Toast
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
        if (s === 403) setError('⛔ Accès refusé — Seuls les administrateurs peuvent accéder à cette page.');
        else if (s === 401) setError('🔐 Non authentifié — Veuillez vous reconnecter.');
        else setError(`Erreur ${s ?? 'réseau'} — ${e?.response?.data?.error || e?.message || 'Erreur inconnue'}`);
      })
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => { load(filter || undefined); }, [filter, load]);

  const handleApprove = async (adminSignature: string) => {
    if (!validationTarget) return;
    const id = validationTarget.id;
    setActionLoading(id);
    try {
      await adminValiderLocation(id, 'VALIDEE', undefined, undefined, adminSignature);
      showToast('Demande validée avec succès ✓');
      setValidationTarget(null);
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
      showToast(e?.response?.data?.error || 'Erreur lors du refus', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleApproveContract = async () => {
    if (!contractReviewItem) return;
    setActionLoading(contractReviewItem.id);
    try {
      await adminReviewContrat(contractReviewItem.id, 'APPROUVE');
      showToast('Contrat approuvé ✓ — Le client peut procéder au paiement.');
      setContractReviewItem(null);
      load(filter || undefined);
    } catch (e: any) {
      showToast(e?.response?.data?.error || 'Erreur lors de l\'approbation', 'error');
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
      showToast(e?.response?.data?.error || 'Erreur lors du refus', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  // Computed stats
  const enAttente      = items.filter(i => i.statut === 'EN_ATTENTE_VALIDATION').length;
  const validees       = items.filter(i => i.statut === 'VALIDEE').length;
  const refusees       = items.filter(i => i.statut === 'REFUSEE').length;
  const actives        = items.filter(i => i.statut === 'ACTIVE').length;
  const contratsSignes = items.filter(i => i.statut === 'VALIDEE' && i.contrat_signe).length;

  const FILTERS = ['', 'EN_ATTENTE_VALIDATION', 'VALIDEE', 'REFUSEE', 'ACTIVE', 'EN_ATTENTE_PAIEMENT', 'PAYEE', 'TERMINEE', 'ANNULEE'];

  const filtered = items.filter(item =>
    !search ||
    item.client_nom?.toLowerCase().includes(search.toLowerCase()) ||
    item.client_email?.toLowerCase().includes(search.toLowerCase()) ||
    String(item.id).includes(search)
  );

  return (
    <div className="space-y-6">

      {/* Toast */}
      {toast && (
        <div className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-5 py-3 rounded-2xl shadow-xl text-sm font-semibold transition-all ${
          toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
        }`}>
          {toast.type === 'success' ? <CheckCircle size={16} /> : <XCircle size={16} />}
          {toast.msg}
        </div>
      )}

      {/* Refusal modal */}
      {refusalTarget !== null && (
        <RefusalModal
          locationId={refusalTarget}
          onConfirm={handleRefuse}
          onCancel={() => setRefusalTarget(null)}
          loading={actionLoading === refusalTarget}
        />
      )}

      {/* Validation modal */}
      {validationTarget && (
        <ValidationModal
          item={validationTarget}
          onConfirm={handleApprove}
          onCancel={() => setValidationTarget(null)}
          loading={actionLoading === validationTarget.id}
        />
      )}

      {/* Detail panel */}
      {detailItem && (
        <DetailPanel item={detailItem} onClose={() => setDetailItem(null)} />
      )}

      {/* Contract review modal */}
      {contractReviewItem && (
        <ContractReviewModal
          item={contractReviewItem}
          onApprove={handleApproveContract}
          onRefuse={handleRefuseContract}
          onCancel={() => setContractReviewItem(null)}
          loading={actionLoading === contractReviewItem.id}
        />
      )}

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Locations externes</h1>
          <p className="text-sm text-slate-400 mt-0.5">Demandes et contrats des clients</p>
        </div>
        <button
          onClick={() => load(filter || undefined)}
          className="flex items-center gap-2 bg-white border border-slate-200 text-slate-600 text-sm font-semibold px-4 py-2.5 rounded-xl shadow-sm hover:bg-slate-50 transition-colors"
        >
          <RefreshCw size={15} /> Actualiser
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <Stat label="En attente" value={enAttente} color="text-amber-600" icon={<Clock size={20} className="text-amber-500" />} />
        <Stat label="Validées"    value={validees}  color="text-indigo-600" icon={<CheckCircle size={20} className="text-indigo-500" />} />
        <Stat label="Actives"     value={actives}   color="text-emerald-600" icon={<Package size={20} className="text-emerald-500" />} />
        <Stat label="Refusées"    value={refusees}  color="text-rose-600" icon={<XCircle size={20} className="text-rose-500" />} />
        <Stat label="Contrats signés" value={contratsSignes} color="text-purple-600" icon={<PenLine size={20} className="text-purple-500" />} />
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('demandes')}
          className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-all ${
            activeTab === 'demandes'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          Demandes
          {enAttente > 0 && (
            <span className="ml-2 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[10px] font-black">{enAttente}</span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('contrats')}
          className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-all ${
            activeTab === 'contrats'
              ? 'border-purple-600 text-purple-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          Contrats signés
          {contratsSignes > 0 && (
            <span className="ml-2 px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-700 text-[10px] font-black">{contratsSignes}</span>
          )}
        </button>
      </div>

      {/* ── TAB: Demandes ──────────────────────────────────────────────────── */}
      {activeTab === 'demandes' && (
        <>
          {/* Filters + Search */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Rechercher par client ou #ID…"
                  className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-300"
                />
              </div>
              <div className="relative">
                <select
                  value={filter}
                  onChange={e => setFilter(e.target.value)}
                  className="appearance-none pl-4 pr-8 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-300 text-slate-700 font-medium cursor-pointer"
                >
                  {FILTERS.map(s => (
                    <option key={s} value={s}>
                      {s === '' ? 'Tous les statuts' : STATUT_CONFIG[s]?.label ?? s}
                    </option>
                  ))}
                </select>
                <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {FILTERS.slice(0, 5).map(s => (
                <button
                  key={s}
                  onClick={() => setFilter(s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    filter === s ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                  {s === '' ? 'Toutes' : STATUT_CONFIG[s]?.label ?? s}
                  {s === 'EN_ATTENTE_VALIDATION' && enAttente > 0 && (
                    <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${filter === s ? 'bg-white text-indigo-600' : 'bg-amber-100 text-amber-700'}`}>{enAttente}</span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Demandes list */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            {loading ? (
              <div className="py-20 flex flex-col items-center gap-3 text-slate-400">
                <Loader2 size={32} className="animate-spin text-indigo-400" />
                <span className="text-sm">Chargement des demandes…</span>
              </div>
            ) : error ? (
              <div className="py-16 text-center">
                <AlertCircle size={36} className="text-rose-400 mx-auto mb-2" />
                <p className="text-sm text-rose-500">{error}</p>
                <button onClick={() => load(filter || undefined)} className="mt-3 text-xs text-indigo-500 hover:underline">Réessayer</button>
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-20 text-center">
                <Package size={40} className="text-slate-200 mx-auto mb-4" />
                <p className="text-sm font-semibold text-slate-500">Aucune demande trouvée</p>
              </div>
            ) : (
              <>
                <div className="hidden sm:grid grid-cols-12 gap-4 px-5 py-3 bg-slate-50 border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <div className="col-span-1">#</div>
                  <div className="col-span-3">Client</div>
                  <div className="col-span-2">Période</div>
                  <div className="col-span-2">Statut</div>
                  <div className="col-span-2 text-right">Montant TTC</div>
                  <div className="col-span-2 text-right">Actions</div>
                </div>
                <div className="divide-y divide-slate-50">
                  {filtered.map(item => {
                    const cfg = STATUT_CONFIG[item.statut] ?? { label: item.statut, color: 'bg-slate-100 text-slate-600', icon: null };
                    const isPending = item.statut === 'EN_ATTENTE_VALIDATION';
                    const isActing  = actionLoading === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`sm:grid sm:grid-cols-12 sm:gap-4 flex flex-col gap-3 items-start px-5 py-4 hover:bg-indigo-50/20 transition-colors ${
                          isPending ? 'border-l-4 border-amber-400' : ''
                        }`}
                      >
                        <div className="col-span-1"><span className="text-xs font-black text-slate-400">#{item.id}</span></div>
                        <div className="col-span-3">
                          <p className="text-sm font-bold text-slate-800 truncate">{item.client_nom}</p>
                          <p className="text-xs text-slate-400 truncate">{item.client_email}</p>
                          <p className="text-[10px] text-slate-300 mt-0.5">{item.nb_equipements} équip. · {item.duree_jours}j</p>
                        </div>
                        <div className="col-span-2">
                          <p className="text-xs font-semibold text-slate-700">{fmtDate(item.date_debut)}</p>
                          <p className="text-xs text-slate-400">→ {fmtDate(item.date_fin)}</p>
                        </div>
                        <div className="col-span-2">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${cfg.color}`}>
                            {cfg.icon} {cfg.label}
                          </span>
                        </div>
                        <div className="col-span-2 text-right">
                          <p className="text-sm font-black text-slate-800">{fmt(item.montant_ttc)}</p>
                          <p className="text-[10px] text-slate-400">Caution : {fmt(item.montant_caution)}</p>
                        </div>
                        <div className="col-span-2 flex items-center gap-2 justify-end flex-wrap">
                          <button onClick={() => setDetailItem(item)} className="p-1.5 rounded-lg text-indigo-400 hover:bg-indigo-100 transition-colors" title="Voir le détail"><Eye size={15} /></button>
                          {isPending && (
                            <button onClick={() => setValidationTarget(item)} disabled={isActing} className="flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-60 shadow-sm">
                              {isActing ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle size={13} />} Valider
                            </button>
                          )}
                          {isPending && (
                            <button onClick={() => setRefusalTarget(item.id)} disabled={isActing} className="flex items-center gap-1 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold rounded-lg border border-rose-200 transition-colors disabled:opacity-60">
                              <XCircle size={13} /> Refuser
                            </button>
                          )}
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

      {/* ── TAB: Contrats signés ──────────────────────────────────────────────── */}
      {activeTab === 'contrats' && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          {loading ? (
            <div className="py-20 flex flex-col items-center gap-3 text-slate-400">
              <Loader2 size={32} className="animate-spin text-purple-400" />
              <span className="text-sm">Chargement…</span>
            </div>
          ) : (() => {
            const signed = items.filter(i => i.statut === 'VALIDEE' && i.contrat_signe);
            return signed.length === 0 ? (
              <div className="py-20 text-center">
                <FileText size={40} className="text-slate-200 mx-auto mb-4" />
                <p className="text-sm font-semibold text-slate-500">Aucun contrat signé en attente</p>
                <p className="text-xs text-slate-400 mt-1">Les contrats signés par les clients apparaîtront ici pour examen.</p>
              </div>
            ) : (
              <>
                <div className="hidden sm:grid grid-cols-12 gap-4 px-5 py-3 bg-purple-50 border-b border-purple-100 text-[11px] font-bold text-purple-400 uppercase tracking-wider">
                  <div className="col-span-1">#</div>
                  <div className="col-span-3">Client</div>
                  <div className="col-span-2">Période</div>
                  <div className="col-span-2">Signé le</div>
                  <div className="col-span-2 text-right">Montant TTC</div>
                  <div className="col-span-2 text-right">Action</div>
                </div>
                <div className="divide-y divide-slate-50">
                  {signed.map(item => (
                    <div key={item.id} className="sm:grid sm:grid-cols-12 sm:gap-4 flex flex-col gap-3 items-start px-5 py-4 hover:bg-purple-50/30 transition-colors border-l-4 border-purple-400">
                      <div className="col-span-1"><span className="text-xs font-black text-slate-400">#{item.id}</span></div>
                      <div className="col-span-3">
                        <p className="text-sm font-bold text-slate-800">{item.client_nom}</p>
                        <p className="text-xs text-slate-400">{item.client_email}</p>
                      </div>
                      <div className="col-span-2">
                        <p className="text-xs font-semibold text-slate-700">{fmtDate(item.date_debut)}</p>
                        <p className="text-xs text-slate-400">→ {fmtDate(item.date_fin)}</p>
                      </div>
                      <div className="col-span-2">
                        <div className="flex items-center gap-1.5">
                          <div className="w-2 h-2 rounded-full bg-emerald-400"></div>
                          <span className="text-xs text-emerald-600 font-semibold">
                            {item.date_signature ? fmtDate(item.date_signature) : 'Signé'}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-0.5">Électronique</p>
                      </div>
                      <div className="col-span-2 text-right">
                        <p className="text-sm font-black text-slate-800">{fmt(item.montant_ttc)}</p>
                      </div>
                      <div className="col-span-2 flex items-center gap-2 justify-end">
                        <button
                          onClick={() => setContractReviewItem(item)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-lg transition-colors shadow-sm"
                        >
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

export default AdminLocationExternePage;
