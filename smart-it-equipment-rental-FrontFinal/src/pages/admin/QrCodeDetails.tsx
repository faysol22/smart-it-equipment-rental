

{/*}

>>>>>>> GestiondequipemntFRONT
import React from "react";
import axios from "axios";
import { useParams } from "react-router-dom";

import { 
  Activity, Calendar, Clock, FileText, ShieldCheck
} from "lucide-react";

import { 
  SectionCard, StatusBadge, Badge, Button 
} from "@/components/ui";

import { cn, formatCurrency, formatDate, getMediaUrl } from "@/lib/utils";
import type { Equipment } from "@/types";

export default function QrCodeDetails() {
  const { qr_uuid } = useParams();

  const [eq, setEq] = React.useState<Equipment | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [selectedPhoto, setSelectedPhoto] = React.useState<string | null>(null);

  // --------------------------
  // Fetch équipement par QR UUID
  // --------------------------
  React.useEffect(() => {
    if (!qr_uuid) return;

    setLoading(true);

    axios
      .get(`http://localhost:8000/api/catalogue/equipement/scan/${qr_uuid}/`)
      .then((res) => {
        setEq(res.data);
        setError(null);
      })
      .catch(() => setError("Équipement introuvable."))
      .finally(() => setLoading(false));
  }, [qr_uuid]);

  // --------------------------
  // Charger la photo principale
  // --------------------------
  React.useEffect(() => {
    if (eq?.photos && eq.photos.length > 0) {
      setSelectedPhoto(eq.photos[0].image);
    }
  }, [eq]);



  // --------------------------
  // Rendering
  // --------------------------

  if (loading) return <p className="p-6">Chargement...</p>;
  if (error) return <p className="p-6 text-red-500">{error}</p>;
  if (!eq) return <p className="p-6">Aucun équipement trouvé.</p>;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
    
      <div className="lg:col-span-2 space-y-6">

  
        <SectionCard>
          <div className="flex flex-col md:flex-row gap-8 p-6">

            {/* Photo principale + thumbnails 
            <div className="w-full md:w-80 flex-shrink-0 space-y-4">
              <div className="aspect-square rounded-2xl bg-slate-50 border border-slate-100 overflow-hidden flex items-center justify-center shadow-sm ring-1 ring-slate-900/5">
                {selectedPhoto ? (
                  <img
                    src={getMediaUrl(selectedPhoto)}
                    alt={eq.nom}
                    className="w-full h-full object-cover hover:scale-105 transition-all"
                  />
                ) : (
                  <Activity size={80} className="text-slate-200" />
                )}
              </div>

              {eq.photos.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-slate-300">
                  {eq.photos.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setSelectedPhoto(p.image)}
                      className={cn(
                        "w-16 h-16 rounded-lg border-2 overflow-hidden flex-shrink-0",
                        selectedPhoto === p.image
                          ? "border-indigo-500 ring-2 ring-indigo-500/20"
                          : "border-transparent opacity-70 hover:opacity-100"
                      )}
                    >
                      <img
                        src={getMediaUrl(p.image)}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Informations principales 
            <div className="flex-1 space-y-5">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <StatusBadge status={eq.statut} />
                  <Badge variant="indigo" className="uppercase text-[9px] tracking-widest">
                    {eq.categorie?.nom}
                  </Badge>
                </div>

                <h1 className="text-2xl font-bold text-slate-800">{eq.nom}</h1>
                <p className="text-slate-500 text-sm font-medium">
                  {eq.marque} · {eq.modele}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2">

                {/* I
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 bg-slate-50 border flex items-center justify-center rounded-lg text-slate-400">
                    <ShieldCheck size={16} />
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 font-bold uppercase">Identifiant</p>
                    <p className="text-xs font-mono text-slate-700">{eq.id}</p>
                  </div>
                </div>
                 <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 bg-slate-50 border rounded-lg flex items-center justify-center text-slate-400">
                    <Clock size={16} />
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 font-bold uppercase">Fréquence d'usage</p>
                    <p className="text-xs text-slate-700">{eq.compteurUtilisation} locations</p>
                  </div>
                </div>

                {/* Date achat 
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 bg-slate-50 border rounded-lg flex items-center justify-center text-slate-400">
                    <Calendar size={16} />
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 font-bold uppercase">Date d'achat</p>
                    <p className="text-xs text-slate-700">
                      {eq.dateAchat ? formatDate(eq.dateAchat) : "N/A"}
                    </p>
                  </div>
                </div>
                  <div className="flex items-center gap-2.5">
                                        <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-400">
                                          <Calendar size={16} />
                                        </div>
                                        <div>
                                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Date de derniere maintenance</p>
                                          <p className="text-xs font-medium text-slate-700">{eq.derniereMaintenance ? formatDate(eq.derniereMaintenance) : 'N/A'}</p>
                                        </div>
                                      </div>
                {/* Compteur 
               
              </div>
            </div>
          </div>
        </SectionCard>

        {/* Description 
        <SectionCard title="Description de l'équipement">
          <div className="p-6">
            <p className="text-sm text-slate-600 leading-relaxed">
              {eq.description || "Aucune description fournie."}
            </p>
          </div>
        </SectionCard>

        {/* Fiche technique (texte) 
        {eq.ficheTechnique && (
          <SectionCard title="Spécifications techniques">
            <div className="p-6">
              <div className="bg-slate-50 border p-5 rounded-xl">
                <p className="text-sm whitespace-pre-wrap text-slate-700">
                  {eq.ficheTechnique}
                </p>
              </div>
            </div>
          </SectionCard>
        )}

        {/* Fiche technique (PDF) 
        <SectionCard title="Documents joints">
          <div className="p-6">
            {eq.ficheTechniqueFile ? (
              <div className="flex justify-between items-center p-4 bg-white rounded-xl border group hover:border-indigo-200 shadow-sm transition">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-rose-50 rounded-xl flex items-center justify-center text-rose-500">
                    <FileText size={20} />
                  </div>
                  <div>
                    <p className="text-sm font-bold">{eq.ficheTechniqueFile.split("/").pop()}</p>
                    <p className="text-[10px] text-slate-400 uppercase">Fiche Technique · PDF</p>
                  </div>
                </div>

                <a
                  href={getMediaUrl(eq.ficheTechniqueFile)}
                  target="_blank"
                  className="text-sm text-indigo-600 hover:bg-indigo-50 px-3 py-1.5 rounded-lg"
                >
                  Télécharger
                </a>
              </div>
            ) : (
              <p className="text-sm text-slate-400">Aucun document joint.</p>
            )}
          </div>
        </SectionCard>

      </div>
         <div className="space-y-6">
                <SectionCard title="Information Tarifaire">
                  <div className="p-6 space-y-6">
                    <div className="space-y-3">
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Coût de location</p>
                      <div className="flex items-baseline gap-1">
                        <p className="text-4xl font-black text-indigo-600">{formatCurrency(eq.prix)}</p>
                        <p className="text-sm text-slate-400 font-medium">/ jour</p>
                      </div>
                      <p className="text-xs text-slate-500 leading-tight">
                        Tarif standard incluant l'assurance de base et le support technique.
                      </p>
                    </div>
      
                    
                      <div className="pt-4 border-t border-slate-50 space-y-3">
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Valeur de remplacement</p>
                          <p className="text-lg font-bold text-slate-700">{formatCurrency(eq.valeurRemplacement)}</p>
                        </div>
                      </div>
                 
                    
                   
                  </div>
                </SectionCard>
      
            
                  <SectionCard title="État & Maintenance">
                    <div className="p-6 space-y-4">
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg bg-orange-50 flex items-center justify-center text-orange-500 flex-shrink-0">
                          <Activity size={16} />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-700">Dernière intervention</p>
                          <p className="text-[11px] text-slate-500">{eq.derniereMaintenance ? formatDate(eq.derniereMaintenance) : 'Aucun historique'}</p>
                        </div>
                      </div>
                      <Button 
                        variant="secondary" 
                        size="sm" 
                        className="w-full mt-2 font-semibold"
                        
                      >
                        Planifier une maintenance
                      </Button>
                    </div>
                  </SectionCard>
              </div>

     
    </div>
  );
<<<<<<< HEAD
}
=======
<<<<<<< HEAD
}*/}

