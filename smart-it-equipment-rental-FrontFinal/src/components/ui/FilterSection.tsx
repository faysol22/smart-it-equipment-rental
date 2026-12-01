import React from 'react';
import { Search, ChevronDown } from 'lucide-react';


import { cn } from '@/lib/utils';

import type { Category, EquipmentStatus } from '@/types';


interface FilterSectionProps {
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: EquipmentStatus | '';
  onStatusChange: (status: EquipmentStatus | '') => void;
  categoryFilter: string;
  onCategoryChange: (categoryId: string) => void;
  brandFilter: string;
  onBrandChange: (brand: string) => void;
  priceRange: [number | '', number | ''];
  onPriceRangeChange: (range: [number | '', number | '']) => void;
  categories: Category[];
  brands: string[];
  showPrice?: boolean;
}

const FilterSection: React.FC<FilterSectionProps> = ({
  search, onSearchChange,
  statusFilter, onStatusChange,
  categoryFilter, onCategoryChange,
  brandFilter, onBrandChange,
  priceRange, onPriceRangeChange,
  categories = [],
  brands = [],
  showPrice = true,
}) => {
  return (
    <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-5 space-y-6">

      {/* Search */}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Rechercher un équipement, marque, modèle..."
          className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">

        {/* Category Filter */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Catégorie</label>
          <div className="relative">
            <select
              value={categoryFilter}
              onChange={(e) => onCategoryChange(e.target.value)}
              className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
            >
              <option value="">Toutes les catégories</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.nom}</option>
              ))}
            </select>
            <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>
        </div>

        {/* Brand Filter */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Marque</label>
          <div className="relative">
            <select
              value={brandFilter}
              onChange={(e) => onBrandChange(e.target.value)}
              className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
            >
              <option value="">Toutes les marques</option>
              {brands.map(brand => (
                <option key={brand} value={brand}>{brand}</option>
              ))}
            </select>
            <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>
        </div>

        {/* Status Filter */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Statut</label>
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => onStatusChange(e.target.value as EquipmentStatus | '')}
              className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
            >
              <option value="">Tous les statuts</option>
              <option value="DISPONIBLE">Disponible</option>
              <option value="EN LOCATION">En location</option>
              <option value="MAINTENANCE">Maintenance</option>
              <option value="RESERVE">Réservé</option>
            </select>
            <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>
        </div>

        {/* Price Range — Min / Max */}
        {showPrice && (
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Prix (DT/j)</label>
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500 transition-all">
              <input
                type="number"
                placeholder="Min"
                min={0}
                value={priceRange[0]}
                onChange={(e) =>
                  onPriceRangeChange([
                    e.target.value === '' ? '' : parseInt(e.target.value),
                    priceRange[1],
                  ])
                }
                className="w-full text-sm bg-transparent focus:outline-none text-slate-700 placeholder:text-slate-400"
              />
              <span className="text-slate-300 select-none flex-shrink-0">—</span>
              <input
                type="number"
                placeholder="Max"
                min={0}
                value={priceRange[1]}
                onChange={(e) =>
                  onPriceRangeChange([
                    priceRange[0],
                    e.target.value === '' ? '' : parseInt(e.target.value),
                  ])
                }
                className="w-full text-sm bg-transparent focus:outline-none text-slate-700 placeholder:text-slate-400"
              />
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default FilterSection;