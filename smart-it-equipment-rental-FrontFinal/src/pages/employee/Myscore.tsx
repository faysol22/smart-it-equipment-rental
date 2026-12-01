import React, { useState, useEffect } from 'react';
import { 
  Star, TrendingUp, TrendingDown, Clock, CheckCircle, 
  AlertTriangle, Loader, Award, Calendar, ShieldCheck, Send
} from 'lucide-react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, AreaChart, Area 
} from 'recharts';
import { PageHeader, SectionCard, Button } from '@/components/ui';

import { scoringAPI } from '@/lib/api';
import { ScoringResponse } from '@/types/location';


const MyScore: React.FC = () => {
  const [data, setData] = useState<ScoringResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showContestModal, setShowContestModal] = useState(false);
  const [contestMessage, setContestMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await scoringAPI.getMonScore();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de chargement');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleContest = async () => {
    if (!data?.abus_actif?.id || !contestMessage.trim()) return;
    try {
      setSubmitting(true);
      await scoringAPI.contesterAbus(data.abus_actif.id, contestMessage);
      setShowContestModal(false);
      setContestMessage('');
      await loadData();
    } catch (err) {
      alert("Erreur lors de l'envoi : " + (err instanceof Error ? err.message : 'Détail inconnu'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <Loader size={24} className="animate-spin text-indigo-500" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Mon score de fiabilité" breadcrumb={['Espace Employé', 'Mon score']} />
        <div className="bg-rose-50 border border-rose-100 rounded-xl p-6 text-center text-rose-700 text-sm">
          {error || 'Impossible de charger le score'}
        </div>
      </div>
    );
  }

  const score = data.score || {} as any;
  const historique = [...(data.historique || [])].reverse();
  const badges = data.badges || [];
  const conseils = data.conseils || [];
  const statut_abus = data.statut_abus || false;
  const abus_actif = data.abus_actif || null;
  const privileges = data.privileges || { label: 'Inconnu', validation: 'Inconnue', duree_max: 0 };

  const getLevelColor = (lvl: number) => {
    if (lvl >= 4) return 'from-emerald-500 to-teal-600';
    if (lvl >= 3) return 'from-indigo-500 to-indigo-700';
    if (lvl >= 2) return 'from-amber-400 to-orange-500';
    return 'from-rose-400 to-rose-600';
  };

  const subScores = [
    { label: 'Respect des délais', value: score.points_delais, max: 40, icon: <Clock size={14} />, color: 'bg-indigo-400' },
    { label: 'État de restitution', value: score.points_etat, max: 30, icon: <CheckCircle size={14} />, color: 'bg-emerald-400' },
    { label: 'Fréquence utilisation', value: score.points_frequence, max: 20, icon: <TrendingUp size={14} />, color: 'bg-amber-400' },
    { label: 'Communication', value: score.points_communication, max: 10, icon: <Star size={14} />, color: 'bg-purple-400' },
  ];

  return (
    <div className="space-y-6 relative">
      <PageHeader
        title="Mon score de fiabilité"
        subtitle="Évaluation continue basée sur votre historique"
        breadcrumb={['Espace Employé', 'Mon score']}
      />

      {statut_abus && abus_actif && (
        <div className="bg-rose-50 border-l-4 border-rose-500 p-4 rounded-r-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center text-rose-600">
              <AlertTriangle size={20} />
            </div>
            <div>
              <p className="text-sm font-bold text-rose-800">{abus_actif.type_display}</p>
              <p className="text-xs text-rose-700">{abus_actif.raison}</p>
            </div>
          </div>
          {!abus_actif.a_conteste ? (
            <Button 
              size="sm" 
              variant="ghost" 
              className="bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 shrink-0"
              onClick={() => setShowContestModal(true)}
            >
              Contester ce signalement
            </Button>
          ) : (
            <div className="px-3 py-1 bg-emerald-100 text-emerald-700 rounded-lg text-[10px] font-bold uppercase tracking-wider">
              Contesté · En attente
            </div>
          )}
        </div>
      )}

      <div className={`bg-gradient-to-br ${getLevelColor(score.niveau)} rounded-2xl p-6 text-white shadow-lg`}>
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Award className="opacity-80" size={18} />
              <span className="text-sm font-semibold opacity-90">Fiabilité Globale</span>
            </div>
            <p className="text-6xl font-black">{score.score_total.toFixed(0)}</p>

            <p className="text-white/70 text-sm mt-1">Niveau : {score.niveau}</p>
          </div>
        {/*  <div className="text-right">
            

            <div className="bg-white/20 rounded-xl px-3 py-1.5 text-sm font-semibold backdrop-blur-sm">
              {privileges.label}
            </div>
            <p className="text-white/70 text-xs mt-2 font-medium">Auto-validation : {privileges.validation}</p>
            <p className="text-white/70 text-xs mt-1 font-medium">Max : {privileges.duree_max} jours</p>

          </div>*/ }

        </div>

        <div className="mt-6 w-full bg-white/10 rounded-full h-2.5 overflow-hidden">
          <div
            className="bg-white h-full rounded-full transition-all duration-1000 shadow-[0_0_10px_rgba(255,255,255,0.5)]"
            style={{ width: `${score.score_total}%` }}
          />
        </div>
      </div>

      {showContestModal && (

        <div 
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-start sm:items-center justify-center p-4 py-12 overflow-y-auto"
          onClick={(e) => e.target === e.currentTarget && setShowContestModal(false)}
        >

          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                  <ShieldCheck size={24} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800">Justifier votre situation</h3>
                  <p className="text-xs text-slate-400">Le responsable IT examinera votre message pour lever la restriction.</p>
                </div>
              </div>
              
              <textarea 
                className="w-full h-32 p-4 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all placeholder:text-slate-400"
                placeholder="Expliquez pourquoi le retour a été tardif ou l'incident non déclaré (ex: urgence médicale, problème technique...)"
                value={contestMessage}
                onChange={(e) => setContestMessage(e.target.value)}
              />

              <div className="flex items-center gap-3 mt-6">
                <Button 
                  variant="ghost" 
                  className="flex-1" 
                  onClick={() => setShowContestModal(false)}
                  disabled={submitting}
                >
                  Annuler
                </Button>
                <Button 
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700"
                  icon={submitting ? <Loader className="animate-spin" size={14} /> : <Send size={14} />}
                  onClick={handleContest}
                  disabled={!contestMessage.trim() || submitting}
                >
                  {submitting ? 'Envoi...' : 'Envoyer'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <SectionCard title="Évolution sur 12 mois">
            <div className="h-[280px] w-full p-4">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={historique}>
                  <defs>
                    <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis 
                    dataKey="date" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{fontSize: 10, fill: '#94a3b8'}}
                    dy={10}
                  />
                  <YAxis 
                    domain={[0, 100]} 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{fontSize: 10, fill: '#94a3b8'}}
                  />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="score_total" 
                    stroke="#6366f1" 
                    strokeWidth={3}
                    fillOpacity={1} 
                    fill="url(#colorScore)" 
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </SectionCard>
        </div>

        <div className="lg:col-span-1">
          <SectionCard title="Mes Badges">
            <div className="p-4 grid grid-cols-2 gap-3">
              {badges.length > 0 ? badges.map((b) => (

                <div 
                  key={b.id} 
                  className={`flex flex-col items-center p-3 rounded-2xl border transition-all group relative ${
                    b.est_obtenu 
                      ? 'bg-slate-50 border-slate-100 hover:border-indigo-200' 
                      : 'bg-slate-50/50 border-dashed border-slate-200 opacity-60 grayscale'
                  }`}
                >
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-2 group-hover:scale-110 transition-transform ${
                    b.est_obtenu ? 'bg-indigo-100 text-indigo-600' : 'bg-slate-200 text-slate-400'
                  }`}>
                    {b.icone?.toLowerCase() === 'clock' && <Clock size={20} />}
                    {b.icone?.toLowerCase() === 'award' && <Award size={20} />}
                    {b.icone?.toLowerCase() === 'shieldcheck' && <ShieldCheck size={20} />}
                    {!['clock', 'award', 'shieldcheck'].includes(b.icone?.toLowerCase()) && <Award size={20} />}
                  </div>
                  <p className="text-[10px] font-bold text-slate-700 text-center uppercase tracking-wider">{b.nom}</p>
                  
                  {b.est_obtenu ? (
                    <p className="text-[9px] text-emerald-600 font-medium mt-1">Obtenu le {b.date_obtention ? new Date(b.date_obtention).toLocaleDateString() : 'N/A'}</p>
                  ) : (
                    <p className="text-[8px] text-slate-400 mt-1 text-center line-clamp-2" title={b.conditions}>
                      {b.conditions}
                    </p>
                  )}

                  {!b.est_obtenu && (
                    <div className="absolute -top-1 -right-1">
                      <Clock size={12} className="text-slate-300" />
                    </div>
                  )}

                </div>
              )) : (
                <div className="col-span-2 text-center py-8 text-slate-400">
                  <Award size={32} className="mx-auto mb-2 opacity-20" />
                  <p className="text-xs italic">Continuez à bien utiliser le service pour gagner vos premiers badges !</p>
                </div>
              )}
            </div>
          </SectionCard>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard title="Détail des critères">
          <div className="p-5 space-y-4">
            {subScores.map(s => (
              <div key={s.label}>
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                    <span className="text-slate-400">{s.icon}</span>
                    {s.label}
                  </div>
                  <span className="text-xs font-bold text-slate-800">
                    {s.value.toFixed(0)}/{s.max}
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-1.5">
                  <div
                    className={`${s.color} h-full rounded-full transition-all duration-700`}
                    style={{ width: `${(s.value / s.max) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        <div className="space-y-6">
          <SectionCard title="Conseils Personnalisés">
            <div className="p-5 space-y-3">
              {conseils.map((c, i) => (
                <div key={i} className="flex items-start gap-3 p-3 bg-indigo-50/50 rounded-xl border border-indigo-100">
                  <TrendingUp size={16} className="text-indigo-500 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-indigo-800 font-medium leading-relaxed">{c}</p>
                </div>
              ))}
              {conseils.length === 0 && (
                <p className="text-xs italic text-slate-400">Maintenez votre bon comportement actuel !</p>
              )}
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
};

export default MyScore;
