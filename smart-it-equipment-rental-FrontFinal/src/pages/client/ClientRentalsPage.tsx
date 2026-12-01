// src/pages/client/ClientRentalsPage.tsx
// Sprint 4 — US 4.0 — Mes demandes de location externe

import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Package, Plus, Eye, XCircle, Clock, CheckCircle,
  AlertCircle, AlertTriangle, CreditCard, FileText, Loader2, PenLine, Download, CalendarPlus, RefreshCw,
  PackageCheck, ArrowRight, FileSignature, ImageOff
} from 'lucide-react';
import { getMesDemandes, annulerDemande, getDemande, prolongerLocation, LocationExterneItem, LocationExterneDetail } from '@/services/locationExterneApi';
import jsPDF from 'jspdf';

// ── Helpers ─────────────────────────────────────────────────────────────────

const STATUT_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  EN_ATTENTE_VALIDATION: { label: 'En attente',  color: 'bg-amber-50 text-amber-700 border border-amber-200',   icon: <Clock size={12} /> },
  VALIDEE:               { label: 'Validée',      color: 'bg-indigo-50 text-indigo-700 border border-indigo-200', icon: <CheckCircle size={12} /> },
  REFUSEE:               { label: 'Refusée',      color: 'bg-rose-50 text-rose-700 border border-rose-200',       icon: <XCircle size={12} /> },
  ACTIVE:                { label: 'Active',        color: 'bg-emerald-50 text-emerald-700 border border-emerald-200', icon: <CheckCircle size={12} /> },
  TERMINEE:              { label: 'Terminée',     color: 'bg-slate-50 text-slate-600 border border-slate-200',    icon: <CheckCircle size={12} /> },
  ANNULEE:               { label: 'Annulée',      color: 'bg-slate-50 text-slate-400 border border-slate-200',    icon: <XCircle size={12} /> },
  EN_ATTENTE_PAIEMENT:   { label: 'À payer',      color: 'bg-amber-50 text-amber-700 border border-amber-200',   icon: <CreditCard size={12} /> },
  PAYEE:                 { label: 'Payée',         color: 'bg-emerald-50 text-emerald-700 border border-emerald-200', icon: <CreditCard size={12} /> },
  pending_return:        { label: 'Retour déclaré', color: 'bg-violet-50 text-violet-700 border border-violet-200',  icon: <Clock size={12} /> },
};

const fmt     = (n: string | number) => `${parseFloat(String(n)).toFixed(2)} dt`;
const fmtDate = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
const fmtDateLong = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });

