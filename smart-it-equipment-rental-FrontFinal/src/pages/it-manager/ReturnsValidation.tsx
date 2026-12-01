// src/pages/it-manager/ReturnsValidation.tsx
import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  QrCode, CheckCircle2, AlertTriangle, Camera,
  Banknote, XCircle, ChevronRight,
  Monitor, Smartphone, Package
} from 'lucide-react';
import {
  PageHeader, SectionCard, Button, Badge, Input
} from '@/components/ui';
import { cn, formatCurrency } from '@/lib/utils';
import axios from 'axios';
import QRScanner from '@/components/QRScanner';
import type {
  ScanQRResponse,
  ChecklistItemRetour,
  EtatEquipement,
} from '@/types/retour.types';
import { api } from '@/services/retourApi';



const DEFAULT_CHECKLIST: ChecklistItemRetour[] = [
  { label: 'État extérieur / Châssis', ok: false },
  { label: 'Écran et affichage', ok: false },
  { label: 'Composants fonctionnels', ok: false },
  { label: 'Accessoires inclus', ok: false },
];

const ReturnsValidation: React.FC = () => {
  const routerLocation = useLocation();
  const navState = routerLocation.state as { locationId?: number; locationData?: any; prefillQr?: string } | null;

  // Si on vient d'une liste avec les données déjà chargées
  const initialLocationData: ScanQRResponse | null = (navState?.locationData)
    ? (navState.locationData.equipment_id 
        ? { location: navState.locationData } as unknown as ScanQRResponse
        : { location: navState.locationData, message: "Multi-equipements" } as unknown as ScanQRResponse)
    : null;

  // On saute au step 2 seulement si on a un équipement spécifique (id présent)
  const [step, setStep] = useState(initialLocationData && initialLocationData.location.equipment_id ? 2 : 1);

  // ── State Scan QR ──────────────────────────────────────────
  const [scanning, setScanning] = useState(false);
  const [qrInput, setQrInput] = useState(navState?.prefillQr ?? '');
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState('');
  const [locationData, setLocationData] = useState<ScanQRResponse | null>(initialLocationData);

  // ── State Checklist ────────────────────────────────────────
  const [checklist, setChecklist] = useState<ChecklistItemRetour[]>(DEFAULT_CHECKLIST);
  const [etat, setEtat] = useState<EtatEquipement>('bon');

  // ── State Dégradation ──────────────────────────────────────
  const [commentaire, setCommentaire] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);

  // ── State Caution ──────────────────────────────────────────
  const [cautionRetenue, setCautionRetenue] = useState(0);

  // ── State Submit ───────────────────────────────────────────
  const [submitLoading, setSubmitLoading] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [rapportId, setRapportId] = useState<number | null>(null);

  // ── Appel API après scan ou saisie manuelle ────────────────

