// src/pages/it-manager/RetourDetail.tsx
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, CheckCircle2, XCircle, AlertTriangle,
  Monitor, Calendar, QrCode,  Loader2, Camera
} from 'lucide-react';
import { PageHeader, SectionCard, Button } from '@/components/ui';
import { getRetourDetail } from '@/services/retourApi';
import type { RetourDetail } from '@/types/retour.types';
import { cn } from '@/lib/utils';

const ETAT_CONFIG = {
  bon: { label: 'Bon état', color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200', icon: '' },
  reparer: { label: 'À réparer', color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200', icon: '' },
  hs: { label: 'Hors service', color: 'text-rose-700', bg: 'bg-rose-50 border-rose-200', icon: '' },
};

const formatDate = (d: string) =>
  new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });

const RetourDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<RetourDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    getRetourDetail(Number(id))
      .then(setDetail)
      .catch((err) => setError(err.response?.data?.detail || 'Retour introuvable.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-96 gap-4">
        <Loader2 size={32} className="text-indigo-500 animate-spin" />
        <p className="text-sm text-slate-400">Chargement du retour...</p>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="flex flex-col items-center justify-center min-h-96 gap-4">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 flex items-center justify-center text-2xl">😕</div>
        <p className="text-base font-bold text-slate-700">{error || 'Retour introuvable'}</p>
        <Button variant="ghost" onClick={() => navigate('/it-manager/returns/list')}>
          <ArrowLeft size={14} /> Retour à la liste
        </Button>
      </div>
    );
  }

  const etatCfg = ETAT_CONFIG[detail.etat] ?? ETAT_CONFIG.bon;
  const checkedCount = detail.checklist_validation.filter((c) => c.ok).length;
  const totalCheck = detail.checklist_validation.length;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <PageHeader
        title={`Détail retour #${detail.id}`}
        subtitle={`Équipement : ${detail.location_info.equipment_nom}`}
        breadcrumb={['IT Management', 'Retours', `#${detail.id}`]}
      />

      {/* Back + action buttons */}
      <div className="flex items-center gap-3 flex-wrap">
        <button
          onClick={() => navigate('/it-manager/returns/list')}
          className="flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors"
        >
         <ArrowLeft size={14} /> Retour à la liste
        </button>
        <div className="ml-auto flex gap-3">
          <button
            onClick={() =>
              navigate('/it-manager/returns', {
                state: { locationData: detail.location_info },
              })
            }
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold hover:bg-violet-700 transition-all shadow-md shadow-violet-100"
          >
            <QrCode size={14} /> Scanner l'équipement
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ── Main details ────────────────────────────────── */}
        <div className="lg:col-span-2 space-y-6">

          {/* État équipement */}
          <SectionCard title="Résumé du retour" subtitle="Résultat de l'inspection">
            <div className="p-6 space-y-4">
              {/* État badge */}
              <div className={cn('inline-flex items-center gap-3 px-5 py-3 rounded-2xl border-2 text-base font-black', etatCfg.bg, etatCfg.color)}>
                <span className="text-2xl">{etatCfg.icon}</span>
                {etatCfg.label}
              </div>

              {detail.a_degradation && (
                <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-2xl">
                  <AlertTriangle size={18} className="text-amber-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-amber-800">Dégradation constatée</p>
                    {detail.commentaire && (
                      <p className="text-xs text-amber-700 mt-1 leading-relaxed">{detail.commentaire}</p>
                    )}
                  </div>
                </div>
              )}

              {detail.commentaire && !detail.a_degradation && (
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-1">Commentaire</p>
                  <p className="text-sm text-slate-700">{detail.commentaire}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <p className="text-[10px] text-slate-400 font-black uppercase tracking-wide mb-1">Date de retour</p>
                  <p className="text-sm font-bold text-slate-800">{formatDate(detail.date_retour)}</p>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <p className="text-[10px] text-slate-400 font-black uppercase tracking-wide mb-1">Validé par</p>
                  <p className="text-sm font-bold text-slate-800">{detail.valide_par_name || '—'}</p>
                </div>
              </div>
            </div>
          </SectionCard>

          {/* Checklist */}
          <SectionCard
            title="Checklist d'inspection"
            subtitle={`${checkedCount} / ${totalCheck} points vérifiés`}
          >
            <div className="p-6 space-y-3">
              {/* Progress bar */}
              <div className="w-full bg-slate-100 rounded-full h-2 mb-4">
                <div
                  className="bg-gradient-to-r from-indigo-500 to-emerald-500 h-2 rounded-full transition-all"
                  style={{ width: `${totalCheck > 0 ? (checkedCount / totalCheck) * 100 : 0}%` }}
                />
              </div>
              {detail.checklist_validation.map((item, i) => (
                <div
                  key={i}
                  className={cn(
                    'flex items-center gap-3 p-3.5 rounded-xl border transition-colors',
                    item.ok ? 'bg-emerald-50/50 border-emerald-100' : 'bg-rose-50/40 border-rose-100',
                  )}
                >
                  {item.ok ? (
                    <CheckCircle2 size={16} className="text-emerald-500 flex-shrink-0" />
                  ) : (
                    <XCircle size={16} className="text-rose-400 flex-shrink-0" />
                  )}
                  <span className={cn('text-sm font-medium', item.ok ? 'text-slate-700' : 'text-slate-500')}>
                    {item.label}
                  </span>
                  <span className={cn('ml-auto text-[10px] font-black uppercase tracking-wide px-2 py-0.5 rounded-full', item.ok ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-600')}>
                    {item.ok ? 'OK' : 'Non conforme'}
                  </span>
                </div>
              ))}
            </div>
          </SectionCard>

          {/* Photos */}
          {detail.photos.length > 0 && (
            <SectionCard title="Photos de dégradation" subtitle={`${detail.photos.length} photo(s) jointe(s)`}>
              <div className="p-6 grid grid-cols-2 md:grid-cols-3 gap-4">
                {detail.photos.map((photo) => {
                  const finalUrl = (photo.image && !photo.image.startsWith('http')) 
                    ? `http://localhost:8000${photo.image}` 
                    : photo.image;
                  
                  return (
                    <a key={photo.id} href={finalUrl} target="_blank" rel="noopener noreferrer">
                      <div className="aspect-square rounded-2xl overflow-hidden border border-slate-100 shadow-sm hover:shadow-md transition-shadow group relative">
                        <img
                          src={finalUrl}
                          alt={`Photo ${photo.id}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                          <Camera size={20} className="text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </div>
                    </a>
                  );
                })}
              </div>
            </SectionCard>
          )}
        </div>

        {/* ── Sidebar ─────────────────────────────────────── */}
        <div className="space-y-4">
          {/* Equip info */}
          <SectionCard title="Équipement">
            <div className="p-5 space-y-3">
              <div className="w-full aspect-square max-h-32 rounded-2xl bg-gradient-to-br from-indigo-50 to-violet-50 flex flex-col items-center justify-center gap-2 border border-indigo-100">
                <Monitor size={36} className="text-indigo-400" />
                <p className="text-[10px] font-black uppercase tracking-widest text-indigo-400">{detail.location_info.equipment_statut}</p>
              </div>
              <div className="space-y-2 pt-1">
                <p className="text-sm font-black text-slate-800">{detail.location_info.equipment_nom}</p>
                <p className="text-xs text-slate-500 font-mono">{detail.location_info.equipment_modele}</p>
              </div>
            </div>
          </SectionCard>

          {/* Employee / Client */}
          <SectionCard title={detail.location_info.location_type === 'externe' ? 'Client' : 'Employé'}>
            <div className="p-5 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center text-white font-black text-sm flex-shrink-0">
                  {(detail.location_info.employee_name || detail.location_info.employee_email || 'U').split(' ').slice(0, 2).map((w) => (w ? w[0] : '')).join('').toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    {detail.location_info.employee_name || detail.location_info.employee_email}
                  </p>
                  <p className="text-[10px] text-slate-400 font-semibold">{detail.location_info.location_type === 'externe' ? 'Client externe' : detail.location_info.employee_email}</p>
                </div>
              </div>
            </div>
          </SectionCard>

          {/* Caution (Only for External) */}
          {detail.location_info.location_type === 'externe' && (
            <SectionCard title="Caution">
              <div className="p-5 space-y-3">
                <div className="bg-indigo-600 rounded-2xl p-4 text-white">
                  <p className="text-[10px] font-black uppercase tracking-widest opacity-70 mb-1">Montant bloqué</p>
                  <p className="text-2xl font-black">{parseFloat(detail.location_info.caution_montant).toFixed(2)} DT</p>
                </div>
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-xs text-slate-500 font-semibold">Retenue</span>
                  <span className="text-sm font-black text-rose-600">{parseFloat(detail.caution_retenue).toFixed(2)} DT</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-emerald-50 rounded-xl border border-emerald-100">
                  <span className="text-xs text-slate-500 font-semibold">Remboursement</span>
                  <span className="text-sm font-black text-emerald-700">
                    {(parseFloat(detail.location_info.caution_montant) - parseFloat(detail.caution_retenue)).toFixed(2)} DT
                  </span>
                </div>
              </div>
            </SectionCard>
          )}

          {/* Location period */}
          <SectionCard title="Période">
            <div className="p-5 space-y-2">
              <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl border border-slate-100">
                <Calendar size={14} className="text-indigo-400" />
                <div>
                  <p className="text-[10px] text-slate-400 uppercase font-black tracking-wide">Du</p>
                  <p className="text-xs font-bold text-slate-700">{formatDate(detail.location_info.start_date)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl border border-slate-100">
                <Calendar size={14} className="text-rose-400" />
                <div>
                  <p className="text-[10px] text-slate-400 uppercase font-black tracking-wide">Au</p>
                  <p className="text-xs font-bold text-slate-700">{formatDate(detail.location_info.end_date)}</p>
                </div>
              </div>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
};

export default RetourDetailPage;
