// src/pages/client/ClientContestDegradationPage.tsx
// Contestation de pénalité — Dégradation d'équipement — Sprint 4
// Flow:
//   1. Étape 1 — Informations sur la pénalité (montant, équipement)
//   2. Étape 2 — Formulaire de contestation + upload de preuves
//   3. Étape 3 — Récapitulatif + confirmation
//   4. Succès  — Dossier soumis + workflow status tracker

import React, { useEffect, useState, useMemo, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Wrench, Upload, X, FileText, Image,
  CheckCircle, Loader2, AlertCircle, Info, ArrowRight,
  ShieldAlert, Clock, Eye, ThumbsUp, ThumbsDown,
  Paperclip, Camera, AlertTriangle, ChevronDown,
} from 'lucide-react';
import axios from 'axios';
import { getPenalitesForLocation, soumettreContestation, Penalite } from '@/services/locationExterneApi';

// ── Axios instance ────────────────────────────────────────────────────────────
const api = axios.create({ baseURL: 'http://localhost:8000' });
api.interceptors.request.use((cfg) => {
  try {
    const auth = localStorage.getItem('it-park-auth');
    if (auth) {
      const token = JSON.parse(auth)?.state?.accessToken;
      if (token) cfg.headers.Authorization = `Bearer ${token}`;
    }
  } catch {}
  return cfg;
});

// ── Types ─────────────────────────────────────────────────────────────────────
interface LocationMini {
  id: number;
  date_debut: string;
  date_fin: string;
  montant_total: string;
  montant_caution: string;
  statut: string;
  penalite_degradation?: string | null;
  equipement_nom?: string;
  equipement_reference?: string;
}

interface UploadedFile {
  id: string;
  file: File;
  preview?: string;
  type: 'image' | 'document';
}

type ContestReason =
  | 'DOMMAGE_PREEXISTANT'
  | 'UTILISATION_NORMALE'
  | 'FORCE_MAJEURE'
  | 'ERREUR_EVALUATION'
  | 'AUTRE';

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmt = (n: number | string) =>
  `${parseFloat(String(n)).toFixed(2)} DT`;

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

const CONTEST_REASONS: { value: ContestReason; label: string; desc: string }[] = [
  {
    value: 'DOMMAGE_PREEXISTANT',
    label: 'Dommage préexistant',
    desc: "Le dommage existait avant la prise en charge de l'équipement.",
  },
  {
    value: 'UTILISATION_NORMALE',
    label: 'Usure normale',
    desc: "La dégradation résulte d'une utilisation normale conforme au contrat.",
  },
  {
    value: 'FORCE_MAJEURE',
    label: 'Force majeure',
    desc: "Un événement imprévisible et irrésistible est à l'origine du dommage.",
  },
  {
    value: 'ERREUR_EVALUATION',
    label: "Erreur d'évaluation",
    desc: "Le montant de la pénalité ne correspond pas à la réalité du dommage.",
  },
  {
    value: 'AUTRE',
    label: 'Autre motif',
    desc: 'Précisez votre motif dans le champ commentaire ci-dessous.',
  },
];

// ── Step indicator ────────────────────────────────────────────────────────────
const StepDot: React.FC<{
  n: number;
  active: boolean;
  done: boolean;
  label: string;
}> = ({ n, active, done, label }) => (
  <div className="flex flex-col items-center gap-1">
    <div
      className={`
        w-8 h-8 rounded-full flex items-center justify-center text-xs font-black transition-all duration-300
        ${done
          ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-200'
          : active
          ? 'bg-rose-600 text-white shadow-sm shadow-rose-200 ring-4 ring-rose-100'
          : 'bg-slate-100 text-slate-400'}
      `}
    >
      {done ? <CheckCircle size={14} /> : n}
    </div>
    <span
      className={`text-[10px] font-bold uppercase tracking-wide hidden sm:block ${
        active ? 'text-rose-600' : done ? 'text-emerald-600' : 'text-slate-400'
      }`}
    >
      {label}
    </span>
  </div>
);

