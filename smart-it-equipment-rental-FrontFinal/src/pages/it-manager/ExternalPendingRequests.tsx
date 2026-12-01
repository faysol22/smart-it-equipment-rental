import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import {
  Building2, PenLine, RefreshCw, Search,
  Loader2, AlertCircle, CheckCircle, Clock,
  XCircle, QrCode, ChevronLeft, ChevronRight, ImageOff, Pen, X, Calendar, CreditCard, Package
} from 'lucide-react';
import { getAdminDemandes, adminValiderLocation, adminReviewContrat, type AdminLocationExterneItem } from '@/services/locationExterneApi';
import { formatDate, formatPrice } from '@/lib/utils';
import { PageHeader, StatusBadge, EmptyState } from '@/components/ui';

// ── Signature Canvas ──────────────────────────────────────────────────────────
const SignatureCanvas: React.FC<{ canvasRef: React.RefObject<HTMLCanvasElement | null>; onSign: () => void; onClear: () => void }> = ({ canvasRef, onSign, onClear }) => {
  const isDrawing = useRef(false);
  const lastPos = useRef<{ x: number; y: number } | null>(null);

  const getPos = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if ('touches' in e) {
      return { x: (e.touches[0].clientX - rect.left) * scaleX, y: (e.touches[0].clientY - rect.top) * scaleY };
    }
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  };

  const startDraw = (e: any) => { e.preventDefault(); isDrawing.current = true; lastPos.current = getPos(e); };
  const draw = (e: any) => {
    e.preventDefault();
    if (!isDrawing.current || !lastPos.current) return;
    const ctx = canvasRef.current!.getContext('2d')!;
    const pos = getPos(e);
    ctx.beginPath(); ctx.moveTo(lastPos.current.x, lastPos.current.y);
    ctx.lineTo(pos.x, pos.y); ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
    lastPos.current = pos; onSign();
  };
  const endDraw = () => { isDrawing.current = false; lastPos.current = null; };

  const handleClear = () => {
    const ctx = canvasRef.current!.getContext('2d')!;
    ctx.clearRect(0, 0, canvasRef.current!.width, canvasRef.current!.height);
    onClear();
  };

  return (
    <div className="space-y-2">
      <div className="relative border-2 border-dashed border-slate-200 rounded-2xl overflow-hidden bg-slate-50">
        <canvas
          ref={canvasRef} width={560} height={140}
          className="w-full cursor-crosshair touch-none block"
          onMouseDown={startDraw} onMouseMove={draw} onMouseUp={endDraw} onMouseLeave={endDraw}
          onTouchStart={startDraw} onTouchMove={draw} onTouchEnd={endDraw}
        />
        <p className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[10px] text-slate-300 pointer-events-none">Signez ici ✍️</p>
      </div>
      <button type="button" onClick={handleClear} className="text-[10px] text-rose-400 hover:text-rose-600 font-medium transition-colors">Effacer la signature</button>
    </div>
  );
};

// Mock/Helper for contract status
const STATUT_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  EN_ATTENTE_VALIDATION: { label: 'À valider',    color: 'bg-amber-50 text-amber-700 border-amber-200',   icon: <Clock size={12} /> },
  VALIDEE:               { label: 'Validée',     color: 'bg-indigo-50 text-indigo-700 border-indigo-200', icon: <CheckCircle size={12} /> },
  ACTIVE:                { label: 'En cours',    color: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: <Package size={12} /> },
  REFUSEE:               { label: 'Refusée',     color: 'bg-rose-50 text-rose-700 border-rose-200',       icon: <XCircle size={12} /> },
};

