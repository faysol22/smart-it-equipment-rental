import React, { useState } from 'react';
import { RefreshCw, LayoutDashboard, Cpu, Banknote, PackageSearch, AlertTriangle, Loader2 } from 'lucide-react';
import { useAnalytics } from '@/hooks/useAnalytics';
import TabStrategique from './TabStrategique';
import TabPerformance from './TabPerformance';
import TabFinancier from './TabFinancier';
import TabSousExploites from './TabSousExploites';
import TabRetards from './TabRetards';

type TabType = 'strategique' | 'performance' | 'financier' | 'sous-exploites' | 'retards';

const AnalyticsDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('strategique');
  const { data, isLoading, isError, refetch, isFetching } = useAnalytics();

  const tabs = [
    { id: 'strategique', label: 'Vue Générale', icon: LayoutDashboard },
    { id: 'performance', label: 'Performance Interne', icon: Cpu },
    { id: 'financier', label: 'Financier Externe', icon: Banknote },
    { id: 'sous-exploites', label: 'Sous-Exploités', icon: PackageSearch },
    { id: 'retards', label: 'Analyse Retards', icon: AlertTriangle },
  ];

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 bg-white rounded-3xl border border-slate-100 shadow-xl">
        <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mb-4">
          <AlertTriangle className="w-8 h-8 text-red-500" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 mb-2">Erreur de chargement</h2>
        <p className="text-slate-500 mb-6 text-center max-w-md">
          Une erreur est survenue lors de la récupération des données analytics. Veuillez réessayer.
        </p>
        <button
          onClick={() => refetch()}
          className="flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold transition-all"
        >
          <RefreshCw className="w-4 h-4" />
          Réessayer
        </button>
      </div>
    );
  }

  const renderActiveTab = () => {
    switch (activeTab) {
      case 'strategique':
        return <TabStrategique data={data} isLoading={isLoading} />;
      case 'performance':
        return <TabPerformance data={data} isLoading={isLoading} />;
      case 'financier':
        return <TabFinancier data={data} isLoading={isLoading} />;
      case 'sous-exploites':
        return <TabSousExploites data={data} isLoading={isLoading} />;
      case 'retards':
        return <TabRetards data={data} isLoading={isLoading} />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto p-4 md:p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
            Dashboard Analytics
          </h1>
          <p className="text-slate-500 text-sm mt-1 flex items-center gap-2">
            BI Intelligence & Suivi Stratégique
            {data?.batch_id && (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-600 uppercase">
                Batch: {data.batch_id.substring(0, 8)}
              </span>
            )}
          </p>
        </div>

        <button
          onClick={() => refetch()}
          disabled={isLoading || isFetching}
          className="flex items-center justify-center gap-2 px-5 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl border border-slate-200 font-semibold transition-all active:scale-95 disabled:opacity-50"
        >
          {isFetching ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4" />
          )}
          Actualiser
        </button>
      </div>

      {/* Tabs Navigation */}
      <div className="flex overflow-x-auto pb-2 -mx-4 px-4 md:mx-0 md:px-0 scrollbar-hide">
        <div className="flex p-1.5 bg-slate-100/50 backdrop-blur-sm rounded-2xl border border-slate-200/50 min-w-max">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as TabType)}
                className={`
                  flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-sm font-bold transition-all
                  ${isActive 
                    ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200/50' 
                    : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'}
                `}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-indigo-500' : 'text-slate-400'}`} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <div className="min-h-[500px]">
        {renderActiveTab()}
      </div>
    </div>
  );
};

export default AnalyticsDashboard;
