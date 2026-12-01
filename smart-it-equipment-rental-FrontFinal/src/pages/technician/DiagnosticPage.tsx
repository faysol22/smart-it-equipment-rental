// src/pages/technician/DiagnosticPage.tsx
import React, { useState, useRef, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import type { EtatEquipement } from '@/types/retour.types'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getRapportDetail, soumettreDiagnostic } from '@/services/retourApi'
import { Plus, Trash2, Clock, ShieldCheck, Activity, PenTool, Image as ImageIcon, X as CloseIcon } from 'lucide-react'

// ── Payload type extended ─────────────────────────────────────────────────────
interface SparePart {
  nom: string
  sn: string
}

interface DiagnosticPayloadExtended {
  diagnostic: string
  resultat: EtatEquipement | ''
  nature_panne: 'hardware' | 'software' | 'network' | 'autre'
  gravite: 'basse' | 'moyenne' | 'critique'
  actions_realisees: string
  pieces_rechange: SparePart[]
  est_sous_garantie: boolean
  duree_intervention: number
  cout_intervention: number
  recommandation_technicien: string
  statut_apres_reparation: 'reussi' | 'echoue' | 'temporaire' | null
}

const natureOptions = [
  { value: 'hardware', label: 'Matériel', icon: '💻' },
  { value: 'software', label: 'Logiciel', icon: '⚙️' },
  { value: 'network',  label: 'Réseau',   icon: '🌐' },
  { value: 'autre',    label: 'Autre',    icon: '❓' },
]

const graviteOptions = [
  { value: 'basse',    label: 'Basse',    color: 'bg-blue-100 text-blue-700' },
  { value: 'moyenne',  label: 'Moyenne',  color: 'bg-amber-100 text-amber-700' },
  { value: 'critique', label: 'Critique', color: 'bg-red-100 text-red-700 border-red-200 border' },
]

const etatOptions: { value: EtatEquipement; label: string; color: string }[] = [
  { value: 'bon',     label: '✅ Bon état',      color: 'border-green-400 bg-green-50 text-green-700' },
  { value: 'reparer', label: '🔧 À réparer',      color: 'border-amber-400 bg-amber-50 text-amber-700' },
  { value: 'hs',      label: '💀 Hors service',  color: 'border-red-400 bg-red-50 text-red-700' },
]

const statutReparOptions: { value: 'reussi' | 'echoue' | 'temporaire'; label: string; color: string }[] = [
  { value: 'reussi',    label: '✅ Réussie',   color: 'border-green-400 bg-green-50 text-green-700' },
  { value: 'temporaire',label: '⚠️ Temporaire', color: 'border-amber-400 bg-amber-50 text-amber-700' },
  { value: 'echoue',   label: '❌ Échouée',    color: 'border-red-400 bg-red-50 text-red-700' },
]

const unitOptions = [
  { value: 'min', label: 'Min' },
  { value: 'h',   label: 'Heures' },
  { value: 'j',   label: 'Jours' },
]

const etatBadge: Record<string, string> = {
  bon:     'bg-green-100 text-green-700',
  reparer: 'bg-amber-100 text-amber-700',
  hs:      'bg-red-100 text-red-700',
}

const useRapportDetail = (rapportId: number) =>
  useQuery({
    queryKey: ['rapport', rapportId],
    queryFn: () => getRapportDetail(rapportId),
    enabled: !!rapportId,
  })

const useDiagnostic = (rapportId: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: FormData) =>
      soumettreDiagnostic(rapportId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rapport', rapportId] })
      queryClient.invalidateQueries({ queryKey: ['rapports'] })
    },
  })
}

function CostBar({ total, valeur }: { total: number; valeur: number }) {
  if (!valeur) return null
  const pct = Math.min(100, Math.round((total / valeur) * 100))
  const color = pct >= 75 ? '#dc2626' : pct >= 50 ? '#d97706' : '#10b981'
  const label = pct >= 75 ? 'Critique' : pct >= 50 ? 'Attention' : 'Normal'
  return (
    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
      <div className="flex justify-between mb-2">
        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Cumul de maintenance</span>
        <span className="text-xs font-bold" style={{ color }}>{pct}% — {label}</span>
      </div>
      <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden mb-2">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
      <p className="text-[11px] text-slate-500">
        {total.toLocaleString()} DT dépensé sur {valeur.toLocaleString()} DT
      </p>
    </div>
  )
}

