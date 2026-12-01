import React from 'react';
import { AnalyticsPayload } from '@/types/analytics';

interface RetardsHeatmapProps {
  data: AnalyticsPayload['analyse_retards']['heatmap_mensuelle'];
}

const RetardsHeatmap: React.FC<RetardsHeatmapProps> = ({ data }) => {
  // Get unique users across all months
  const allUsers = Array.from(
    new Set(data.flatMap((m) => Object.keys(m.retards_par_user)))
  ).sort();

  const getColorClass = (count: number) => {
    if (count === 0) return 'bg-slate-50';
    if (count <= 2) return 'bg-yellow-100 text-yellow-700';
    if (count <= 5) return 'bg-orange-200 text-orange-800';
    return 'bg-red-500 text-white';
  };

  if (allUsers.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
        <p className="text-slate-400 text-sm font-medium">Aucun retard enregistré sur la période</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto pb-4">
      <div className="min-w-max">
        {/* Header (Users) */}
        <div className="grid grid-cols-[120px_repeat(auto-fill,minmax(80px,1fr))] gap-2 mb-2">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-end">
            Mois / User
          </div>
          {allUsers.map((user) => (
            <div
              key={user}
              className="text-[9px] font-bold text-slate-500 truncate text-center bg-slate-100 p-1.5 rounded-md"
              title={user}
            >
              {user.split('@')[0]}
            </div>
          ))}
        </div>

        {/* Rows (Months) */}
        <div className="space-y-2">
          {data.map((row) => (
            <div key={row.month} className="grid grid-cols-[120px_repeat(auto-fill,minmax(80px,1fr))] gap-2">
              <div className="text-xs font-bold text-slate-700 flex items-center bg-slate-50 px-3 rounded-md border border-slate-100">
                {row.month}
              </div>
              {allUsers.map((user) => {
                const count = row.retards_par_user[user] || 0;
                return (
                  <div
                    key={`${row.month}-${user}`}
                    className={`h-10 flex items-center justify-center rounded-lg text-xs font-extrabold transition-all hover:scale-105 border border-white/20 ${getColorClass(
                      count
                    )}`}
                    title={`${user}: ${count} retard(s)`}
                  >
                    {count > 0 ? count : ''}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {/* Legend */}
        <div className="mt-8 flex items-center gap-6">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Légende :</p>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 bg-slate-50 rounded border border-slate-200"></div>
              <span className="text-[10px] text-slate-500 font-medium">0</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 bg-yellow-100 rounded border border-yellow-200"></div>
              <span className="text-[10px] text-slate-500 font-medium">1-2</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 bg-orange-200 rounded border border-orange-300"></div>
              <span className="text-[10px] text-slate-500 font-medium">3-5</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 bg-red-500 rounded"></div>
              <span className="text-[10px] text-slate-500 font-medium">6+</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RetardsHeatmap;