const ExternalPendingRequests: React.FC = () => {
  const [items, setItems]           = useState<AdminLocationExterneItem[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [activeTab, setActiveTab]   = useState<'demandes' | 'contrats'>('demandes');
  const [search, setSearch]         = useState('');

  // Step 1 – Details drawer
  const [drawerItemId, setDrawerItemId] = useState<number | null>(null);
  const drawerItem = useMemo(() => items.find(i => i.id === drawerItemId), [items, drawerItemId]);

  // Step 2 – Decision modal
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [refusalMotif, setRefusalMotif] = useState('');
  const [showRefusalInput, setShowRefusalInput] = useState(false);
  const [photoIndexes, setPhotoIndexes] = useState<Record<number, number>>({});
  const [isSigned, setIsSigned] = useState(false);
  const signatureCanvasRef = useRef<HTMLCanvasElement>(null);

  // Review state
  const [reviewItemId, setReviewItemId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await getAdminDemandes();
      setItems(r.data.results ?? []);
    } catch {
      setError('Erreur lors du chargement des demandes externes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleAction = async (id: number, decision: 'VALIDEE' | 'REFUSEE') => {
    if (decision === 'REFUSEE' && !showRefusalInput) {
      setShowRefusalInput(true);
      return;
    }
    if (decision === 'VALIDEE' && !isSigned) {
      alert('Veuillez signer avant de valider.');
      return;
    }
    let signature: string | undefined = undefined;
    if (decision === 'VALIDEE' && signatureCanvasRef.current) {
      const canvas = signatureCanvasRef.current;
      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = canvas.width;
      exportCanvas.height = canvas.height;
      const ctx = exportCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
        ctx.drawImage(canvas, 0, 0);
        signature = exportCanvas.toDataURL('image/png');
      }
    }
    try {
      setIsSubmitting(true);
      console.log("Submitting signature: ", signature ? signature.substring(0, 50) + "..." : "undefined");
      await adminValiderLocation(id, decision, refusalMotif, undefined, signature);
      await loadData();
      setProcessingId(null);
      setDrawerItemId(null);
      setShowRefusalInput(false);
      setRefusalMotif('');
      setPhotoIndexes({});
      setIsSigned(false);
    } catch (err) {
      console.error('Action error:', err);
      alert('Erreur lors du traitement de la demande.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReview = async (id: number, action: 'APPROUVE' | 'REFUSE') => {
    try {
      setIsSubmitting(true);
      await adminReviewContrat(id, action);
      await loadData();
      setReviewItemId(null);
    } catch (err) {
      console.error("Review error:", err);
      alert("Erreur lors de la revue du contrat.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const filtered = useMemo(() => {
    let q = items;
    if (activeTab === 'demandes') {
      q = q.filter(i => i.statut === 'EN_ATTENTE_VALIDATION' || i.statut === 'VALIDEE');
    } else {
      q = q.filter(i => i.contrat_signe);
    }

    if (search) {
      const s = search.toLowerCase();
      q = q.filter(i =>
        i.client_nom.toLowerCase().includes(s) ||
        i.client_email?.toLowerCase().includes(s) ||
        String(i.id).includes(s)
      );
    }
    return q;
  }, [items, activeTab, search]);
  
  const processingItem = useMemo(() => items.find(i => i.id === processingId), [items, processingId]);

  const enAttente      = items.filter(i => i.statut === 'EN_ATTENTE_VALIDATION').length;
  const contratsSignes = items.filter(i => i.contrat_signe && i.statut === 'VALIDEE').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Demandes Clients & Contrats"
        subtitle="Validation des demandes externes et revue des contrats signés"
        breadcrumb={['Gestion Externe', 'Demandes externes']}
        actions={
          <button onClick={loadData} className="p-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 transition-colors">
            <RefreshCw size={15} className="text-slate-500" />
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-4 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
            <Clock size={20} />
          </div>
          <div>
            <p className="text-2xl font-black text-slate-900">{enAttente}</p>
            <p className="text-xs text-slate-400 font-medium">Demandes à valider</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-4 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600">
            <PenLine size={20} />
          </div>
          <div>
            <p className="text-2xl font-black text-slate-900">{contratsSignes}</p>
            <p className="text-xs text-slate-400 font-medium">Contrats en attente de revue</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-50 flex flex-col sm:flex-row gap-4 items-center justify-between">
          <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
            <button onClick={() => setActiveTab('demandes')} className={`px-5 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'demandes' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
              Demandes de Location
            </button>
            <button onClick={() => setActiveTab('contrats')} className={`px-5 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'contrats' ? 'bg-white text-purple-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
              Contrats Signés
            </button>
          </div>
          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Chercher un client..." className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-violet-400/30" />
          </div>
        </div>

        {loading ? (
          <div className="py-20 flex flex-col items-center gap-3">
            <Loader2 size={32} className="animate-spin text-violet-400" />
            <span className="text-sm text-slate-400">Vérification des dossiers...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20">
            <EmptyState icon={<CheckCircle size={32} />} title="Aucun dossier" description={activeTab === 'demandes' ? 'Aucune nouvelle demande client.' : 'Aucun contrat en attente de revue.'} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/50 text-[11px] font-bold text-slate-400 uppercase tracking-wider text-left">
                <tr>
                  <th className="px-4 py-3">#ID</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Période</th>
                  <th className="px-4 py-3 text-right">Montant TTC</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filtered.map(item => (
                  <tr key={item.id} className="hover:bg-violet-50/20 transition-colors">
                    <td className="px-4 py-4 font-mono text-xs text-slate-400">#{item.id}</td>
                    <td className="px-4 py-4">
                      <p className="font-bold text-slate-800 text-xs">{item.client_nom}</p>
                      <p className="text-[10px] text-slate-400">{item.client_email}</p>
                    </td>
                    <td className="px-4 py-4">
                      <p className="text-xs text-slate-600 font-medium">{formatDate(item.date_debut)} → {formatDate(item.date_fin)}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">{item.nb_equipements} équipements</p>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <p className="text-sm font-black text-violet-700">{formatPrice(item.montant_ttc)}</p>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {activeTab === 'demandes' ? (
                          item.statut === 'EN_ATTENTE_VALIDATION' ? (
                            <button 
                              onClick={() => setDrawerItemId(item.id)}
                              className="px-3 py-1.5 bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-bold rounded-lg transition-colors shadow-sm"
                            >
                              Voir détails
                            </button>
                          ) : (
                            <StatusBadge status={item.statut} />
                          )
                        ) : (
                          item.statut === 'VALIDEE' ? (
                            <button 
                              onClick={() => setReviewItemId(item.id)}
                              className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-bold rounded-lg transition-colors shadow-sm"
                            >
                              Réviser
                            </button>
                          ) : (
                            <StatusBadge status={item.statut} />
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Step 1: Details Drawer ─────────────────────────────────────────── */}
      {drawerItemId && drawerItem && (
        <>
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40" onClick={() => setDrawerItemId(null)} />
          <div className="fixed right-0 top-0 bottom-0 w-full md:w-[480px] bg-white shadow-2xl z-50 flex flex-col">
            {/* Header */}
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between flex-shrink-0">
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Demande Externe</p>
                <h3 className="text-xl font-black text-slate-900">#{drawerItem.id} — {drawerItem.client_nom}</h3>
              </div>
              <button onClick={() => setDrawerItemId(null)} className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center hover:bg-slate-200">
                <X size={16} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">

              {/* Client */}
              <div className="bg-indigo-50/60 rounded-2xl p-4 space-y-2 border border-indigo-100">
                <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">Informations Client</p>
                <div className="grid grid-cols-2 gap-3">
                  <div><p className="text-[10px] text-slate-400">Nom</p><p className="text-xs font-bold text-slate-800">{drawerItem.client_nom}</p></div>
                  <div><p className="text-[10px] text-slate-400">Téléphone</p><p className="text-xs font-bold text-slate-800">{drawerItem.client_telephone || '—'}</p></div>
                  <div className="col-span-2"><p className="text-[10px] text-slate-400">Email</p><p className="text-xs font-bold text-slate-800">{drawerItem.client_email}</p></div>
                </div>
              </div>

              {/* Period */}
              <div className="flex gap-3">
                <div className="flex-1 bg-violet-50 rounded-2xl p-4 border border-violet-100">
                  <p className="text-[10px] font-black text-violet-400 uppercase tracking-widest mb-1">Début</p>
                  <p className="text-sm font-bold text-violet-700">{formatDate(drawerItem.date_debut)}</p>
                </div>
                <div className="flex-1 bg-violet-50 rounded-2xl p-4 border border-violet-100">
                  <p className="text-[10px] font-black text-violet-400 uppercase tracking-widest mb-1">Fin</p>
                  <p className="text-sm font-bold text-violet-700">{formatDate(drawerItem.date_fin)}</p>
                </div>
                <div className="flex-1 bg-amber-50 rounded-2xl p-4 border border-amber-100">
                  <p className="text-[10px] font-black text-amber-400 uppercase tracking-widest mb-1">Durée</p>
                  <p className="text-sm font-bold text-amber-700">{drawerItem.duree_jours}j</p>
                </div>
              </div>

              {/* Financial */}
              <div className="bg-slate-900 rounded-2xl p-4 space-y-2">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Récapitulatif Financier</p>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-400">Total TTC</span>
                  <span className="text-xl font-black text-emerald-400">{formatPrice(drawerItem.montant_ttc)}</span>
                </div>
                <div className="border-t border-slate-700 pt-2 flex justify-between items-center">
                  <span className="text-xs text-slate-400">Caution retenue</span>
                  <span className="text-sm font-bold text-white">{formatPrice(drawerItem.montant_caution)}</span>
                </div>
              </div>

              {/* Inventory with photos */}
              <div className="space-y-2">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Inventaire ({drawerItem.nb_equipements} article(s))</p>
                {drawerItem.equipements_details?.map(eq => {
                  const photos = eq.photos ?? [];
                  const idx = photoIndexes[eq.id] ?? 0;
                  return (
                    <div key={eq.id} className="bg-slate-50 rounded-2xl border border-slate-100 overflow-hidden">
                      <div className="relative bg-slate-900 h-44 flex items-center justify-center">
                        {photos.length > 0 ? (
                          <>
                            <img src={photos[idx]} alt={eq.nom} className="h-full w-full object-contain" />
                            {photos.length > 1 && (
                              <>
                                <button onClick={() => setPhotoIndexes(p => ({ ...p, [eq.id]: Math.max(0, (p[eq.id] ?? 0) - 1) }))} disabled={idx === 0} className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-black/50 flex items-center justify-center text-white disabled:opacity-20">
                                  <ChevronLeft size={14} />
                                </button>
                                <button onClick={() => setPhotoIndexes(p => ({ ...p, [eq.id]: Math.min(photos.length - 1, (p[eq.id] ?? 0) + 1) }))} disabled={idx === photos.length - 1} className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-black/50 flex items-center justify-center text-white disabled:opacity-20">
                                  <ChevronRight size={14} />
                                </button>
                                <span className="absolute bottom-2 right-2 bg-black/50 text-white text-[10px] px-2 py-0.5 rounded-full">{idx + 1}/{photos.length}</span>
                              </>
                            )}
                          </>
                        ) : (
                          <div className="flex flex-col items-center gap-2 text-slate-500"><ImageOff size={24} /><span className="text-[11px]">Aucune photo</span></div>
                        )}
                      </div>
                      <div className="p-3 flex items-center justify-between">
                        <div>
                          <p className="text-xs font-bold text-slate-700">{eq.nom}</p>
                          <p className="text-[10px] text-slate-400">{eq.marque} {eq.modele} · Qté: {eq.quantite}</p>
                        </div>
                        {eq.qr_code && <img src={eq.qr_code} alt="QR" className="w-10 h-10 rounded-lg border border-slate-200" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-slate-100 flex gap-3 flex-shrink-0">
              <button onClick={() => setDrawerItemId(null)} className="flex-1 py-3 text-[11px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600">
                Fermer
              </button>
              <button
                onClick={() => { setProcessingId(drawerItemId); setDrawerItemId(null); }}
                className="flex-[2] py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-[12px] font-black uppercase tracking-widest shadow-lg transition-colors"
              >
                Prendre une décision
              </button>
            </div>
          </div>
        </>
      )}

      {/* ── Step 2: Decision Modal ────────────────────────────────────────────── */}
      {processingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-violet-100 text-violet-600 flex items-center justify-center">
                <AlertCircle size={24} />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-black text-slate-800">Décision — Demande #{processingId}</h3>
                <p className="text-xs text-slate-400">Signez et approuvez ou refusez cette location.</p>
              </div>
              <button onClick={() => { setProcessingId(null); setShowRefusalInput(false); setRefusalMotif(''); }} className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center hover:bg-slate-200">
                <X size={14} />
              </button>
            </div>

            {showRefusalInput && (
              <div className="space-y-2 animate-in slide-in-from-top-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1">Motif du refus</label>
                <textarea 
                  value={refusalMotif}
                  onChange={(e) => setRefusalMotif(e.target.value)}
                  placeholder="Expliquez pourquoi la demande est rejetée..."
                  className="w-full min-h-[100px] p-4 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:ring-2 focus:ring-rose-500/10 focus:border-rose-500 transition-all outline-none resize-none"
                />
              </div>
            )}

            {!showRefusalInput && (
              <div className="space-y-3 animate-in slide-in-from-top-2">
                {/* Signature */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                      Signature du Responsable IT
                    </label>
                    {isSigned && (
                      <span className="flex items-center gap-1 text-[10px] text-emerald-600 font-bold">
                        <CheckCircle size={11} /> Signée
                      </span>
                    )}
                  </div>
                  <SignatureCanvas
                    canvasRef={signatureCanvasRef}
                    onSign={() => setIsSigned(true)}
                    onClear={() => setIsSigned(false)}
                  />
                  {!isSigned && (
                    <p className="text-[10px] text-amber-600 font-medium">⚠ Une signature est requise pour approuver.</p>
                  )}
                </div>
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button 
                disabled={isSubmitting}
                onClick={() => { setProcessingId(null); setShowRefusalInput(false); setRefusalMotif(''); }}
                className="flex-1 py-3 text-[11px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 transition-colors"
              >
                Annuler
              </button>
              
              {!showRefusalInput ? (
                <>
                  <button 
                    disabled={isSubmitting}
                    onClick={() => handleAction(processingId, 'REFUSEE')}
                    className="flex-1 py-3 bg-rose-50 text-rose-600 rounded-xl text-[11px] font-black uppercase tracking-widest hover:bg-rose-100 transition-colors"
                  >
                    Refuser
                  </button>
                  <button 
                    disabled={isSubmitting}
                    onClick={() => handleAction(processingId, 'VALIDEE')}
                    className="flex-1 py-3 bg-emerald-600 text-white rounded-xl text-[11px] font-black uppercase tracking-widest hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-100"
                  >
                    {isSubmitting ? <Loader2 size={14} className="animate-spin mx-auto" /> : 'Approuver'}
                  </button>
                </>
              ) : (
                <button 
                  disabled={isSubmitting || !refusalMotif.trim()}
                  onClick={() => handleAction(processingId, 'REFUSEE')}
                  className="flex-[2] py-3 bg-rose-600 text-white rounded-xl text-[11px] font-black uppercase tracking-widest hover:bg-rose-700 transition-colors disabled:opacity-50"
                >
                  {isSubmitting ? <Loader2 size={14} className="animate-spin mx-auto" /> : 'Confirmer le refus'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Contract Review Modal */}
      {reviewItemId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-purple-100 text-purple-600 flex items-center justify-center">
                <PenLine size={24} />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-800">Revue du contrat #{reviewItemId}</h3>
                <p className="text-xs text-slate-400">Veuillez vérifier le contrat signé avant d'autoriser le paiement.</p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Statut Actuel</p>
              <div className="flex items-center gap-2 text-emerald-600 font-bold text-xs">
                <CheckCircle size={14} />
                <span>Contrat signé par le client</span>
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button 
                disabled={isSubmitting}
                onClick={() => setReviewItemId(null)}
                className="flex-1 py-3 text-[11px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 transition-colors"
              >
                Plus tard
              </button>
              <button 
                disabled={isSubmitting}
                onClick={() => handleReview(reviewItemId, 'REFUSE')}
                className="flex-1 py-3 bg-rose-50 text-rose-600 rounded-xl text-[11px] font-black uppercase tracking-widest hover:bg-rose-100 transition-colors"
              >
                Refuser
              </button>
              <button 
                disabled={isSubmitting}
                onClick={() => handleReview(reviewItemId, 'APPROUVE')}
                className="flex-1 py-3 bg-purple-600 text-white rounded-xl text-[11px] font-black uppercase tracking-widest hover:bg-purple-700 transition-colors shadow-lg shadow-purple-100"
              >
                {isSubmitting ? <Loader2 size={14} className="animate-spin mx-auto" /> : 'Approuver'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExternalPendingRequests;
