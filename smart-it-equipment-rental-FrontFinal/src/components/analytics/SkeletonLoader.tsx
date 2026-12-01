import React from 'react';

export const KpiSkeleton = () => (
  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm animate-pulse">
    <div className="h-4 w-24 bg-slate-100 rounded mb-4"></div>
    <div className="h-8 w-32 bg-slate-200 rounded mb-3"></div>
    <div className="h-3 w-40 bg-slate-100 rounded"></div>
  </div>
);

export const ChartSkeleton = ({ height = 300 }: { height?: number }) => (
  <div
    className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm animate-pulse"
    style={{ height }}
  >
    <div className="h-6 w-48 bg-slate-100 rounded mb-8"></div>
    <div className="flex items-end justify-between gap-4 h-full pb-12">
      {[...Array(6)].map((_, i) => (
        <div
          key={i}
          className="bg-slate-100 rounded-t-lg w-full"
          style={{ height: `${Math.random() * 60 + 20}%` }}
        ></div>
      ))}
    </div>
  </div>
);

export const TableSkeleton = ({ rows = 5 }: { rows?: number }) => (
  <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden animate-pulse">
    <div className="p-5 border-b border-slate-100">
      <div className="h-6 w-48 bg-slate-100 rounded"></div>
    </div>
    <div className="p-5 space-y-4">
      {[...Array(rows)].map((_, i) => (
        <div key={i} className="flex gap-4">
          <div className="h-10 w-full bg-slate-50 rounded"></div>
        </div>
      ))}
    </div>
  </div>
);
