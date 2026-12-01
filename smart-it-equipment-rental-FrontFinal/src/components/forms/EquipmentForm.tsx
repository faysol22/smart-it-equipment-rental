



import React, { useState } from 'react';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { 
  Save, RotateCcw,  FileText, Info, 
  DollarSign, Hash, Calendar, ShieldCheck, 
  


} from 'lucide-react';
import { Button, Input, SectionCard } from '@/components/ui';
import {  getMediaUrl } from '@/lib/utils';
import type { Equipment } from '@/types';
const equipmentSchema = z.object({
  nom: z.string().min(3, 'Le nom doit contenir au moins 3 caractères'),
  description: z.string().optional(),
  marque: z.string().min(1, 'La marque est requise'),
  modele: z.string().min(1, 'Le modèle est requis'),
  categorie: z.any().optional(),
  prix: z.coerce.number().min(0, 'Le prix doit être positif'),
  valeurRemplacement: z.coerce.number().min(0, 'La valeur de remplacement doit être positive'),


  valeur_achat: z.coerce.number().min(0, 'La valeur de remplacement doit être positive'),


  dateAchat: z.string().optional().nullable(),
  derniereMaintenance: z.string().optional().nullable(),
  statut: z.enum(['DISPONIBLE', 'RESERVE', 'EN_LOCATION', 'MAINTENANCE', 'HORS_SERVICE']),
  visibilite: z.enum(['CLIENT', 'EMPLOYEE', 'BOTH']),
  compteurUtilisation: z.coerce.number().min(0).default(0),
 ficheTechnique: z.any().optional(),
 ficheTechniqueFile: z.any().optional(),
 photos: z.any().optional()

});

type EquipmentFormData = z.infer<typeof equipmentSchema>;

interface EquipmentFormProps {
  initialData?: Partial<Equipment>;
  onSubmit: (data: EquipmentFormData) => void;
  isSubmitting?: boolean;

  categories: { id: number; nom: string}[];
  onAddCategorie?: () => void;
}

const EquipmentForm: React.FC<EquipmentFormProps> = ({ initialData, onSubmit, isSubmitting ,categories,onAddCategorie}) => {


  const { setValue,register, handleSubmit, reset, formState: { errors } } = useForm<EquipmentFormData>({
    resolver: zodResolver(equipmentSchema) as any,
    defaultValues: {
      nom: initialData?.nom || '',
      description: initialData?.description || '',
      marque: initialData?.marque || '',
      modele: initialData?.modele || '',
      categorie: initialData?.categorie?.id ? String(initialData.categorie.id) : '',
      prix: initialData?.prix || 0,
      valeurRemplacement: initialData?.valeurRemplacement || 0,


      valeur_achat: initialData?.valeur_achat || 0,


      dateAchat: initialData?.dateAchat || new Date().toISOString().split('T')[0],
      derniereMaintenance: initialData?.derniereMaintenance || '',
      statut: initialData?.statut || 'DISPONIBLE',
      visibilite: initialData?.visibilite || 'BOTH',
      compteurUtilisation: initialData?.compteurUtilisation || 0,
      ficheTechnique: initialData?.ficheTechnique || '',
      ficheTechniqueFile:initialData?.ficheTechniqueFile || '',
     
      
    }
  });
const [photos, setPhotos] = React.useState<File[]>([]);
const [ficheTechniqueType, setFicheTechniqueType] = useState<'text' | 'file'>('text');


  return (
<form 
  onSubmit={handleSubmit((data) => {
    // ✅ AJOUT : injecter photos dans data
    onSubmit({
      ...data,
      photos,
    } as EquipmentFormData);
  }, (errors) => {
    console.error("❌ Formulaire invalide :", errors);
  })}
  className="space-y-6"
>      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">


        {/* Basic Info */}
        <div className="lg:col-span-2 space-y-6">
          <SectionCard title="Informations générales" subtitle="Détails principaux de l'équipement">
            <div className="p-6 space-y-4">
              <Input
                label="Nom de l'équipement"
                placeholder="ex: Dell XPS 15 9520"

                error={errors.nom?.message}
                icon={<FileText size={16} />}
                {...register('nom')}

              />
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Marque"
                  placeholder="ex: Dell"

                  error={errors.marque?.message}
                  icon={<ShieldCheck size={16} />}
                  {...register('marque')}

                />
                <Input
                  label="Modèle"
                  placeholder="ex: XPS 15 9520"

                  error={errors.modele?.message}
                  {...register('modele')}
                />
              </div>

           

              <div className="flex flex-col gap-1">
                <label className="text-sm font-medium text-slate-700">description</label>
                <textarea
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 min-h-24 transition-all"
                  placeholder="Détails techniques, processeur, RAM, stockage..."
                  {...register('description')}
                  
                />
                <label className="text-sm font-medium text-slate-700">Fiche technique (JSON ou Texte)</label>
                <textarea
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 min-h-24 transition-all"
                  placeholder="Détails techniques, processeur, RAM, stockage..."
                  {...register('ficheTechnique')}
                  
                />
                 <div className="flex gap-2 mb-2">
                
                <button type="button"
                  onClick={() => setFicheTechniqueType('file')}
                  className={`px-3 py-1 rounded text-sm ${ficheTechniqueType === 'file' ? 'bg-indigo-600 text-white' : 'border border-slate-200 text-slate-600'}`}>
                  ajouter un fichier 
                </button>
              </div>
              {ficheTechniqueType === 'file' && (
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setValue('ficheTechniqueFile', file);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm file:mr-3 file:py-1 file:px-3 file:rounded file:border-0 file:bg-indigo-50 file:text-indigo-600 cursor-pointer"
                />
              )}

              </div>
            </div>
          </SectionCard>


          <SectionCard title="Spécificités & Maintenance" subtitle="Historique et documents">
            <div className="p-6 space-y-4">
            <div className="flex flex-col gap-2">
        <select
          className={`w-full rounded-lg bg-white px-3 py-2 text-sm border ${
            errors.categorie
              ? "border-red-500"
              : "border-slate-200"
          }`}
          {...register("categorie", {
            required: "La catégorie est obligatoire",
          })}
        >
          <option value="">Sélectionner une catégorie</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.nom}
            </option>
          ))}
        </select>
        {errors.categorie && (
          <p className="text-xs text-red-500 mt-1">{errors.categorie.message as string}</p>
        )}
      </div>



              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                    label="Date d'achat"
                  type="date"
                  error={errors.dateAchat?.message}
                  icon={<Calendar size={16} />}
                  {...register('dateAchat')}
                />
                <Input
                  label="Dernière maintenance"
                  type="date"
                  error={errors.derniereMaintenance?.message}
                  icon={<Calendar size={16} />}
                  {...register('derniereMaintenance')}
                />
                
               

              </div>
            </div>
          </SectionCard>
        </div>

        {/* Sidebar Info (Price, Status, Visibility) */}
        <div className="space-y-6">
          <SectionCard title="Tarification & Statut">
            <div className="p-6 space-y-5">

               <Input
                  label="Compteur d'utilisation"
                  type="number"
                  error={errors.compteurUtilisation?.message}
                  icon={<Hash size={16} />}
                  {...register('compteurUtilisation')}
                />
              <Input
                label="Prix de location (DT)"
                type="number"
                placeholder="0"
                error={errors.prix?.message}
                icon={<DollarSign size={16} />}
                {...register('prix')}
              />
              
              <Input
                label="Valeur de remplacement (DT)"
                type="number"
                placeholder="0"
                error={errors.valeurRemplacement?.message}
                icon={<Hash size={16} />}
                {...register('valeurRemplacement')}
              />


              
              <Input
                label="Prix d'achat (DT)"
                type="number"
                placeholder="0"
                error={errors.valeur_achat?.message}
                icon={<Hash size={16} />}
                {...register('valeur_achat')}
              />


               <div className="flex flex-col gap-1">
  <label className="text-sm font-medium text-slate-700">Statut initial</label>
  <div className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500">
    Disponible
  </div>
  <input type="hidden" value="DISPONIBLE" {...register('statut')} />
   <p className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                  <Info size={10} /> Définit disponible par defaut .
                </p>