const getDelayDays = (endDate: string): number => {
  const end = new Date(endDate);
  end.setHours(0, 0, 0, 0);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  if (now <= end) return 0;
  const diffTime = Math.abs(now.getTime() - end.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

const getVisualStatus = (item: LocationExterneItem) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(item.date_debut);
  start.setHours(0, 0, 0, 0);

  if (item.statut === 'PAYEE') {
    return today >= start ? 'ACTIVE' : 'PAYEE';
  }
  return item.statut;
};

// ── Equipment Photo ─────────────────────────────────────────────────────────

interface EquipmentPhotoProps {
  photoUrl?: string | null;
  alt?: string;
  hasDelay?: boolean;
  size?: 'sm' | 'md';
}

const EquipmentPhoto: React.FC<EquipmentPhotoProps> = ({ photoUrl, alt = 'Équipement', hasDelay = false, size = 'md' }) => {
  const [imgError, setImgError] = React.useState(false);

  const sizeClass = size === 'sm'
    ? 'w-12 h-12 rounded-xl'
    : 'w-16 h-16 rounded-2xl';

  const bgClass = hasDelay
    ? 'bg-rose-100 border-rose-200'
    : 'bg-indigo-50 border-indigo-100 group-hover:bg-indigo-100 group-hover:border-indigo-200';

  const finalUrl = (photoUrl && !photoUrl.startsWith('http'))
    ? `http://localhost:8000${photoUrl}`
    : photoUrl;

  if (finalUrl && !imgError) {
    return (
      <div className={`${sizeClass} flex-shrink-0 overflow-hidden border-2 ${hasDelay ? 'border-rose-200' : 'border-slate-200 group-hover:border-indigo-300'} transition-all shadow-sm`}>
        <img
          src={finalUrl}
          alt={alt}
          className="w-full h-full object-cover"
          onError={() => setImgError(true)}
        />
      </div>
    );
  }

  return (
    <div className={`${sizeClass} flex-shrink-0 flex flex-col items-center justify-center gap-0.5 border-2 transition-all ${bgClass}`}>
      {imgError ? (
        <>
          <ImageOff size={size === 'sm' ? 14 : 18} className="text-slate-300" />
          <span className="text-[8px] text-slate-300 font-medium">Indispo.</span>
        </>
      ) : (
        <Package size={size === 'sm' ? 16 : 22} className={hasDelay ? 'text-rose-500' : 'text-indigo-400'} />
      )}
    </div>
  );
};

// ── PDF Export ────────────────────────────────────────────────────────────────

const exportDemandePDF = (item: LocationExterneItem) => {
  const doc   = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const mg    = 18;
  const cw    = pageW - mg * 2;

  // colour palette
  const indigo      : [number,number,number] = [79, 70, 229];
  const indigoLight : [number,number,number] = [238, 242, 255];
  const slate800    : [number,number,number] = [30, 41, 59];
  const slate500    : [number,number,number] = [100, 116, 139];
  const slate200    : [number,number,number] = [226, 232, 240];
  const slate50     : [number,number,number] = [248, 250, 252];
  const white       : [number,number,number] = [255, 255, 255];
  const amber       : [number,number,number] = [217, 119, 6];
  const amberLight  : [number,number,number] = [255, 251, 235];
  const emerald     : [number,number,number] = [5, 150, 105];
  const emeraldLight: [number,number,number] = [236, 253, 245];
  const rose        : [number,number,number] = [225, 29, 72];

  const sf = (style: 'normal' | 'bold', size: number, color: [number,number,number] = slate800) => {
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };

  const statut    = item.statut ?? '';
  const cfg       = STATUT_CONFIG[statut] ?? { label: statut, color: '', icon: null };
  const refNo     = `LOC-${String(item.id).padStart(6, '0')}`;
  const now       = new Date();
  const generated = now.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });

  // ── HEADER BAND ────────────────────────────────────────────────────────────
  doc.setFillColor(...indigo);
  doc.rect(0, 0, pageW, 54, 'F');

  // decorative circles
  doc.setFillColor(255, 255, 255);
  doc.setGState(doc.GState({ opacity: 0.06 }));
  doc.circle(pageW - 22, 10, 22, 'F');
  doc.circle(pageW - 10, 48, 16, 'F');
  doc.setGState(doc.GState({ opacity: 1 }));

  sf('bold', 22, white);
  doc.text('DEMANDE DE LOCATION', mg, 22);

  sf('normal', 8, [199, 210, 254]);
  doc.text('DOCUMENT RÉCAPITULATIF — USAGE CLIENT', mg, 30);

  sf('bold', 9, white);
  doc.text(refNo, mg, 42);
  sf('normal', 8, [199, 210, 254]);
  doc.text(`Généré le ${generated}`, mg + 28, 42);

  // status pill (top-right)
  const statutLabel = cfg.label;
  let pillBg: [number,number,number] = slate200;
  let pillFg: [number,number,number] = slate800;
  if (['ACTIVE','PAYEE','TERMINEE'].includes(statut))       { pillBg = emerald; pillFg = white; }
  if (['EN_ATTENTE_VALIDATION','EN_ATTENTE_PAIEMENT'].includes(statut)) { pillBg = [245,158,11]; pillFg = white; }
  if (['REFUSEE','ANNULEE'].includes(statut))               { pillBg = rose;    pillFg = white; }
  if (statut === 'VALIDEE')                                  { pillBg = indigo;  pillFg = white; }

  const pillW = 36;
  doc.setFillColor(...pillBg);
  doc.roundedRect(pageW - mg - pillW, 16, pillW, 10, 2, 2, 'F');
  sf('bold', 8, pillFg);
  doc.text(statutLabel.toUpperCase(), pageW - mg - pillW / 2, 22.5, { align: 'center' });

  let y = 66;

  // ── SECTION: Informations générales ───────────────────────────────────────
  sf('bold', 9, indigo);
  doc.text('INFORMATIONS GÉNÉRALES', mg, y);
  doc.setDrawColor(...indigo);
  doc.setLineWidth(0.6);
  doc.line(mg, y + 2, mg + 56, y + 2);
  y += 10;

  // 2-column info grid
  const col1x = mg;
  const col2x = mg + cw / 2 + 3;
  const colW  = cw / 2 - 3;

  const infoBox = (label: string, value: string, x: number, yy: number, w: number) => {
    doc.setFillColor(...slate50);
    doc.setDrawColor(...slate200);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, yy, w, 20, 2, 2, 'FD');
    sf('normal', 7, slate500);
    doc.text(label, x + 4, yy + 7);
    sf('bold', 10, slate800);
    doc.text(value, x + 4, yy + 15);
  };

  infoBox('RÉFÉRENCE', refNo,            col1x, y, colW);
  infoBox('STATUT',    statutLabel,       col2x, y, colW);
  y += 26;

  infoBox('DATE DE DÉBUT', fmtDateLong(item.date_debut), col1x, y, colW);
  infoBox('DATE DE FIN',   fmtDateLong(item.date_fin),   col2x, y, colW);
  y += 26;

  infoBox('DURÉE',          `${item.duree_jours} jour${item.duree_jours > 1 ? 's' : ''} ouvrés`, col1x, y, colW);
  infoBox('NB ÉQUIPEMENTS', `${item.nb_equipements} équipement${item.nb_equipements > 1 ? 's' : ''}`, col2x, y, colW);
  y += 32;

  // ── SECTION: Équipements ──────────────────────────────────────────────────
  const equipementsList = (item as any).location_equipements || [];
  if (equipementsList.length > 0) {
    sf('bold', 9, indigo);
    doc.text('ÉQUIPEMENTS', mg, y);
    doc.setDrawColor(...indigo);
    doc.setLineWidth(0.6);
    doc.line(mg, y + 2, mg + 38, y + 2);
    y += 10;

    equipementsList.forEach((ligne: any, idx: number) => {
      const eq = ligne.equipement;
      doc.setFillColor(...(idx % 2 === 0 ? slate50 : white));
      doc.setDrawColor(...slate200);
      doc.setLineWidth(0.2);
      doc.roundedRect(mg, y, cw, 14, 2, 2, 'FD');

      // index circle
      doc.setFillColor(...indigoLight);
      doc.circle(mg + 8, y + 7, 4, 'F');
      sf('bold', 7, indigo);
      doc.text(String(idx + 1), mg + 8, y + 9, { align: 'center' });

      sf('bold', 9, slate800);
      doc.text(eq.nom ?? eq.name ?? `Équipement ${idx + 1}`, mg + 16, y + 6);
      sf('normal', 7, slate500);
      const meta = [eq.marque, eq.categorie?.nom ?? eq.category].filter(Boolean).join('  •  ');
      if (meta) doc.text(meta, mg + 16, y + 11);

      if (eq.prix) {
        sf('bold', 9, indigo);
        doc.text(`${eq.prix} dt/j`, pageW - mg - 4, y + 9, { align: 'right' });
      }

      y += 18;
    });
    y += 4;
  }

  // ── SECTION: Récapitulatif financier ──────────────────────────────────────
  sf('bold', 9, indigo);
  doc.text('RÉCAPITULATIF FINANCIER', mg, y);
  doc.setDrawColor(...indigo);
  doc.setLineWidth(0.6);
  doc.line(mg, y + 2, mg + 62, y + 2);
  y += 12;

  const drawRow = (label: string, value: string, bold = false, valueColor: [number,number,number] = slate800) => {
    sf(bold ? 'bold' : 'normal', 9, slate500);
    doc.text(label, mg + 4, y);
    sf('bold', 9, valueColor);
    doc.text(value, pageW - mg - 4, y, { align: 'right' });
    doc.setDrawColor(...slate200);
    doc.setLineWidth(0.15);
    doc.line(mg, y + 2, pageW - mg, y + 2);
    y += 10;
  };

  const ttc      = parseFloat(String(item.montant_ttc));
  const montantHT = ttc / 1.02;
  const montantTVA = ttc - montantHT;
  drawRow('Montant HT',  fmt(montantHT));
  drawRow('TVA (2%)',   fmt(montantTVA));

  y += 2;
  doc.setFillColor(...indigo);
  doc.roundedRect(mg, y - 5, cw, 14, 3, 3, 'F');
  sf('bold', 11, white);
  doc.text('TOTAL TTC', mg + 5, y + 4);
  doc.setFontSize(13);
  doc.text(fmt(item.montant_ttc), pageW - mg - 5, y + 4, { align: 'right' });
  y += 20;

  doc.setFillColor(...amberLight);
  doc.setDrawColor(253, 230, 138);
  doc.setLineWidth(0.3);
  doc.roundedRect(mg, y - 4, cw, 12, 2, 2, 'FD');
  sf('normal', 8, amber);
  doc.text('Caution requise (30%)', mg + 4, y + 3);
  sf('bold', 9, amber);
  doc.text(fmt(item.montant_caution), pageW - mg - 4, y + 3, { align: 'right' });
  y += 18;

  const hasSigned = item.contrat_signe;
  const isPaid    = item.statut === 'PAYEE' || item.statut === 'ACTIVE';

  const statusPill = (label: string, ok: boolean, x: number, yy: number) => {
    const bg = ok ? emeraldLight : amberLight;
    const fg = ok ? emerald      : amber;
    doc.setFillColor(...bg);
    doc.setDrawColor(...(ok ? emerald : amber));
    doc.setLineWidth(0.3);
    doc.roundedRect(x, yy, 80, 11, 2, 2, 'FD');
    sf('bold', 8, fg);
    doc.text(label, x + 40, yy + 6.5, { align: 'center' });
  };

  if (y + 16 < pageH - 30) {
    statusPill(hasSigned ? '✓ Contrat signé'    : '⏳ Signature en attente', hasSigned, mg,          y);
    statusPill(isPaid    ? '✓ Paiement effectué' : '⏳ Paiement en attente',  isPaid,    mg + 84 + 2, y);
    y += 18;
  }

  const motif = (item as any).rejection_reason;
  if (motif && motif.trim()) {
    if (y + 24 < pageH - 28) {
      sf('bold', 9, indigo);
      doc.text('JUSTIFICATION', mg, y);
      doc.setDrawColor(...indigo);
      doc.line(mg, y + 2, mg + 40, y + 2);
      y += 10;

      doc.setFillColor(...slate50);
      doc.setDrawColor(...slate200);
      doc.setLineWidth(0.25);
      const lines = doc.splitTextToSize(motif.trim(), cw - 10);
      const boxH  = Math.min(lines.length, 4) * 5 + 8;
      doc.roundedRect(mg, y, cw, boxH, 2, 2, 'FD');
      sf('normal', 8, slate500);
      doc.text(lines.slice(0, 4), mg + 5, y + 7);
    }
  }

  // ── FOOTER ────────────────────────────────────────────────────────────────
  doc.setFillColor(...slate50);
  doc.rect(0, pageH - 18, pageW, 18, 'F');
  doc.setDrawColor(...slate200);
  doc.setLineWidth(0.3);
  doc.line(0, pageH - 18, pageW, pageH - 18);
  sf('normal', 7, slate500);
  doc.text(
    `${refNo}  •  Document généré le ${generated}  •  Usage interne uniquement`,
    pageW / 2, pageH - 8,
    { align: 'center' }
  );

  doc.save(`demande-${refNo}.pdf`);
};

