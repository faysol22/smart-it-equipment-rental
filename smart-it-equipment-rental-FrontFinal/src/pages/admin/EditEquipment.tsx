import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { Button, PageHeader, EmptyState } from '@/components/ui';
import EquipmentForm from '@/components/forms/EquipmentForm';
import {  getCategories, getEquipementDetail, updateEquipement } from '@/services/AdminApi';
import type { Equipment } from '@/types';

const EditEquipment: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [equipment, setEquipment] = useState<Equipment | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [categories, setCategories] = useState<{ id: number; nom: string }[]>([]);

  React.useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([
      getEquipementDetail(id),
      getCategories(),
    ])
      .then(([eqRes, catRes]) => {
        setEquipment(eqRes.data);
        setCategories(Array.isArray(catRes.data) ? catRes.data : catRes.data.results ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  const handleSubmit = async (data: any) => {
  if (!id) return;

  try {
    setIsSubmitting(true);

    const formData = new FormData();

    Object.entries(data).forEach(([key, value]) => {

      // 🔥 gérer photos
      if (key === 'photos' && Array.isArray(value)) {
        value.forEach(file => {
          formData.append('photos', file);
        });
      }
      
      // 🔥 fichier fiche technique
     if (value instanceof File) {
          formData.append('ficheTechniqueFile', value);
        }
       else if (key === 'ficheTechniqueFile') {
        // ✅ on n'envoie QUE si c'est un nouveau File choisi par l'user
        if (value instanceof File) {
          formData.append('ficheTechniqueFile', value);
        }}

      // 🔥 categorie doit être int
      else if (key === 'categorie' && value) {
        formData.append('categorie', String(Number(value)));
      }

      // 🔥 ignorer null/undefined
      else if (value !== undefined && value !== null && value !== '') {
        formData.append(key, value as any);
      }
    });

    await updateEquipement(id, formData);

    navigate('/admin/equipments');

  } catch (error: any) {
    console.error('Erreur:', error?.response?.data); // 🔥 IMPORTANT DEBUG
    alert(JSON.stringify(error?.response?.data)); // voir erreur backend

  } finally {
    setIsSubmitting(false);
  }
};

  if (loading) {
    return <div className="p-12 text-center text-slate-500">Chargement...</div>;
  }

  if (!equipment) {
    return (
      <div className="py-12">
        <EmptyState 
          title="Équipement introuvable" 
          description="L'équipement que vous tentez de modifier n'existe pas ou a été supprimé."
          action={<Button onClick={() => navigate('/admin/equipments')}>Retour au parc</Button>}
        />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="mb-4">
        <Button 
          variant="ghost" 
          size="sm" 
          icon={<ChevronLeft size={16} />} 
          onClick={() => navigate('/admin/equipments')}
        >
          Retour à la liste
        </Button>
      </div>

      <PageHeader
        title={`Modifier : ${equipment.nom}`}
        subtitle={`ID: ${equipment.id} · Mise à jour des informations`}
        breadcrumb={['Administration', 'Équipements', 'Modifier']}
      />

      <EquipmentForm 
        initialData={equipment} 
        onSubmit={handleSubmit} 
        isSubmitting={isSubmitting} 
        categories={categories}

      />
    </div>
  );
};

export default EditEquipment;