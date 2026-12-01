// src/pages/it-manager/RetardDashboard.tsx
// SCRUM-58 : Tableau de bord stratégique des retards + alertes escalade

import React, { useEffect, useState, useCallback } from 'react';
import {
  notificationService,
  RetardDashboard,
  RetardItem,
  ALERTE_COLOR,
  Notification,
} from '@/services/notificationService';
import { 
  Clock, AlertTriangle, ShieldAlert, Zap, 
  RefreshCw, Search, Filter, Loader2, 
  ChevronRight, Calendar, User, Monitor,
  Bell, History, CheckCircle2, MoreHorizontal
} from 'lucide-react';
import { PageHeader, SectionCard, Button, Badge } from '@/components/ui';
import { cn, formatDate } from '@/lib/utils';

type NiveauAlerte = 'ALERTE' | 'ESCALADE' | 'CRITIQUE';

const NIVEAU_CONFIG: Record<NiveauAlerte, { label: string; icon: any; color: string; bg: string; border: string; glow: string; rowBg: string }> = {
  ALERTE: { 
    label: 'Retard J+1', 
    icon: AlertTriangle, 
    color: 'text-amber-600', 
    bg: 'bg-amber-50', 
    border: 'border-amber-200',
    glow: 'shadow-amber-100',
    rowBg: 'bg-rose-50/10 hover:bg-rose-50/30 transition-colors'
  },
  ESCALADE: { 
    label: 'Escalade J+3', 
    icon: ShieldAlert, 
    color: 'text-orange-600', 
    bg: 'bg-orange-50', 
    border: 'border-orange-200',
    glow: 'shadow-orange-100',
    rowBg: 'bg-rose-50/40 hover:bg-rose-50/70 transition-colors'
  },
  CRITIQUE: { 
    label: 'Critique J+7', 
    icon: Zap, 
    color: 'text-rose-600', 
    bg: 'bg-rose-50', 
    border: 'border-rose-200',
    glow: 'shadow-rose-100',
    rowBg: 'bg-rose-100/60 hover:bg-rose-100/90 transition-colors'
  },
};

