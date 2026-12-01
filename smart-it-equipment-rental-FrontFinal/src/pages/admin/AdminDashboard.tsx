import React from 'react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  ResponsiveContainer, XAxis, YAxis, Tooltip, Legend, CartesianGrid
} from 'recharts';
import {
  Computer, Users, TrendingUp, AlertTriangle, CheckCircle,
  Clock, Package, Plus, FileText, Settings, ArrowRight, Activity
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { StatCard, SectionCard, StatusBadge, Button, Badge, PageHeader } from '@/components/ui';
import {
  mockDashboardStats, mockRevenueData, mockCategoryUtilization,
  mockIncidents, mockInternalRentals, mockEquipments, mockInvoices
} from '@/data/mockData';
import { formatCurrency, formatDate, timeAgo } from '@/lib/utils';
import apiClient from '@/lib/apiClient';

// Custom Tooltip
const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white rounded-xl shadow-xl border border-slate-100 p-3 text-xs">
      <p className="font-semibold text-slate-700 mb-2">{label}</p>
      {payload.map((p: any) => (
        <div key={p.name} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-slate-500">{p.name}:</span>
          <span className="font-medium text-slate-800">{formatCurrency(p.value)}</span>
        </div>
      ))}
    </div>
  );
};


const REPARTITION_DATA: any[] = [];

import { getEquipements } from '@/services/AdminApi';
import type { Equipment } from '@/types';

