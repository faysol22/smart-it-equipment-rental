import React from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Area,
  AreaChart,
} from 'recharts';
import KpiCard from '@/components/analytics/KpiCard';
import { KpiSkeleton, ChartSkeleton } from '@/components/analytics/SkeletonLoader';
import { formatCurrency, formatPct } from '@/lib/formatters';
import { AnalyticsPayload } from '@/types/analytics';

interface TabStrategiqueProps {
  data?: AnalyticsPayload;
  isLoading: boolean;
}

const TabStrategique: React.FC<TabStrategiqueProps> = ({ data, isLoading }) => {
  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <KpiSkeleton key={i} />
          ))}
        </div>
        <ChartSkeleton />
      </div>
    );
  }

  const { kpis_strategiques, financier_externe } = data;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <KpiCard
          label="CA Total TTC"
          value={formatCurrency(financier_externe.revenus.ca_total_ttc)}
          sub={`Projection 30j : ${formatCurrency(financier_externe.revenus.projection_revenus_30j)}`}
        />
        <KpiCard
          label="Taux disponibilité"
          value={formatPct(kpis_strategiques.operationnels.taux_disponibilite_global_pct)}
          trend="stable"
          sub="Global parc équipements"
        />
        <KpiCard
          label="Factures impayées"
          value={formatCurrency(financier_externe.tresorerie.factures_impayees_montant)}
          alert={financier_externe.tresorerie.factures_impayees_count > 0}
          sub={`${financier_externe.tresorerie.factures_impayees_count} facture(s) en attente`}
        />
        <KpiCard
          label="Taux retour à temps"
          value={formatPct(kpis_strategiques.operationnels.taux_retour_a_temps_pct)}
          trend={kpis_strategiques.operationnels.taux_retour_a_temps_pct > 80 ? 'hausse' : 'baisse'}
          sub="Performance logistique"
        />
        <KpiCard
          label="Nouveaux clients 30j"
          value={kpis_strategiques.strategiques.nouveaux_clients_30j}
          sub={`Récurrence : ${formatPct(kpis_strategiques.strategiques.taux_recurrence_pct)}`}
        />
        <KpiCard
          label="Potentiel croissance"
          value={formatCurrency(kpis_strategiques.strategiques.potentiel_croissance)}
          sub="Optimisation sous-exploités"
        />
      </div>

      {/* Main Trends Chart */}
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Tendances d'Activité</h3>
            <p className="text-sm text-slate-500">Revenus vs Volumes (Interne & Externe)</p>
          </div>
        </div>

        <div style={{ width: '100%', height: 400 }}>
          <ResponsiveContainer width="100%" height={400}>
            <AreaChart data={kpis_strategiques.trends} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.1}/>
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis 
                dataKey="month" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#94a3b8', fontSize: 12 }}
                dy={10}
              />
              <YAxis 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#94a3b8', fontSize: 12 }}
                tickFormatter={(v) => `${v / 1000}k`}
              />
              <Tooltip 
                contentStyle={{ 
                  borderRadius: '12px', 
                  border: 'none', 
                  boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                  padding: '12px'
                }} 
              />
              <Legend verticalAlign="top" align="right" height={40} iconType="circle" />
              <Area 
                type="monotone" 
                dataKey="revenue" 
                name="Revenu (€)" 
                stroke="#6366f1" 
                strokeWidth={3}
                fillOpacity={1} 
                fill="url(#colorRevenue)" 
              />
              <Line 
                type="monotone" 
                dataKey="volume_interne" 
                name="Vol. Interne" 
                stroke="#94a3b8" 
                strokeWidth={2}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
              <Line 
                type="monotone" 
                dataKey="volume_externe" 
                name="Vol. Externe" 
                stroke="#f59e0b" 
                strokeWidth={2}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default TabStrategique;
