import React, { useState, useEffect } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line, Legend,
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  AreaChart, Area
} from 'recharts';
import {
  ClipboardList, AlertTriangle, Clock, CheckCircle,
  RotateCcw, TrendingUp, Computer, ArrowRight, Plus, Activity,
  Shield, Users, Server, Zap,
  Wrench, Package
} from 'lucide-react';
import axios from 'axios';

import { useNavigate } from 'react-router-dom';

import { StatCard, SectionCard, StatusBadge, Button, Badge, PageHeader, Card } from '@/components/ui';
import { mockInternalRentals, mockIncidents, mockMaintenanceReports, mockCategoryUtilization } from '@/data/mockData';
import { formatDate, timeAgo } from '@/lib/utils';
import { getEquipmentCatalog } from '@/services/AdminApi';
import { getRetoursList, getLocationsPending } from '@/services/retourApi';
import { analyticsApi, ETLStats } from '@/services/analyticsApi';
import { getAdminDemandes } from '@/services/locationExterneApi';
import type { Equipment } from '@/types';
import { cn } from '@/lib/utils';

const DELAY_DATA = [
  { week: 'S-6', delays: 2 }, { week: 'S-5', delays: 5 },
  { week: 'S-4', delays: 1 }, { week: 'S-3', delays: 4 },
  { week: 'S-2', delays: 3 }, { week: 'S-1', delays: 7 },
  { week: 'Cette sem.', delays: 3 },
];

const ITManagerDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [pendingReturnsCount, setPendingReturnsCount] = useState<number | null>(null);
  const [etlStats, setEtlStats] = useState<ETLStats | null>(null);
  const [externalCount, setExternalCount] = useState(0);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const [equipRes, pendingRes, etlRes, locationsRes] = await Promise.all([
          getEquipmentCatalog(),
          getLocationsPending(),
          analyticsApi.getETLStats(),
          getAdminDemandes()
        ]);

        setEquipments(Array.isArray(equipRes.data) ? equipRes.data : equipRes.data?.results || []);
        setPendingReturnsCount(pendingRes.length);
        setEtlStats(etlRes);
        setExternalCount(locationsRes.data.results?.filter((l: any) => ['ACTIVE', 'ACTIF', 'PAYEE', 'pending_return'].includes(l.statut)).length || 0);
      } catch (err) {
        console.error("Dashboard error:", err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  const pendingRentals = mockInternalRentals.filter(r => r.status === 'PENDING');
  const overdueRentals  = mockInternalRentals.filter(r => r.status === 'OVERDUE');
  const maintenanceCount = equipments.filter(e => e.statut === 'MAINTENANCE').length;

  const lifecycle = {
    enService:   equipments.filter(e => ['DISPONIBLE', 'EN LOCATION', 'RESERVE'].includes(e.statut as string)).length,
    maintenance: equipments.filter(e => (e.statut as string) === 'MAINTENANCE').length,
    horsService: equipments.filter(e => (e.statut as string) === 'HORS SERVICE').length,
    total:       equipments.length,
  };

  const openIncidents = mockIncidents.filter(i => i.status === 'OPEN' || i.status === 'IN_PROGRESS');

  // Radar data for equipment health
  const radarData = [
    { subject: 'Laptop', A: 120, B: 110, fullMark: 150 },
    { subject: 'Desktop', A: 98, B: 130, fullMark: 150 },
    { subject: 'Screen', A: 86, B: 130, fullMark: 150 },
    { subject: 'Server', A: 99, B: 100, fullMark: 150 },
    { subject: 'Network', A: 85, B: 90, fullMark: 150 },
  ];

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-700">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <PageHeader
          title="Command Center IT"
          subtitle="Pilotage stratégique et opérations en temps réel"
          breadcrumb={['IT Management', 'Dashboard']}
        />
        <div className="flex gap-2">
          <Button 
            variant="secondary" 
            icon={<Activity size={15} />}
            onClick={() => navigate('/it-manager/analytics')}
          >
            Vue Stratégique
          </Button>
          <Button 
            variant="primary" 
            icon={<Plus size={15} />}
            className="shadow-lg shadow-indigo-200"
          >
            Nouvel équipement
          </Button>
        </div>
      </div>

      {/* Modern KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div onClick={() => navigate('/it-manager/rentals')} className="cursor-pointer group">
          <StatCard 
            title="Demandes Internes" 
            value={pendingRentals.length} 
            icon={<ClipboardList size={20} />} 
            iconBg="bg-amber-50 group-hover:bg-amber-100 transition-colors"
            delta="Validation requise" 
            deltaPositive={false} 
            subtitle="En attente IT" 
          />
        </div>

        <div onClick={() => navigate('/it-manager/returns/pending')} className="cursor-pointer group">
          <StatCard 
            title="Retours à Valider" 
            value={pendingReturnsCount ?? '...'} 
            icon={<RotateCcw size={20} />} 
            iconBg="bg-cyan-50 group-hover:bg-cyan-100 transition-colors"
            subtitle="Équipements à réceptionner" 
            delta={pendingReturnsCount && pendingReturnsCount > 0 ? "Action immédiate" : "À jour"}
            deltaPositive={!(pendingReturnsCount && pendingReturnsCount > 0)}
          />
        </div>

        <div onClick={() => navigate('/it-manager/retards')} className="cursor-pointer group">
          <StatCard 
            title="Locations en Retard" 
            value={overdueRentals.length} 
            icon={<AlertTriangle size={20} />} 
            iconBg="bg-rose-50 group-hover:bg-rose-100 transition-colors"
            delta="Pénalités applicables" 
            deltaPositive={false} 
            subtitle="SLA Critique" 
          />
        </div>

        <div onClick={() => navigate('/it-manager/rentals/tracking')} className="cursor-pointer group">
          <StatCard 
            title="Locations Externes" 
            value={externalCount} 
            icon={<Package size={20} />} 
            iconBg="bg-indigo-50 group-hover:bg-indigo-100 transition-colors"
            delta="Actives / Payées" 
            deltaPositive={true} 
            subtitle="Suivi Logistique Clients" 
          />
        </div>
      </div>

      {/* Advanced Visualizations Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Radar Chart: Equipment Health */}
        <SectionCard title="Santé Technique" subtitle="Performance par catégorie">
          <div style={{ width: '100%', height: 288 }}>
            <ResponsiveContainer width="100%" height={288}>
              <RadarChart cx="50%" cy="50%" outerRadius="80%" data={radarData}>
                <PolarGrid stroke="#e2e8f0" />
                <PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fill: '#64748b' }} />
                <Radar name="Usage" dataKey="A" stroke="#6366f1" fill="#6366f1" fillOpacity={0.5} />
                <Radar name="Health" dataKey="B" stroke="#10b981" fill="#10b981" fillOpacity={0.3} />
                <Tooltip contentStyle={{ fontSize: 11, borderRadius: 12 }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        {/* Retards Chart */}
        <SectionCard title="Flux des Retards" subtitle="Incidents SLA hebdomadaires">
          <div style={{ width: '100%', height: 288, marginTop: 16 }}>
            <ResponsiveContainer width="100%" height={288}>
              <AreaChart data={DELAY_DATA}>
                <defs>
                  <linearGradient id="colorDelays" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="week" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 11, borderRadius: 12, border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                <Area type="monotone" dataKey="delays" stroke="#f43f5e" strokeWidth={3} fillOpacity={1} fill="url(#colorDelays)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        {/* Scoring & Responsibility */}
        <SectionCard 
          title="Responsabilité Employés" 
          subtitle="Score moyen par département"
          action={<Button variant="ghost" size="sm" onClick={() => navigate('/it-manager/abus')}>Détails</Button>}
        >
          <div className="space-y-5 py-2">
            {[
              { dept: 'Développement', score: 94, trend: '+2%' },
              { dept: 'Design', score: 88, trend: '-1%' },
              { dept: 'Marketing', score: 76, trend: '+5%' },
              { dept: 'Ressources Humaines', score: 91, trend: '0%' },
            ].map((d) => (
              <div key={d.dept} className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-700">{d.dept}</span>
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      "text-[10px] font-bold px-1.5 py-0.5 rounded",
                      d.score > 90 ? "bg-emerald-50 text-emerald-600" : d.score > 80 ? "bg-indigo-50 text-indigo-600" : "bg-amber-50 text-amber-600"
                    )}>
                      {d.score}%
                    </span>
                    <span className={cn("text-[10px]", d.trend.startsWith('+') ? "text-emerald-500" : d.trend.startsWith('-') ? "text-rose-500" : "text-slate-400")}>
                      {d.trend}
                    </span>
                  </div>
                </div>
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div 
                    className={cn(
                      "h-full rounded-full transition-all duration-1000",
                      d.score > 90 ? "bg-emerald-500" : d.score > 80 ? "bg-indigo-500" : "bg-amber-500"
                    )}
                    style={{ width: `${d.score}%` }}
                  />
                </div>
              </div>
            ))}
            <div className="pt-2 border-t border-slate-50 flex items-center justify-between text-[10px] text-slate-400">
              <span className="flex items-center gap-1"><Zap size={10} className="text-amber-400" /> Basé sur 124 retours</span>
              <span className="font-bold text-indigo-600 uppercase tracking-widest">Voir le classement</span>
            </div>
          </div>
        </SectionCard>
      </div>

      {/* Operational Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        
        {/* Pending Requests Table */}
        <div className="xl:col-span-2">
          <SectionCard
            title="Demandes en attente"
            subtitle="Dernières requêtes internes à traiter"
            action={<Button variant="ghost" size="sm" onClick={() => navigate('/it-manager/rentals')}>Tout voir</Button>}
          >
            {pendingRentals.length === 0 ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-400">
                <CheckCircle size={32} className="text-emerald-400" />
                <p className="text-sm font-medium">Toutes les demandes ont été traitées !</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/50">
                      {['Demandeur', 'Équipement', 'Période', 'Statut', 'Actions'].map(h => (
                        <th key={h} className="text-left text-[10px] font-black text-slate-400 uppercase tracking-widest px-5 py-3.5">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {pendingRentals.slice(0, 5).map(r => (
                      <tr key={r.id} className="hover:bg-slate-50/50 transition-colors group">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-xl bg-indigo-100 flex items-center justify-center text-indigo-700 text-[11px] font-black">
                              {r.requester?.firstName[0]}{r.requester?.lastName[0]}
                            </div>
                            <span className="text-xs font-bold text-slate-800">{r.requester?.firstName} {r.requester?.lastName}</span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-slate-700">{r.equipment?.nom ?? r.equipmentId}</span>
                            <span className="text-[10px] text-slate-400 font-mono">ID: {r.id}</span>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-[11px] text-slate-500 font-medium">
                          {formatDate(r.startDate)} <ArrowRight size={10} className="inline mx-1" /> {formatDate(r.endDate)}
                        </td>
                        <td className="px-5 py-4"><StatusBadge status={r.status} /></td>
                        <td className="px-5 py-4">
                          <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg hover:bg-emerald-100 transition-colors"><CheckCircle size={14} /></button>
                            <button className="p-1.5 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-100 transition-colors"><Plus size={14} className="rotate-45" /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>

        {/* Quick Lifecycle Overview */}
        <SectionCard
          title="Cycle de vie"
          subtitle="Santé du parc en temps réel"
          action={<Button variant="ghost" size="sm" onClick={() => navigate('/it-manager/lifecycle')}>Détails</Button>}
        >
          <div className="space-y-6 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100">
                <p className="text-[10px] font-black text-emerald-700 uppercase tracking-widest mb-1">En Service</p>
                <p className="text-2xl font-black text-emerald-800">{lifecycle.enService}</p>
                <div className="mt-2 h-1 w-full bg-emerald-200/50 rounded-full">
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${(lifecycle.enService/lifecycle.total)*100}%` }} />
                </div>
              </div>
              <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100">
                <p className="text-[10px] font-black text-amber-700 uppercase tracking-widest mb-1">Maintenance</p>
                <p className="text-2xl font-black text-amber-800">{lifecycle.maintenance}</p>
                <div className="mt-2 h-1 w-full bg-amber-200/50 rounded-full">
                  <div className="h-full bg-amber-500 rounded-full" style={{ width: `${(lifecycle.maintenance/lifecycle.total)*100}%` }} />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Incidents Critiques</h4>
              {openIncidents.length === 0 ? (
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-center">
                  <p className="text-xs text-slate-400">Aucun incident critique</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {openIncidents.slice(0, 3).map(inc => (
                    <div key={inc.id} className="p-3 bg-white border border-slate-100 rounded-xl flex items-center gap-3">
                      <div className={cn(
                        "w-2 h-2 rounded-full",
                        inc.severity === 'CRITICAL' ? 'bg-rose-500 animate-pulse' : 'bg-orange-500'
                      )} />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-slate-800 truncate">{inc.title}</p>
                        <p className="text-[10px] text-slate-400">{timeAgo(inc.createdAt)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-50">
              <div className="flex items-center gap-2 text-[10px] text-slate-400">
                <Server size={12} />
                <span>Capacité totale: <span className="font-bold text-slate-700">{lifecycle.total}</span> unités</span>
              </div>
            </div>
          </div>
        </SectionCard>

      </div>
    </div>
  );
};

export default ITManagerDashboard;






