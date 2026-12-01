import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
} from 'recharts';
import { ChartSkeleton, TableSkeleton } from '@/components/analytics/SkeletonLoader';
import { formatPct, formatDays, formatCurrency } from '@/lib/formatters';
import { AnalyticsPayload } from '@/types/analytics';

interface TabPerformanceProps {
  data?: AnalyticsPayload;
  isLoading: boolean;
}

const TabPerformance: React.FC<TabPerformanceProps> = ({ data, isLoading }) => {
  if (isLoading || !data) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <ChartSkeleton height={500} />
        <TableSkeleton rows={8} />
      </div>
    );
  }

  const { performance_interne } = data;
  const { utilisation_par_equipement, comportement_employes, incidents_maintenance } = performance_interne;

  // Sort by utilization descending
  const sortedUsage = [...utilisation_par_equipement]
    .sort((a, b) => b.taux_utilisation_pct - a.taux_utilisation_pct)
    .slice(0, 15); // Show top 15

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Utilization Bar Chart */}
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
          <div className="mb-6">
            <h3 className="text-lg font-bold text-slate-900">Utilisation par Équipement (%)</h3>
            <p className="text-sm text-slate-500">Taux d'occupation sur la période</p>
          </div>
          <div style={{ width: '100%', height: 500 }}>
            <ResponsiveContainer width="100%" height={500}>
              <BarChart
                data={sortedUsage}
                layout="vertical"
                margin={{ top: 5, right: 30, left: 40, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
                <XAxis type="number" domain={[0, 100]} hide />
                <YAxis
                  dataKey="nom"
                  type="category"
                  width={150}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  formatter={(value: any) => [`${Number(value).toFixed(1)}%`, 'Utilisation']}
                />
                <Bar dataKey="taux_utilisation_pct" radius={[0, 4, 4, 0]} barSize={20}>
                  {sortedUsage.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.taux_utilisation_pct >= 30 ? '#22c55e' : '#f59e0b'}
                    />
                  ))}
                </Bar>
                <ReferenceLine x={30} stroke="#ef4444" strokeDasharray="3 3" label={{ position: 'top', value: 'Seuil 30%', fill: '#ef4444', fontSize: 10 }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Borrowers Table */}
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
          <div className="mb-6">
            <h3 className="text-lg font-bold text-slate-900">Top Emprunteurs Responsables</h3>
            <p className="text-sm text-slate-500">Employés avec le plus grand volume d'utilisation</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-50">
                  <th className="pb-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Email</th>
                  <th className="pb-3 text-xs font-bold text-slate-400 uppercase tracking-wider text-center">Locations</th>
                  <th className="pb-3 text-xs font-bold text-slate-400 uppercase tracking-wider text-center">Retards</th>
                  <th className="pb-3 text-xs font-bold text-slate-400 uppercase tracking-wider text-right">Volume (jours)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {comportement_employes.top_responsible_borrowers.map((user, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 text-sm font-medium text-slate-700">{user.email}</td>
                    <td className="py-4 text-sm text-slate-600 text-center">{user.count}</td>
                    <td className="py-4 text-sm text-center">
                      <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${user.late > 0 ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>
                        {user.late}
                      </span>
                    </td>
                    <td className="py-4 text-sm font-bold text-slate-900 text-right">{formatDays(user.jours_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Maintenance Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <p className="text-xs font-bold text-slate-400 uppercase mb-1">MTTR Moyen</p>
          <h4 className="text-xl font-bold text-slate-900">{incidents_maintenance.mttr_hours} h</h4>
          <p className="text-[10px] text-slate-500 mt-1">Temps moyen de réparation</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <p className="text-xs font-bold text-slate-400 uppercase mb-1">Cout Maintenance</p>
          <h4 className="text-xl font-bold text-slate-900 text-indigo-600">{formatCurrency(incidents_maintenance.cout_total_maintenance)}</h4>
          <p className="text-[10px] text-slate-500 mt-1">Total sur la période</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <p className="text-xs font-bold text-slate-400 uppercase mb-1">Total Incidents</p>
          <h4 className="text-xl font-bold text-slate-900">{incidents_maintenance.incidents_count}</h4>
          <p className="text-[10px] text-slate-500 mt-1">Pannes déclarées</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <p className="text-xs font-bold text-slate-400 uppercase mb-1">Retards Dept.</p>
          <div className="flex flex-wrap gap-2 mt-2">
            {Object.entries(comportement_employes.delay_rates_by_dept).slice(0, 3).map(([dept, rate]) => (
              <span key={dept} className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-[10px] font-bold">
                {dept}: {rate.toFixed(1)}%
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TabPerformance;