const DiagnosticPage: React.FC = () => {
  const { rapportId } = useParams<{ rapportId: string }>()
  const navigate = useNavigate()
  const id = Number(rapportId)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { data: rapport, isLoading, isError } = useRapportDetail(id)
  const { mutate: soumettre, isPending, isSuccess, error } = useDiagnostic(id)

  // ── States for comprehensive report ──
  const [naturePanne, setNaturePanne] = useState<'hardware' | 'software' | 'network' | 'autre'>('hardware')
  const [gravite, setGravite] = useState<'basse' | 'moyenne' | 'critique'>('moyenne')
  const [diagnostic, setDiagnostic] = useState('')
  const [actionsRealisees, setActionsRealisees] = useState('')
  const [piecesRechange, setPiecesRechange] = useState<SparePart[]>([])
  const [estSousGarantie, setEstSousGarantie] = useState(false)
  
  // Updated duration handling
  const [dureeAmount, setDureeAmount] = useState<number | string>(30)
  const [dureeUnit, setDureeUnit] = useState<'min' | 'h' | 'j'>('min')

  const [cout, setCout] = useState<number | string>(0)
  const [resultat, setResultat] = useState<EtatEquipement | ''>('')
  const [statutReparation, setStatutReparation] = useState<'reussi' | 'echoue' | 'temporaire' | ''>('')
  const [recommandation, setRecommandation] = useState('')
  const [photos, setPhotos] = useState<File[]>([])

  const addPiece = () => setPiecesRechange([...piecesRechange, { nom: '', sn: '' }])
  const removePiece = (idx: number) => setPiecesRechange(piecesRechange.filter((_, i) => i !== idx))
  const updatePiece = (idx: number, field: keyof SparePart, val: string) => {
    const next = [...piecesRechange]
    next[idx][field] = val
    setPiecesRechange(next)
  }

  const handlePhotoAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setPhotos([...photos, ...Array.from(e.target.files)])
    }
  }
  const removePhoto = (idx: number) => setPhotos(photos.filter((_, i) => i !== idx))

  // Calculation for backend (store as minutes)
  const totalMinutes = useMemo(() => {
    const amount = Number(dureeAmount) || 0
    if (dureeUnit === 'h') return amount * 60
    if (dureeUnit === 'j') return amount * 1440
    return amount
  }, [dureeAmount, dureeUnit])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!resultat) return

    const formData = new FormData()
    formData.append('diagnostic', diagnostic)
    formData.append('resultat', resultat)
    formData.append('nature_panne', naturePanne)
    formData.append('gravite', gravite)
    formData.append('actions_realisees', actionsRealisees)
    formData.append('pieces_rechange', JSON.stringify(piecesRechange))
    formData.append('est_sous_garantie', String(estSousGarantie))
    formData.append('duree_intervention', String(totalMinutes)) // Send as minutes
    formData.append('cout_intervention', String(Number(cout) || 0))
    formData.append('recommandation_technicien', recommandation)
    if (statutReparation) formData.append('statut_apres_reparation', statutReparation)
    
    photos.forEach(f => formData.append('photos', f))

    soumettre(formData, {
      onSuccess: () => {
        setTimeout(() => navigate('/technician/maintenance'), 1500)
      },
    })
  }

  if (isLoading) return <div className="p-20 text-center animate-pulse">Chargement du rapport...</div>
  if (isError || !rapport) return <div className="p-20 text-center">Rapport introuvable.</div>

  if (rapport.statut !== 'brouillon') {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <div className="bg-white rounded-3xl p-10 text-center border border-slate-100 shadow-sm">
          <div className="text-4xl mb-4">🔒</div>
          <h2 className="text-xl font-bold text-slate-800 mb-2">Rapport déjà soumis</h2>
          <p className="text-slate-500 mb-6">Ce rapport est en statut {rapport.statut} et ne peut plus être modifié.</p>
          <button onClick={() => navigate(-1)} className="px-8 py-3 bg-slate-800 text-white rounded-2xl font-medium">Retour</button>
        </div>
      </div>
    )
  }

  const totalCout = (rapport as any).total_cout_equipement ?? 0
  const valeurAchat = Number((rapport as any).valeur_achat ?? 0)

  return (
    <div className="p-6 max-w-4xl mx-auto pb-20">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="w-10 h-10 rounded-2xl border border-slate-200 flex items-center justify-center hover:bg-slate-50 transition-all">←</button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Rapport de Maintenance</h1>
            <p className="text-slate-500 text-sm font-medium">#{rapport.id} • {rapport.equipement}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-700 rounded-2xl border border-indigo-100">
          <Clock className="w-4 h-4" />
          <span className="text-xs font-bold uppercase tracking-widest">
            {dureeAmount} {dureeUnit.toUpperCase()}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            
            {/* Section 1: Diagnostic Technique */}
            <section className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6">
              <div className="flex items-center gap-2 text-slate-800 font-bold border-b border-slate-50 pb-4">
                <Activity className="w-5 h-5 text-indigo-500" />
                <h2>1. Diagnostic Technique</h2>
              </div>

              <div className="space-y-4">
                <label className="text-xs font-bold text-slate-500 uppercase">Nature de la panne</label>
                <div className="grid grid-cols-4 gap-3">
                  {natureOptions.map(opt => (
                    <button key={opt.value} type="button" onClick={() => setNaturePanne(opt.value as any)}
                      className={`flex flex-col items-center gap-2 p-3 rounded-2xl border-2 transition-all ${naturePanne === opt.value ? 'border-indigo-500 bg-indigo-50 shadow-inner' : 'border-slate-100 hover:border-slate-200'}`}>
                      <span className="text-xl">{opt.icon}</span>
                      <span className="text-[10px] font-bold">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase">Degré de gravité</label>
                  <select value={gravite} onChange={e => setGravite(e.target.value as any)}
                    className="w-full px-4 py-3 rounded-2xl bg-slate-50 border-none text-sm font-medium focus:ring-2 focus:ring-indigo-500">
                    {graviteOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase">Durée de l'intervention</label>
                  <div className="flex rounded-2xl overflow-hidden bg-slate-50 border border-slate-100">
                    <input
                      type="number"
                      value={dureeAmount}
                      onChange={e => setDureeAmount(e.target.value === '' ? '' : Number(e.target.value))}
                      className="flex-1 min-w-0 px-4 py-3 bg-transparent border-none text-sm font-medium focus:ring-0 focus:outline-none"
                    />
                    <select
                      value={dureeUnit}
                      onChange={e => setDureeUnit(e.target.value as any)}
                      className="bg-indigo-50 text-indigo-700 font-bold text-xs border-none border-l border-slate-200 px-3 py-2 focus:ring-0 focus:outline-none cursor-pointer"
                    >
                      {unitOptions.map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase">Observations détaillées</label>
                <textarea value={diagnostic} onChange={e => setDiagnostic(e.target.value)} required rows={3}
                  placeholder="Qu'avez-vous trouvé lors du démontage / test ?"
                  className="w-full px-4 py-4 rounded-2xl bg-slate-50 border-none text-sm focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-400" />
              </div>
            </section>

            {/* Section 2: Intervention & Pièces */}
            <section className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6">
              <div className="flex items-center gap-2 text-slate-800 font-bold border-b border-slate-50 pb-4">
                <PenTool className="w-5 h-5 text-emerald-500" />
                <h2>2. Détails de l'Intervention</h2>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase">Actions réalisées</label>
                <textarea value={actionsRealisees} onChange={e => setActionsRealisees(e.target.value)} rows={3}
                  placeholder="Ex: Nettoyage ventilateur, remplacement pâte thermique, réinstallation OS..."
                  className="w-full px-4 py-4 rounded-2xl bg-slate-50 border-none text-sm focus:ring-2 focus:ring-emerald-500" />
              </div>

              {/* Photos Section */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-500 uppercase">Photos de l'intervention</label>
                  <button type="button" onClick={() => fileInputRef.current?.click()} className="text-indigo-600 hover:text-indigo-800 flex items-center gap-1 text-xs font-bold">
                    <ImageIcon className="w-4 h-4" /> Ajouter des photos
                  </button>
                  <input type="file" multiple accept="image/*" ref={fileInputRef} onChange={handlePhotoAdd} className="hidden" />
                </div>
                {photos.length > 0 && (
                  <div className="flex gap-3 overflow-x-auto pb-2">
                    {photos.map((f, i) => (
                      <div key={i} className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200 flex-shrink-0 group">
                        <img src={URL.createObjectURL(f)} alt="preview" className="w-full h-full object-cover" />
                        <button type="button" onClick={() => removePhoto(i)} className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <CloseIcon className="w-5 h-5 text-white" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-500 uppercase">Pièces de rechange</label>
                  <button type="button" onClick={addPiece} className="text-indigo-600 hover:text-indigo-800 flex items-center gap-1 text-xs font-bold">
                    <Plus className="w-4 h-4" /> Ajouter une pièce
                  </button>
                </div>
                {piecesRechange.map((p, i) => (
                  <div key={i} className="flex gap-2 items-center animate-in fade-in slide-in-from-top-2">
                    <input placeholder="Nom de la pièce" value={p.nom} onChange={e => updatePiece(i, 'nom', e.target.value)}
                      className="flex-1 px-4 py-2 rounded-xl bg-slate-50 border-none text-xs" />
                    <input placeholder="Serial Number" value={p.sn} onChange={e => updatePiece(i, 'sn', e.target.value)}
                      className="flex-1 px-4 py-2 rounded-xl bg-slate-50 border-none text-xs" />
                    <button type="button" onClick={() => removePiece(i)} className="p-2 text-red-400 hover:bg-red-50 rounded-xl">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800">Sous garantie ?</p>
                    <p className="text-[10px] text-slate-500">Si oui, le coût ne sera pas débité du budget maintenance.</p>
                  </div>
                </div>
                <input type="checkbox" checked={estSousGarantie} onChange={e => setEstSousGarantie(e.target.checked)}
                  className="w-6 h-6 rounded-lg border-slate-300 text-indigo-600 focus:ring-indigo-500" />
              </div>
            </section>

            {/* Section 3: Bilan & Décision */}
            <section className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6">
              <div className="flex items-center gap-2 text-slate-800 font-bold border-b border-slate-50 pb-4">
                <Activity className="w-5 h-5 text-amber-500" />
                <h2>3. Bilan & Résultats</h2>
              </div>

              <div className="space-y-4">
                <label className="text-xs font-bold text-slate-500 uppercase">Conclusion finale</label>
                <div className="grid grid-cols-3 gap-3">
                  {etatOptions.map(opt => (
                    <button key={opt.value} type="button" onClick={() => setResultat(opt.value)}
                      className={`p-3 rounded-2xl border-2 text-[10px] font-bold transition-all ${resultat === opt.value ? opt.color + ' border-2 shadow-sm' : 'border-slate-50 text-slate-400'}`}>
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase">Coût Total (DT)</label>
                  <div className="relative">
                    <input type="number" value={cout} onChange={e => setCout(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full pl-4 pr-10 py-3 rounded-2xl bg-slate-50 border-none text-sm font-bold focus:ring-2 focus:ring-indigo-500" />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">DT</span>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase">Réparation</label>
                  <select value={statutReparation} onChange={e => setStatutReparation(e.target.value as any)}
                    className="w-full px-4 py-3 rounded-2xl bg-slate-50 border-none text-sm font-medium focus:ring-2 focus:ring-indigo-500">
                    <option value="">Sélectionner...</option>
                    {statutReparOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest text-amber-600">Avis du technicien (Conseil IT)</label>
                <textarea value={recommandation} onChange={e => setRecommandation(e.target.value)} rows={3}
                  placeholder="Ex: L'appareil est trop ancien, je recommande son remplacement."
                  className="w-full px-4 py-4 rounded-2xl bg-amber-50/50 border border-amber-100 text-sm italic focus:ring-2 focus:ring-amber-400" />
              </div>
            </section>

            <button type="submit" disabled={isPending || !resultat || !diagnostic.trim() || isSuccess}
              className="w-full py-5 bg-slate-900 text-white rounded-3xl font-bold shadow-xl shadow-slate-200 hover:bg-black transition-all disabled:opacity-50 disabled:translate-y-0 active:scale-[0.98]">
              {isPending ? 'Envoi du rapport...' : '🚀 Soumettre le Rapport Complet'}
            </button>

            {isSuccess && <div className="p-4 bg-green-50 text-green-700 rounded-2xl text-center font-bold animate-bounce">Rapport soumis avec succès !</div>}
            {error && <div className="p-4 bg-red-50 text-red-700 rounded-2xl text-center font-bold">Erreur lors de l'envoi.</div>}
          </form>
        </div>

        {/* Sidebar / Resume */}
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6 sticky top-6">
            <h3 className="font-bold text-slate-900">Résumé Technique</h3>
            
            <div className="space-y-4">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Équipement</p>
                <p className="text-sm font-bold text-slate-800">{rapport.equipement}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">État initial</p>
                <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${etatBadge[rapport.etat_initial] || 'bg-slate-100'}`}>
                  {rapport.etat_initial.toUpperCase()}
                </span>
              </div>
              <div className="space-y-2">
                <p className="text-[10px] font-bold text-slate-400 uppercase">Observations Initiales (IT)</p>
                <div className="p-4 bg-indigo-50/50 rounded-2xl text-[11px] text-indigo-900 leading-relaxed font-medium whitespace-pre-wrap border border-indigo-100/50">
                  {rapport.contenu || rapport.commentaire_it || 'Aucune observation enregistrée.'}
                </div>
              </div>
            </div>

            {valeurAchat > 0 && <CostBar total={totalCout + cout} valeur={valeurAchat} />}

            <div className="pt-4 border-t border-slate-50 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-500">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Période d'indispo</p>
                  <p className="text-sm font-bold text-slate-800">En cours</p>
                </div>
              </div>
              <p className="text-[10px] text-slate-400">
                La soumission du rapport validera l'intervention et mettra à jour l'état de l'équipement dans le catalogue.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default DiagnosticPage