// ── Stat card ────────────────────────────────────────────────────────────────

const Stat: React.FC<{ label: string; value: number; color: string }> = ({ label, value, color }) => (
  <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
    <p className={`text-3xl font-black ${color}`}>{value}</p>
    <p className="text-xs text-slate-400 mt-1 font-medium">{label}</p>
  </div>
);



// ─── Modal Alerte Retard ───────────────────────────────────────────────────────
const DelayAlertModal: React.FC<{ onClose: () => void; onGoToPenalties: () => void }> = ({ onClose, onGoToPenalties }) => (
  <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200 text-center">
      <div className="h-1.5 w-full bg-rose-500" />
      <div className="p-8 space-y-6">
        <div className="w-16 h-16 bg-rose-50 rounded-2xl flex items-center justify-center mx-auto text-rose-600">
          <AlertTriangle size={32} />
        </div>
        <div className="space-y-2">
          <h3 className="text-xl font-black text-slate-800">Attention : Retard</h3>
          <p className="text-sm text-slate-500 leading-relaxed">
            Vous avez un retard sur cette location. Veuillez d'abord régler votre pénalité de retard avant de pouvoir déclarer le retour.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <button 
            onClick={onGoToPenalties}
            className="w-full py-3.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl transition-all shadow-lg shadow-rose-100"
          >
            Régler ma pénalité
          </button>
          <button 
            onClick={onClose}
            className="w-full py-3.5 text-slate-500 font-bold hover:bg-slate-50 rounded-xl transition-all"
          >
            Plus tard
          </button>
        </div>
      </div>
    </div>
  </div>
);

