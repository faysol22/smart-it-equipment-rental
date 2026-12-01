import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { Button, PageHeader } from '@/components/ui';
import EquipmentForm from '@/components/forms/EquipmentForm';


// ✅ IMPORT API (AJOUT)
import { createCategorie, createEquipement, getCategories } from '@/services/AdminApi';

const AddEquipment: React.FC = () => {
  const navigate = useNavigate();

  // ✅ STATE loading (déjà existant)
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [categories, setCategories] = useState<{ id: number; nom: string }[]>([]);
  React.useEffect(() => {
    getCategories().then(res => setCategories(res.data));
  }, []);

  // ✅ HANDLE SUBMIT connecté au backend Django
  const handleSubmit = async (data: any) => {
    try {
      setIsSubmitting(true);
 
      // ✅ 1. Création FormData (OBLIGATOIRE pour FILES)
      const formData = new FormData();

      // ✅ 2. Champs texte (doivent matcher ton serializer Django)
      formData.append("nom", data.nom);
      formData.append("description", data.description || "");
      formData.append("marque", data.marque);
      formData.append("modele", data.modele);
      formData.append("categorie_id", data.categorie);
      formData.append("prix", data.prix);
      formData.append("valeurRemplacement", data.valeurRemplacement);


      formData.append("valeur_achat", data.valeur_achat);

      formData.append("dateAchat", data.dateAchat || "");
      formData.append("derniereMaintenance", data.derniereMaintenance || "");
      formData.append("statut", data.statut);
      formData.append("visibilite", data.visibilite);
      formData.append("compteurUtilisation", data.compteurUtilisation);
      if (data.ficheTechnique) {
        formData.append("ficheTechnique", data.ficheTechnique);
      }
     formData.append("ficheTechnique", data.ficheTechnique);
      // ✅ 3. Upload des images (TRÈS IMPORTANT)
      if (data.photos && data.photos.length > 0) {
        data.photos.forEach((file: File) => {
          formData.append("photos", file); // ⚠️ clé = photos
        });
      }

      // ✅ 4. Appel API réel
      const response = await createEquipement(formData);

      console.log("✅ Equipement créé :", response.data);

      // ✅ 5. Redirection après succès
      navigate('/admin/equipments');

    } catch (error: any) {
      console.error("❌ Erreur création :", error.response?.data || error.message);
    } finally {
      // ✅ 6. Stop loading
      setIsSubmitting(false);
    }
  };



  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* 🔙 Bouton retour */}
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
        title="Ajouter un équipement"
        subtitle="Enregistrez un nouveau matériel dans l'inventaire"
        breadcrumb={['Administration', 'Équipements', 'Nouveau']}
      />


<EquipmentForm 
        onSubmit={handleSubmit}   // ✅ connecté au backend

        isSubmitting={isSubmitting}
        categories={categories}
      />   
      
       </div>
  );
};

export default AddEquipment;

