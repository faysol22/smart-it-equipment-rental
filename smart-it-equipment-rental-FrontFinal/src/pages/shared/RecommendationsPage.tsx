import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import { Sparkles, Computer, ArrowLeft, Loader, TrendingUp, Filter, Plus } from 'lucide-react';
import { Button} from '@/components/ui';

import { catalogAPI } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { ReservationModal } from '@/components/ReservationModal';

import { useAuthStore } from '@/store/authStore';

const RecommendationsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState<string>('');
  const [selectedEquipment, setSelectedEquipment] = useState<any>(null);

  useEffect(() => {
    const fetchRecs = async () => {
      try {
        setLoading(true);

        const data = await catalogAPI.getRecommendations(8); // Revenir à 8 au lieu de 50

        console.log('🔍 Recommendations:', data.recommendations);
        setRecommendations(data.recommendations || []);
        setSource(data.source);
      } catch (err) {
        console.error("Failed to fetch recommendations:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchRecs();
  }, []);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Premium Header Section */}
      <div className="relative overflow-hidden rounded-3xl bg-indigo-600 p-8 text-white shadow-xl shadow-indigo-100">
        <div className="relative z-10">
          <button 
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-indigo-100 hover:text-white transition-colors mb-6 text-sm font-medium"
          >
            <ArrowLeft size={16} /> Retour
          </button>
          
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-bold uppercase tracking-widest text-indigo-100 mb-2">
                <Sparkles size={14} className="text-yellow-300" /> IA Personnalisée
              </div>
              <h1 className="text-3xl md:text-4xl font-black tracking-tight leading-tight">
                Vous pourriez aussi aimer
              </h1>
              <p className="text-indigo-100 text-sm md:text-base leading-relaxed opacity-90">
                Notre intelligence artificielle a analysé votre historique et les équipements les plus populaires pour sélectionner ces articles spécialement pour vous. 
                <span className="block mt-1 font-semibold italic text-white">"La bonne technologie au bon moment."</span>
              </p>
            </div>
            
            <div className="flex items-center gap-4 bg-white/10 p-4 rounded-2xl border border-white/10 backdrop-blur-sm">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                    <TrendingUp size={20} className="text-yellow-300" />
                </div>
                <div>
                    <p className="text-[10px] text-indigo-200 uppercase font-bold">Mode Actuel</p>
                    <p className="text-sm font-bold">{source === 'cold_start' ? 'Tendances Globales' : 'Affinité Personnelle'}</p>
                </div>
            </div>
          </div>
        </div>
        
        {/* Decorative elements */}
        <div className="absolute top-0 right-0 -mt-20 -mr-20 w-96 h-96 bg-indigo-500 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-pulse"></div>
        <div className="absolute bottom-0 left-0 -mb-20 -ml-20 w-72 h-72 bg-cyan-400 rounded-full mix-blend-multiply filter blur-3xl opacity-20"></div>
      </div>

      {loading ? (

        <div className="py-32 flex flex-col items-center justify-center gap-6">
          <div className="relative">
            <div className="absolute inset-0 bg-indigo-500/20 blur-2xl rounded-full animate-pulse" />
            <Loader size={48} className="animate-spin text-indigo-600 relative z-10" />
          </div>
          <p className="text-slate-500 font-bold tracking-widest uppercase text-[10px] animate-pulse">Exploration du catalogue IA...</p>
        </div>
      ) : recommendations.length === 0 ? (
        <div className="py-20 text-center bg-white rounded-[2.5rem] border-2 border-dashed border-slate-100 shadow-inner">
           <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <Computer size={32} className="text-slate-300" />
           </div>
           <h3 className="text-xl font-black text-slate-800 tracking-tight">C'est un peu calme ici</h3>
           <p className="text-slate-400 max-w-xs mx-auto mt-2 text-sm leading-relaxed">Nous n'avons pas encore assez de données pour vous proposer des recommandations spécifiques. Louez quelques équipements pour commencer !</p>
           <Button className="mt-8 px-8 rounded-2xl shadow-lg shadow-indigo-200" onClick={() => navigate('/catalog')}>Explorer le catalogue</Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
          {recommendations.map((eq, idx) => {

            const rolePath = window.location.pathname.startsWith('/employee') ? '/employee' : '/client';
            const detailUrl = `${rolePath}/catalog/${eq.equipment_id}`;

            return (
              <div 
                key={eq.equipment_id} 

                className="group relative bg-white rounded-[2rem] border border-slate-100 p-5 hover:border-indigo-400/50 hover:shadow-2xl hover:shadow-indigo-500/10 transition-all duration-500 flex flex-col animate-in fade-in slide-in-from-bottom-8 cursor-pointer"
                style={{ animationDelay: `${idx * 100}ms` }}
                onClick={() => navigate(detailUrl)}
              >
                {/* Image Container */}
                <div className="relative aspect-[4/3] rounded-[1.5rem] bg-slate-50 overflow-hidden mb-5 flex items-center justify-center ring-1 ring-slate-100 shadow-sm">
                  {eq.main_image_url ? (
                    <img 
                        src={eq.main_image_url.startsWith('http') ? eq.main_image_url : `http://localhost:8000${eq.main_image_url}`} 
                        alt={eq.name} 
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" 
                    />
                  ) : (
                    <Computer size={40} className="text-slate-200" />
                  )}
                  
                  {/* No badge as requested */}
                </div>
                
                {/* Content */}
                <div className="space-y-3 flex-1 flex flex-col">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-[9px] px-2 py-0.5 bg-indigo-50 text-indigo-600 rounded-lg font-black uppercase tracking-widest">{eq.brand}</span>
                      <span className="text-[9px] px-2 py-0.5 bg-slate-50 text-slate-500 rounded-lg font-black uppercase tracking-widest">{eq.category}</span>
                    </div>
                    <h3 className="text-base font-extrabold text-slate-800 leading-tight group-hover:text-indigo-600 transition-colors line-clamp-2">

                      {eq.name}
                    </h3>
                  </div>


                  <div className="mt-auto pt-5 border-t border-slate-50 flex items-center justify-between">
                    {user?.role !== 'EMPLOYEE' && (
                      <div>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-none">Prix / Jour</p>
                        <p className="text-[1.1rem] font-black text-indigo-600 font-mono mt-1">
                          {formatCurrency(eq.price_per_day)}
                        </p>
                      </div>
                    )}
                    <div className="w-10 h-10 rounded-full bg-slate-50 text-slate-400 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-all duration-300 shadow-sm">
                      <Plus size={20} />
                    </div>
                  </div>
                </div>

                {/* Reservation Action Overload (for ease of use) */}
                <button 
                  className="mt-4 w-full h-11 rounded-2xl bg-indigo-50 text-indigo-700 font-bold text-xs flex items-center justify-center gap-2 hover:bg-indigo-600 hover:text-white hover:shadow-xl transition-all"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedEquipment(eq);
                  }}
                >
                    Réserver Maintenant
                </button>

              </div>
            );
          })}
        </div>
      )}
      
      {/* Footer Info */}
      <div className="bg-slate-50 rounded-2xl p-6 flex flex-col md:flex-row items-center gap-6 text-center md:text-left border border-slate-100">
          <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center shadow-sm flex-shrink-0">
             <Filter size={20} className="text-indigo-600" />
          </div>
          <div>
              <p className="text-sm font-bold text-slate-800">Filtrage Intelligent</p>
              <p className="text-xs text-slate-400 mt-1">Tous les équipements affichés ici sont actuellement disponibles et adaptés à vos privilèges (Employé/Client).</p>
          </div>
      </div>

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

export default RecommendationsPage;