// ── Main page ────────────────────────────────────────────────────────────────

const ClientRentalsPage: React.FC = () => {
  const navigate = useNavigate();
  const [items, setItems]         = React.useState<LocationExterneItem[]>([]);
  const [loading, setLoading]     = React.useState(true);
  const [error, setError]         = React.useState('');
  const [filter, setFilter]       = React.useState('');
  const [activeTab, setActiveTab] = React.useState<'demandes'|'locations'>('demandes');
  const [cancelling, setCancelling] = React.useState<number | null>(null);
  const [showDelayAlert, setShowDelayAlert] = React.useState(false);
  const [exporting, setExporting]   = React.useState<number | null>(null);

  // ── Helpers Tabs ──
  const isDemande = (s: string) => ['EN_ATTENTE_VALIDATION', 'VALIDEE', 'REFUSEE', 'ANNULEE'].includes(s);
  const isLocation = (s: string) => ['EN_ATTENTE_PAIEMENT', 'PAYEE', 'ACTIVE', 'TERMINEE'].includes(s);

  // Stats
  const demandesItems = items.filter(i => isDemande(i.statut));
  const locationsItems = items.filter(i => isLocation(i.statut) || i.statut === 'pending_return');
  
  const displayedItems = (activeTab === 'demandes' ? demandesItems : locationsItems)
    .filter(item => {
      if (!filter) return true;
      if (filter === 'PAYEE') {
        return ['PAYEE', 'ACTIVE', 'pending_return', 'TERMINEE'].includes(item.statut);
      }
      const vStatus = getVisualStatus(item);
      return vStatus === filter;
    });

  const actives   = locationsItems.filter(i => {
    const vStatus = getVisualStatus(i);
    return vStatus === 'ACTIVE' || vStatus === 'active';
  }).length;
  const enAttente = demandesItems.filter(i => i.statut === 'EN_ATTENTE_VALIDATION').length;
  const apayer    = locationsItems.filter(i => i.statut === 'EN_ATTENTE_PAIEMENT').length;

  // ── Modal Prolongation ──
  const [prolongModalId, setProlongModalId] = React.useState<number | null>(null);
  const [prolongLocDetail, setProlongLocDetail] = React.useState<LocationExterneDetail | null>(null);
  const [prolongLoadingId, setProlongLoadingId] = React.useState<number | null>(null);
  const [prolongNewEnd, setProlongNewEnd] = React.useState('');
  const [prolongMotif, setProlongMotif] = React.useState('');
  const [prolongSubmitting, setProlongSubmitting] = React.useState(false);
  const [prolongMsg, setProlongMsg] = React.useState('');
  const [prolongDone, setProlongDone] = React.useState(false);

  const load = React.useCallback(() => {
    setLoading(true);
    setError('');
    getMesDemandes()
      .then(r => setItems(r.data.results ?? []))
      .catch((e: any) => {
        const status = e?.response?.status;
        const detail = e?.response?.data?.detail || e?.response?.data?.error || e?.message || 'Erreur inconnue';
        if (status === 403)  setError(`⛔ Accès refusé (403) — Votre compte n'a pas le rôle "client". Contactez l'administrateur.`);
        else if (status === 401) setError(`🔐 Non authentifié (401) — Veuillez vous reconnecter.`);
        else if (!status)   setError(`🌐 Impossible de joindre le serveur — Vérifiez que le backend Django tourne sur http://localhost:8000`);
        else                setError(`Erreur ${status} : ${detail}`);
      })
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const handleCancel = async (id: number) => {
    if (!confirm('Annuler cette demande ?')) return;
    setCancelling(id);
    try {
      await annulerDemande(id);
      load();
    } catch {
      alert('Impossible d\'annuler cette demande.');
    } finally {
      setCancelling(null);
    }
  };


  const handleExportPDF = (item: LocationExterneItem) => {
    setExporting(item.id);
    try {
      exportDemandePDF(item);
    } finally {
      setTimeout(() => setExporting(null), 800);
    }
  };

  const handleOpenProlong = async (id: number) => {
    setProlongLoadingId(id);
    setProlongMsg('');
    setProlongDone(false);
    setProlongNewEnd('');
    setProlongMotif('');
    try {
      const { data } = await getDemande(id);
      setProlongLocDetail(data);
      setProlongModalId(id);
    } catch {
      alert("Erreur du chargement des détails pour la prolongation.");
    } finally {
      setProlongLoadingId(null);
    }
  };

  // ── Prolongation Logic ──
  const prolongExtStart = prolongLocDetail ? new Date(prolongLocDetail.date_fin) : new Date();
  if (prolongLocDetail) prolongExtStart.setDate(prolongExtStart.getDate() + 1);
  const prolongMinDate = prolongExtStart.toISOString().split('T')[0];

  const countWorkdays = (from: Date, to: Date): number => {
    let count = 0;
    const cur = new Date(from);
    while (cur <= to) {
      if (cur.getDay() !== 0 && cur.getDay() !== 6) count++;
      cur.setDate(cur.getDate() + 1);
    }
    return count;
  };

  const prolongEstimate = React.useMemo(() => {
    if (!prolongNewEnd || !prolongLocDetail) return null;
    const to = new Date(prolongNewEnd);
    if (to <= new Date(prolongLocDetail.date_fin)) return null;

    const prixJourTotal = prolongLocDetail.location_equipements.reduce(
      (acc, le) => acc + parseFloat(le.prix_unitaire_jour) * le.quantite,
      0
    );
    const days = countWorkdays(prolongExtStart, to);
    if (days <= 0) return null;
    const base = prixJourTotal * days;
    const tva = base * (parseFloat(prolongLocDetail.taux_tva) / 100);
    const ttc = base + tva;
    return { days, base, tva, ttc };
  }, [prolongNewEnd, prolongLocDetail, prolongExtStart]);

  const handleSubmitProlong = async () => {
    if (!prolongEstimate || !prolongLocDetail) return;
    setProlongSubmitting(true);
    setProlongMsg('');
    try {
      await prolongerLocation(prolongLocDetail.id, prolongNewEnd, prolongMotif);
      setProlongDone(true);
      setProlongMsg(`Votre demande a été soumise pour le ${new Date(prolongNewEnd).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}. Elle est en attente de validation par le responsable IT.`);
      load();
    } catch (e: any) {
      setProlongMsg(e?.response?.data?.error ?? 'Erreur lors de la demande de prolongation.');
    } finally {
      setProlongSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex items-start justify-between">
        <div> 
          <h1 className="text-2xl font-black text-slate-900">Mes locations</h1>
          <p className="text-sm text-slate-400 mt-0.5">Gérez vos demandes de location d'équipements</p>
        </div>
        <button
          onClick={() => navigate('/client/rentals/new')}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl shadow-sm transition-colors"
        >
          <Plus size={16} /> Nouvelle demande
        </button>
      </div>

      {/* Custom Tabs */}
      <div className="flex border-b border-slate-200 gap-6 px-2">
        <button
          onClick={() => { setActiveTab('demandes'); setFilter(''); }}
          className={`pb-3 text-sm font-bold flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === 'demandes' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
          }`}
        >
          <FileText size={16} /> Demandes de location ({demandesItems.length})
        </button>
        <button
          onClick={() => { setActiveTab('locations'); setFilter(''); }}
          className={`pb-3 text-sm font-bold flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === 'locations' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
          }`}
        >
          <Package size={16} /> Mes locations ({locationsItems.length})
        </button>
      </div>

      {/* Stats */}
      {activeTab === 'demandes' ? (
        <div className="grid grid-cols-2 gap-4">
          <Stat label="Total demandes" value={demandesItems.length} color="text-slate-800" />
          <Stat label="En attente validation" value={enAttente}    color="text-amber-600" />
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          <Stat label="Total locations" value={locationsItems.length} color="text-slate-800" />
          <Stat label="Locations actives / prêtes" value={actives} color="text-emerald-600" />
          <Stat label="À payer" value={apayer} color="text-rose-600" />
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
        <div className="flex flex-wrap gap-2">
          {['', ...(activeTab === 'demandes' ? ['EN_ATTENTE_VALIDATION', 'VALIDEE', 'REFUSEE', 'ANNULEE'] : ['EN_ATTENTE_PAIEMENT', 'PAYEE', 'ACTIVE', 'pending_return', 'TERMINEE'])].map(s => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                filter === s
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {s === '' ? 'Toutes' : STATUT_CONFIG[s]?.label ?? s}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center gap-3 text-slate-400">
            <Loader2 size={32} className="animate-spin text-indigo-400" />
            <span className="text-sm">Chargement de vos demandes…</span>
          </div>
        ) : error ? (
          <div className="py-16 text-center">
            <AlertCircle size={36} className="text-rose-400 mx-auto mb-2" />
            <p className="text-sm text-rose-500">{error}</p>
            <button onClick={load} className="mt-3 text-xs text-indigo-500 hover:underline">
              Réessayer
            </button>
          </div>
        ) : displayedItems.length === 0 ? (
          <div className="py-20 text-center">
            <Package size={40} className="text-slate-200 mx-auto mb-4" />
            <p className="text-sm font-semibold text-slate-500">Aucune {activeTab === 'demandes' ? 'demande' : 'location'} trouvée</p>
            {activeTab === 'demandes' && (
              <>
                <p className="text-xs text-slate-400 mt-1">Commencez par créer une nouvelle demande de location</p>
              </>
            )}
            {activeTab === 'demandes' && (
              <button
                onClick={() => navigate('/client/rentals/new')}
                className="mt-5 inline-flex items-center gap-2 bg-indigo-600 text-white text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-indigo-700 transition-colors"
              >
                <Plus size={15} /> Créer ma première demande
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {displayedItems.map(item => {
              const cfg      = STATUT_CONFIG[item.statut] ?? { label: item.statut, color: 'bg-slate-100 text-slate-600', icon: null };
              
              // ── Extraire Location / Paiement statuses ──
              let payStatusLabel = "Non applicable";
              let payStatusColor = "bg-slate-100 text-slate-500 border border-slate-200";
              let locStatusLabel = cfg.label;
              let locStatusColor = cfg.color;
              
              const today = new Date();
              today.setHours(0,0,0,0);
              const startDate = new Date(item.date_debut);
              startDate.setHours(0,0,0,0);

              if (item.statut === 'EN_ATTENTE_PAIEMENT') {
                locStatusLabel = "Validée (en attente paiement)";
                locStatusColor = "bg-amber-50 text-amber-700 border border-amber-200";
                payStatusLabel = "À payer";
                payStatusColor = "bg-rose-50 text-rose-700 border border-rose-200";
              } else if (item.statut === 'PAYEE') {
                if (today >= startDate) {
                   locStatusLabel = "Active";
                   locStatusColor = "bg-sky-50 text-sky-700 border border-sky-200";
                } else {
                   locStatusLabel = "Prête (début le " + fmtDate(item.date_debut) + ")";
                   locStatusColor = "bg-emerald-50 text-emerald-700 border border-emerald-200";
                }
                payStatusLabel = "Payée";
                payStatusColor = "bg-emerald-50 text-emerald-700 border border-emerald-200";
              } else if (item.statut === 'ACTIVE') {
                locStatusLabel = "Active";
                locStatusColor = "bg-sky-50 text-sky-700 border border-sky-200";
                payStatusLabel = "Payée";
                payStatusColor = "bg-emerald-50 text-emerald-700 border border-emerald-200";
              } else if (item.statut === 'TERMINEE') {
                locStatusLabel = "Terminée";
                locStatusColor = "bg-slate-50 text-slate-700 border border-slate-200";
                payStatusLabel = "Payée";
                payStatusColor = "bg-emerald-50 text-emerald-700 border border-emerald-200";
              }

              const delayDays = (item.statut === 'ACTIVE' || item.statut === 'PAYEE') ? getDelayDays(item.date_fin) : 0;

              const canCancel = ['EN_ATTENTE_VALIDATION', 'VALIDEE', 'EN_ATTENTE_PAIEMENT'].includes(item.statut);
              const needsPay  = item.statut === 'EN_ATTENTE_PAIEMENT';
              const needsSign = item.statut === 'VALIDEE' && !item.contrat_signe;
              const canProlong = ['ACTIVE', 'PAYEE', 'active', 'payee'].includes(item.statut);

              return (
                <div
                  key={item.id}
                  className={`flex items-center gap-4 px-5 py-4 transition-colors group ${delayDays > 0 ? 'bg-rose-50/30' : 'hover:bg-indigo-50/30'}`}
                >
                  {/* ── Equipment Photo ── */}
                  <EquipmentPhoto
                    photoUrl={item.photo_url}
                    alt={item.noms_equipements || `Équipement #${item.id}`}
                    hasDelay={delayDays > 0}
                    size="md"
                  />

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-bold text-slate-900">{item.noms_equipements || `Demande #${item.id}`}</p>
                      
                      {activeTab === 'demandes' ? (
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${cfg.color}`}>
                          {cfg.icon} {cfg.label}
                        </span>
                      ) : (
                        <div className="flex gap-2 items-center">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${locStatusColor}`}>
                            <Package size={11}/> Loc: {locStatusLabel}
                          </span>
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${payStatusColor}`}>
                            <CreditCard size={11}/> Paie: {payStatusLabel}
                          </span>
                          {delayDays > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-bold animate-pulse">
                              <AlertCircle size={11} /> RETARD: {delayDays} JOURS
                            </span>
                          )}
                        </div>
                      )}

                      {needsSign && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[11px] font-semibold border border-purple-200">
                          <FileText size={11} /> Signature requise
                        </span>
                      )}
                      {needsPay && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-semibold border border-amber-200">
                          <CreditCard size={11} /> Paiement requis
                        </span>
                      )}
                    </div>
                    {item.statut === 'REFUSEE' && item.rejection_reason && (
                      <p className="text-xs text-rose-600 mt-1">
                        <strong>Motif de refus :</strong> {item.rejection_reason}
                      </p>
                    )}
                    <p className="text-xs text-slate-400 mt-0.5">
                      {fmtDate(item.date_debut)} → {fmtDate(item.date_fin)} · {item.duree_jours}j · {item.nb_equipements} équip.
                    </p>

                    {/* ── Lifecycle Progress (Only for Active/Paid) ── */}
                    {['ACTIVE', 'PAYEE'].includes(item.statut) && (
                      <div className="mt-4 max-w-xs space-y-2">
                        <div className="flex items-center justify-between text-[10px] font-black text-slate-400 uppercase tracking-widest">
                          <span className="flex items-center gap-1.5">
                            <Clock size={12} className="text-slate-300" />
                            {(() => {
                              const end = new Date(item.date_fin);
                              const now = new Date();
                              end.setHours(0,0,0,0);
                              now.setHours(0,0,0,0);
                              const diff = end.getTime() - now.getTime();
                              const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
                              return days > 0 ? `${days} Jours restants` : 'Terminé aujourd\'hui';
                            })()}
                          </span>
                          <span className="text-slate-300">Retour prévu {fmtDate(item.date_fin)}</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          {(() => {
                            const start = new Date(item.date_debut);
                            const end = new Date(item.date_fin);
                            const now = new Date();
                            start.setHours(0,0,0,0);
                            end.setHours(0,0,0,0);
                            now.setHours(0,0,0,0);
                            
                            const total = end.getTime() - start.getTime();
                            const elapsed = now.getTime() - start.getTime();
                            const pct = total > 0 ? Math.min(100, Math.max(0, (elapsed / total) * 100)) : 100;
                            
                            return (
                              <div 
                                className="h-full bg-emerald-500 rounded-full transition-all duration-1000 shadow-[0_0_8px_rgba(16,185,129,0.3)]"
                                style={{ width: `${pct}%` }}
                              />
                            );
                          })()}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Amount */}
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-black text-slate-900">{fmt(item.montant_ttc)}</p>
                    <p className="text-[10px] text-slate-400">Caution : {fmt(item.montant_caution)}</p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 flex-shrink-0">

                    {/* 👁 Voir */}
                    <button
                      onClick={() => navigate(`/client/rentals/${item.id}`)}
                      className="p-2 rounded-lg text-indigo-500 hover:bg-indigo-100 transition-colors"
                      title="Voir le détail"
                    >
                      <Eye size={16} />
                    </button>

                    {/* 🧾 Reçu de paiement */}
                    {['PAYEE', 'ACTIVE', 'TERMINEE', 'pending_return'].includes(item.statut) && (
                      <button
                        onClick={() => navigate(`/client/rentals/${item.id}/facture`)}
                        className="p-2 rounded-lg text-emerald-500 hover:bg-emerald-100 transition-colors"
                        title="Voir le reçu de paiement"
                      >
                        <FileText size={16} />
                      </button>
                    )}

                    {/* 📄 Export PDF */}
                    <button
                      onClick={() => handleExportPDF(item)}
                      disabled={exporting === item.id}
                      className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-indigo-600 transition-colors disabled:opacity-50"
                      title="Exporter en PDF"
                    >
                      {exporting === item.id ? <Loader2 size={16} className="animate-spin text-indigo-500" /> : <Download size={16} />}
                    </button>

                    {/* 📅 Prolonger */}
                    {canProlong && (
                      <button
                        onClick={() => handleOpenProlong(item.id)}
                        disabled={prolongLoadingId === item.id}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-violet-600 hover:bg-violet-700 disabled:bg-violet-400 text-white text-xs font-bold rounded-lg transition-colors shadow-sm"
                        title="Prolonger la location"
                      >
                        {prolongLoadingId === item.id ? <Loader2 size={13} className="animate-spin" /> : <CalendarPlus size={13} />}
                        Prolonger
                      </button>
                    )}

                    {/* ✍️ Signer */}
                    {needsSign && (
                      <button
                        onClick={() => navigate(`/client/contrat/${item.id}/signer`)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-lg transition-colors shadow-sm animate-pulse"
                        title="Signer le contrat"
                      >
                        <FileSignature size={13} />
                        Signer
                      </button>
                    )}


                    {/* 💳 Payer */}
                    {needsPay && (
                      <button
                        onClick={() => navigate(`/client/rentals/${item.id}/payer`)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg transition-colors shadow-sm animate-pulse"
                        title="Procéder au paiement"
                      >
                        <CreditCard size={13} />
                        Payer
                      </button>
                    )}

                    {/* ❌ Annuler */}
                    {canCancel && (
                      <button
                        onClick={() => handleCancel(item.id)}
                        disabled={cancelling === item.id}
                        className="p-2 rounded-lg text-rose-400 hover:bg-rose-50 hover:text-rose-600 transition-colors disabled:opacity-50"
                        title="Annuler la demande"
                      >
                        {cancelling === item.id ? <Loader2 size={16} className="animate-spin" /> : <XCircle size={16} />}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 📅 Modal Prolongation */}
      {prolongModalId && prolongLocDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                  <CalendarPlus size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-800">Prolonger ma location</h3>
                  <p className="text-[11px] text-slate-400">Extension de durée pour la location #{prolongLocDetail.id}</p>
                </div>
              </div>
              <button onClick={() => setProlongModalId(null)} className="p-2 hover:bg-slate-100 rounded-xl transition-colors text-slate-400">
                <XCircle size={20} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              {/* Summary */}
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Date de fin actuelle</p>
                  <p className="text-sm font-black text-slate-700">{fmtDateLong(prolongLocDetail.date_fin)}</p>
                </div>
                <ArrowRight size={20} className="text-slate-300" />
                <div className="text-right">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Équipements</p>
                  <p className="text-sm font-black text-slate-700">{prolongLocDetail.nb_equipements} unités</p>
                </div>
              </div>

              {!prolongDone ? (
                <>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Nouvelle date de fin souhaitée</label>
                      <input 
                        type="date" 
                        min={prolongMinDate}
                        value={prolongNewEnd}
                        onChange={(e) => setProlongNewEnd(e.target.value)}
                        className="w-full px-4 py-3 bg-white border-2 border-slate-100 rounded-2xl focus:border-indigo-500 focus:outline-none transition-colors text-sm font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Motif de la prolongation (optionnel)</label>
                      <textarea 
                        rows={3}
                        value={prolongMotif}
                        onChange={(e) => setProlongMotif(e.target.value)}
                        placeholder="Ex: Projet prolongé, besoin supplémentaire..."
                        className="w-full px-4 py-3 bg-white border-2 border-slate-100 rounded-2xl focus:border-indigo-500 focus:outline-none transition-colors text-sm font-medium resize-none"
                      />
                    </div>
                  </div>

                  {/* Estimate */}
                  {prolongEstimate && (
                    <div className="bg-indigo-600 rounded-2xl p-5 text-white shadow-lg shadow-indigo-100 space-y-3 animate-in slide-in-from-bottom-2">
                      <div className="flex justify-between items-center border-b border-indigo-400/30 pb-2">
                        <span className="text-xs font-medium text-indigo-100">Nouvelle durée :</span>
                        <span className="text-sm font-black">+{prolongEstimate.days} jours ouvrés</span>
                      </div>
                      <div className="flex justify-between items-center text-[11px] text-indigo-100">
                        <span>Estimation HT :</span>
                        <span>{fmt(prolongEstimate.base)}</span>
                      </div>
                      <div className="flex justify-between items-center text-[11px] text-indigo-100">
                        <span>TVA ({prolongLocDetail.taux_tva}%) :</span>
                        <span>{fmt(prolongEstimate.tva)}</span>
                      </div>
                      <div className="flex justify-between items-center pt-1">
                        <span className="text-sm font-bold">TOTAL À RÉGLER :</span>
                        <span className="text-lg font-black">{fmt(prolongEstimate.ttc)}</span>
                      </div>
                      <p className="text-[10px] text-indigo-200 leading-tight italic">
                        * Ce montant sera ajouté à votre facture finale. La prolongation doit être validée par l'administrateur.
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <div className="py-8 text-center space-y-4">
                  <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center mx-auto text-emerald-500">
                    <CheckCircle size={32} />
                  </div>
                  <div className="space-y-1">
                    <p className="text-lg font-black text-slate-800">Demande envoyée !</p>
                    <p className="text-sm text-slate-500 leading-relaxed px-6">{prolongMsg}</p>
                  </div>
                </div>
              )}

              {prolongMsg && !prolongDone && (
                <div className="p-4 bg-rose-50 text-rose-600 text-xs font-medium rounded-xl border border-rose-100 flex items-center gap-2">
                  <AlertCircle size={14} /> {prolongMsg}
                </div>
              )}
            </div>

            <div className="p-6 bg-slate-50 border-t border-slate-100 flex gap-3">
              <button 
                onClick={() => setProlongModalId(null)}
                className="flex-1 px-4 py-3.5 bg-white border border-slate-200 text-slate-600 font-bold text-sm rounded-2xl hover:bg-slate-100 transition-all"
              >
                {prolongDone ? "Fermer" : "Annuler"}
              </button>
              {!prolongDone && (
                <button 
                  onClick={handleSubmitProlong}
                  disabled={!prolongEstimate || prolongSubmitting}
                  className="flex-[2] px-4 py-3.5 bg-indigo-600 text-white font-bold text-sm rounded-2xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-100 flex items-center justify-center gap-2 transition-all"
                >
                  {prolongSubmitting ? <Loader2 size={18} className="animate-spin" /> : "Confirmer la demande"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}



      {showDelayAlert && (
        <DelayAlertModal 
          onClose={() => setShowDelayAlert(false)} 
          onGoToPenalties={() => {
            setShowDelayAlert(false);
            navigate('/client/penalties');
          }} 
        />
      )}
    </div>
  );
};

export default ClientRentalsPage;