</div>


              <div className="flex flex-col gap-1">
                <label className="text-sm font-medium text-slate-700">Visibilité plateforme</label>
                <select
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  {...register('visibilite')}

                >
                  <option value="BOTH">Public (Tous)</option>
                  <option value="EMPLOYEE">Employés uniquement</option>
                  <option value="CLIENT">Clients uniquement</option>
                </select>
                <p className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                  <Info size={10} /> Définit qui peut voir cet équipement dans le catalogue.
                </p>
              </div>
            </div>
          </SectionCard>

          {/* ✅ SECTION UPLOAD PHOTOS (AJOUT) */}
<SectionCard title="Photos de l'équipement">
  <div className="p-6 space-y-4">
    
    <label className="text-sm font-medium text-slate-700">
      Ajouter des images
    </label>

 <input 
  type="file" 
  multiple 
  onChange={(e) => setPhotos(Array.from(e.target.files || []))}
/>

    {/* ✅ SECTION PHOTOS EXISTANTES (AJOUT) */}
    {initialData?.photos && initialData.photos.length > 0 && (
      <div className="space-y-2">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Photos actuelles</p>
        <div className="flex flex-wrap gap-2">
          {initialData.photos.map((photo, index) => (
            <div key={index} className="relative group">
              <img
                src={getMediaUrl(photo.image)}
                alt={`Photo ${index + 1}`}
                className="w-20 h-20 object-cover rounded-lg border border-slate-200"
              />
            </div>
          ))}
        </div>
      </div>
    )}

    {/* ✅ Preview images (OPTIONNEL mais PRO 🔥) */}
    {photos.length > 0 && (
      <div className="space-y-2">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Nouvelles photos</p>
        <div className="flex flex-wrap gap-2">
          {photos.map((file, index) => (
            <img
              key={index}
              src={URL.createObjectURL(file)}
              alt="preview"
              className="w-20 h-20 object-cover rounded-lg border shadow-sm border-indigo-100"
            />
          ))}
        </div>
      </div>
    )}

  </div>
</SectionCard>
         

        </div>
      </div>

      {/* Form Actions */}
      <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
        <Button 
          type="button" 
          variant="secondary" 
          icon={<RotateCcw size={16} />}
          onClick={() => reset()}
          disabled={isSubmitting}
        >
          Réinitialiser
        </Button>
        <Button 
          type="submit" 
          variant="primary" 
          icon={<Save size={16} />}
          loading={isSubmitting}
        >
          {initialData?.id ? "Enregistrer les modifications" : "Ajouter l'équipement"}
        </Button>
      </div>
    </form>
  );
};

export default EquipmentForm;
