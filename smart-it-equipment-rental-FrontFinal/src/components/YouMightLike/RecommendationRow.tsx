import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Computer, Loader, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui';
import { catalogAPI } from '@/lib/api';
import { formatCurrency, getMediaUrl } from '@/lib/utils';
import { ReservationModal } from '@/components/ReservationModal';

import { useAuthStore } from '@/store/authStore';

const RecommendationRow: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEquipment, setSelectedEquipment] = useState<any>(null);

  useEffect(() => {
    const fetchRecs = async () => {
      try {
        setLoading(true);
        const data = await catalogAPI.getRecommendations();
        setRecommendations(data.recommendations || []);
      } catch (err) {
        console.error("Row Recommendations error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchRecs();
  }, []);

  if (loading) {
    return (
      <div className="bg-slate-50/50 rounded-3xl p-8 border border-slate-100 flex items-center justify-center gap-3 text-slate-400">
        <Loader size={18} className="animate-spin text-indigo-500" />
        <span className="text-sm font-medium">L'IA prépare vos suggestions...</span>
      </div>
    );
  }

  if (recommendations.length === 0) return null;

  return (
    <div className="space-y-4 mb-8">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <div className="bg-indigo-600 p-1.5 rounded-lg shadow-lg shadow-indigo-200">
            <Sparkles size={14} className="text-white" />
          </div>
          <div>
            <h2 className="text-sm font-black text-slate-800 uppercase tracking-tight">Suggéré pour vous</h2>
            <p className="text-[10px] text-slate-400 font-medium">Sélectionné par notre intelligence artificielle</p>
          </div>
        </div>
        <Button 
            variant="ghost" 
            size="sm" 
            className="text-xs font-bold text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50"
            onClick={() => navigate('/employee/recommendations')}
        >
          Tout voir <ArrowRight size={12} className="ml-1" />
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {recommendations.slice(0, 4).map((eq) => (
          <div 
            key={eq.equipment_id} 
            className="group bg-white rounded-2xl border border-slate-200/60 p-3 hover:border-indigo-300 hover:shadow-xl hover:shadow-indigo-500/10 transition-all duration-300 cursor-pointer flex flex-col relative overflow-hidden"
            onClick={() => {
                const rolePath = window.location.pathname.startsWith('/employee') ? '/employee' : '/client';
                // Track interaction as "VUE" when clicked
                catalogAPI.trackInteraction(eq.equipment_id, 'vue').catch(console.error);
                navigate(`${rolePath}/catalog/${eq.equipment_id}`);
            }}
          >
            {/* Image Section */}
            <div className="aspect-[4/3] rounded-xl bg-slate-50 overflow-hidden mb-3 relative">
              {eq.main_image_url ? (
                <img 
                  src={getMediaUrl(eq.main_image_url)} 
                  alt={eq.name} 
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  onError={(e) => {
                    // Fallback to placeholder if image fails to load
                    e.currentTarget.style.display = 'none';
                    const parent = e.currentTarget.parentElement;
                    if (parent) {
                      const fallback = document.createElement('div');
                      fallback.className = 'w-full h-full flex items-center justify-center';
                      fallback.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-slate-200"><rect width="14" height="10" x="5" y="5" rx="2"/><path d="M12 15v4"/><path d="M8 19h8"/></svg>';
                      parent.appendChild(fallback);
                    }
                  }}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Computer size={24} className="text-slate-200" />
                </div>
              )}
              
              {/* Badge removed as requested */}
            </div>

            {/* Info Section */}
            <div className="flex-1 space-y-1">
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{eq.category}</p>
              <h3 className="text-xs font-black text-slate-800 line-clamp-1 group-hover:text-indigo-600 transition-colors leading-tight">
                {eq.name}
              </h3>
            </div>

            {user?.role !== 'EMPLOYEE' && (
              <div className="mt-3 flex items-center justify-between">
                <p className="text-xs font-black text-indigo-600 font-mono">
                  {formatCurrency(eq.price_per_day)}
                </p>
              </div>
            )}
          </div>
        ))}
      </div>

      
    </div>
  );
};

export default RecommendationRow;
