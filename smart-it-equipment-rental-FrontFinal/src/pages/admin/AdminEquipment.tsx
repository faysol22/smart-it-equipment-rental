
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus, Search, Edit2, Trash2, Eye,
  Activity, Globe, Users, Tag
} from 'lucide-react';

import {


  StatusBadge, Button,  PageHeader, SectionCard,
  EmptyState, ConfirmDialog
} from '@/components/ui';

import { 
  getEquipements, 
  deleteEquipement 
} from '@/services/AdminApi';

import { formatCurrency, getMediaUrl } from '@/lib/utils';
import type { Equipment, EquipmentStatus } from '@/types';
import { Computer } from 'lucide-react';

const AdminEquipment: React.FC = () => {
  const navigate = useNavigate();

  // =========================
  // Filters
  // =========================
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<EquipmentStatus | ''>('');
  const [visibilityFilter, setVisibilityFilter] = useState<Equipment['visibilite'] | ''>('');
  const [prixMin, setPrixMin] = useState<string>('');
  const [prixMax, setPrixMax] = useState<string>('');

  // =========================
  // API state
  // =========================
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');


  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);


  // =========================
  // Fetch data from Django
  // =========================
  useEffect(() => {
    const buildParams = () => {
      const params: Record<string, string> = {};

      if (search) params.nom = search;
      if (statusFilter) params.statut = statusFilter;
      if (visibilityFilter) params.visibilite = visibilityFilter;
      if (prixMin) params.prix_min = prixMin;
      if (prixMax) params.prix_max = prixMax;

      return params;
    };

    const fetchData = async () => {
      try {


        //refresh (non)
        setLoading(false);

        const eqRes = await getEquipements(buildParams());

        setEquipments(eqRes.data);

      } catch  {

        setError("Erreur lors du chargement des données");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [search, statusFilter, visibilityFilter, prixMin, prixMax]);

  // =========================
  // Delete equipment
  // =========================


  const handleDelete = (id: number) => {
    setDeleteConfirmId(id);
  };

  const confirmDelete = async () => {
    if (!deleteConfirmId) return;
    
    setIsDeleting(true);
    try {
      await deleteEquipement(deleteConfirmId);
      setEquipments(prev => prev.filter(eq => eq.id !== deleteConfirmId));
      setDeleteConfirmId(null);
    } catch {
      alert("Erreur lors de la suppression");
    } finally {
      setIsDeleting(false);

    }
  };

  // =========================
  // Visibility helpers
  // =========================
  const getVisibilityIcon = (visibility: Equipment['visibilite']) => {

    switch (visibility) {
      case 'CLIENT': return <Globe size={12} className="text-blue-500" />;
      case 'EMPLOYEE': return <Users size={12} className="text-emerald-500" />;
      case 'BOTH': return <Activity size={12} className="text-indigo-500" />;
      default: return null;
    }
  };


  const getVisibilityLabel = (visibility: Equipment['visibilite']) => {
    switch (visibility) {
      case 'CLIENT': return 'Clients';
      case 'EMPLOYEE': return 'Employés';
      case 'BOTH': return 'Public';

      default: return visibility;
    }
  };


  // =========================
  // Loading & error UI
  // =========================
  if (loading) {
    return <div className="p-6 text-sm">Chargement...</div>;
  }

  if (error) {
    return <div className="p-6 text-red-500 text-sm">{error}</div>;
  }

  // =========================
  // UI
  // =========================

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gestion du parc"
        subtitle="Inventaire complet et outils d'administration"
        breadcrumb={['Administration', 'Équipements']}
        actions={

          <div className="flex gap-2">
            <Button
              variant="secondary"
              icon={<Tag size={15} />}
              onClick={() => navigate('/admin/categories')}
            >
              Gérer les catégories
            </Button>
            <Button
              icon={<Plus size={15} />}
              onClick={() => navigate('/admin/equipments/new')}
            >
              Ajouter un équipement
            </Button>
          </div>
        }
      />

      {/* Filters */}
      <SectionCard className="p-4">
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between">

          {/* Search */}
          <div className="relative w-full md:w-96">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par nom..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {/* Select filters */}
          <div className="flex flex-wrap gap-2 w-full md:w-auto">

            {/* Status */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as EquipmentStatus | '')}
              className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium text-slate-600"
            >
              <option value="">Tous les statuts</option>
              <option value="DISPONIBLE">Disponible</option>
              <option value="EN_LOCATION">En location</option>
              <option value="MAINTENANCE">Maintenance</option>
              <option value="RESERVE">Réservé</option>
            </select>

            {/* Visibility */}
            <select
              value={visibilityFilter}
              onChange={(e) => setVisibilityFilter(e.target.value as any)}
              className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium text-slate-600"
            >
              <option value="">Toutes les visibilités</option>
              <option value="CLIENT">Clients</option>
              <option value="EMPLOYEE">Employés</option>
              <option value="BOTH">Public</option>
            </select>

            {/* Price Range */}
            <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-2 py-1">
              <span className="text-[10px] text-slate-400 font-bold uppercase">Prix</span>
              <input
                type="number"
                placeholder="Min"
                value={prixMin}
                onChange={(e) => setPrixMin(e.target.value)}
                className="w-16 text-xs focus:outline-none"
              />
              <span className="text-slate-300">-</span>
              <input
                type="number"
                placeholder="Max"
                value={prixMax}
                onChange={(e) => setPrixMax(e.target.value)}
                className="w-16 text-xs focus:outline-none"
              />
            </div>

          </div>
        </div>
      </SectionCard>


      <SectionCard>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>

              <tr className="border-b bg-slate-50">
                <th className="px-6 py-4 text-left text-xs font-bold text-slate-500">Équipement</th>
                <th className="px-6 py-4 text-left text-xs font-bold text-slate-500">Modèle</th>
                <th className="px-6 py-4 text-center text-xs font-bold text-slate-500">Statut</th>
                <th className="px-6 py-4 text-center text-xs font-bold text-slate-500">Visibilité</th>
                <th className="px-6 py-4 text-center text-xs font-bold text-slate-500">Categorie</th>
                <th className="px-6 py-4 text-right text-xs font-bold text-slate-500">Prix/jour</th>

                <th className="px-6 py-4"></th>
              </tr>
            </thead>

            <tbody className="divide-y">
              {equipments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12">
                    <EmptyState
                      title="Aucun équipement"
                      description="Essayez de modifier vos filtres"
                    />
                  </td>
                </tr>
              ) : (
                equipments.map((eq) => (
                  <tr key={eq.id} className="hover:bg-slate-50 group">

                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center overflow-hidden shrink-0">
                          {eq.photos?.length > 0 ? (


                            <img src={getMediaUrl(eq.photos[0].image)} alt="" className="w-full h-full object-cover" />


                          ) : (
                            <Computer size={18} className="text-slate-200" />
                          )}
                        </div>
                        <div className="flex flex-col">

                          <span className="font-bold text-slate-800">{eq.nom}</span>

                          <span className="text-[10px] font-mono text-slate-400">{eq.id}</span>
                        </div>
                      </div>
                    </td>



                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span>{eq.marque}</span>
                        <span className="text-xs text-slate-400">{eq.modele}</span>
                      </div>
                    </td>


                    <td className="px-6 py-4 text-center">
                      <StatusBadge status={eq.statut} />
                    </td>


                    <td className="px-6 py-4 text-center">
                      <div className="flex items-center justify-center gap-1">
                        {getVisibilityIcon(eq.visibilite)}
                        <span className="text-xs">{getVisibilityLabel(eq.visibilite)}</span>
                      </div>
                    </td>


                    <td className="px-6 py-4 text-center">
                      {eq.categorie?.nom || "N/A"}
                    </td>


                    <td className="px-6 py-4 text-right font-bold">
                      {formatCurrency(eq.prix)}
                    </td>


                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100">
                        <button onClick={() => navigate(`/admin/equipments/${eq.id}`)}>
                          <Eye size={16} />
                        </button>
                        <button onClick={() => navigate(`/admin/equipments/${eq.id}/edit`)}>
                          <Edit2 size={16} />
                        </button>
                        <button onClick={() => handleDelete(eq.id)}>

                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>

                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t text-xs text-slate-500">
          Total équipements : <span className="font-semibold">{equipments.length}</span>



        </div>
      </SectionCard>

      <ConfirmDialog
        isOpen={!!deleteConfirmId}
        onClose={() => setDeleteConfirmId(null)}
        onConfirm={confirmDelete}
        title="Supprimer l'équipement"
        message="Êtes-vous sûr de vouloir supprimer cet équipement ? Cette action est irréversible."
        confirmText="Supprimer"
        variant="danger"
        loading={isDeleting}
      />

    </div>
  );
};

export default AdminEquipment;

