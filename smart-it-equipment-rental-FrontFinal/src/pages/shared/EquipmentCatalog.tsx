import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Computer, Plus, Grid, List, ImageOff, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import { StatusBadge, Button, Badge, PageHeader, SectionCard, EmptyState, Skeleton } from '@/components/ui';
import FilterSection from '@/components/ui/FilterSection';

import RecommendationRow from '@/components/YouMightLike/RecommendationRow';

import { formatCurrency, cn, getMediaUrl } from '@/lib/utils';
import { getEquipmentCatalog, getCategories } from '@/services/AdminApi';
import { useAuthStore } from '@/store/authStore';
import type { Equipment, EquipmentStatus, Category } from '@/types';


// ── Sub-component: ImageWithFallback ────────────────────────────────────────

interface ImageWithFallbackProps {
  images?: { image: string }[];
  alt: string;
  className?: string;
}

const ImageWithFallback: React.FC<ImageWithFallbackProps> = ({ images = [], alt, className }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const hasMultiple = images.length > 1;
  const currentImage = images[currentIndex]?.image;

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hasMultiple) {
      setLoading(true);
      setCurrentIndex((prev) => (prev + 1) % images.length);
    }
  };

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hasMultiple) {
      setLoading(true);
      setCurrentIndex((prev) => (prev - 1 + images.length) % images.length);
    }
  };

  return (
    <div className={cn("relative w-full h-full flex items-center justify-center bg-slate-50 group/img", className)}>
      {loading && !error && currentImage && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-50 animate-pulse">
          <Loader2 className="text-slate-300 animate-spin" size={24} />
        </div>
      )}
      
      {currentImage && !error ? (
        <>
          <img
            src={getMediaUrl(currentImage)}
            alt={`${alt} - photo ${currentIndex + 1}`}
            className={cn(
              "w-full h-full object-cover transition-all duration-500 cursor-pointer",
              loading ? "opacity-0 scale-95" : "opacity-100 scale-100"
            )}
            onLoad={() => setLoading(false)}
            onError={() => {
              setError(true);
              setLoading(false);
            }}
            onClick={handleNext}
          />

          {/* Navigation Arrows */}
          {hasMultiple && (
            <div className="absolute inset-0 z-30 flex items-center justify-between p-2 opacity-0 group-hover/img:opacity-100 transition-opacity pointer-events-none">
              <button 
                onClick={handlePrev}
                className="w-8 h-8 rounded-full bg-white/90 shadow-lg flex items-center justify-center text-slate-700 hover:bg-white hover:text-indigo-600 transition-all pointer-events-auto transform -translate-x-2 group-hover/img:translate-x-0"
              >
                <ChevronLeft size={18} />
              </button>
              <button 
                onClick={handleNext}
                className="w-8 h-8 rounded-full bg-white/90 shadow-lg flex items-center justify-center text-slate-700 hover:bg-white hover:text-indigo-600 transition-all pointer-events-auto transform translate-x-2 group-hover/img:translate-x-0"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          )}

          {/* Indicators dots */}
          {hasMultiple && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex gap-1.5 px-2 py-1 rounded-full bg-black/10 backdrop-blur-sm opacity-0 group-hover/img:opacity-100 transition-opacity pointer-events-none">
              {images.map((_, idx) => (
                <div 
                  key={idx} 
                  className={cn(
                    "w-1.5 h-1.5 rounded-full transition-all",
                    idx === currentIndex ? "bg-white w-3" : "bg-white/40"
                  )}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 text-slate-300">
          {error ? <ImageOff size={40} /> : <Computer size={40} />}
          <span className="text-[10px] font-bold uppercase tracking-widest opacity-50">
            {error ? "Image indisponible" : "Pas d'image"}
          </span>
        </div>
      )}
    </div>
  );
};


export default function EquipmentCatalog() {
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<EquipmentStatus | ''>('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [brandFilter, setBrandFilter] = useState('');

  const [priceRange, setPriceRange] = useState<[number | '', number | '']>(['', '']);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [pageSize, setPageSize] = useState<number>(20); // 20 par défaut
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [allMarques, setAllMarques] = useState<string[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0); // total côté serveur

  // ── Debounce Search ──
  React.useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
      setCurrentPage(1);
    }, 500);
    return () => clearTimeout(handler);
  }, [search]);

  // Charger les catégories une seule fois
  React.useEffect(() => {
    getCategories()
      .then(res => {
        const data = Array.isArray(res.data) ? res.data : res.data?.results || [];
        setCategories(data);
      })
      .catch(err => console.error(err));
  }, []);

  React.useEffect(() => {
  getEquipmentCatalog({ page_size: 500 })
    .then(res => {
      const data = res.data?.results || (Array.isArray(res.data) ? res.data : []);
      const marques = Array.from(new Set(data.map((e: Equipment) => e.marque))).sort() as string[];
      setAllMarques(marques);
    })
    .catch(err => console.error(err));
}, []);


  // Charger les équipements selon les filtres
  React.useEffect(() => {
    setLoading(true);
    const params: any = {};
    if (statusFilter) params.statut = statusFilter;
    if (categoryFilter) params.categorie = categoryFilter;
    if (brandFilter) params.marque = brandFilter;
    if (debouncedSearch) params.search = debouncedSearch;

    // Filtres prix → envoyés au backend
    if (priceRange[0] !== '') params.prix_min = priceRange[0];
    if (priceRange[1] !== '') params.prix_max = priceRange[1];

    // Pagination dynamique
    params.page_size = pageSize;
    params.page = currentPage;

    getEquipmentCatalog(params)
      .then(res => {
        // DRF returns { count, next, previous, results } when paginated
        const data = res.data?.results || (Array.isArray(res.data) ? res.data : []);
        const count = res.data?.count ?? data.length;
        setEquipments(data);
        setTotalCount(count);
      })
      .catch(err => console.error(err))
      .finally(() => setLoading(false));

  }, [statusFilter, categoryFilter, brandFilter, debouncedSearch, pageSize, priceRange, currentPage]);


  // Le filtre prix est désormais côté serveur — plus de filtre client
  const filtered = equipments;

  const isAdmin = user?.role === 'ADMIN';

  const getRolePath = (role?: string) => {
    switch(role?.toUpperCase()) {
      case 'ADMIN':      return 'admin/equipments';
      case 'IT_MANAGER': return 'it-manager/equipments';
      case 'CLIENT':     return 'client/catalog';
      case 'EMPLOYEE':   return 'employee/catalog';
      default:           return 'catalog';
    }
  };


  return (
    <div className="space-y-6">
      <PageHeader
        title="Catalogue des équipements"


        subtitle={`${totalCount} équipements affichés · ${equipments.filter(e => e.statut === 'DISPONIBLE').length} disponibles sur cette page`}

        breadcrumb={['Inventaire', 'Catalogue']}
        actions={
          isAdmin && (
            <Button icon={<Plus size={15} />} onClick={() => navigate('/admin/equipments/new')}>
              Ajouter un équipement
            </Button>
          )
        }
      />


      {/* ── NOUVEAU : IA Unified Section ── */}
      {(user?.role === 'EMPLOYEE' || user?.role === 'CLIENT') && (
        <RecommendationRow />
      )}


      <FilterSection
        search={search}
        onSearchChange={(val) => { setSearch(val); setCurrentPage(1); }}
        statusFilter={statusFilter}
        onStatusChange={(val) => { setStatusFilter(val); setCurrentPage(1); }}
        categoryFilter={categoryFilter}
        onCategoryChange={(val) => { setCategoryFilter(val); setCurrentPage(1); }}
        brandFilter={brandFilter}
        onBrandChange={(val) => { setBrandFilter(val); setCurrentPage(1); }}
        priceRange={priceRange}
        onPriceRangeChange={(val) => { setPriceRange(val); setCurrentPage(1); }}
        categories={categories}
        brands={allMarques}
        showPrice={user?.role !== 'EMPLOYEE'}
      />

      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-4">
          <p className="text-xs text-slate-400">
            <span className="font-semibold text-slate-600">{totalCount}</span> équipement{totalCount !== 1 ? 's' : ''} trouvé{totalCount !== 1 ? 's' : ''}
            {filtered.length < totalCount && (
              <span className="text-slate-300 ml-1">· page {filtered.length}/{totalCount}</span>
            )}
          </p>
          
        </div>


        <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
          <button onClick={() => setViewMode('grid')} className={cn('p-1.5 rounded-md transition-all', viewMode === 'grid' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400')}>
            <Grid size={14} />
          </button>
          <button onClick={() => setViewMode('list')} className={cn('p-1.5 rounded-md transition-all', viewMode === 'list' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400')}>
            <List size={14} />
          </button>
        </div>
      </div>


      {filtered.length === 0 ? (
        <EmptyState
          icon={<Computer size={32} />}
          title="Aucun équipement ne correspond à vos critères"
          description="Essayez de modifier vos filtres ou de réinitialiser la recherche."
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filtered.map(eq => (
            <div key={eq.id} className="bg-white rounded-2xl border border-slate-100 hover:border-indigo-200 hover:shadow-2xl hover:shadow-indigo-500/10 transition-all duration-500 group overflow-hidden flex flex-col h-full">
              <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
                <ImageWithFallback
                  images={eq.photos}
                  alt={eq.nom}
                />
                
                {/* Overlay Status */}
                <div className="absolute top-3 right-3 z-30">
                  <StatusBadge 
                    status={eq.statut} 
                    className="backdrop-blur-md bg-white/80 shadow-sm border-white/50"
                  />
                </div>

                {/* Category Tag Overlay */}
                <div className="absolute bottom-3 left-3 z-30 transform translate-y-8 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
                  <Badge variant="indigo" className="shadow-lg py-1 px-3">
                    {eq.categorie?.nom}
                  </Badge>
                </div>
                
                {/* Hover darken overlay */}
                <div className="absolute inset-0 bg-indigo-900/0 group-hover:bg-indigo-900/5 transition-colors duration-500 z-20 pointer-events-none" />
              </div>

              <div className="p-5 flex flex-col flex-1 relative z-30">
                <div className="mb-4">
                  <div className="flex justify-between items-start gap-2 mb-1">
                    <h3 className="text-sm font-black text-slate-800 line-clamp-2 leading-tight group-hover:text-indigo-600 transition-colors">
                      {eq.nom}
                    </h3>
                  </div>
                  <p className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5 uppercase tracking-wide">
                    {eq.marque} <span className="w-1 h-1 rounded-full bg-slate-200" /> {eq.modele}
                  </p>
                </div>
                <div className="mt-auto pt-4 border-t border-slate-50 flex items-center justify-between">
                  {user?.role !== 'EMPLOYEE' && (
                    <div>
                      <p className="text-xs text-slate-400 font-medium">Tarif journalier</p>
                      <p className="text-base font-bold text-slate-900">{formatCurrency(eq.prix)}<span className="text-[10px] font-normal text-slate-400 ml-0.5">/j</span></p>
                    </div>
                  )}
                  <Button
                    size="sm"
                    variant="secondary"
                    className="rounded-xl border-slate-100 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-100"

                    onClick={() => navigate(`/${getRolePath(user?.role)}/${eq.id}`)}

                  >
                    Détails
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <SectionCard>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50">

                  {['Équipement', 'Marque / Modèle', 'Catégorie', 'Statut', user?.role !== 'EMPLOYEE' ? 'Prix / jour' : null, ''].filter(Boolean).map(h => (
                    <th key={h as string} className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-6 py-4">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">

                {filtered.map(eq => (
                  <tr key={eq.id} className="hover:bg-slate-50/50 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center group-hover:bg-indigo-50 transition-colors overflow-hidden border border-slate-100 relative">
                          <ImageWithFallback
                            images={eq.photos}
                            alt={eq.nom}
                          />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-800">{eq.nom}</p>
                          <p className="text-[10px] text-slate-400 font-mono mt-0.5">{eq.id}</p>
                        </div>

                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-xs text-slate-600 font-medium">{eq.marque}</p>
                      <p className="text-[10px] text-slate-400">{eq.modele}</p>
                    </td>

                    <td className="px-6 py-4">
                      <Badge variant="indigo" dot>{eq.categorie.nom}</Badge>
                    </td>
                    <td className="px-6 py-4"><StatusBadge status={eq.statut} /></td>
                    {user?.role !== 'EMPLOYEE' && (
                      <td className="px-6 py-4">
                        <p className="text-sm font-bold text-slate-900">{formatCurrency(eq.prix)}</p>
                      </td>
                    )}
                    <td className="px-6 py-4 text-right">
                      <Button
                        onClick={() => {
                          if (!user) { navigate('/login'); return; }
                          navigate(`/${getRolePath(user.role)}/${eq.id}`);
                        }}

                      >
                        Détails
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {/* ── PAGINATION CONTROLS ── */}
      {totalCount > pageSize && (
        <div className="flex items-center justify-between border-t border-slate-100 pt-6 mt-6">
          <p className="text-xs text-slate-500 font-medium">
            Affichage de {(currentPage - 1) * pageSize + 1} à {Math.min(currentPage * pageSize, totalCount)} sur {totalCount}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="text-xs"
            >
              Précédent
            </Button>
            <div className="px-3 py-1 bg-slate-50 rounded-lg text-xs font-semibold text-slate-600">
              Page {currentPage} / {Math.ceil(totalCount / pageSize)}
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCurrentPage(p => Math.min(Math.ceil(totalCount / pageSize), p + 1))}
              disabled={currentPage === Math.ceil(totalCount / pageSize)}
              className="text-xs"
            >
              Suivant
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};