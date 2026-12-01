import React from 'react';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from 'recharts';
import { ChartSkeleton, KpiSkeleton } from '@/components/analytics/SkeletonLoader';
import { formatCurrency, formatPct } from '@/lib/formatters';
import { AnalyticsPayload } from '@/types/analytics';

interface TabFinancierProps {
  data?: AnalyticsPayload;
  isLoading: boolean;
}

const COLORS = ['#6366f1', '#f59e0b', '#22c55e', '#ef4444', '#ec4899', '#8b5cf6'];

const TabFinancier: React.FC<TabFinancierProps> = ({ data, isLoading }) => {
  if (isLoading || !data) {
    return (
      <div className="space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <ChartSkeleton height={400} />
          <ChartSkeleton height={400} />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <KpiSkeleton key={i} />)}
        </div>
      </div>
    );
  }

  const { financier_externe } = data;
  const { revenus, rentabilite, tresorerie, penalites } = financier_externe;

  const pieData = Object.entries(revenus.ca_par_categorie).map(([name, value]) => ({
    name,
    value,
  }));

  const marginData = rentabilite.marge_nette_par_equipement
    .sort((a, b) => b.marge_nette - a.marge_nette)
    .slice(0, 10);

  return (
    <div className="space-y-8 animate-in fade-in zoom-in-95 duration-500">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* CA Par Catégorie */}
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-6">Répartition du CA par Catégorie</h3>
          <div style={{ width: '100%', height: 300 }}>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  formatter={(v: any) => formatCurrency(v)}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
                <Legend iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Marge Nette Top 10 */}
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-6">Rentabilité Top 10 (Marge Nette)</h3>
          <div style={{ width: '100%', height: 300 }}>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={marginData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  dataKey="nom" 
                  hide 
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  tickFormatter={(v) => `${v} DT`}
                />
                <Tooltip 
                  formatter={(v: any) => formatCurrency(v)}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="marge_nette" name="Marge Nette" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Tresorerie Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-gradient-to-br from-indigo-500 to-indigo-600 p-6 rounded-3xl text-white shadow-lg shadow-indigo-100">
          <p className="text-indigo-100 text-xs font-bold uppercase tracking-wider mb-2">Cautions Bloquées</p>
          <h4 className="text-2xl font-extrabold">{formatCurrency(tresorerie.cautions_bloquees)}</h4>
          <p className="text-indigo-200 text-[10px] mt-2">Fonds de garantie en cours</p>
        </div>
        
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm border-l-4 border-l-red-500">
          <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">Factures Impayées</p>
          <h4 className="text-2xl font-extrabold text-red-600">{formatCurrency(tresorerie.factures_impayees_montant)}</h4>
          <p className="text-slate-500 text-[10px] mt-2">{tresorerie.factures_impayees_count} client(s) en retard</p>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
          <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">Projection Encaissements</p>
          <h4 className="text-2xl font-extrabold text-slate-900">{formatCurrency(tresorerie.previsionnel_encaissements)}</h4>
          <p className="text-slate-500 text-[10px] mt-2">Estimé sous 30 jours</p>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
          <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">Total Pénalités</p>
          <h4 className="text-2xl font-extrabold text-amber-600">{formatCurrency(penalites.total_penalites)}</h4>
          <p className="text-slate-500 text-[10px] mt-2">{penalites.penalites_count} amendes appliquées</p>
        </div>
      </div>

      {/* Global Financial Stats */}
      <div className="bg-slate-50 p-6 rounded-3xl flex flex-wrap gap-12 justify-center border border-slate-200/50">
        <div className="text-center">
          <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">ROI Annuel Parc</p>
          <p className="text-xl font-bold text-slate-900">{formatPct(rentabilite.roi_annuel_parc_pct)}</p>
        </div>
        <div className="text-center">
          <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Seuil Rentabilité Mensuel</p>
          <p className="text-xl font-bold text-slate-900">{formatCurrency(rentabilite.seuil_rentabilite_mensuel)}</p>
        </div>
        <div className="text-center">
          <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">TCO Total Parc</p>
          <p className="text-xl font-bold text-slate-900">{formatCurrency(rentabilite.tco_parc_total)}</p>
        </div>
      </div>
    </div>
  );
};

export default TabFinancier;
