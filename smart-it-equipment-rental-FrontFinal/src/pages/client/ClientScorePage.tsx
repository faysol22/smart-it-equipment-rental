import React from 'react';
import { Star, TrendingDown, Clock, CheckCircle, Package } from 'lucide-react';
import { PageHeader, SectionCard } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';

const ClientScorePage: React.FC = () => {
  const { user } = useAuthStore();
  
  if (!user || !user.client_score) {
    return (
      <div className="space-y-6">
        <PageHeader title="Mon score de confiance" breadcrumb={['Espace Client', 'Mon score']} />
        <div className="bg-rose-50 border border-rose-100 rounded-xl p-6 text-center text-rose-700 text-sm">
          Score de confiance non disponible pour le moment.
        </div>
      </div>
    );
  }

  const score = user.client_score;

  const niveauConfig: Record<string, { color: string, badge: string, icon: string, label: string }> = {
    PLATINUM: { color: 'from-emerald-500 to-teal-600', badge: 'bg-emerald-100 text-emerald-700', icon: '🏆', label: 'Platine' },
    GOLD: { color: 'from-indigo-500 to-indigo-700', badge: 'bg-indigo-100 text-indigo-700', icon: '⭐', label: 'Or' },
    SILVER: { color: 'from-amber-400 to-orange-500', badge: 'bg-amber-100 text-amber-700', icon: '📊', label: 'Argent' },
    BRONZE: { color: 'from-rose-400 to-rose-600', badge: 'bg-rose-100 text-rose-700', icon: '⚠️', label: 'Bronze' },
  };

  const config = niveauConfig[score.level] || niveauConfig.PLATINUM;

  const stats = [
    { label: 'Total des locations', value: score.totalRentals, positive: true, icon: <Package size={12} className="text-emerald-500" /> },
    { label: 'Retours à l\'heure', value: score.onTimeReturns, positive: true, icon: <Clock size={12} className="text-indigo-500" /> },
    { label: 'Retards', value: Math.max(0, score.totalRentals - score.onTimeReturns), positive: false, icon: <TrendingDown size={12} className="text-rose-500" /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mon Indice de Confiance"
        subtitle="Suivez votre historique et bénéficiez d'avantages exclusifs"
        breadcrumb={['Espace Client', 'Mon score']}
      />

      {/* Score principal */}
      <div className={`bg-gradient-to-br ${config.color} rounded-2xl p-6 text-white shadow-xl shadow-indigo-100`}>
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-2xl">{config.icon}</span>
              <span className="text-sm font-semibold opacity-90">Score de confiance</span>
            </div>
            <p className="text-6xl font-black">{score.score}</p>
            <p className="text-white/70 text-sm mt-1">sur 100 points</p>
          </div>
          <div className="text-right">
            <div className="bg-white/20 rounded-xl px-3 py-1.5 text-sm font-semibold inline-block">
              Niveau {config.label}
            </div>
            <p className="text-white/70 text-xs mt-3 flex items-center justify-end gap-1.5">
              <CheckCircle size={14} className="text-emerald-300" /> Accessible aux avantages
            </p>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mt-6 w-full bg-white/20 rounded-full h-2">
          <div
            className="bg-white h-2 rounded-full transition-all duration-1000 shadow-sm"
            style={{ width: `${score.score}%` }}
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <span className="px-2.5 py-1 bg-white/20 rounded-lg text-xs font-medium">
            ✓ Tarifs dégressifs activés
          </span>
          <span className="px-2.5 py-1 bg-white/20 rounded-lg text-xs font-medium">
            ✓ Traitement prioritaire
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Statistiques */}
        <SectionCard title="Mes statistiques de location">
          <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {stats.map(s => (
              <div
                key={s.label}
                className={`rounded-xl p-4 ${
                  s.positive ? 'bg-emerald-50 border border-emerald-100' : s.value > 0 ? 'bg-rose-50 border border-rose-100' : 'bg-slate-50 border border-slate-100'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-2">
                  {s.icon}
                  <span className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">{s.label}</span>
                </div>
                <p className={`text-2xl font-black ${
                  s.positive ? 'text-emerald-700' : s.value > 0 ? 'text-rose-700' : 'text-slate-600'
                }`}>
                  {s.value}
                </p>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* Conseils */}
        <SectionCard title="Comment améliorer votre score ?">
          <div className="p-5 space-y-3">
            <div className="flex items-start gap-4 p-4 bg-indigo-50 border border-indigo-100 rounded-xl hover:shadow-sm transition-all">
              <div className="p-2 bg-indigo-100 rounded-lg shadow-sm">
                <Clock size={18} className="text-indigo-600 flex-shrink-0" />
              </div>
              <div>
                <p className="text-sm font-bold text-indigo-900">Respect des délais</p>
                <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                  Chaque retour effectué avant ou à la date limite augmente votre score. Les retards appliqueront des pénalités à votre indice.
                </p>
              </div>
            </div>
            
            <div className="flex items-start gap-4 p-4 bg-emerald-50 border border-emerald-100 rounded-xl hover:shadow-sm transition-all">
              <div className="p-2 bg-emerald-100 rounded-lg shadow-sm">
                <Star size={18} className="text-emerald-600 flex-shrink-0" />
              </div>
              <div>
                <p className="text-sm font-bold text-emerald-900">Maintien de l'état du matériel</p>
                <p className="text-xs text-emerald-700 mt-1 leading-relaxed">
                  Le retour d'un matériel propre et fonctionnel contribue positivement à votre profil. Signalez immédiatement toute perte ou dégradation.
                </p>
              </div>
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  );
};

export default ClientScorePage;