const fetchLocation = async (qrUuid: string, equipmentId?: string) => {
  setScanLoading(true);
  setScanError('');
  setScanning(false);

  try {
    const params: Record<string, string> = {};
    if (equipmentId) {
      params.equipment_id = equipmentId;
    } else {
      params.qr_uuid = qrUuid.trim();
    }

    const { data } = await api.get<ScanQRResponse>(
      '/locationinterne/returns/scan/',
      { params }
    );
    setLocationData(data);
    setStep(2);
  } catch (err: any) {
    setScanError(
      err.response?.data?.error || 'Équipement introuvable.'
    );
  } finally {
    setScanLoading(false);
  }
};
const navigate = useNavigate();

  // ← appelé par QRScanner quand QR détecté
  const handleQRScan = (rawText: string) => {
    console.log('QR scanné (raw):', rawText);

    let uuid = rawText.trim();
    let numericId: string | undefined;

    try {
      const url = new URL(rawText);
      const segments = url.pathname.split('/').filter(Boolean);
      const last = segments[segments.length - 1];

      // UUID format (new QR codes: /equipement/<uuid>)
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(last)) {
        uuid = last;
      }
      // Numeric ID (old QR codes: /scan/3)
      else if (/^\d+$/.test(last)) {
        numericId = last;
        uuid = last;
      }
    } catch {
      // rawText is already a plain UUID or model string — use as-is
    }

    console.log('UUID extrait:', uuid, '| equipmentId:', numericId);
    setQrInput(uuid);
    fetchLocation(uuid, numericId);
  };

  // ← appelé par le bouton manuel
  const handleScan = () => {
    if (!qrInput.trim()) {
      setScanError('Veuillez entrer un QR UUID');
      return;
    }
    fetchLocation(qrInput);
  };

  const toggleChecklist = (index: number) => {
    setChecklist((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ok: !item.ok } : item))
    );
  };

  const handleValiderRetour = async () => {
    if (!locationData) return;
    setSubmitLoading(true);
    setSubmitError('');
    try {
      const formData = new FormData();
      formData.append('location_id', String(locationData.location.id));
      if (locationData.location.equipment_id) {
        formData.append('equipment_id', String(locationData.location.equipment_id));
      }
      formData.append('etat', etat);
      formData.append('caution_retenue', String(cautionRetenue));
      formData.append('commentaire', commentaire);
      formData.append('checklist_validation', JSON.stringify(checklist));
      photos.forEach((photo) => formData.append('photos', photo));

      const { data } = await api.post(
        '/locationinterne/returns/validate/',
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );

      setSubmitSuccess(true);
      // ✅ 🔥 REDIRECTION ICI
    setTimeout(() => {
      navigate('/it-manager/returns/list');
    }, 1500);
      if (data.rapport_id) setRapportId(data.rapport_id);
    } catch (err: any) {
      const errData = err.response?.data;
      setSubmitError(
        typeof errData === 'object' ? JSON.stringify(errData) : 'Erreur lors de la validation. Réessayez.'
      );
    } finally {
      setSubmitLoading(false);
    }
  };

  const cautionTotale = locationData
    ? parseFloat(locationData.location.caution_montant)
    : 0;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <PageHeader
        title="Validation de retour"
        subtitle="Processus d'inspection et de clôture de location"
        breadcrumb={['Inventaire', 'Retours']}
      />

      {/* Progress Stepper */}
      <div className="flex items-center justify-between px-2 py-4 border-b border-slate-100 bg-white/50 backdrop-blur-sm rounded-2xl">
        {[
          { icon: <QrCode size={18} />, label: 'Scan QR' },
          { icon: <CheckCircle2 size={18} />, label: 'Inspection' },
          { icon: <AlertTriangle size={18} />, label: 'Incidents' },
          { icon: <Banknote size={18} />, label: 'Caution' },
        ].map((s, i) => (
          <div key={i} className="flex items-center gap-2">
            <div className={cn(
              'w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-500',
              step >= i + 1
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100'
                : 'bg-slate-100 text-slate-400'
            )}>
              {s.icon}
            </div>
            <span className={cn(
              'text-xs font-bold uppercase tracking-wider hidden md:block',
              step >= i + 1 ? 'text-slate-800' : 'text-slate-400'
            )}>{s.label}</span>
            {i < 3 && <ChevronRight size={16} className="text-slate-300 mx-2" />}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">

          {/* ── ÉTAPE 1 — Scan QR ────────────────────────────── */}
          {step === 1 && (
            <SectionCard className="flex flex-col items-center justify-center py-12 bg-gradient-to-b from-white to-slate-50 border-none shadow-xl shadow-indigo-500/5">
              <div className="w-full max-w-sm space-y-4 px-4">

                {/* Cas Location Externe (Multi-équipements) */}
                {navState?.locationData && !navState.locationData.equipment_id && (
                  <div className="space-y-4 mb-6">
                    <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-2xl flex items-start gap-3">
                      <Package size={20} className="text-indigo-600 shrink-0" />
                      <div>
                        <p className="text-xs text-indigo-900 font-bold">Sélection d'équipement</p>
                        <p className="text-[11px] text-indigo-700 leading-relaxed mt-0.5">
                          Cette location {navState.locationData.location_type === 'externe' ? 'externe' : 'interne'} contient {navState.locationData.equipment_list?.length || 0} équipements. 
                          Cliquez sur celui que vous souhaitez réceptionner.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 max-h-60 overflow-y-auto pr-1 custom-scrollbar">
                      {navState.locationData.equipment_list?.map((eq: any) => (
                        <button
                          key={eq.id}
                          onClick={() => {
                            const newLocData: ScanQRResponse = {
                              message: 'Sélection manuelle',
                              location: {
                                ...navState.locationData,
                                equipment_id: eq.id,
                                equipment_nom: eq.nom,
                                equipment_modele: eq.modele,
                                equipment_statut: eq.statut,
                                qr_code_url: eq.qr_code_url,
                                equipment_photo: eq.photo
                              }
                            };
                            setLocationData(newLocData);
                            setStep(2);
                          }}
                          className="flex items-center justify-between p-4 bg-white border border-slate-100 rounded-xl hover:border-indigo-500 hover:bg-indigo-50/50 transition-all group text-left"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-indigo-100 group-hover:text-indigo-600 transition-colors">
                              <Monitor size={18} />
                            </div>
                            <div>
                              <p className="text-sm font-bold text-slate-800">{eq.nom}</p>
                              <p className="text-[10px] text-slate-400 font-mono">{eq.modele}</p>
                            </div>
                          </div>
                          <ChevronRight size={16} className="text-slate-300 group-hover:text-indigo-500" />
                        </button>
                      ))}
                    </div>
                    
                    <div className="flex items-center gap-3 py-2">
                      <div className="flex-1 h-px bg-slate-200" />
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">ou scanner</span>
                      <div className="flex-1 h-px bg-slate-200" />
                    </div>
                  </div>
                )}

                {/* Zone caméra / bouton */}
                {!scanning ? (
                  <button
                    onClick={() => setScanning(true)}
                    className="w-full h-40 border-2 border-dashed border-indigo-200 rounded-2xl flex flex-col items-center justify-center gap-3 hover:border-indigo-400 hover:bg-indigo-50 transition-all"
                  >
                    <QrCode size={40} className="text-indigo-400" />
                    <p className="text-sm font-semibold text-indigo-600">
                      Appuyer pour scanner le QR code
                    </p>
                    <p className="text-xs text-slate-400">
                      La caméra de votre téléphone s'ouvrira
                    </p>
                  </button>
                ) : (
                  <div className="space-y-3">
                    <QRScanner
                      onScan={handleQRScan}
                      onError={() => {}}
                    />
                    <Button
                      variant="ghost"
                      className="w-full"
                      onClick={() => setScanning(false)}
                    >
                      Annuler le scan
                    </Button>
                  </div>
                  
                )}
               

                {/* Séparateur */}
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-px bg-slate-100" />
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">ou saisie manuelle</span>
                  <div className="flex-1 h-px bg-slate-100" />
                </div>

                {/* Saisie manuelle */}
                <input
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleScan()}
                  placeholder="ex: ad958d57-6eca-47f7-9f10-7d5281e7b50c"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                />

                {scanError && (
                  <p className="text-xs text-red-500 text-center">{scanError}</p>
                )}

                <Button
                  className="w-full"
                  onClick={handleScan}
                  disabled={scanLoading}
                >
                  {scanLoading ? (
                    <span className="flex items-center justify-center gap-2">
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Recherche...
                    </span>
                  ) : (
                    "Scanner l'équipement"
                  )}
                </Button>
              </div>
            </SectionCard>
          )}

          {/* ── ÉTAPE 2 — Inspection ─────────────────────────── */}
          {step === 2 && (
            <SectionCard title="État du matériel" subtitle="Cochez les éléments vérifiés et conformes">
              <div className="p-6 space-y-4">
                {checklist.map((item, index) => (
                  <label
                    key={index}
                    className="flex items-start gap-4 p-4 rounded-xl border border-slate-100 hover:border-indigo-100 hover:bg-indigo-50/10 cursor-pointer transition-all group shadow-sm bg-white/50"
                  >
                    <input
                      type="checkbox"
                      checked={item.ok}
                      onChange={() => toggleChecklist(index)}
                      className="mt-1 w-5 h-5 rounded-md border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div className="flex-1">
                      <p className="text-sm font-bold text-slate-800 group-hover:text-indigo-600 transition-colors">
                        {item.label}
                      </p>
                    </div>
                    <CheckCircle2
                      size={18}
                      className={item.ok ? 'text-emerald-500' : 'text-slate-200'}
                    />
                  </label>
                ))}

                <div className="pt-4 border-t border-slate-100 flex justify-between gap-4">
                  <Button
                    variant="ghost"
                    className="text-rose-600 hover:bg-rose-50"
                    icon={<AlertTriangle size={15} />}
                    onClick={() => { setEtat('reparer'); setStep(3); }}
                  >
                    Signaler une dégradation
                  </Button>
                  <Button onClick={() => { setEtat('bon'); setStep(4); }}>
                    Tout est conforme
                    <ChevronRight size={15} />
                  </Button>
                </div>
              </div>
            </SectionCard>
          )}

          {/* ── ÉTAPE 3 — Dégradation ────────────────────────── */}
          {step === 3 && (
            <SectionCard title="Détails des dégradations" subtitle="Prenez des photos et décrivez le problème">
              <div className="p-6 space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700">Niveau de dégradation</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setEtat('reparer')}
                      className={cn(
                        'p-3 rounded-xl border-2 text-sm font-medium transition-all',
                        etat === 'reparer'
                          ? 'border-amber-400 bg-amber-50 text-amber-700'
                          : 'border-slate-200 text-slate-500'
                      )}
                    >
                      🔧 À réparer
                    </button>
                    <button
                      type="button"
                      onClick={() => setEtat('hs')}
                      className={cn(
                        'p-3 rounded-xl border-2 text-sm font-medium transition-all',
                        etat === 'hs'
                          ? 'border-red-400 bg-red-50 text-red-700'
                          : 'border-slate-200 text-slate-500'
                      )}
                    >
                      Hors service
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <label className="aspect-square rounded-2xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center gap-2 hover:bg-slate-50 hover:border-indigo-200 transition-all text-slate-400 hover:text-indigo-600 cursor-pointer">
                    <Camera size={24} />
                    <span className="text-[10px] font-bold uppercase tracking-widest">Ajouter</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        const files = Array.from(e.target.files || []);
                        setPhotos((prev) => [...prev, ...files]);
                      }}
                    />
                  </label>
                  {photos.map((photo, i) => (
                    <div key={i} className="aspect-square rounded-2xl bg-slate-100 overflow-hidden relative group">
                      <div
                        className="absolute inset-0 bg-rose-500/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer z-10"
                        onClick={() => setPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                      >
                        <XCircle className="text-white" size={24} />
                      </div>
                      <img
                        src={URL.createObjectURL(photo)}
                        className="w-full h-full object-cover"
                        alt={`photo-${i}`}
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700">Description des dommages</label>
                  <textarea
                    value={commentaire}
                    onChange={(e) => setCommentaire(e.target.value)}
                    className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-sm focus:ring-4 focus:ring-rose-500/5 focus:border-rose-500 outline-none min-h-32 transition-all shadow-sm"
                    placeholder="Quels sont les dommages constatés ?"
                  />
                </div>

                <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100 flex gap-3">
                  <AlertTriangle className="text-amber-600 shrink-0" size={20} />
                  <p className="text-xs text-amber-700 leading-relaxed font-medium">
                    Une dégradation signalée entraînera une demande d'intervention technique automatique après la clôture.
                  </p>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <Button variant="secondary" onClick={() => setStep(2)}>Retour</Button>
                  <Button
                    variant="danger"
                    className="rounded-xl px-8 shadow-lg shadow-rose-200"
                    onClick={() => setStep(4)}
                    disabled={!commentaire.trim()}
                  >
                    Confirmer & Gérer la Caution
                  </Button>
                </div>
              </div>
            </SectionCard>
          )}

          {/* ── ÉTAPE 4 — Caution ────────────────────────────── */}
          {step === 4 && (
            <SectionCard title="Gestion de la caution" subtitle="Réglez le montant à retenir ou libérez la caution">
              <div className="p-6 space-y-8">
                <div className="bg-indigo-600 rounded-[2.5rem] p-10 text-white relative overflow-hidden shadow-2xl shadow-indigo-200">
                  <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-8">
                    <div className="space-y-2">
                      <p className="text-indigo-100 text-[10px] font-black uppercase tracking-[0.2em] opacity-80">
                        Montant de la caution bloqué
                      </p>
                      <div className="flex items-baseline gap-2">
                        <p className="text-5xl font-black tracking-tight">{cautionTotale.toFixed(2)}</p>
                        <p className="text-xl font-bold opacity-70">DT</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 bg-white/10 px-5 py-3 rounded-2xl backdrop-blur-xl border border-white/10">
                      <div className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse" />
                      <p className="text-xs font-bold tracking-wide">Caution Active</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="text-sm font-black text-slate-800 flex items-center gap-2 uppercase tracking-wide">
                    <Banknote size={16} className="text-indigo-600" />
                    Décision de retenue
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div
                      className={cn(
                        'p-6 rounded-[2rem] border-2 transition-all cursor-pointer flex flex-col justify-between h-44',
                        cautionRetenue === 0
                          ? 'border-indigo-600 bg-indigo-50/30 ring-4 ring-indigo-500/5 shadow-lg shadow-indigo-100'
                          : 'border-slate-100 hover:border-slate-300 hover:bg-slate-50/50'
                      )}
                      onClick={() => setCautionRetenue(0)}
                    >
                      <div>
                        <p className="text-base font-bold text-slate-800">Libération Totale</p>
                        <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                          Matériel retourné sans dommages. Remboursement intégral.
                        </p>
                      </div>
                      <div className={cn(
                        'text-sm font-black px-4 py-2 rounded-xl inline-block w-fit mt-4',
                        cautionRetenue === 0 ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'
                      )}>
                        0,00 DT retenus
                      </div>
                    </div>

                    <div
                      className={cn(
                        'p-6 rounded-[2rem] border-2 transition-all cursor-pointer flex flex-col justify-between',
                        cautionRetenue > 0
                          ? 'border-rose-600 bg-rose-50/30 ring-4 ring-rose-500/5 shadow-lg shadow-rose-100'
                          : 'border-slate-100 hover:border-slate-300 hover:bg-slate-50/50'
                      )}
                    >
                      <div>
                        <p className="text-base font-bold text-slate-800">Retenue Partielle</p>
                        <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                          Frais de réparation ou pénalités constatés.
                        </p>
                      </div>
                      <div className="mt-4 relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">DT</span>
                        <Input
                          type="number"
                          placeholder="Montant retenu"
                          className="pl-10 h-12 rounded-xl text-sm font-bold border-rose-200 focus:border-rose-500"
                          value={cautionRetenue > 0 ? cautionRetenue : ''}
                          onChange={(e) => setCautionRetenue(Number(e.target.value))}
                          min={1}
                          max={cautionTotale}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {submitError && (

                  <div className="p-4 bg-rose-50 border border-rose-200 rounded-[1.5rem] text-sm text-rose-700 font-bold flex items-center gap-3 animate-shake shadow-sm">
                    <AlertTriangle size={20} className="text-rose-500 shrink-0" />
                    <span>{submitError}</span>

                  </div>
                )}

                {submitSuccess && (
                  <div className="p-4 bg-green-50 border border-green-200 rounded-xl text-sm text-green-700 font-medium">
                    ✅ Retour validé avec succès !
                    {rapportId && <span> Rapport #{rapportId} créé pour le technicien.</span>}
                  </div>
                )}

                <div className="flex items-center justify-between p-8 bg-slate-900 rounded-[2.5rem] text-white shadow-2xl">
                  <div className="space-y-1">
                    <p className="text-[10px] text-slate-400 uppercase font-black tracking-[0.2em]">
                      Remboursement client
                    </p>
                    <p className="text-3xl font-black">
                      {formatCurrency(cautionTotale - cautionRetenue)}
                    </p>
                  </div>
                  <Button
                    variant="primary"
                    className="bg-indigo-500 hover:bg-indigo-400 h-16 px-10 rounded-2xl text-lg font-black shadow-xl shadow-indigo-500/40"
                    onClick={handleValiderRetour}
                    disabled={submitLoading || submitSuccess}
                  >
                    {submitLoading ? (
                      <span className="flex items-center gap-2">
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Validation...
                      </span>
                    ) : submitSuccess ? '✅Clôturé' : (
                      <span className="flex items-center gap-3">
                        Clôturer le retour
                        <ChevronRight />
                      </span>
                    )}
                  </Button>
                </div>
              </div>
            </SectionCard>
          )}
        </div>

        {/* ── Sidebar ───────────────────────────────────────── */}
        <div className="space-y-6">
          <SectionCard title="Équipement scanné">
            <div className="p-5">
              {!locationData ? (
                <div className="py-12 flex flex-col items-center justify-center text-slate-300 gap-4 border-2 border-dashed border-slate-100 rounded-[2rem] bg-slate-50/30">
                  <Monitor size={48} className="opacity-10" />
                  <p className="text-[10px] font-black uppercase tracking-[0.3em] opacity-40">
                    Attente QR Code
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {locationData.location.equipment_photo && (
                    <div className="aspect-video w-full rounded-2xl overflow-hidden border border-slate-100 bg-slate-50 shadow-sm mb-4">
                      <img
                        src={locationData.location.equipment_photo}
                        alt={locationData.location.equipment_nom}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mb-1">Équipement</p>
                    <p className="text-base font-black text-slate-800">{locationData.location.equipment_nom}</p>
                    <p className="text-xs text-slate-500 font-mono">{locationData.location.equipment_modele}</p>
                  </div>

                  {locationData.location.qr_code_url && (
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col items-center gap-3">
                      <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest self-start">QR Code</p>
                      <img
                        src={locationData.location.qr_code_url}
                        alt="QR Code équipement"
                        className="w-32 h-32 rounded-xl object-contain bg-white p-2 border border-slate-100"
                      />
                    </div>
                  )}

                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center">
                        <Smartphone size={18} className="text-indigo-600" />
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">
                          {locationData.location.location_type === 'externe' ? 'Client' : 'Employé'}
                        </p>
                        <p className="text-sm font-bold text-slate-800">{locationData.location.employee_name}</p>
                      </div>
                    </div>
                    <Badge variant={locationData.location.location_type === 'externe' ? 'indigo' : 'slate'}>
                      {locationData.location.location_type === 'externe' ? 'EXTERNE' : 'INTERNE'}
                    </Badge>
                  </div>

                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center">
                        <Package size={18} className="text-indigo-600" />
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Caution</p>
                        <p className="text-sm font-bold text-slate-800">{locationData.location.caution_montant} DT</p>
                      </div>
                    </div>
                    <div className="w-2 h-2 rounded-full bg-indigo-500" />
                  </div>

                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mb-1">Période</p>
                    <p className="text-xs text-slate-700 font-medium">
                      {locationData.location.start_date} → {locationData.location.end_date}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </SectionCard>

          <SectionCard title="Aide & Directives">
            <div className="p-5 space-y-5">
              <div className="flex gap-4">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 size={16} />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-800 mb-1">Libération immédiate</p>
                  <p className="text-[10px] text-slate-500 leading-relaxed font-medium">
                    La caution est remboursée dans un délai de 24h à 48h.
                  </p>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle size={16} />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-800 mb-1">Retenue partielle</p>
                  <p className="text-[10px] text-slate-500 leading-relaxed font-medium">
                    Spécifiez le motif de la retenue pour la facture de clôture.
                  </p>
                </div>
              </div>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
};

export default ReturnsValidation;