export default function RetardDashboardPage() {
  const [dashboard, setDashboard] = useState<RetardDashboard | null>(null);
  const [notifs, setNotifs]       = useState<Notification[]>([]);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'notifs'>('dashboard');
  const [filterNiveau, setFilterNiveau] = useState<NiveauAlerte | 'all'>('all');
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    
    try {
      const [dash, notifRes] = await Promise.all([
        notificationService.getRetardDashboard(),
        notificationService.getMesNotifications({ per_page: 50 }),
      ]);
      setDashboard(dash);
      const retardNotifs = notifRes.results.filter((n) =>
        ['RETARD_J1', 'RETARD_J3', 'RETARD_J7'].includes(n.type_notif)
      );
      setNotifs(retardNotifs);
    } catch (e) {
      console.error("Erreur lors du chargement des retards", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filteredRetards = dashboard?.retards.filter((r) =>
    filterNiveau === 'all' ? true : r.niveau_alerte === filterNiveau
  ) ?? [];

  if (loading) return (
    <div className="min-h-[400px] flex flex-col items-center justify-center gap-4">
      <Loader2 size={32} className="text-indigo-600 animate-spin" />
      <p className="text-slate-400 font-medium animate-pulse">Analyse des retours en cours...</p>
    </div>
  );

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* ── Header ── */}
      <PageHeader
        title="Centre de Surveillance des Retards"
        subtitle="Suivi stratégique des retours d'équipement et escalades automatiques"
        breadcrumb={['IT Management', 'Logistique', 'Retards']}
        actions={
          <Button 
            variant="secondary" 
            icon={<RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />} 
            onClick={() => load(true)}
            disabled={refreshing}
          >
            Actualiser
          </Button>
        }
      />

      {/* ── KPI Bento Grid ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Card */}
        <div className="bg-white rounded-[2rem] p-6 border border-slate-100 shadow-sm hover:shadow-md transition-all group overflow-hidden relative">
          <div className="absolute top-0 right-0 p-8 opacity-[0.03] group-hover:scale-110 transition-transform">
            <Clock size={80} />
          </div>
          <div className="w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-500 mb-4 group-hover:bg-slate-900 group-hover:text-white transition-colors">
            <Clock size={24} />
          </div>
          <p className="text-4xl font-black text-slate-900">{dashboard?.total_retards ?? 0}</p>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Total retards</p>
          <div className="mt-4 flex items-center gap-2">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
              Actuellement à risque
            </span>
          </div>
        </div>

        {/* J+1 Card */}
        <StatCard 
          value={dashboard?.alertes_j1 ?? 0}
          label="Niveau J+1"
          sublabel="Alerte modérée"
          config={NIVEAU_CONFIG.ALERTE}
        />

        {/* J+3 Card */}
        <StatCard 
          value={dashboard?.escalades_j3 ?? 0}
          label="Niveau J+3"
          sublabel="Escalade en cours"
          config={NIVEAU_CONFIG.ESCALADE}
        />

        {/* J+7 Card */}
        <StatCard 
          value={dashboard?.critiques_j7 ?? 0}
          label="Niveau J+7"
          sublabel="Urgence critique"
          config={NIVEAU_CONFIG.CRITIQUE}
        />
      </div>

      {/* ── Tabs & Filter ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex p-1 bg-slate-100 rounded-2xl w-fit border border-slate-200">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={cn(
              "flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold transition-all",
              activeTab === 'dashboard' 
                ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200" 
                : "text-slate-500 hover:text-slate-700"
            )}
          >
            <History size={16} />
            Retards en cours
            <span className="ml-1 opacity-50">{dashboard?.total_retards ?? 0}</span>
          </button>
          <button
            onClick={() => setActiveTab('notifs')}
            className={cn(
              "flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold transition-all",
              activeTab === 'notifs' 
                ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200" 
                : "text-slate-500 hover:text-slate-700"
            )}
          >
            <Bell size={16} />
            Journal des Alertes
            <span className="ml-1 opacity-50">{notifs.length}</span>
          </button>
        </div>

        {activeTab === 'dashboard' && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-slate-400 mr-2 uppercase tracking-tighter">Filtrer par sévérité :</span>
            {(['all', 'ALERTE', 'ESCALADE', 'CRITIQUE'] as const).map((n) => (
              <button
                key={n}
                onClick={() => setFilterNiveau(n)}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-bold transition-all border",
                  filterNiveau === n 
                    ? "bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-100" 
                    : "bg-white text-slate-500 border-slate-200 hover:border-slate-300"
                )}
              >
                {n === 'all' ? 'Toutes les alertes' : NIVEAU_CONFIG[n].label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── Contenu Dashboard ── */}
      {activeTab === 'dashboard' && (
        <SectionCard 
          title="Liste des équipements en souffrance" 
          subtitle="Analyse détaillée des contrats ayant dépassé la date de restitution"
          className="bg-rose-50/20 border-rose-100 shadow-rose-50/50"
        >
          {filteredRetards.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center text-center">
              <div className="w-20 h-20 rounded-[2.5rem] bg-emerald-50 flex items-center justify-center text-emerald-500 mb-6 border border-emerald-100">
                <CheckCircle2 size={32} />
              </div>
              <h3 className="text-xl font-black text-slate-900">Tout est sous contrôle !</h3>
              <p className="text-slate-400 max-w-xs mx-auto mt-2 text-sm leading-relaxed">
                Aucun retard n'a été détecté pour cette catégorie. Le parc est sain.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100">
                    <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Type</th>
                    <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Utilisateur</th>
                    <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Équipement</th>
                    <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Échéance</th>
                    <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Jours</th>
                    <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Pénalité</th>
                    <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Status Alerte</th>
                    <th className="px-6 py-4 text-right"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {filteredRetards.map((r) => {
                    const cfg = NIVEAU_CONFIG[r.niveau_alerte];
                    const Icon = cfg.icon;
                    return (
                      <tr key={`${r.type}-${r.location_id}`} className={cn("transition-colors group border-b border-slate-50", cfg.rowBg)}>
                        <td className="px-6 py-4">
                          <Badge variant={r.type === 'EXTERNE' ? 'indigo' : 'secondary'} className="text-[9px] font-black tracking-widest">
                            {r.type}
                          </Badge>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-black text-slate-500">
                              <User size={14} />
                            </div>
                            <div className="flex flex-col">
                              <span className="font-bold text-slate-800 text-xs truncate max-w-[120px]">{r.employee_email.split('@')[0]}</span>
                              <span className="text-[10px] text-slate-400">{r.employee_email}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                              <Monitor size={14} />
                            </div>
                            <span className="font-semibold text-slate-700 truncate max-w-[150px]">{r.equipment}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2 text-slate-500">
                            <Calendar size={14} className="opacity-50" />
                            <span className="text-xs">{formatDate(r.end_date)}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className={cn(
                            "inline-block px-4 py-1.5 rounded-xl text-sm font-black transform transition-all hover:scale-110 cursor-default",
                            "shadow-[4px_4px_0px_0px_rgba(0,0,0,0.1)] border-b-2 active:shadow-none active:translate-y-1",
                            cfg.bg, cfg.color, cfg.border
                          )}>
                            J+{r.jours_retard}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className={cn("text-sm font-black", r.montant_retard > 0 ? "text-rose-600" : "text-slate-400")}>
                              {r.montant_retard > 0 ? `${r.montant_retard.toLocaleString('fr-TN', { minimumFractionDigits: 3 })} DT` : "---"}
                            </span>
                            {r.montant_retard > 0 && <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter italic">Pénalité financière</span>}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className={cn(
                            "inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[10px] font-black uppercase tracking-tighter",
                            cfg.bg, cfg.color, cfg.border
                          )}>
                            <Icon size={12} />
                            {cfg.label}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {r.type === 'EXTERNE' && r.montant_retard > 0 && (
                               <Button 
                                size="sm" 
                                variant="danger" 
                                className="h-8 rounded-xl px-4 text-[10px] font-black uppercase tracking-widest shadow-sm hover:shadow-rose-100"
                                onClick={() => alert(`Relance envoyée pour ${r.montant_retard} DT`)}
                              >
                                Relancer
                              </Button>
                            )}
                            <button className="p-2 text-slate-300 hover:text-indigo-600 transition-colors">
                              <MoreHorizontal size={18} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      )}

      {/* ── Contenu Notifications ── */}
      {activeTab === 'notifs' && (
        <div className="grid grid-cols-1 gap-3">
          {notifs.length === 0 ? (
            <SectionCard>
              <div className="py-20 flex flex-col items-center justify-center text-center">
                <div className="w-20 h-20 rounded-[2.5rem] bg-slate-50 flex items-center justify-center text-slate-300 mb-6">
                  <Bell size={32} />
                </div>
                <h3 className="text-xl font-black text-slate-900">Journal vide</h3>
                <p className="text-slate-400 mt-2 text-sm">Aucun incident de retard récent à signaler.</p>
              </div>
            </SectionCard>
          ) : (
            notifs.map((n) => {
              const type = n.type_notif as 'RETARD_J1' | 'RETARD_J3' | 'RETARD_J7';
              const niveau: NiveauAlerte =
                type === 'RETARD_J7' ? 'CRITIQUE' :
                type === 'RETARD_J3' ? 'ESCALADE' : 'ALERTE';
              const cfg = NIVEAU_CONFIG[niveau];
              const Icon = cfg.icon;
              
              return (
                <div 
                  key={n.id} 
                  className={cn(
                    "flex items-start gap-4 bg-white rounded-3xl p-5 border shadow-sm hover:shadow-md transition-all group",
                    cfg.border
                  )}
                >
                  <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm", cfg.bg, cfg.color)}>
                    <Icon size={24} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-4 mb-1">
                      <h4 className="font-black text-slate-900 truncate">{n.titre}</h4>
                      <span className="text-[10px] font-bold text-slate-400 shrink-0 uppercase tracking-widest">
                        {formatDate(n.created_at)}
                      </span>
                    </div>
                    {n.nom_equipement && (
                      <p className="text-sm text-slate-500 mb-2 flex items-center gap-1.5">
                        <Monitor size={14} className="opacity-50" />
                        {n.nom_equipement}
                      </p>
                    )}
                    <div className="flex items-center gap-2">
                       <Badge variant={niveau === 'CRITIQUE' ? 'danger' : niveau === 'ESCALADE' ? 'warning' : 'indigo'}>
                          Système {niveau}
                       </Badge>
                       <span className="text-[10px] text-slate-400">Action automatique déclenchée</span>
                    </div>
                  </div>
                  <Button variant="ghost" className="shrink-0 p-2 h-auto opacity-0 group-hover:opacity-100 transition-opacity">
                    <ChevronRight size={18} />
                  </Button>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

// ─── Sous-composants ──────────────────────────────────────────────────────────

function StatCard({ value, label, sublabel, config }: {
  value: number; label: string; sublabel: string; config: any;
}) {
  const Icon = config.icon;
  return (
    <div className={cn(
      "bg-white rounded-[2rem] p-6 border transition-all hover:scale-[1.02] cursor-default group relative overflow-hidden",
      config.border, config.glow
    )}>
      <div className={cn(
        "absolute -right-4 -bottom-4 w-24 h-24 opacity-[0.04] group-hover:scale-125 transition-transform",
        config.color
      )}>
        <Icon size={96} />
      </div>
      <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center mb-4 shadow-sm", config.bg, config.color)}>
        <Icon size={24} />
      </div>
      <p className={cn("text-4xl font-black", config.color)}>{value}</p>
      <p className="text-xs font-bold text-slate-900 uppercase tracking-widest mt-1">{label}</p>
      <p className="text-[10px] font-semibold text-slate-400 mt-0.5">{sublabel}</p>
    </div>
  );
}
