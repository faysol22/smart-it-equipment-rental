// src/pages/client/SignerContrat.tsx
// US 4.4 — Contrat électronique : signature manuscrite (canvas) eIDAS
// Flow : demande VALIDEE → lire contrat → dessiner signature → confirmer

import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  FileText, CheckCircle, XCircle, Loader2, AlertCircle,
  Shield, PenLine, ArrowLeft, Eye, Trash2, RotateCcw,
} from 'lucide-react';
import {
  getDemande, genererContrat, signerContrat, LocationExterneDetail,
} from '@/services/locationExterneApi';

// ── Helpers ────────────────────────────────────────────────────────────────────

const fmtDate  = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
const fmtMoney = (n: string | number) => `${parseFloat(String(n)).toFixed(2)} DT`;

// ── Step indicator ─────────────────────────────────────────────────────────────

const steps = [
  { id: 1, label: 'Vérification', icon: Eye },
  { id: 2, label: 'Lecture',      icon: FileText },
  { id: 3, label: 'Signature',    icon: PenLine },
  { id: 4, label: 'Confirmation', icon: CheckCircle },
];

const StepBar: React.FC<{ current: number }> = ({ current }) => (
  <div className="flex items-center gap-0">
    {steps.map((s, i) => {
      const done   = current > s.id;
      const active = current === s.id;
      const Icon   = s.icon;
      return (
        <React.Fragment key={s.id}>
          <div className="flex flex-col items-center gap-1">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all ${
              done   ? 'bg-emerald-500 border-emerald-500 text-white' :
              active ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-200' :
                       'bg-white border-slate-200 text-slate-400'
            }`}>
              {done ? <CheckCircle size={18} /> : <Icon size={16} />}
            </div>
            <span className={`text-[10px] font-semibold ${active ? 'text-indigo-600' : done ? 'text-emerald-600' : 'text-slate-400'}`}>
              {s.label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div className={`flex-1 h-0.5 mx-1 mb-4 ${done ? 'bg-emerald-400' : 'bg-slate-200'}`} />
          )}
        </React.Fragment>
      );
    })}
  </div>
);

// ── Contract preview ───────────────────────────────────────────────────────────

const ContractPreview: React.FC<{ location: LocationExterneDetail }> = ({ location }) => (
  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
    {/* Header */}
    <div className="bg-gradient-to-r from-indigo-600 to-cyan-600 px-8 py-6 text-white">
      <div className="flex items-center gap-3 mb-4">
        <Shield size={28} />
        <div>
          <h2 className="text-xl font-black">CONTRAT DE LOCATION D'ÉQUIPEMENT</h2>
          <p className="text-indigo-200 text-sm">IT Park Rental Services — Document contractuel</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <p className="text-indigo-200">Référence</p>
          <p className="font-bold text-lg">LOC-{String(location.id).padStart(6, '0')}</p>
        </div>
        <div>
          <p className="text-indigo-200">Client</p>
          <p className="font-bold">{location.client_nom}</p>
        </div>
      </div>
    </div>

    {/* Body */}
    <div className="p-8 space-y-6 text-sm text-slate-700">

      <section>
        <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2">
          Article 1 — Objet du contrat
        </h3>
        <p className="leading-relaxed">
          Le présent contrat a pour objet la location d'équipements informatiques pour la période
          du <strong>{fmtDate(location.date_debut)}</strong> au <strong>{fmtDate(location.date_fin)}</strong>,
          soit une durée de <strong>{location.duree_jours} jour(s)</strong>.
        </p>
      </section>

      <section>
        <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2">
          Article 2 — Équipements loués
        </h3>
        <div className="bg-slate-50 rounded-xl overflow-hidden border border-slate-100">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-100 text-slate-500 text-xs uppercase">
                <th className="px-4 py-2 text-left">Équipement</th>
                <th className="px-4 py-2 text-center">Qté</th>
                <th className="px-4 py-2 text-right">Prix/jour</th>
                <th className="px-4 py-2 text-right">Sous-total</th>
              </tr>
            </thead>
            <tbody>
              {location.location_equipements?.map((le, i) => (
                <tr key={i} className="border-t border-slate-100">
                  <td className="px-4 py-2 font-semibold">{le.equipement.nom}</td>
                  <td className="px-4 py-2 text-center">{le.quantite}</td>
                  <td className="px-4 py-2 text-right text-slate-500">{fmtMoney(le.prix_unitaire_jour)}</td>
                  <td className="px-4 py-2 text-right font-bold">{fmtMoney(le.sous_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2">
          Article 3 — Conditions financières
        </h3>
        <div className="grid grid-cols-2 gap-3">
          {[
            ['Montant HT', fmtMoney(location.montant_ht)],
            ['TVA (' + location.taux_tva + '%)', fmtMoney(location.montant_tva)],
            ['Frais de livraison', fmtMoney(location.frais_livraison)],
            ['Remise appliquée', location.remise_appliquee + ' %'],
          ].map(([label, val]) => (
            <div key={label} className="flex justify-between bg-slate-50 rounded-xl px-4 py-2">
              <span className="text-slate-500">{label}</span>
              <span className="font-semibold">{val}</span>
            </div>
          ))}
          <div className="col-span-2 flex justify-between bg-indigo-50 rounded-xl px-4 py-3 border border-indigo-100">
            <span className="font-bold text-indigo-700">Total TTC</span>
            <span className="font-black text-indigo-700 text-lg">{fmtMoney(location.montant_ttc)}</span>
          </div>
          <div className="col-span-2 flex justify-between bg-amber-50 rounded-xl px-4 py-2 border border-amber-100">
            <span className="text-amber-700">Caution (remboursable)</span>
            <span className="font-bold text-amber-700">{fmtMoney(location.montant_caution)}</span>
          </div>
        </div>
      </section>

      <section>
        <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2">
          Article 4 — Obligations du locataire
        </h3>
        <ul className="space-y-1.5 text-slate-600">
          {[
            "Utiliser les équipements conformément à leur destination normale.",
            "Restituer les équipements en bon état à la date de fin de contrat.",
            "Signaler immédiatement tout incident, panne ou dommage constaté.",
            "Ne pas sous-louer, céder ou transférer les équipements à un tiers.",
            "Assumer les pénalités en cas de retard de restitution (5 % / jour, plafonné à 200 %).",
          ].map((item, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="w-4 h-4 rounded-full bg-indigo-100 text-indigo-600 text-[10px] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">{i + 1}</span>
              {item}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2">
          Article 5 — Résiliation et pénalités
        </h3>
        <p className="leading-relaxed text-slate-600">
          Le présent contrat peut être résilié de plein droit en cas de non-paiement,
          de non-respect des obligations contractuelles ou de dommages intentionnels.
          La société IT Park se réserve le droit de retenir la caution en cas de litige.
        </p>
      </section>

      <div className="border-t border-slate-200 pt-4 mt-4 flex justify-between text-xs text-slate-400">
        <div>
          <p className="font-semibold text-slate-600">Prestataire : IT Park Rental Services</p>
          <p>Signature électronique conforme</p>
        </div>
        <div className="text-right">
          <p className="font-semibold text-slate-600">Locataire : {location.client_nom}</p>
          <p>Votre signature sera apposée ci-dessous</p>
        </div>
      </div>
    </div>
  </div>
);

// ── Signature Pad ──────────────────────────────────────────────────────────────

interface SignaturePadProps {
  onSigned: (dataUrl: string) => void;
  onBack: () => void;
  signing: boolean;
}

const SignaturePad: React.FC<SignaturePadProps> = ({ onSigned, onBack, signing }) => {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [hasSig, setHasSig]     = React.useState(false);
  const [drawing, setDrawing]   = React.useState(false);
  const lastPos = React.useRef<{ x: number; y: number } | null>(null);

  // Resize canvas to match display size (retina-safe)
  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr  = window.devicePixelRatio || 1;
      canvas.width  = rect.width  * dpr;
      canvas.height = rect.height * dpr;
      const ctx = canvas.getContext('2d')!;
      ctx.scale(dpr, dpr);
      ctx.strokeStyle = '#1a2744';
      ctx.lineWidth   = 2.2;
      ctx.lineCap     = 'round';
      ctx.lineJoin    = 'round';
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  const getCtx = () => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const ctx = canvas.getContext('2d')!;
    ctx.strokeStyle = '#1a2744';
    ctx.lineWidth   = 2.2;
    ctx.lineCap     = 'round';
    ctx.lineJoin    = 'round';
    return ctx;
  };

  const getPos = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current!;
    const rect   = canvas.getBoundingClientRect();
    if ('touches' in e) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      };
    }
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const startDraw = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    setDrawing(true);
    lastPos.current = getPos(e);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    if (!drawing) return;
    const ctx = getCtx();
    if (!ctx || !lastPos.current) return;
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(lastPos.current.x, lastPos.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    lastPos.current = pos;
    if (!hasSig) setHasSig(true);
  };

  const stopDraw = () => {
    setDrawing(false);
    lastPos.current = null;
  };

  const clearSig = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSig(false);
  };

  const confirmSig = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Export with white background for clean PNG
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width  = canvas.width;
    exportCanvas.height = canvas.height;
    const ectx = exportCanvas.getContext('2d')!;
    ectx.fillStyle = '#ffffff';
    ectx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
    ectx.drawImage(canvas, 0, 0);
    onSigned(exportCanvas.toDataURL('image/png'));
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
          <PenLine size={20} className="text-emerald-500" />
        </div>
        <div>
          <h2 className="font-bold text-slate-800">Signature électronique</h2>
          <p className="text-xs text-slate-400">Dessinez votre signature dans la zone ci-dessous</p>
        </div>
      </div>

      {/* Canvas area */}
      <div className="space-y-2">
        <div className="flex items-center justify-between mb-1">
          <span className="text-sm font-semibold text-slate-700">Votre signature *</span>
          {hasSig && (
            <button
              onClick={clearSig}
              className="flex items-center gap-1 text-xs text-rose-500 hover:text-rose-600 transition-colors"
            >
              <RotateCcw size={12} /> Recommencer
            </button>
          )}
        </div>

        <div className={`relative rounded-xl overflow-hidden border-2 transition-colors ${
          hasSig ? 'border-emerald-300 bg-white' : 'border-dashed border-slate-300 bg-slate-50'
        }`}>
          <canvas
            ref={canvasRef}
            style={{ width: '100%', height: '180px', display: 'block', cursor: 'crosshair', touchAction: 'none' }}
            onMouseDown={startDraw}
            onMouseMove={draw}
            onMouseUp={stopDraw}
            onMouseLeave={stopDraw}
            onTouchStart={startDraw}
            onTouchMove={draw}
            onTouchEnd={stopDraw}
          />
          {/* Placeholder hint when empty */}
          {!hasSig && (
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none">
              <PenLine size={28} className="text-slate-300 mb-2" />
              <p className="text-xs text-slate-400 font-medium">Signez ici avec votre souris ou votre doigt</p>
            </div>
          )}
          {/* Baseline */}
          <div className="absolute bottom-9 left-6 right-6 border-b border-dashed border-slate-200 pointer-events-none" />
        </div>

        <p className="text-xs text-slate-400">
          {hasSig
            ? '✓ Signature capturée — vous pouvez confirmer ou recommencer'
            : 'Tracez votre signature habituelle dans la zone blanche'}
        </p>
      </div>

      {/* Clear full button */}
      {hasSig && (
        <button
          onClick={clearSig}
          className="w-full flex items-center justify-center gap-2 border border-rose-200 text-rose-500 rounded-xl py-2 text-sm hover:bg-rose-50 transition-colors"
        >
          <Trash2 size={14} /> Effacer la signature
        </button>
      )}

      {/* Legal notice */}
      <div className="bg-slate-50 rounded-xl p-4 text-xs text-slate-500 space-y-1">
        <p className="font-semibold text-slate-700">⚖️ Valeur juridique</p>
        <p>
          En soumettant cette signature, vous apposez votre signature électronique conformément
          à la réglementation en vigueur. Cette signature a la même valeur juridique qu'une
          signature manuscrite.
        </p>
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <button
          onClick={onBack}
          className="flex-1 border border-slate-200 text-slate-600 font-semibold py-2.5 rounded-xl hover:bg-slate-50 text-sm transition-colors"
        >
          ← Retour
        </button>
        <button
          onClick={confirmSig}
          disabled={!hasSig || signing}
          className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl flex items-center justify-center gap-2 text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {signing
            ? <Loader2 size={15} className="animate-spin" />
            : <CheckCircle size={15} />}
          Confirmer la signature
        </button>
      </div>
    </div>
  );
};

// ── Main page ──────────────────────────────────────────────────────────────────

const SignerContrat: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const locationId = Number(id);

  const [location, setLocation] = React.useState<LocationExterneDetail | null>(null);
  const [loading, setLoading]   = React.useState(true);
  const [error, setError]       = React.useState('');
  const [step, setStep]         = React.useState(1);
  const [agreed, setAgreed]     = React.useState(false);
  const [signing, setSigning]   = React.useState(false);
  const [sigDataUrl, setSigDataUrl] = React.useState('');

  // Toast
  const [toast, setToast] = React.useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  React.useEffect(() => {
    if (!locationId) return;
    getDemande(locationId)
      .then(r => {
        const loc = r.data;
        setLocation(loc);
        if (loc.contrat_signe) {
          setStep(4);
        } else if (loc.statut === 'VALIDEE') {
          setStep(1);
        } else {
          setError(`Cette location est au statut "${loc.statut}" et ne peut pas encore être signée.`);
        }
      })
      .catch((e: any) => {
        if (e?.response?.status === 404) setError('Location introuvable ou non autorisée.');
        else setError(e?.response?.data?.error || 'Erreur lors du chargement.');
      })
      .finally(() => setLoading(false));
  }, [locationId]);

  const handleSigner = async (dataUrl: string) => {
    setSigning(true);
    try {
      // Generate the contract first (creates the record server-side)
      const generateResponse = await genererContrat(locationId);
      
      // Then sign with the token provided by the backend and the actual signature data
      await signerContrat(locationId, generateResponse.data.signature_token, dataUrl);
      
      setSigDataUrl(dataUrl);
      setStep(4);
      setLocation(prev =>
        prev ? { ...prev, contrat_signe: true, date_signature: new Date().toISOString() } : prev
      );
      showToast('✅ Contrat signé avec succès !', 'success');
    } catch (e: any) {
      showToast(e?.response?.data?.error || 'Erreur lors de la signature. Veuillez réessayer.', 'error');
    } finally {
      setSigning(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <Loader2 size={32} className="animate-spin text-indigo-400" />
    </div>
  );

  if (error) return (
    <div className="max-w-lg mx-auto mt-20 text-center space-y-4">
      <AlertCircle size={48} className="text-rose-400 mx-auto" />
      <p className="text-slate-700 font-semibold">{error}</p>
      <button onClick={() => navigate('/client/rentals')} className="text-sm text-indigo-500 hover:underline">
        ← Retour à mes locations
      </button>
    </div>
  );

  return (
    <div className="max-w-3xl mx-auto space-y-6 px-4 py-6">

      {/* Toast */}
      {toast && (
        <div className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-5 py-3 rounded-2xl shadow-xl text-sm font-semibold ${
          toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
        }`}>
          {toast.type === 'success' ? <CheckCircle size={16} /> : <XCircle size={16} />}
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate('/client/rentals')}
          className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 transition-colors"
        >
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1 className="text-2xl font-black text-slate-900">Contrat électronique</h1>
          <p className="text-sm text-slate-400">Location #{locationId} · Signature Électronique</p>
        </div>
      </div>

      {/* Step indicator */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
        <StepBar current={step} />
      </div>

      {/* ── Step 1 — Verification ─────────────────────────────────────────── */}
      {step === 1 && location && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center">
              <Shield size={20} className="text-indigo-500" />
            </div>
            <div>
              <h2 className="font-bold text-slate-800">Vérification de votre demande</h2>
              <p className="text-xs text-slate-400">Votre location a été validée par l'administration</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[
              ['Statut',      '✅ Validée'],
              ['Période',     `${fmtDate(location.date_debut)} → ${fmtDate(location.date_fin)}`],
              ['Durée',       `${location.duree_jours} jour(s)`],
              ['Montant TTC', fmtMoney(location.montant_ttc)],
            ].map(([k, v]) => (
              <div key={k} className="bg-slate-50 rounded-xl px-4 py-3">
                <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wide">{k}</p>
                <p className="text-sm font-bold text-slate-800 mt-0.5">{v}</p>
              </div>
            ))}
          </div>

          <button
            onClick={() => setStep(2)}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            <FileText size={16} /> Lire le contrat
          </button>
        </div>
      )}

      {/* ── Step 2 — Read contract ────────────────────────────────────────── */}
      {step === 2 && location && (
        <div className="space-y-4">
          <ContractPreview location={location} />

          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={agreed}
                onChange={e => setAgreed(e.target.checked)}
                className="mt-1 w-4 h-4 accent-indigo-600 rounded flex-shrink-0"
              />
              <span className="text-sm text-slate-600">
                J'ai lu et j'accepte les termes du présent contrat de location (Articles 1 à 5).
                Je comprends que ma signature électronique aura valeur juridique conformément à la réglementation en vigueur.
              </span>
            </label>

            <div className="flex gap-3">
              <button
                onClick={() => setStep(1)}
                className="flex-1 border border-slate-200 text-slate-600 font-semibold py-2.5 rounded-xl hover:bg-slate-50 text-sm transition-colors"
              >
                ← Retour
              </button>
              <button
                onClick={() => setStep(3)}
                disabled={!agreed}
                className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 rounded-xl flex items-center justify-center gap-2 text-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <PenLine size={15} /> Signer le contrat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Step 3 — Signature Pad ────────────────────────────────────────── */}
      {step === 3 && (
        <SignaturePad
          onSigned={handleSigner}
          onBack={() => setStep(2)}
          signing={signing}
        />
      )}

      {/* ── Step 4 — Success ──────────────────────────────────────────────── */}
      {step === 4 && (
        <div className="bg-white rounded-2xl border border-emerald-100 shadow-sm p-8 text-center space-y-4">
          <div className="w-20 h-20 rounded-full bg-emerald-50 flex items-center justify-center mx-auto">
            <CheckCircle size={40} className="text-emerald-500" />
          </div>
          <h2 className="text-xl font-black text-slate-900">Contrat signé avec succès !</h2>
          <p className="text-sm text-slate-500 max-w-sm mx-auto">
            Votre signature électronique a été enregistrée le{' '}
            <strong>
              {location?.date_signature
                ? fmtDate(location.date_signature)
                : new Date().toLocaleDateString('fr-FR')}
            </strong>.
            L'administration examinera votre contrat.
          </p>

          {/* Signed signature preview */}
          {sigDataUrl && (
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 inline-block mx-auto">
              <p className="text-xs text-slate-400 mb-2 text-left font-semibold uppercase tracking-wide">
                Votre signature
              </p>
              <img
                src={sigDataUrl}
                alt="Signature enregistrée"
                className="max-h-16 max-w-xs mx-auto block"
                style={{ filter: 'contrast(1.2)' }}
              />
            </div>
          )}

          <div className="bg-indigo-50 rounded-2xl border border-indigo-100 p-4 text-left space-y-2">
            <p className="text-xs font-bold text-indigo-600 uppercase tracking-wide">Prochaines étapes</p>
            <div className="space-y-1.5 text-sm text-slate-600">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-400" />
                Contrat signé ✅
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-amber-400" />
                En attente de validation admin
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-slate-300" />
                Procéder au paiement (après approbation)
              </div>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={() => navigate('/client/rentals')}
              className="flex-1 border border-slate-200 text-slate-700 font-semibold py-2.5 rounded-xl hover:bg-slate-50 text-sm transition-colors"
            >
              Mes locations
            </button>
            <button
              onClick={() => navigate(`/client/rentals/${locationId}/payer`)}
              className="flex-1 bg-amber-500 hover:bg-amber-600 text-white font-bold py-2.5 rounded-xl text-sm transition-colors flex items-center justify-center gap-2"
            >
              💳 Procéder au paiement →
            </button>
          </div>
        </div>
      )}

    </div>
  );
};

export default SignerContrat;