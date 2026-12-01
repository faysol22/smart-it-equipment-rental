import React from 'react';
import { TrendingUp, TrendingDown, Minus, AlertCircle } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface KpiCardProps {
  label: string;
  value: string | number;
  unit?: string;
  trend?: 'hausse' | 'baisse' | 'stable';
  alert?: boolean; // true = bordure rouge (ex: factures impayées)
  sub?: string; // texte secondaire sous la valeur
  className?: string;
}

const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  unit,
  trend,
  alert,
  sub,
  className,
}) => {
  const getTrendIcon = () => {
    switch (trend) {
      case 'hausse':
        return <TrendingUp className="w-4 h-4 text-green-500" />;
      case 'baisse':
        return <TrendingDown className="w-4 h-4 text-red-500" />;
      case 'stable':
        return <Minus className="w-4 h-4 text-gray-400" />;
      default:
        return null;
    }
  };

  return (
    <div
      className={cn(
        'bg-white p-5 rounded-2xl border transition-all duration-300 hover:shadow-lg',
        alert
          ? 'border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.1)]'
          : 'border-slate-100 shadow-sm',
        className
      )}
    >
      <div className="flex justify-between items-start mb-2">
        <p className="text-sm font-medium text-slate-500 uppercase tracking-wider">
          {label}
        </p>
        {getTrendIcon()}
      </div>

      <div className="flex items-baseline gap-1">
        <h3 className="text-2xl font-bold text-slate-900">{value}</h3>
        {unit && <span className="text-sm font-semibold text-slate-400">{unit}</span>}
      </div>

      {(sub || alert) && (
        <div className="mt-3 flex items-center gap-1.5">
          {alert && <AlertCircle className="w-3.5 h-3.5 text-red-500" />}
          <p
            className={cn(
              'text-xs font-medium',
              alert ? 'text-red-500' : 'text-slate-400'
            )}
          >
            {sub}
          </p>
        </div>
      )}
    </div>
  );
};

export default KpiCard;
