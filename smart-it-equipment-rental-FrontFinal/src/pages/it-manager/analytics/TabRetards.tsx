import React from 'react';
import { ChartSkeleton, TableSkeleton } from '@/components/analytics/SkeletonLoader';
import { formatCurrency, formatPct, formatDays } from '@/lib/formatters';
import { AnalyticsPayload } from '@/types/analytics';
import RetardsHeatmap from '@/components/analytics/RetardsHeatmap';

interface TabRetardsProps {
  data?: AnalyticsPayload;
  isLoading: boolean;
}

const TabRetards: React.FC<TabRetardsProps> = ({ data, isLoading }) => {
  if (isLoading || !data) {
    return (
      <div className="space-y-8">
        <ChartSkeleton height={400} />
        <TableSkeleton rows={6} />
      </div>
    );
  }

  const { analyse_retards } = data;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-left-4 duration-500">
      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm border-l-4 border-l-red-500">
          <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Impact Financier Retards</p>
          <h4 className="text-2xl font-extrabold text-red-600">{formatCurrency(analyse_retards.impact_financier_total)}</h4>
          <p className="text-[10px] text-slate-500 mt-1">Surcoût d'immobilisation estimé</p>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
          <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Nombre de Retards</p>
          <h4 className="text-2xl font-extrabold text-slate-900">{analyse_retards.nb_retards}</h4>
          <p className="text-[10px] text-slate-500 mt-1">Total sur la période</p>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
          <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Durée Retard Moyenne</p>
          <h4 className="text-2xl font-extrabold text-indigo-600">{formatDays(analyse_retards.jours_retard_moyen)}</h4>
          <p className="text-[10px] text-slate-500 mt-1">Par équipement en retard</p>
        </div>
      </div>

      {/* Heatmap Section */}
      <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
        <div className="mb-8">
          <h3 className="text-lg font-bold text-slate-900">Fréquence des Retards par Utilisateur</h3>
          <p className="text-sm text-slate-500">Intensité des retards sur les 6 derniers mois</p>
        </div>
        <RetardsHeatmap data={analyse_retards.heatmap_mensuelle} />
      </div>

      {/* Correlation Table */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-50">
          <h3 className="text-lg font-bold text-slate-900">Corrélation par Type d'Équipement</h3>
          <p className="text-sm text-slate-500">Quelles catégories sont les plus sujettes aux retards ?</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50">
                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Catégorie</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider text-center">Total Retours</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider text-center">Retards</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider text-right">Taux de Retard (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {analyse_retards.correlation_type_equipement.map((item, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4 text-sm font-bold text-slate-800">{item.categorie}</td>
                  <td className="px-6 py-4 text-center text-sm text-slate-600">{item.total_retours}</td>
                  <td className="px-6 py-4 text-center">
                    <span className="text-sm font-medium text-slate-900">{item.retards}</span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-3">
                      <span className={`text-sm font-extrabold ${item.taux_retard_pct > 20 ? 'text-red-500' : 'text-slate-700'}`}>
                        {formatPct(item.taux_retard_pct)}
                      </span>
                      <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden hidden sm:block">
                        <div 
                          className={`h-full ${item.taux_retard_pct > 20 ? 'bg-red-400' : 'bg-indigo-400'}`}
                          style={{ width: `${item.taux_retard_pct}%` }}
                        />
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default TabRetards;
