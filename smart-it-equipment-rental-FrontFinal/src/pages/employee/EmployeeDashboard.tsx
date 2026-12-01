import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import { Star, Plus, Computer, Clock, History, Loader, ArrowRight, Sparkles } from 'lucide-react';

import { StatCard, SectionCard, StatusBadge, Button, PageHeader, EmptyState } from '@/components/ui';
import { ReservationModal } from '@/components/ReservationModal';
import { locationAPI, catalogAPI } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';

import { Equipment } from '@/types';


const EmployeeDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [recommendedEquipment, setRecommendedEquipment] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [score, setScore] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadingRecs, setLoadingRecs] = useState(true);
  const [selectedEquipment, setSelectedEquipment] = useState<any>(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const [reqData, scoreData] = await Promise.all([
          locationAPI.getMyRequests(),
          locationAPI.getMyScore(),
        ]);
        setRequests(reqData.results || []);
        setScore(scoreData);
      } catch (err) {
        console.error("Dashboard error:", err);
      } finally {
        setLoading(false);
      }
    };

    const loadRecs = async () => {
      try {
        setLoadingRecs(true);
        const data = await catalogAPI.getRecommendations();
        setRecommendedEquipment(data.recommendations || []);
      } catch (err) {
        console.error("Recommendations error:", err);
      } finally {
        setLoadingRecs(false);
      }
    };

    loadData();
    loadRecs();
  }, []);

  const active = requests.filter(r => ['approved', 'auto_approved', 'active'].includes(r.status));
  const pending = requests.filter(r => r.status === 'pending');
  const scoreTotal = score?.score?.score_total ?? 0;

  if (loading) return (
    <div className="py-20 flex items-center justify-center gap-2 text-slate-400">
      <Loader size={20} className="animate-spin" />
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mon Espace Employé"
        subtitle="Gérez vos demandes et équipements"
        breadcrumb={['Espace Employé', 'Dashboard']}
        actions={<Button icon={<Plus size={15} />} onClick={() => navigate('/employee/new-request')}>Nouvelle demande</Button>}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Locations actives" value={active.length} icon={<Computer size={18} />} iconBg="bg-indigo-50" subtitle="En cours" />
        <StatCard title="En attente" value={pending.length} icon={<Clock size={18} />} iconBg="bg-amber-50" subtitle="Validation IT" />
        <StatCard title="Total demandes" value={requests.length} icon={<History size={18} />} iconBg="bg-slate-50" subtitle="Historique complet" />
        <StatCard title="Mon score" value={`${scoreTotal}/100`} icon={<Star size={18} />} iconBg="bg-yellow-50" subtitle="Indice de fiabilité" />
      </div>

      <SectionCard title="Mes demandes récentes" action={<Button variant="ghost" size="sm" onClick={() => navigate('/employee/rentals')}>Voir tout</Button>}>
        {requests.length === 0 ? (
          <EmptyState icon={<Computer size={28} />} title="Aucune demande" description="Commencez par soumettre une demande de location"
            action={<Button icon={<Plus size={14} />} onClick={() => navigate('/employee/new-request')}>Nouvelle demande</Button>} />
        ) : (
          <div className="divide-y divide-slate-50">
            {requests.slice(0, 5).map((r: any) => (
              <div key={r.id} className="px-5 py-4 flex items-center gap-4 hover:bg-slate-50/50">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center flex-shrink-0">
                  <Computer size={18} className="text-indigo-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-800">{r.equipment?.nom}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{formatDate(r.start_date)} → {formatDate(r.end_date)}</p>
                </div>
                <StatusBadge status={r.status} />
              </div>
            ))}
          </div>
        )}
      </SectionCard>

    <SectionCard

        title={
          <div className="flex items-center gap-2">
            <Sparkles size={20} className="text-indigo-500" />
            <span>Sélection Spéciale pour Vous</span>
          </div>
        }
        subtitle="Nos algorithmes d'IA ont analysé vos besoins pour ces suggestions"
        action={<Button variant="ghost" size="sm" icon={<ArrowRight size={14} />} onClick={() => navigate('/employee/recommendations')}>Tout voir</Button>}
        className="overflow-hidden border-none shadow-xl shadow-indigo-500/5 bg-gradient-to-b from-white to-slate-50/50"
      >
        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {loadingRecs ? (
            <div className="col-span-full py-20 text-center text-slate-400 flex flex-col items-center gap-4">
              <div className="relative">
                <div className="absolute inset-0 bg-indigo-500/20 blur-xl rounded-full animate-pulse" />
                <Loader size={32} className="animate-spin text-indigo-600 relative z-10" />
              </div>
              <span className="font-medium tracking-wide">Analyse de votre profil en cours...</span>
            </div>
          ) : recommendedEquipment.length === 0 ? (
            <div className="col-span-full py-20 text-center text-slate-400 border-2 border-dashed border-slate-100 rounded-3xl">
               Aucune recommandation personnalisée disponible pour le moment.
            </div>

          ) : (
            recommendedEquipment.map(eq => (
              <div 
                key={eq.equipment_id} 

                className="group relative bg-white border border-slate-100 rounded-[2rem] p-5 hover:border-indigo-400/50 hover:shadow-2xl hover:shadow-indigo-500/10 transition-all duration-500 cursor-pointer flex flex-col h-full"
                onClick={() => navigate(`/catalog/${eq.equipment_id}`)}
              >
                {/* Image Container */}
                <div className="aspect-[4/3] rounded-[1.5rem] bg-slate-50 overflow-hidden mb-4 flex items-center justify-center relative shadow-sm ring-1 ring-slate-100">
                  {eq.main_image_url ? (
                    <img 
                        src={eq.main_image_url.startsWith('http') ? eq.main_image_url : `http://localhost:8000${eq.main_image_url}`} 
                        alt={eq.name} 
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" 
                    />
                  ) : (
                    <Computer size={32} className="text-slate-200" />
                  )}
                  
                  {/* No badge as requested */}
                </div>

                {/* Content */}
                <div className="flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-extrabold text-slate-800 line-clamp-2 leading-tight group-hover:text-indigo-600 transition-colors">
                        {eq.name}
                    </p>
                  </div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.1em] flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-200" />
                    {eq.brand} • {eq.category}
                  </p>
                </div>

                {/* Price & Action */}
                <div className="flex items-center justify-between mt-6 pt-4 border-t border-slate-50">
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 leading-none">Prix / Jour</p>
                    <p className="text-lg font-black text-indigo-600 font-mono mt-1">
                      {formatCurrency(eq.price_per_day)}
                    </p>
                  </div>
                  <button 
                    className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center hover:bg-indigo-600 hover:text-white transition-all duration-300 shadow-sm"
                    onClick={(e) => {
                        e.stopPropagation();
                        catalogAPI.trackInteraction(eq.equipment_id, 'vue').catch(console.error);
                        setSelectedEquipment(eq);
                    }}
                  >
                    <Plus size={20} />
                  </button>
                </div>

                {/* Hidden Hover Effect: Visual Polish */}
                <div className="absolute inset-0 rounded-[2rem] ring-1 ring-inset ring-indigo-500/0 group-hover:ring-indigo-500/20 transition-all pointer-events-none" />

              </div>
            ))
          )}
        </div>
      </SectionCard>

      {/* MODALE DE RESERVATION */}
      {selectedEquipment && (
        <ReservationModal 
           isOpen={!!selectedEquipment}
           equipment={selectedEquipment}
           onClose={() => setSelectedEquipment(null)}
        />
      )}
    </div>
  );
};

export default EmployeeDashboard;