const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [equipments, setEquipments] = React.useState<Equipment[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [factures, setFactures] = React.useState<any[]>([]);

  React.useEffect(() => {
    setLoading(true);
    // Parallel fetch
    Promise.all([
      getEquipements(),
      apiClient.get('/location_externe/admin/factures/')
    ])
    .then(([eqRes, factRes]) => {
      setEquipments(eqRes.data);
      setFactures(factRes.data?.results ?? factRes.data ?? []);
    })
    .catch(err => console.error("Error fetching dashboard data:", err))
    .finally(() => setLoading(false));
  }, []);

  const s = {
    ...mockDashboardStats,
    totalEquipments: equipments.length,
    availableEquipments: equipments.filter(e => e.statut === 'DISPONIBLE').length,
    rentedEquipments: equipments.filter(e => e.statut === 'EN_LOCATION').length,
    maintenanceEquipments: equipments.filter(e => e.statut === 'MAINTENANCE').length,
  };


  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard Administrateur"
        subtitle="Vue globale de la plateforme IT Park"
        breadcrumb={['Administration', 'Dashboard']}
        actions={

          <Button icon={<Plus size={15} />} onClick={() => navigate('/admin/equipments/new')}>Ajouter un équipement</Button>

        }
      />

      {/* KPI Cards */}
      <div  className="grid grid-cols-2 lg:grid-cols-4 gap-4">

        <StatCard
          title="Équipements total"
          value={s.totalEquipments}
          icon={<Computer size={18} />}
          iconBg="bg-indigo-50"
          subtitle="Parc informatique complet"

        />
        <StatCard
          title="Disponibles"
          value={s.availableEquipments}
          delta="5 de plus ce mois"
          deltaPositive
          icon={<CheckCircle size={18} />}
          iconBg="bg-emerald-50"
          subtitle={`${Math.round(s.availableEquipments / s.totalEquipments * 100)}% du parc`}
        />
        <StatCard
          title="En location"
          value={s.rentedEquipments}
          icon={<Package size={18} />}
          iconBg="bg-blue-50"
          subtitle={`Taux : ${s.utilizationRate}%`}
        />
        <StatCard
          title="En maintenance"
          value={s.maintenanceEquipments}
          delta="2 urgents"
          deltaPositive={false}
          icon={<Settings size={18} />}
          iconBg="bg-amber-50"
          subtitle="Interventions en cours"
        />
        <StatCard
          title="Revenus du mois"
          value={formatCurrency(s.monthlyRevenue)}
          delta={`+${s.revenueGrowth}% vs mois précédent`}
          deltaPositive
          icon={<TrendingUp size={18} />}
          iconBg="bg-cyan-50"
          subtitle="Mar 2026"
        />
        <StatCard
          title="Utilisateurs actifs"
          value={s.activeUsers}
          icon={<Users size={18} />}
          iconBg="bg-violet-50"
          subtitle="Employés + Clients"
        />
        <StatCard
          title="Incidents ouverts"
          value={s.openIncidents}
          delta="2 critiques"
          deltaPositive={false}
          icon={<AlertTriangle size={18} />}
          iconBg="bg-rose-50"
          subtitle="À traiter en priorité"
        />
        <StatCard
          title="Demandes en attente"
          value={s.pendingRequests}
          icon={<Clock size={18} />}
          iconBg="bg-orange-50"
          subtitle="Validation requise"
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Revenue Chart */}
        <SectionCard
          className="lg:col-span-2"
          title="Évolution des revenus"
          subtitle="Interne vs Externe · 7 derniers mois"
          action={<Badge variant="success">+{s.revenueGrowth}%</Badge>}
        >
          <div className="p-4 pt-2">
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={mockRevenueData} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorExternal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorInternal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={v => `${(v/1000000).toFixed(1)}M`} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11, color: '#64748b' }} />
                <Area type="monotone" dataKey="internal" name="Interne" stroke="#06b6d4" strokeWidth={2} fill="url(#colorInternal)" />
                <Area type="monotone" dataKey="external" name="Externe" stroke="#6366f1" strokeWidth={2} fill="url(#colorExternal)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        {/* Répartition des équipements */}
        <SectionCard title="Répartition du parc">
          <div className="p-4">
            <ResponsiveContainer width="100%" height={160}>
              <PieChart>
                <Pie data={REPARTITION_DATA} cx="50%" cy="50%" innerRadius={50} outerRadius={72} paddingAngle={3} dataKey="value">
                  {REPARTITION_DATA.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip formatter={(v) => [`${v} équipements`]} contentStyle={{ fontSize: 11, borderRadius: 10, border: '1px solid #f1f5f9' }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2 mt-2">
              {REPARTITION_DATA.map(d => (
                <div key={d.name} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: d.color }} />
                    <span className="text-slate-600">{d.name}</span>
                  </div>
                  <span className="font-semibold text-slate-800">{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        </SectionCard>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Utilisation par catégorie */}
        <SectionCard title="Taux d'utilisation par catégorie">
          <div className="p-4 pt-2">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={mockCategoryUtilization} layout="vertical" barSize={6} margin={{ left: 10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} domain={[0, 100]} unit="%" />
                <YAxis type="category" dataKey="category" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} width={70} />
                <Tooltip formatter={(v) => [`${v}%`, 'Taux']} contentStyle={{ fontSize: 11, borderRadius: 10, border: '1px solid #f1f5f9' }} />
                <Bar dataKey="rate" name="Taux" fill="#6366f1" radius={[0, 4, 4, 0]}>
                  {mockCategoryUtilization.map((entry, i) => (
                    <Cell key={i} fill={entry.rate > 80 ? '#10b981' : entry.rate > 60 ? '#6366f1' : '#f59e0b'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        {/* Actions rapides */}
        <div className="grid grid-cols-2 gap-3 content-start">
          {[
            { label: 'Ajouter équipement', icon: <Plus size={16} />, color: 'bg-indigo-500', to: '/admin/equipments/new' },
            { label: 'Valider client', icon: <Users size={16} />, color: 'bg-emerald-500', to: '/admin/users' },
            { label: 'Voir contrats', icon: <FileText size={16} />, color: 'bg-cyan-500', to: '/admin/contracts' },
            { label: 'Gérer incidents', icon: <AlertTriangle size={16} />, color: 'bg-rose-500', to: '/admin/incidents' },
            { label: 'Voir factures', icon: <TrendingUp size={16} />, color: 'bg-amber-500', to: '/admin/invoices' },
            { label: 'Analytics', icon: <Activity size={16} />, color: 'bg-violet-500', to: '/admin/analytics' },
          ].map((action) => (
            <div
              key={action.label}

              onClick={() => navigate(action.to)}

              className="bg-white rounded-xl border border-slate-100 hover:border-indigo-100 hover:shadow-md transition-all cursor-pointer p-4 flex flex-col gap-2.5 card-hover"
            >
              <div className={`w-9 h-9 rounded-xl ${action.color} flex items-center justify-center text-white`}>
                {action.icon}
              </div>
              <p className="text-sm font-medium text-slate-700">{action.label}</p>
              <ArrowRight size={14} className="text-slate-300" />
            </div>
          ))}
        </div>
      </div>

      {/* Tables Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Derniers incidents */}
        <SectionCard
          title="Incidents récents"
          subtitle="Dernières alertes signalées"
          action={<Button variant="ghost" size="sm" onClick={() => navigate('/admin/incidents')}>Voir tout</Button>}
        >
          <div className="divide-y divide-slate-50">
            {mockIncidents.map(inc => (
              <div key={inc.id} className="flex items-start gap-3 px-5 py-3 hover:bg-slate-50/50 transition-colors">
                <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                  inc.severity === 'CRITICAL' ? 'bg-rose-500' :
                  inc.severity === 'HIGH' ? 'bg-orange-500' :
                  inc.severity === 'MEDIUM' ? 'bg-amber-500' : 'bg-slate-300'
                }`} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-800 truncate">{inc.title}</p>

                  <p className="text-xs text-slate-400 mt-0.5">{inc.equipment?.nom ?? 'N/A'} · {timeAgo(inc.createdAt)}</p>

                </div>
                <StatusBadge status={inc.status} />
              </div>
            ))}
          </div>
        </SectionCard>

        {/* Derniers paiements */}
        <SectionCard
          title="Dernières factures"
          subtitle="État des paiements clients"
          action={<Button variant="ghost" size="sm" onClick={() => navigate('/admin/invoices')}>Voir tout</Button>}
        >
          <div className="divide-y divide-slate-50">
            {factures.slice(0, 5).map(inv => (
              <div key={inv.id} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50/50 transition-colors cursor-pointer" onClick={() => navigate('/admin/invoices')}>
                <div className="w-9 h-9 rounded-xl bg-indigo-50 flex items-center justify-center flex-shrink-0">
                  <FileText size={15} className="text-indigo-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-800">{inv.numero}</p>
                  <p className="text-xs text-slate-400 truncate">
                    {inv.client_nom || inv.client_email} · {formatDate(inv.date_emission)}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-xs font-bold text-slate-900">{formatCurrency(inv.montant_ttc)}</p>
                  <StatusBadge status={inv.statut} className="mt-0.5" />
                </div>
              </div>
            ))}
            {factures.length === 0 && !loading && (
              <div className="py-8 text-center text-slate-400 text-xs">Aucune facture récente</div>
            )}
          </div>
        </SectionCard>
      </div>

      {/* Critical Equipment Table */}
      <SectionCard
        title="Équipements critiques"
        subtitle="Équipements nécessitant une attention immédiate"

        action={<Button variant="secondary" size="sm" icon={<ArrowRight size={14} />} onClick={() => navigate('/admin/equipments')}>Gestion inventaire</Button>}

      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/50">

                {['Équipement', 'ID', 'Statut', 'Dernière maintenance', ''].map(h => (

                  <th key={h} className="text-left text-xs font-semibold text-slate-500 px-5 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">

              {loading ? (
                <tr><td colSpan={5} className="py-8 text-center text-slate-400">Chargement...</td></tr>
              ) : equipments.filter(e => e.statut !== 'DISPONIBLE').length === 0 ? (
                <tr><td colSpan={5} className="py-8 text-center text-slate-400">Aucun équipement critique</td></tr>
              ) : (
                equipments.filter(e => e.statut !== 'DISPONIBLE').map(eq => (
                  <tr key={eq.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-5 py-3">
                      <div>
                        <p className="text-xs font-semibold text-slate-800">{eq.nom}</p>
                        <p className="text-xs text-slate-400">{eq.marque}</p>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-500 font-mono">{eq.id}</td>
                    <td className="px-5 py-3"><StatusBadge status={eq.statut} /></td>
                    <td className="px-5 py-3 text-xs text-slate-500">
                      {eq.derniereMaintenance ? formatDate(eq.derniereMaintenance) : <span className="text-slate-300">N/A</span>}
                    </td>
                    <td className="px-5 py-3">
                      <button 
                        onClick={() => navigate(`/admin/equipments/${eq.id}`)}
                        className="text-xs text-indigo-600 font-medium hover:underline"
                      >
                        Détails
                      </button>
                    </td>
                  </tr>
                ))
              )}

            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};

export default AdminDashboard;
