import React, { useState, useEffect } from 'react';
import {
  AlertTriangle, ShieldCheck, CheckCircle2, XCircle,
  MessageSquare, Loader, Calendar, Filter
} from 'lucide-react';
import { PageHeader, SectionCard, Button, ConfirmDialog } from '@/components/ui';
import { scoringAPI } from '@/lib/api';
import { AbusRecord } from '@/types/retour.types';

const ResponsableAbus: React.FC = () => {
  const [abusList, setAbusList]           = useState<AbusRecord[]>([]);
  const [loading, setLoading]             = useState(true);
  const [filterContested, setFilterContested] = useState(false);
  const [loadingIds, setLoadingIds]       = useState<Record<number, string>>({});
  const [confirmModal, setConfirmModal]   = useState<{ isOpen: boolean; type: 'lever' | 'ignorer'; abusId: number | null }>({ isOpen: false, type: 'lever', abusId: null });

  // ─── Chargement initial ───────────────────────────────────────────────────
  const loadAbus = async () => {
    try {
      setLoading(true);
      const data = await scoringAPI.getAbusList();
      setAbusList(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAbus();
  }, []);

  // ─── Lever la restriction ─────────────────────────────────────────────────
  const handleLeverRestriction = async (abusId: number) => {
    setLoadingIds(prev => ({ ...prev, [abusId]: 'lever' }));
    try {
      await scoringAPI.leverRestriction(abusId);
      setAbusList(prev =>
        prev.map(a => a.id === abusId ? { ...a, est_actif: false } : a)
      );
    } catch (err) {
      console.error(err);
      alert('Erreur lors de la levée de la restriction.');
    } finally {
      setLoadingIds(prev => { const n = { ...prev }; delete n[abusId]; return n; });
    }
  };

  // ─── Ignorer la contestation ──────────────────────────────────────────────
  const handleIgnorerContestation = async (abusId: number) => {
    setLoadingIds(prev => ({ ...prev, [abusId]: 'ignorer' }));
    try {
      await scoringAPI.ignorerContestation(abusId);
      setAbusList(prev =>
        prev.map(a =>
          a.id === abusId ? { ...a, commentaire_contestation: null } : a
        )
      );
    } catch (err) {
      console.error(err);
      alert('Erreur lors de la suppression de la contestation.');
    } finally {
      setLoadingIds(prev => { const n = { ...prev }; delete n[abusId]; return n; });
    }
  };

  // ─── Modals Execute ───────────────────────────────────────────────────────
  const executeConfirmAction = () => {
    if (confirmModal.abusId === null) return;
    if (confirmModal.type === 'lever') {
      handleLeverRestriction(confirmModal.abusId);
    } else {
      handleIgnorerContestation(confirmModal.abusId);
    }
    setConfirmModal(prev => ({ ...prev, isOpen: false }));
  };

  // ─── Filtre ───────────────────────────────────────────────────────────────
  const filtered = filterContested
    ? abusList.filter(a => a.commentaire_contestation && a.est_actif)
    : abusList;

  // ─── Loader global ────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader className="animate-spin text-indigo-600" size={32} />
      </div>
    );
  }

  // ─── Rendu ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      <PageHeader
        title="Gestion des Comportements Abusifs"
        subtitle="Suivi des avertissements, blocages et contestations"
        breadcrumb={['Administration', 'Scoring', 'Abus']}
      />

      {/* Barre de filtre */}
      <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
        <div className="flex items-center gap-4">
          <Button
            variant={filterContested ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setFilterContested(!filterContested)}
            icon={<Filter size={14} />}
          >
            Voir les contestations uniquement
          </Button>
        </div>
        <div className="text-xs text-slate-400 font-medium">
          {filtered.length} enregistrement(s) trouvé(s)
        </div>
      </div>

      {/* Liste */}
      <div className="grid grid-cols-1 gap-4">
        {filtered.map((abus) => {
          const isProcessing = loadingIds[abus.id];

          return (
            <SectionCard key={abus.id}>
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">

                {/* Infos abus */}
                <div className="flex items-start gap-4">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                    abus.type_abus.includes('blocage')
                      ? 'bg-rose-100 text-rose-600'
                      : 'bg-amber-100 text-amber-600'
                  }`}>
                    <AlertTriangle size={24} />
                  </div>

                  <div className="space-y-3 flex-1">
                    {/* En-tête utilisateur + badge statut */}
                    <div className="flex items-center justify-between">
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-slate-800 leading-tight">
                          {abus.utilisateur_nom}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">
                          {abus.utilisateur_email}
                        </span>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-tighter ${
                        abus.est_actif
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}>
                        {abus.est_actif ? 'Actif' : 'Réglé'}
                      </span>
                    </div>

                    {/* Type + raison */}
                    <div>
                      <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        {abus.type_display}
                      </h4>
                      <p className="text-sm text-slate-600 mt-1 font-medium bg-slate-50 p-3 rounded-lg border border-slate-100 italic">
                        "{abus.raison}"
                      </p>
                    </div>

                    {/* Bloc contestation */}
                    {abus.commentaire_contestation && (
                      <div className="mt-4 p-4 bg-indigo-50 border border-indigo-100 rounded-xl relative">
                        <div className="absolute -top-2.5 left-4 bg-white px-2 text-[10px] font-bold text-indigo-600 border border-indigo-100 rounded-md flex items-center gap-1">
                          <MessageSquare size={10} /> Message de l'utilisateur
                        </div>
                        <p className="text-xs text-indigo-900 leading-relaxed font-medium">
                          {abus.commentaire_contestation}
                        </p>
                        <p className="text-[10px] text-indigo-400 mt-2">
                          Envoyé le {new Date(abus.date_debut).toLocaleDateString()}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-row lg:flex-col gap-2 shrink-0">
                  {abus.est_actif && (
                    <>
                      {/* ✅ Lever la restriction */}
                      <Button
                        variant="success"
                        size="sm"
                        className="w-full lg:w-44"
                        icon={
                          isProcessing === 'lever'
                            ? <Loader size={14} className="animate-spin" />
                            : <ShieldCheck size={14} />
                        }
                        onClick={() => setConfirmModal({ isOpen: true, type: 'lever', abusId: abus.id })}
                        disabled={!!isProcessing}
                      >
                        {isProcessing === 'lever' ? 'Traitement...' : 'Lever la restriction'}
                      </Button>

                      {/* ✅ Ignorer la contestation (affiché seulement s'il y a une contestation) */}
                      {abus.commentaire_contestation && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full lg:w-44 text-rose-600 hover:bg-rose-50 border border-rose-100"
                          icon={
                            isProcessing === 'ignorer'
                              ? <Loader size={14} className="animate-spin" />
                              : <XCircle size={14} />
                          }
                          onClick={() => setConfirmModal({ isOpen: true, type: 'ignorer', abusId: abus.id })}
                          disabled={!!isProcessing}
                        >
                          {isProcessing === 'ignorer' ? 'Traitement...' : 'Ignorer la contestation'}
                        </Button>
                      )}
                    </>
                  )}

                  <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-auto ml-auto lg:ml-0 font-medium">
                    <Calendar size={12} />
                    Depuis le {new Date(abus.date_debut).toLocaleDateString()}
                  </div>
                </div>

              </div>
            </SectionCard>
          );
        })}

        {/* État vide */}
        {filtered.length === 0 && (
          <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-slate-200">
            <CheckCircle2 size={48} className="mx-auto text-emerald-200 mb-4" />
            <h3 className="text-lg font-bold text-slate-800">
              Aucun comportement abusif détecté
            </h3>
            <p className="text-sm text-slate-500">
              Tous vos utilisateurs se comportent bien pour le moment.
            </p>
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
        onConfirm={executeConfirmAction}
        title={confirmModal.type === 'lever' ? 'Lever la restriction' : 'Ignorer la contestation'}
        message={
          confirmModal.type === 'lever'
            ? 'Êtes-vous sûr de vouloir lever cette restriction ? Cette action est immédiate.'
            : 'Êtes-vous sûr de vouloir ignorer cette contestation ? Cette action supprimera le message.'
        }
        confirmText={confirmModal.type === 'lever' ? 'Oui, lever' : 'Oui, ignorer'}
        variant="primary"
      />
    </div>
  );
};

export default ResponsableAbus;