const StepBar: React.FC<{ step: number }> = ({ step }) => (
  <div className="flex items-center gap-2 mb-8">
    <StepDot n={1} active={step === 1} done={step > 1} label="Pénalité" />
    <div className={`flex-1 h-0.5 rounded-full transition-all duration-500 ${step > 1 ? 'bg-emerald-400' : 'bg-slate-100'}`} />
    <StepDot n={2} active={step === 2} done={step > 2} label="Preuves" />
    <div className={`flex-1 h-0.5 rounded-full transition-all duration-500 ${step > 2 ? 'bg-emerald-400' : 'bg-slate-100'}`} />
    <StepDot n={3} active={step === 3} done={step > 3} label="Confirmation" />
  </div>
);

// ── Workflow status tracker ───────────────────────────────────────────────────
const WorkflowTracker: React.FC<{ status: 'SOUMIS' | 'EN_ANALYSE' | 'ACCEPTE' | 'REFUSE' }> = ({
  status,
}) => {
  const steps = [
    { key: 'SOUMIS',     label: 'Soumis',      icon: FileText,   color: 'indigo'  },
    { key: 'EN_ANALYSE', label: 'En analyse',   icon: Eye,        color: 'amber'   },
    { key: 'ACCEPTE',    label: 'Décision',     icon: ThumbsUp,   color: 'emerald' },
  ];

  const statusOrder = ['SOUMIS', 'EN_ANALYSE', 'ACCEPTE', 'REFUSE'];
  const currentIdx  = statusOrder.indexOf(status);

  return (
    <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm">
      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-4">
        Suivi de votre dossier
      </p>
      <div className="flex items-center gap-2">
        {steps.map((s, i) => {
          const Icon     = s.icon;
          const stepIdx  = statusOrder.indexOf(s.key);
          const isDone   = currentIdx > stepIdx;
          const isActive = currentIdx === stepIdx && status !== 'REFUSE';
          const isFinal  = status === 'REFUSE' && s.key === 'ACCEPTE';

          return (
            <React.Fragment key={s.key}>
              <div className="flex flex-col items-center gap-1.5 flex-1">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-300
                    ${isDone  ? 'bg-emerald-100 text-emerald-600'
                     : isActive ? `bg-${s.color}-100 text-${s.color}-600 ring-4 ring-${s.color}-50`
                     : isFinal  ? 'bg-rose-100 text-rose-600'
                     : 'bg-slate-50 text-slate-300'}`}
                >
                  {isFinal
                    ? <ThumbsDown size={15} />
                    : isDone
                    ? <CheckCircle size={15} />
                    : <Icon size={15} />}
                </div>
                <span
                  className={`text-[10px] font-bold text-center leading-tight
                    ${isDone  ? 'text-emerald-600'
                     : isActive ? `text-${s.color}-600`
                     : isFinal  ? 'text-rose-600'
                     : 'text-slate-300'}`}
                >
                  {isFinal ? 'Refusé' : s.label}
                </span>
              </div>
              {i < steps.length - 1 && (
                <div
                  className={`flex-1 h-0.5 rounded-full mb-4 transition-all duration-500
                    ${currentIdx > stepIdx ? 'bg-emerald-400' : 'bg-slate-100'}`}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

// ── File upload zone ─────────────────────────────────────────────────────────
const FileUploadZone: React.FC<{
  files: UploadedFile[];
  onAdd: (files: UploadedFile[]) => void;
  onRemove: (id: string) => void;
}> = ({ files, onAdd, onRemove }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const processFiles = (raw: FileList | null) => {
    if (!raw) return;
    const newFiles: UploadedFile[] = Array.from(raw).map((file) => {
      const isImage = file.type.startsWith('image/');
      const uploaded: UploadedFile = {
        id: `${Date.now()}-${Math.random()}`,
        file,
        type: isImage ? 'image' : 'document',
      };
      if (isImage) {
        uploaded.preview = URL.createObjectURL(file);
      }
      return uploaded;
    });
    onAdd(newFiles);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    processFiles(e.dataTransfer.files);
  };

  return (
    <div className="space-y-3">
      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`
          relative border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center gap-3 cursor-pointer
          transition-all duration-200
          ${dragging
            ? 'border-rose-400 bg-rose-50 scale-[1.01]'
            : 'border-slate-200 bg-slate-50/50 hover:border-rose-300 hover:bg-rose-50/30'}
        `}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/*,.pdf,.doc,.docx"
          className="hidden"
          onChange={(e) => processFiles(e.target.files)}
        />
        <div className="w-12 h-12 rounded-2xl bg-white border border-slate-100 shadow-sm flex items-center justify-center">
          <Upload size={20} className="text-rose-500" />
        </div>
        <div className="text-center">
          <p className="text-sm font-bold text-slate-700">
            Déposez vos fichiers ici
          </p>
          <p className="text-xs text-slate-400 mt-1">
            ou <span className="text-rose-500 font-semibold">cliquez pour parcourir</span>
          </p>
          <p className="text-[11px] text-slate-300 mt-2">
            Images, PDF, Word — max 10 Mo par fichier
          </p>
        </div>
      </div>

      {/* File list */}
      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((f) => (
            <div
              key={f.id}
              className="flex items-center gap-3 bg-white border border-slate-100 rounded-xl px-4 py-3 group"
            >
              {f.type === 'image' && f.preview ? (
                <img
                  src={f.preview}
                  alt=""
                  className="w-10 h-10 rounded-lg object-cover border border-slate-100 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0">
                  <FileText size={16} className="text-indigo-500" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-slate-700 truncate">{f.file.name}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {(f.file.size / 1024).toFixed(0)} Ko ·{' '}
                  <span className="capitalize">{f.type === 'image' ? 'Image' : 'Document'}</span>
                </p>
              </div>
              <button
                onClick={() => onRemove(f.id)}
                className="w-7 h-7 rounded-lg bg-slate-50 hover:bg-rose-50 border border-slate-100 hover:border-rose-200 flex items-center justify-center transition-colors opacity-0 group-hover:opacity-100"
              >
                <X size={13} className="text-slate-400 hover:text-rose-500" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Page principale
// ─────────────────────────────────────────────────────────────────────────────
const ClientContestDegradationPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [loc, setLoc]           = useState<LocationMini | null>(null);
  const [penaliteAmount, setPenaliteAmount] = useState<number | null>(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');

  // Step machine
  const [step, setStep]         = useState(1);
  const [submitOk, setSubmitOk] = useState(false);

  // Form fields
  const [reason, setReason]           = useState<ContestReason | ''>('');
  const [description, setDescription] = useState('');
  const [files, setFiles]             = useState<UploadedFile[]>([]);
  const [montantPropose, setMontant]  = useState('');

  // Submit
  const [submitLoading, setSubmit] = useState(false);
  const [submitMsg, setSubmitMsg]  = useState('');

  // Workflow status
  const [workflowStatus] = useState<'SOUMIS' | 'EN_ANALYSE' | 'ACCEPTE' | 'REFUSE'>('SOUMIS');

  // Reason dropdown open
  const [reasonOpen, setReasonOpen] = useState(false);

  // ── Fetch ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!id) return;
    setLoading(true);
    // Fetch location info; also try to get an existing DEGRADATION penalty (optional)
    Promise.all([
      api.get(`/api/location_externe/demandes/${id}/`),
      getPenalitesForLocation(Number(id)).catch(() => null),
    ])
      .then(([r1, r2]) => {
        setLoc(r1.data);
        if (r2) {
          const p = r2.data.results.find((x: any) => x.type_penalite === 'DEGRADATION');
          if (p && parseFloat(p.montant) > 0) setPenaliteAmount(parseFloat(p.montant));
        }
      })
      .catch(() => setError('Location introuvable.'))
      .finally(() => setLoading(false));
  }, [id]);

  // ── Computed ───────────────────────────────────────────────────────────────
  const selectedReason = CONTEST_REASONS.find((r) => r.value === reason);

  const canProceedStep2 = reason !== '' && description.trim().length >= 20;
  const canProceedStep3 = files.length > 0;

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleAddFiles = (newFiles: UploadedFile[]) => {
    setFiles((prev) => [...prev, ...newFiles]);
  };

  const handleRemoveFile = (fileId: string) => {
    setFiles((prev) => {
      const f = prev.find((x) => x.id === fileId);
      if (f?.preview) URL.revokeObjectURL(f.preview);
      return prev.filter((x) => x.id !== fileId);
    });
  };

  const handleSubmit = async () => {
    if (!id) return;
    setSubmitMsg('');
    setSubmit(true);

    try {
      const formData = new FormData();
      formData.append('motif', selectedReason?.label || reason || 'Contestation de dégradation');
      formData.append('description', description);
      if (montantPropose) formData.append('montant_propose', montantPropose);
      files.forEach((f) => formData.append('fichiers', f.file));

      await api.post(
        `/api/location_externe/demandes/${id}/contester_degradation/`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );

      setSubmitOk(true);
      setSubmitMsg('Votre contestation a été soumise avec succès.');
    } catch (e: any) {
      setSubmitMsg(
        e?.response?.data?.error ?? 'Erreur lors de la soumission. Veuillez réessayer.'
      );
    } finally {
      setSubmit(false);
    }
  };

  // ── Guards ─────────────────────────────────────────────────────────────────
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <Loader2 size={32} className="animate-spin text-rose-400" />
    </div>
  );

  if (error || !loc) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4">
      <AlertCircle size={36} className="text-rose-400" />
      <p className="text-sm text-rose-500 font-medium">{error || 'Location introuvable.'}</p>
      <button onClick={() => navigate(-1)} className="text-sm text-indigo-600 hover:underline font-semibold">
        ← Retour
      </button>
    </div>
  );

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-rose-50/20 to-indigo-50/30 px-4 py-8 sm:px-8">
      <div className="max-w-2xl mx-auto">

        {/* Back */}
        <button
          onClick={() => navigate(`/client/rentals/${id}`)}
          className="flex items-center gap-2 text-sm text-slate-400 hover:text-slate-700 font-semibold mb-6 transition-colors"
        >
          <ArrowLeft size={15} /> Retour à la location
        </button>

        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <div className="w-12 h-12 rounded-2xl bg-rose-100 flex items-center justify-center shrink-0">
            <Wrench size={22} className="text-rose-600" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Contester une dégradation
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Location <span className="font-bold text-slate-700">#{loc.id}</span>
              {loc.equipement_nom && (
                <> · <span className="text-slate-600">{loc.equipement_nom}</span></>
              )}
            </p>
          </div>
        </div>

        {/* Step bar */}
        {!submitOk && <StepBar step={step} />}

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* ÉTAPE 1 — Informations sur la pénalité                           */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        {step === 1 && !submitOk && (
          <div className="space-y-4 animate-fadeIn">

            {/* Penalty summary card */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="bg-gradient-to-r from-rose-50 to-white px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                <ShieldAlert size={15} className="text-rose-500" />
                <h3 className="text-sm font-bold text-slate-800">Pénalité appliquée</h3>
              </div>
              <div className="p-5 space-y-2">

                {loc.equipement_nom && (
                  <div className="bg-slate-50 rounded-xl px-4 py-3 flex items-center justify-between">
                    <span className="text-xs text-slate-500 flex items-center gap-2">
                      <Wrench size={12} className="text-slate-400" /> Équipement
                    </span>
                    <span className="text-xs font-black text-slate-700">{loc.equipement_nom}</span>
                  </div>
                )}

                {loc.equipement_reference && (
                  <div className="bg-slate-50 rounded-xl px-4 py-3 flex items-center justify-between">
                    <span className="text-xs text-slate-500">Référence</span>
                    <span className="text-xs font-semibold text-indigo-600">{loc.equipement_reference}</span>
                  </div>
                )}

                <div className="bg-slate-50 rounded-xl px-4 py-3 flex items-center justify-between">
                  <span className="text-xs text-slate-500">Période de location</span>
                  <span className="text-xs font-semibold text-slate-700">
                    {fmtDate(loc.date_debut)} → {fmtDate(loc.date_fin)}
                  </span>
                </div>

                <div className="bg-slate-50 rounded-xl px-4 py-3 flex items-center justify-between">
                  <span className="text-xs text-slate-500">Caution versée</span>
                  <span className="text-xs font-bold text-slate-700">{fmt(loc.montant_caution)}</span>
                </div>

                {/* Penalty amount — highlighted */}
                {penaliteAmount !== null ? (
                  <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-4 flex items-center justify-between mt-2">
                    <div>
                      <p className="text-xs font-bold text-rose-700">Pénalité dégradation</p>
                      <p className="text-[11px] text-rose-400 mt-0.5">Montant retenu sur votre caution</p>
                    </div>
                    <span className="text-2xl font-black text-rose-600">{fmt(penaliteAmount)}</span>
                  </div>
                ) : (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center gap-3">
                    <AlertTriangle size={14} className="text-amber-500 shrink-0" />
                    <p className="text-xs text-amber-700">
                      Aucune pénalité de dégradation enregistrée sur cette location.
                      Vérifiez avec l'administration.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* What you can do */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-800">Que pouvez-vous contester ?</h3>
              </div>
              <div className="p-5 space-y-3">
                {[
                  { icon: Camera, color: 'emerald', text: 'Prouver que le dommage était préexistant via des photos' },
                  { icon: FileText, color: 'indigo', text: "Fournir un rapport d'état de l'équipement à la remise" },
                  { icon: ShieldAlert, color: 'amber', text: "Contester l'évaluation du montant de la pénalité" },
                  { icon: Paperclip, color: 'rose', text: 'Joindre tout justificatif pertinent (contrat, PV, etc.)' },
                ].map((item, i) => {
                  const Icon = item.icon;
                  return (
                    <div key={i} className="flex items-start gap-3">
                      <div className={`w-7 h-7 rounded-lg bg-${item.color}-50 border border-${item.color}-100 flex items-center justify-center shrink-0`}>
                        <Icon size={13} className={`text-${item.color}-500`} />
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed pt-1">{item.text}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Info note */}
            <div className="bg-indigo-50 border border-indigo-100 rounded-xl px-4 py-3 flex items-start gap-3">
              <Info size={15} className="text-indigo-500 shrink-0 mt-0.5" />
              <p className="text-xs text-indigo-700 leading-relaxed">
                Toute contestation est examinée sous <strong>5 jours ouvrés</strong>.
                Vous serez notifié par email de la décision finale.
                Les preuves augmentent significativement les chances d'acceptation.
              </p>
            </div>

            <button
              onClick={() => setStep(2)}
              className="w-full py-3 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              Commencer la contestation <ArrowRight size={14} />
            </button>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* ÉTAPE 2 — Formulaire + upload preuves                            */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        {step === 2 && !submitOk && (
          <div className="space-y-4 animate-fadeIn">

            {/* Reason selector */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="bg-gradient-to-r from-slate-50 to-white px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                <FileText size={15} className="text-slate-400" />
                <h3 className="text-sm font-bold text-slate-800">Motif de contestation *</h3>
              </div>
              <div className="p-5 space-y-4">

                {/* Custom dropdown */}
                <div className="relative">
                  <button
                    onClick={() => setReasonOpen((o) => !o)}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border-2 text-sm transition-all
                      ${reason
                        ? 'border-rose-300 bg-rose-50/40 text-slate-800'
                        : 'border-slate-100 bg-slate-50 text-slate-400'}
                      hover:border-rose-300 focus:outline-none`}
                  >
                    <span className={`font-semibold ${reason ? 'text-slate-800' : 'text-slate-400'}`}>
                      {selectedReason?.label ?? 'Sélectionnez un motif…'}
                    </span>
                    <ChevronDown
                      size={16}
                      className={`text-slate-400 transition-transform duration-200 ${reasonOpen ? 'rotate-180' : ''}`}
                    />
                  </button>

                  {reasonOpen && (
                    <div className="absolute z-10 top-full mt-1 left-0 right-0 bg-white border border-slate-100 rounded-xl shadow-xl overflow-hidden">
                      {CONTEST_REASONS.map((r) => (
                        <button
                          key={r.value}
                          onClick={() => { setReason(r.value); setReasonOpen(false); }}
                          className={`w-full text-left px-4 py-3 hover:bg-rose-50 transition-colors border-b border-slate-50 last:border-0
                            ${reason === r.value ? 'bg-rose-50' : ''}`}
                        >
                          <p className="text-xs font-bold text-slate-800">{r.label}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">{r.desc}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Description */}
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">
                    Description détaillée * <span className="text-slate-300 normal-case">(min. 20 caractères)</span>
                  </label>
                  <textarea
                    rows={5}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Décrivez précisément les circonstances, l'état de l'équipement lors de la remise, les échanges avec le prestataire, etc."
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-rose-400/30 focus:border-rose-400 transition-all leading-relaxed"
                  />
                  <div className="flex justify-between items-center mt-1.5">
                    <p className="text-[11px] text-slate-400">Soyez précis et factuel.</p>
                    <span className={`text-[11px] font-bold ${description.length >= 20 ? 'text-emerald-500' : 'text-slate-300'}`}>
                      {description.length} / 20+
                    </span>
                  </div>
                </div>

                {/* Montant proposé (optional) */}
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">
                    Montant proposé (optionnel)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={montantPropose}
                      onChange={(e) => setMontant(e.target.value)}
                      placeholder="0.00"
                      className="w-full pl-4 pr-16 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-400/30 focus:border-rose-400 transition-all"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">DT</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    Si vous estimez qu'une pénalité réduite est justifiée, indiquez le montant.
                  </p>
                </div>
              </div>
            </div>

            {/* File upload */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="bg-gradient-to-r from-slate-50 to-white px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                <Paperclip size={15} className="text-slate-400" />
                <h3 className="text-sm font-bold text-slate-800">Pièces justificatives *</h3>
                <span className="ml-auto text-[11px] text-slate-400">
                  {files.length} fichier{files.length > 1 ? 's' : ''} ajouté{files.length > 1 ? 's' : ''}
                </span>
              </div>
              <div className="p-5">
                <FileUploadZone
                  files={files}
                  onAdd={handleAddFiles}
                  onRemove={handleRemoveFile}
                />
                {files.length === 0 && (
                  <p className="text-[11px] text-rose-400 font-semibold mt-2 flex items-center gap-1.5">
                    <AlertCircle size={12} /> Au moins 1 fichier requis pour continuer.
                  </p>
                )}
              </div>
            </div>

            {/* Navigation */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => setStep(1)}
                className="px-5 py-3 bg-white border border-slate-200 text-slate-600 text-xs font-bold rounded-xl hover:bg-slate-50 transition-colors"
              >
                ← Retour
              </button>
              <button
                onClick={() => { if (canProceedStep2 && canProceedStep3) setStep(3); }}
                disabled={!canProceedStep2 || !canProceedStep3}
                className="flex-1 py-3 bg-rose-600 hover:bg-rose-700 disabled:bg-slate-100 disabled:text-slate-400 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                Continuer <ArrowRight size={14} />
              </button>
            </div>

            {(!canProceedStep2 || !canProceedStep3) && (
              <p className="text-[11px] text-center text-slate-400">
                {!reason && '→ Sélectionnez un motif. '}
                {reason && description.length < 20 && `→ Description trop courte (${20 - description.length} caractères manquants). `}
                {canProceedStep2 && files.length === 0 && '→ Ajoutez au moins une preuve.'}
              </p>
            )}
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* ÉTAPE 3 — Récapitulatif + confirmation                           */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        {step === 3 && !submitOk && (
          <div className="space-y-4 animate-fadeIn">

            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="bg-gradient-to-r from-slate-50 to-white px-5 py-4 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-800">Récapitulatif de la contestation</h3>
              </div>
              <div className="p-5 space-y-2">

                <div className="flex justify-between items-center py-2 border-b border-slate-50">
                  <span className="text-xs text-slate-500">Location</span>
                  <span className="text-xs font-semibold text-slate-700">#{loc.id}</span>
                </div>

                {penaliteAmount !== null && (
                  <div className="flex justify-between items-center py-2 border-b border-slate-50">
                    <span className="text-xs text-slate-500">Pénalité contestée</span>
                    <span className="text-xs font-black text-rose-600">{fmt(penaliteAmount)}</span>
                  </div>
                )}

                <div className="flex justify-between items-center py-2 border-b border-slate-50">
                  <span className="text-xs text-slate-500">Motif</span>
                  <span className="text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-full">
                    {selectedReason?.label}
                  </span>
                </div>

                {montantPropose && (
                  <div className="flex justify-between items-center py-2 border-b border-slate-50">
                    <span className="text-xs text-slate-500">Montant proposé</span>
                    <span className="text-xs font-black text-emerald-600">{fmt(montantPropose)}</span>
                  </div>
                )}

                <div className="flex justify-between items-center py-2 border-b border-slate-50">
                  <span className="text-xs text-slate-500">Pièces jointes</span>
                  <span className="text-xs font-bold text-slate-700">
                    {files.length} fichier{files.length > 1 ? 's' : ''}
                  </span>
                </div>

                {/* Description preview */}
                <div className="bg-slate-50 rounded-xl px-4 py-3 mt-1">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-1.5">Description</p>
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-4">{description}</p>
                </div>

                {/* File thumbnails */}
                {files.length > 0 && (
                  <div className="pt-1">
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-2">Preuves jointes</p>
                    <div className="flex flex-wrap gap-2">
                      {files.map((f) =>
                        f.type === 'image' && f.preview ? (
                          <img
                            key={f.id}
                            src={f.preview}
                            alt=""
                            className="w-14 h-14 rounded-xl object-cover border border-slate-100"
                          />
                        ) : (
                          <div
                            key={f.id}
                            className="w-14 h-14 rounded-xl bg-indigo-50 border border-indigo-100 flex flex-col items-center justify-center gap-1"
                          >
                            <FileText size={18} className="text-indigo-400" />
                            <span className="text-[9px] text-indigo-400 font-bold truncate w-12 text-center px-1">
                              {f.file.name.split('.').pop()?.toUpperCase()}
                            </span>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Warning */}
            <div className="bg-amber-50 border border-amber-100 rounded-xl px-4 py-3 flex items-start gap-3">
              <AlertCircle size={15} className="text-amber-500 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-800 leading-relaxed">
                En soumettant, votre dossier sera transmis à l'administration qui statuera dans un délai de{' '}
                <strong>5 jours ouvrés</strong>. Vous serez notifié par email dès qu'une décision sera prise.
              </p>
            </div>

            {submitMsg && !submitOk && (
              <p className="text-xs font-semibold text-rose-500 text-center">{submitMsg}</p>
            )}

            <div className="flex items-center gap-3">
              <button
                onClick={() => setStep(2)}
                className="px-5 py-3 bg-white border border-slate-200 text-slate-600 text-xs font-bold rounded-xl hover:bg-slate-50 transition-colors"
              >
                ← Modifier
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitLoading}
                className="flex-1 py-3 bg-rose-600 hover:bg-rose-700 disabled:bg-slate-100 disabled:text-slate-400 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {submitLoading
                  ? <Loader2 size={14} className="animate-spin" />
                  : <ShieldAlert size={14} />
                }
                Soumettre la contestation
              </button>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* SUCCÈS + WORKFLOW TRACKER                                        */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        {submitOk && (
          <div className="space-y-4 animate-fadeIn">

            {/* Success card */}
            <div className="bg-white rounded-2xl border border-emerald-200 shadow-sm overflow-hidden">
              <div className="px-6 py-8 flex flex-col items-center gap-4 text-center">
                <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center">
                  <CheckCircle size={32} className="text-emerald-500" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-800">Contestation soumise !</h3>
                  <p className="text-sm text-slate-500 mt-2 max-w-sm">
                    Votre dossier de contestation de dégradation a été transmis à l'administration.
                  </p>
                </div>
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 w-full text-left">
                  <p className="text-xs text-emerald-700 font-semibold">{submitMsg}</p>
                </div>
              </div>
            </div>

            {/* Workflow tracker */}
            <WorkflowTracker status={workflowStatus} />

            {/* What's next */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-800">Prochaines étapes</h3>
              </div>
              <div className="p-5 space-y-3">
                {[
                  {
                    icon: Clock,
                    color: 'indigo',
                    title: 'Analyse en cours',
                    desc: "L'administration examine votre dossier sous 5 jours ouvrés.",
                  },
                  {
                    icon: Eye,
                    color: 'amber',
                    title: 'Vérification des preuves',
                    desc: `Vos ${files.length} pièce${files.length > 1 ? 's' : ''} jointe${files.length > 1 ? 's' : ''} seront étudiées attentivement.`,
                  },
                  {
                    icon: CheckCircle,
                    color: 'emerald',
                    title: 'Notification de décision',
                    desc: 'Vous recevrez un email avec la décision et le détail du remboursement éventuel.',
                  },
                ].map((item, i) => {
                  const Icon = item.icon;
                  return (
                    <div key={i} className="flex items-start gap-3">
                      <div className={`w-8 h-8 rounded-xl bg-${item.color}-50 border border-${item.color}-100 flex items-center justify-center shrink-0`}>
                        <Icon size={14} className={`text-${item.color}-500`} />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-800">{item.title}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{item.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              onClick={() => navigate(`/client/penalties`)}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-colors"
            >
              Voir dans mes réclamations & pénalités
            </button>
          </div>
        )}

      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn { animation: fadeIn 0.25s ease-out both; }
      `}</style>
    </div>
  );
};

export default ClientContestDegradationPage;