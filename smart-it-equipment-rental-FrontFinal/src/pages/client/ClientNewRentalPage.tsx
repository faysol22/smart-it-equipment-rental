// src/pages/client/ClientNewRentalPage.tsx
// Sprint 4 — US 4.0 / 4.1 / 4.2 — Nouvelle demande de location externe

import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Package, Calendar, Truck, Calculator,
  CheckCircle, AlertCircle, Loader2, Plus, Minus, Search,
} from 'lucide-react';
import { getEquipmentCatalog } from '@/services/AdminApi';
import {
  checkDisponibilite, createDemande, simulerTarif,
  EquipementSelection,
} from '@/services/locationExterneApi';
import type { Equipment } from '@/types';

// ── Helpers ──────────────────────────────────────────────────────────────────
const fmt = (n: number) => n.toFixed(2) + ' dt';
const today = () => new Date().toISOString().split('T')[0];

// ── Step indicator ────────────────────────────────────────────────────────────
const Steps: React.FC<{ current: number }> = ({ current }) => {
  const steps = ['Équipements', 'Dates', 'Récapitulatif'];
  return (
    <div className="flex items-center gap-0 mb-8">
      {steps.map((s, i) => (
        <React.Fragment key={i}>
          <div className="flex items-center gap-2">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
              i < current ? 'bg-indigo-600 text-white' :
              i === current ? 'bg-indigo-600 text-white ring-4 ring-indigo-100' :
              'bg-slate-100 text-slate-400'
            }`}>
              {i < current ? <CheckCircle size={14} /> : i + 1}
            </div>
            <span className={`text-xs font-semibold hidden sm:block ${i === current ? 'text-indigo-700' : i < current ? 'text-indigo-500' : 'text-slate-400'}`}>{s}</span>
          </div>
          {i < steps.length - 1 && (
            <div className={`flex-1 h-0.5 mx-3 rounded-full ${i < current ? 'bg-indigo-400' : 'bg-slate-200'}`} />
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

// ── Devis card ────────────────────────────────────────────────────────────────
const DevisCard: React.FC<{ devis: any }> = ({ devis }) => (
  <div className="bg-gradient-to-br from-indigo-50 to-cyan-50 rounded-2xl border border-indigo-100 p-5 space-y-2">
    <p className="text-xs font-bold text-indigo-700 uppercase tracking-wider mb-3">Estimation du devis</p>
    {[
      { l: 'Montant de base HT', v: fmt(devis.montant_base_ht) },
      { l: `Remise (${devis.remise_pct}%)`, v: devis.remise_pct > 0 ? `-${fmt(devis.montant_base_ht * devis.remise_pct / 100)}` : '—' },
      { l: 'Frais de livraison', v: fmt(devis.frais_livraison) },
      { l: 'Montant HT', v: fmt(devis.montant_ht), bold: true },
      { l: `TVA (${devis.taux_tva}%)`, v: fmt(devis.montant_tva) },
    ].map(({ l, v, bold }) => (
      <div key={l} className="flex justify-between text-xs">
        <span className="text-slate-500">{l}</span>
        <span className={bold ? 'font-bold text-slate-800' : 'text-slate-700'}>{v}</span>
      </div>
    ))}
    <div className="border-t border-indigo-200 pt-3 flex justify-between">
      <span className="text-sm font-bold text-indigo-800">Total TTC</span>
      <span className="text-sm font-black text-indigo-700">{fmt(devis.montant_ttc)}</span>
    </div>
    <div className="flex justify-between text-xs">
      <span className="text-slate-500">Caution (30%)</span>
      <span className="font-semibold text-amber-700">{fmt(devis.montant_caution)}</span>
    </div>
    {devis.tarif_nom && (
      <div className="mt-2 text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
        ✓ Tarif appliqué : <strong>{devis.tarif_nom}</strong>
      </div>
    )}
  </div>
);

// ── Main page ─────────────────────────────────────────────────────────────────
const ClientNewRentalPage: React.FC = () => {
  const navigate = useNavigate();

  // Wizard state
  const [step, setStep] = React.useState(0);

  // Step 0 — Equipment picker
  const [catalog, setCatalog] = React.useState<Equipment[]>([]);
  const [catalogLoading, setCatalogLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [selected, setSelected] = React.useState<Record<number, number>>({}); // id → qty

  // Step 1 — Dates
  const [dateDebut, setDateDebut] = React.useState('');
  const [dateFin, setDateFin]   = React.useState('');
  const [frais, setFrais]       = React.useState(0);
  const [dispo, setDispo]       = React.useState<Record<number, boolean>>({});
  const [dispoLoading, setDispoLoading] = React.useState(false);
  const [tarifSim, setTarifSim] = React.useState<any>(null);

  // Step 2 — Recap & submit
  const [devis, setDevis]     = React.useState<any>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState('');

  // Load catalog once
  React.useEffect(() => {
    getEquipmentCatalog({ statut: 'DISPONIBLE', visibilite_client: true })
      .then(r => {
        const data = Array.isArray(r.data) ? r.data : r.data?.results ?? [];
        setCatalog(data.filter((e: Equipment) => ['CLIENT', 'BOTH'].includes(e.visibilite)));
      })
      .finally(() => setCatalogLoading(false));
  }, []);

  const filtered = catalog.filter(e =>
    !search || e.nom?.toLowerCase().includes(search.toLowerCase()) || e.marque?.toLowerCase().includes(search.toLowerCase())
  );

  const addEq  = (id: number) => setSelected(p => ({ ...p, [id]: (p[id] ?? 0) + 1 }));
  const removeEq = (id: number) => setSelected(p => { const n = { ...p }; if ((n[id] ?? 0) <= 1) delete n[id]; else n[id]--; return n; });

  const selectedCount = Object.keys(selected).length;

  // Check availability + simulate tarif when moving to step 2
  const proceedToDates = () => setStep(1);

  const checkAndProceed = async () => {
    if (!dateDebut || !dateFin) return;
    const eqIds = Object.keys(selected).map(Number);
    setDispoLoading(true);
    try {
      const r = await checkDisponibilite(eqIds, dateDebut, dateFin);
      setDispo(r.data.disponibilite);
      const duree = (new Date(dateFin).getTime() - new Date(dateDebut).getTime()) / 86400000;
      const sim = await simulerTarif(duree, dateDebut);
      setTarifSim(sim.data);
      setStep(2);
    } catch {
      alert('Erreur lors de la vérification de disponibilité.');
    } finally {
      setDispoLoading(false);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setSubmitError('');
    const equipements: EquipementSelection[] = Object.entries(selected).map(([id, qty]) => ({
      equipement_id: Number(id),
      quantite: qty,
    }));
    try {
      const r = await createDemande({ equipements, date_debut: dateDebut, date_fin: dateFin, frais_livraison: frais });
      setDevis(r.data.devis);
      navigate(`/client/rentals/${r.data.location.id}`);
    } catch (e: any) {
      setSubmitError(e?.response?.data?.error || 'Une erreur est survenue.');
    } finally {
      setSubmitting(false);
    }
  };

  const indispo = Object.entries(dispo).filter(([, ok]) => !ok).map(([id]) => {
    const eq = catalog.find(e => String(e.id) === id);
    return eq?.nom ?? `#${id}`;
  });

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="max-w-4xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={() => navigate('/client/rentals')} className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors text-slate-500">
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-2xl font-black text-slate-900">Nouvelle demande de location</h1>
          <p className="text-sm text-slate-400 mt-0.5">Sélectionnez vos équipements et choisissez vos dates</p>
        </div>
      </div>

      <Steps current={step} />

      {/* ── STEP 0 — Equipment picker ── */}
      {step === 0 && (
        <div className="space-y-4">
          {/* Search */}
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Rechercher un équipement…"
              className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 shadow-sm"
            />
          </div>

          {/* Selected summary */}
          {selectedCount > 0 && (
            <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-indigo-700">
                {selectedCount} équipement{selectedCount > 1 ? 's' : ''} sélectionné{selectedCount > 1 ? 's' : ''}
              </p>
              <button
                onClick={proceedToDates}
                className="text-sm font-bold bg-indigo-600 text-white px-4 py-1.5 rounded-lg hover:bg-indigo-700 transition-colors"
              >
                Continuer →
              </button>
            </div>
          )}

          {catalogLoading ? (
            <div className="py-16 flex flex-col items-center gap-3 text-slate-400">
              <Loader2 size={28} className="animate-spin text-indigo-400" />
              <span className="text-sm">Chargement du catalogue…</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map(eq => {
                const qty = selected[Number(eq.id)] ?? 0;
                return (
                  <div
                    key={eq.id}
                    className={`bg-white rounded-2xl border p-4 shadow-sm hover:shadow-md transition-all ${qty > 0 ? 'border-indigo-300 ring-2 ring-indigo-100' : 'border-slate-100'}`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-50 to-cyan-50 flex items-center justify-center mb-3">
                      <Package size={18} className="text-indigo-500" />
                    </div>
                    <p className="text-sm font-bold text-slate-800 leading-tight">{eq.nom}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{eq.marque} · {eq.modele}</p>
                    <p className="text-xs text-slate-400">{eq.categorie?.nom ?? 'Non classé'}</p>
                    <div className="flex items-center justify-between mt-3">
                      <p className="text-sm font-black text-indigo-600">{eq.prix} dt<span className="text-xs font-normal text-slate-400">/j</span></p>
                      <div className="flex items-center gap-2">
                        {qty > 0 && (
                          <>
                            <button onClick={() => removeEq(Number(eq.id))} className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-600 flex items-center justify-center transition-colors"><Minus size={13} /></button>
                            <span className="text-sm font-bold text-indigo-700 w-4 text-center">{qty}</span>
                          </>
                        )}
                        <button onClick={() => addEq(Number(eq.id))} className="w-7 h-7 rounded-lg bg-indigo-100 hover:bg-indigo-200 text-indigo-700 flex items-center justify-center transition-colors"><Plus size={13} /></button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {selectedCount > 0 && (
            <div className="flex justify-end">
              <button onClick={proceedToDates} className="flex items-center gap-2 bg-indigo-600 text-white text-sm font-bold px-6 py-3 rounded-xl hover:bg-indigo-700 transition-colors shadow-sm">
                <Calendar size={16} /> Choisir les dates →
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── STEP 1 — Dates ── */}
      {step === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-5">
            <p className="text-base font-bold text-slate-800 flex items-center gap-2"><Calendar size={18} className="text-indigo-500" /> Période de location</p>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">Date de début</label>
              <input type="date" min={today()} value={dateDebut} onChange={e => setDateDebut(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300" />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">Date de fin</label>
              <input type="date" min={dateDebut || today()} value={dateFin} onChange={e => setDateFin(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300" />
            </div>

            {dateDebut && dateFin && new Date(dateFin) > new Date(dateDebut) && (
              <div className="bg-indigo-50 rounded-xl px-4 py-3 text-sm text-indigo-700 font-semibold">
                Durée : {Math.ceil((new Date(dateFin).getTime() - new Date(dateDebut).getTime()) / 86400000)} jour(s)
              </div>
            )}



            <div className="flex gap-3 pt-2">
              <button onClick={() => setStep(0)} className="flex-1 border border-slate-200 text-slate-600 text-sm font-semibold py-2.5 rounded-xl hover:bg-slate-50 transition-colors">← Retour</button>
              <button
                onClick={checkAndProceed}
                disabled={!dateDebut || !dateFin || dispoLoading}
                className="flex-1 bg-indigo-600 text-white text-sm font-bold py-2.5 rounded-xl hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {dispoLoading ? <><Loader2 size={15} className="animate-spin" /> Vérification…</> : <><Calculator size={15} /> Calculer le devis →</>}
              </button>
            </div>
          </div>

          {/* Selected equipments recap */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
            <p className="text-sm font-bold text-slate-800 mb-4">Équipements sélectionnés</p>
            <div className="space-y-3">
              {Object.entries(selected).map(([id, qty]) => {
                const eq = catalog.find(e => String(e.id) === id);
                return eq ? (
                  <div key={id} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">{eq.nom}</p>
                      <p className="text-xs text-slate-400">{eq.marque} · {eq.prix} dt/j</p>
                    </div>
                    <span className="text-sm font-bold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-lg">×{qty}</span>
                  </div>
                ) : null;
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── STEP 2 — Recap ── */}
      {step === 2 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left — summary */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
            <p className="text-base font-bold text-slate-800">Récapitulatif de la demande</p>

            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Période</span>
                <span className="font-semibold text-slate-800">{dateDebut} → {dateFin}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Équipements</span>
                <span className="font-semibold text-slate-800">{selectedCount}</span>
              </div>
            </div>

            {/* Availability result */}
            {indispo.length > 0 ? (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3">
                <div className="flex items-center gap-2 text-rose-700 font-semibold text-sm mb-1">
                  <AlertCircle size={15} /> Équipements indisponibles
                </div>
                {indispo.map(n => <p key={n} className="text-xs text-rose-600">• {n}</p>)}
                <button onClick={() => setStep(1)} className="mt-3 text-xs text-rose-700 font-bold underline">← Modifier les dates</button>
              </div>
            ) : (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center gap-2 text-emerald-700 text-sm font-semibold">
                <CheckCircle size={15} /> Tous les équipements sont disponibles ✓
              </div>
            )}

            {/* Tarif sim */}
            {tarifSim?.tarif_applicable && (
              <div className="text-xs bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-amber-700">
                💡 Remise applicable : <strong>{tarifSim.remise_pct}%</strong> ({tarifSim.tarif_applicable.nom})
              </div>
            )}

            {submitError && (
              <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-3 text-sm text-rose-700 flex items-center gap-2">
                <AlertCircle size={15} /> {submitError}
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button onClick={() => setStep(1)} className="flex-1 border border-slate-200 text-slate-600 text-sm font-semibold py-2.5 rounded-xl hover:bg-slate-50 transition-colors">← Retour</button>
              <button
                onClick={handleSubmit}
                disabled={submitting || indispo.length > 0}
                className="flex-1 bg-indigo-600 text-white text-sm font-bold py-2.5 rounded-xl hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {submitting ? <><Loader2 size={15} className="animate-spin" /> Envoi…</> : '✅ Soumettre la demande'}
              </button>
            </div>
          </div>

          {/* Right — devis preview (estimated) */}
          <div>
            {tarifSim && (
              <DevisCard devis={{
                montant_base_ht: Object.entries(selected).reduce((sum, [id, qty]) => {
                  const eq = catalog.find(e => String(e.id) === id);
                  const duree = Math.ceil((new Date(dateFin).getTime() - new Date(dateDebut).getTime()) / 86400000);
                  return sum + (eq ? Number(eq.prix) * qty * duree : 0);
                }, 0),
                remise_pct: tarifSim.remise_pct,
                tarif_nom: tarifSim.tarif_applicable?.nom ?? null,
                frais_livraison: frais,
                montant_ht: Object.entries(selected).reduce((sum, [id, qty]) => {
                  const eq = catalog.find(e => String(e.id) === id);
                  const duree = Math.ceil((new Date(dateFin).getTime() - new Date(dateDebut).getTime()) / 86400000);
                  const base = eq ? Number(eq.prix) * qty * duree : 0;
                  return sum + base * (1 - tarifSim.remise_pct / 100) + frais;
                }, 0),
                taux_tva: 2,
                montant_tva: Object.entries(selected).reduce((sum, [id, qty]) => {
                  const eq = catalog.find(e => String(e.id) === id);
                  const duree = Math.ceil((new Date(dateFin).getTime() - new Date(dateDebut).getTime()) / 86400000);
                  const base = eq ? Number(eq.prix) * qty * duree : 0;
                  const ht = base * (1 - tarifSim.remise_pct / 100) + frais;
                  return sum + ht * 0.02;
                }, 0),
                montant_ttc: Object.entries(selected).reduce((sum, [id, qty]) => {
                  const eq = catalog.find(e => String(e.id) === id);
                  const duree = Math.ceil((new Date(dateFin).getTime() - new Date(dateDebut).getTime()) / 86400000);
                  const base = eq ? Number(eq.prix) * qty * duree : 0;
                  const ht = base * (1 - tarifSim.remise_pct / 100) + frais;
                  return sum + ht * 1.02;
                }, 0),
                montant_caution: Object.entries(selected).reduce((sum, [id, qty]) => {
                  const eq = catalog.find(e => String(e.id) === id);
                  const duree = Math.ceil((new Date(dateFin).getTime() - new Date(dateDebut).getTime()) / 86400000);
                  const base = eq ? Number(eq.prix) * qty * duree : 0;
                  const ht = base * (1 - tarifSim.remise_pct / 100) + frais;
                  return sum + ht * 0.30;
                }, 0),
                duree_jours: Math.ceil((new Date(dateFin).getTime() - new Date(dateDebut).getTime()) / 86400000),
              }} />
            )}
            <p className="text-[11px] text-slate-400 mt-2 text-center">* Estimation — le devis exact sera calculé après soumission</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClientNewRentalPage;
