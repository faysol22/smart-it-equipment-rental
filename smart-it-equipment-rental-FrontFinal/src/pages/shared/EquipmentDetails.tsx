// src/pages/shared/EquipmentDetails.tsx

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 

  ChevronLeft, Info, Calendar, QrCode, Shield, Eye, RefreshCw

} from 'lucide-react';

// STORES & SERVICES
import { useAuthStore } from '../../store/authStore';
import { getEquipementDetail } from '../../services/AdminApi';

import { catalogAPI } from '../../lib/api';


import { getMediaUrl } from '../../lib/utils';

// UI COMPONENTS
import { Button, SectionCard, StatusBadge, EmptyState } from '../../components/ui';
import { ReservationModal } from '../../components/ReservationModal';

// NOUVEAUX COMPOSANTS UC-2.3
import { AvailabilityCalendar } from '../../components/AvailabilityCalendar';
import { useUC23Calendar } from '../../hooks/useUC23Calendar';

import { ProlongationModal } from '../../components/ProlongationModal';



const EquipmentDetails: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const isAdmin = user?.role === 'ADMIN';
  const isManager = user?.role === 'IT_MANAGER';
  const canSeeAdminDetails = isAdmin || isManager;

  // Les admins et managers NE PEUVENT PAS faire de réservation
  const canReserve = !isAdmin && !isManager;

  // ── ÉQUIPEMENT ──
  const [eq, setEq] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);

  // ── QR CODE (admin/manager uniquement) ──
  const [showQr, setShowQr] = useState(false);

  // ── UC-2.3 : CALENDRIER & WS ──
  const { calendarMap, wsConnected, refreshWithRange } = useUC23Calendar(id);
  

  // ── MODALE & SOUMISSION ──
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const [showProlongModal, setShowProlongModal] = useState(false);

  useEffect(() => {
    if (!id || isAdmin || isManager) return;
    
    // On laisse un petit délai pour être sûr que c'est une vue réelle et pas juste un passage
    const timer = setTimeout(() => {
      catalogAPI.trackInteraction(Number(id), 'vue')
        .catch(err => console.error("Tracking error:", err));
    }, 2000); 

    return () => clearTimeout(timer);
  }, [id, isAdmin, isManager]);


  // ── CHARGEMENT INITIAL ──
  useEffect(() => {
    if (!id) return;
    setLoading(true);
    getEquipementDetail(id)
      .then(res => {
        setEq(res.data);
        if (res.data.photos?.length) setSelectedPhoto(res.data.photos[0].image);
        setError(false);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [id]);

  // ── HANDLERS ──
  

  const handleMonthChange = (start: string, end: string) => {
    refreshWithRange(start, end);
  };

  
  // ── IMPRESSION ÉTIQUETTE QR CODE ──
const handlePrintLabel = () => {
  const qrUrl = `http://localhost:8000/api/catalogue/equipement/${eq.id}/qr/`;
  const fallbackQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`${window.location.origin}/scan/${eq.qr_uuid || eq.id}`)}`;

  const printWindow = window.open('', '_blank', 'width=400,height=500');
  if (!printWindow) return;

  printWindow.document.write(`
    <!DOCTYPE html>
    <html lang="fr">
    <head>
      <meta charset="UTF-8" />
      <title>Étiquette - ${eq.nom}</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          font-family: 'Segoe UI', Arial, sans-serif;
          display: flex;
          justify-content: center;
          align-items: center;
          min-height: 100vh;
          background: #f8fafc;
        }
        .label {
          width: 300px;
          border: 2px solid #1e1b4b;
          border-radius: 12px;
          padding: 20px;
          background: white;
          text-align: center;
          box-shadow: 0 4px 12px rgba(0,0,0,0.1);
        }
        .label-header {
          background: #1e1b4b;
          color: white;
          margin: -20px -20px 16px -20px;
          padding: 12px 20px;
          border-radius: 10px 10px 0 0;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 2px;
          text-transform: uppercase;
        }
        .label-name {
          font-size: 18px;
          font-weight: 800;
          color: #1e1b4b;
          margin-bottom: 4px;
          line-height: 1.2;
        }
        .label-model {
          font-size: 12px;
          color: #64748b;
          margin-bottom: 16px;
        }
        .qr-container {
          display: flex;
          justify-content: center;
          margin: 12px 0;
        }
        .qr-container img {
          width: 160px;
          height: 160px;
          border: 4px solid #f1f5f9;
          border-radius: 8px;
        }
        .label-ref {
          font-size: 10px;
          color: #94a3b8;
          font-family: 'Courier New', monospace;
          margin-top: 12px;
          padding: 6px 10px;
          background: #f8fafc;
          border-radius: 6px;
          word-break: break-all;
        }
        .label-footer {
          margin-top: 12px;
          font-size: 10px;
          color: #cbd5e1;
          border-top: 1px solid #f1f5f9;
          padding-top: 10px;
        }
        @media print {
          body { background: white; }
          .label { box-shadow: none; border: 2px solid #1e1b4b; }
        }
      </style>
    </head>
    <body>
      <div class="label">
        <div class="label-header">Étiquette Équipement</div>
        <div class="label-name">${eq.nom}</div>
        <div class="label-model">${eq.marque} · ${eq.modele}</div>
        <div class="qr-container">
          <img 
            src="${qrUrl}" 
            alt="QR Code"
            onerror="this.src='${fallbackQrUrl}'"
          />
        </div>
        <div class="label-ref">ID : ${eq.id}${eq.n_inventaire ? `<br/>Inv : ${eq.n_inventaire}` : ''}</div>
        <div class="label-footer">Scannez pour accéder à la fiche</div>
      </div>
      <script>
        window.onload = () => {
          // Attendre que le QR se charge avant d'imprimer
          const img = document.querySelector('img');
          const print = () => { window.print(); window.close(); };
          if (img.complete) print();
          else { img.onload = print; img.onerror = print; }
        };
      </script>
    </body>
    </html>
  `);
  printWindow.document.close();
};

  // ── RENDER GUARDS ──
  if (loading) return (
    <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
      <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      <p className="text-sm text-slate-500 font-medium">Chargement...</p>
    </div>
  );

  if (error || !eq) return (
    <div className="py-20">
      <EmptyState
        title="Équipement non trouvé"
        description="L'équipement demandé n'existe pas ou vous n'avez pas les droits."
        action={<Button onClick={() => navigate(-1)}>Retour</Button>}
      />
    </div>
  );

  // URL du QR code (endpoint Django)
  const qrCodeUrl = `http://localhost:8000/api/catalogue/equipement/${eq.id}/qr/`;

  // ── JSX ──
  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20">
      
      {/* Header */}
      <div className="flex items-center justify-between">
        <button 
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-slate-500 hover:text-indigo-600 transition-colors text-sm font-bold"
        >
          <ChevronLeft size={16} /> Retour
        </button>
      </div>

      {/* Bannière admin/manager : mode lecture seule */}
      

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Infos & Photo */}
        <div className="lg:col-span-2 space-y-6">
          <SectionCard>
            <div className="flex flex-col md:flex-row gap-8 p-6">
              <div className="w-full md:w-80 flex-shrink-0 flex flex-col gap-4">
                <div className="aspect-square rounded-2xl bg-slate-50 border p-2 overflow-hidden shadow-sm">
                  {selectedPhoto && (
                    <img 
                      src={getMediaUrl(selectedPhoto)} 
                      alt={eq.nom} 
                      className="w-full h-full object-cover rounded-xl" 
                    />
                  )}
                </div>
                {eq.photos && eq.photos.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-slate-200">
                    {eq.photos.map((photo: any, index: number) => (
                      <button
                        key={index}
                        onClick={() => setSelectedPhoto(photo.image)}
                        className={`flex-shrink-0 w-16 h-16 rounded-lg border-2 overflow-hidden transition-all ${
                          selectedPhoto === photo.image 
                            ? 'border-indigo-600 opacity-100' 
                            : 'border-transparent opacity-60 hover:opacity-100'
                        }`}
                      >
                        <img 
                          src={getMediaUrl(photo.image)} 
                          alt={`${eq.nom} ${index + 1}`} 
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex-1 space-y-4">
                <div className="flex items-center gap-2">
                  <StatusBadge status={eq.statut} />
                  <span className="px-2 py-1 bg-slate-100 text-slate-500 rounded text-[10px] font-bold uppercase tracking-wider">{eq.marque}</span>
                </div>
                <h1 className="text-3xl font-black text-slate-900 tracking-tight">{eq.nom}</h1>
                <p className="text-slate-500 text-sm">{eq.modele} • Ref: {eq.n_inventaire || 'N/A'}</p>
                {user?.role !== 'EMPLOYEE' && (
                  <div className="pt-4 grid grid-cols-2 gap-4">
                    <div className="p-3 bg-slate-50 rounded-xl">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Coût/jour</p>
                      <p className="text-lg font-black text-indigo-600">{eq.prix} DT</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </SectionCard>

          {/* UC-2.3 CALENDRIER */}
          <AvailabilityCalendar 
            calendarMap={calendarMap}
            wsConnected={wsConnected}
            onMonthChange={handleMonthChange}
            readOnly={!canReserve}
          />

         
          <SectionCard title="Description">
            <div className="p-6 text-slate-600 text-sm leading-relaxed whitespace-pre-wrap">
              {eq.description || "Aucune description détaillée n'est disponible pour cet équipement."}
            </div>
          </SectionCard>
        </div>

        {/* Sidebar Info */}
        <div className="space-y-6">
          <SectionCard title="Spécifications">
             <div className="p-4 space-y-3">
                <div className="flex justify-between text-sm py-2 border-b border-slate-50">
                  <span className="text-slate-400 text-xs">Série</span>
                  <span className="font-medium text-slate-700">{eq.n_serie || 'N/A'}</span>
                </div>
                <div className="flex justify-between text-sm py-2 border-b border-slate-50">
                  <span className="text-slate-400 text-xs">Date achat</span>
                  <span className="font-medium text-slate-700">{eq.date_achat || 'N/A'}</span>
                </div>

                {/* Champs supplémentaires visibles seulement par admin/manager */}
                {canSeeAdminDetails && (
                  <>
                    
                    <div className="flex justify-between text-sm py-2 border-b border-slate-50">
                      <span className="text-slate-400 text-xs">Valeur achat</span>
                      <span className="font-medium text-slate-700">{eq.valeur_achat ? `${eq.valeur_achat} DT` : 'N/A'}</span>
                    </div>
                    <div className="flex justify-between text-sm py-2 border-b border-slate-50">
                      <span className="text-slate-400 text-xs">Valeur remplacement</span>
                      <span className="font-medium text-slate-700">{eq.valeurRemplacement ? `${eq.valeurRemplacement} DT` : 'N/A'}</span>
                    </div>
                    <div className="flex justify-between text-sm py-2 border-b border-slate-50">
                      <span className="text-slate-400 text-xs">Dernière maintenance</span>
                      <span className="font-medium text-slate-700">{eq.derniereMaintenance || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between text-sm py-2 border-b border-slate-50">
                      <span className="text-slate-400 text-xs">Fréquence d'usage</span>
                      <span className="font-medium text-slate-700">{eq.compteurUtilisation ?? 0} location(s)</span>
                    </div>
                    <div className="flex justify-between text-sm py-2 border-b border-slate-50">
                      <span className="text-slate-400 text-xs">Visibilité</span>
                      <span className="font-medium text-slate-700">{eq.visibilite || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between text-sm py-2">
                      <span className="text-slate-400 text-xs">Catégorie</span>
                      <span className="font-medium text-slate-700">{eq.categorie?.nom || 'N/A'}</span>
                    </div>
                  </>
                )}
             </div>
          </SectionCard>
          {/* Bouton Réservation rapide — utilisateurs uniquement */}
{canReserve && (
  <SectionCard title="Réservation">
    <div className="p-4 space-y-3">

      {eq.user_active_location_id ? (
        <>
          <p className="text-xs text-slate-400 leading-relaxed">
            Vous avez déjà une location en cours pour cet équipement. Vous pouvez demander une prolongation.
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="w-full justify-center gap-2 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border-none"
            onClick={() => setShowProlongModal(true)}
          >
            <RefreshCw size={14} />
            Prolonger ma location
          </Button>
        </>
      ) : (
        <>
          <p className="text-xs text-slate-400 leading-relaxed">
            Cet équipement est disponible. Cliquez pour choisir vos dates et soumettre une demande.
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="w-full justify-center gap-2"
            onClick={() => setShowConfirmModal(true)}
          >
            <Calendar size={14} />
            Réserver cet équipement
          </Button>
        </>
      )}

    </div>
  </SectionCard>
)}
          {/* Section QR Code — admin/manager uniquement */}
                {canSeeAdminDetails && (
  <SectionCard title="QR Code">
    <div className="p-4 space-y-4">
      <p className="text-xs text-slate-400 leading-relaxed">
        Scannez ce QR code pour accéder directement à la fiche de cet équipement.
      </p>

      {showQr ? (
        <div className="flex flex-col items-center gap-3">
          <div className="p-3 bg-white border-2 border-slate-100 rounded-2xl shadow-sm">
            <img
              src={qrCodeUrl}
              alt={`QR Code - ${eq.nom}`}
              className="w-40 h-40 object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).src = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(`${window.location.origin}/scan/${eq.qr_uuid || eq.id}`)}`;
              }}
            />
          </div>
          
           

          {/* 🆕 BOUTON IMPRESSION */}
          <button
            onClick={handlePrintLabel}
            className="flex items-center gap-2 text-xs font-bold text-emerald-600 hover:text-emerald-800 transition-colors"
          >
            🖨️ Imprimer l'étiquette
          </button>

          <button
            onClick={() => setShowQr(false)}
            className="text-xs text-slate-400 hover:text-slate-600"
          >
            Masquer
          </button>
        </div>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          className="w-full justify-center gap-2"
          onClick={() => setShowQr(true)}
        >
          <QrCode size={14} />
          Afficher le QR Code
        </Button>
      )}
    </div>
  </SectionCard>
)}

          {isAdmin && (
            <SectionCard title="Administration">
              <div className="p-4 space-y-2">
                <Button 
                   variant="secondary" 
                   size="sm" 
                   className="w-full justify-center"
                   onClick={() => navigate(`/admin/equipments/${eq.id}/edit`)}
                >
                  Gérer l'équipement
                </Button>
              </div>
            </SectionCard>
          )}
        </div>
      </div>

      {/* RESERVATION MODAL — uniquement pour les utilisateurs autorisés (non admin/manager) */}
      {canReserve && showConfirmModal && eq && (
        <ReservationModal 
           isOpen={showConfirmModal}
           equipment={eq}
           onClose={() => setShowConfirmModal(false)}
           isFixedRange={false}
           fixedStart={null}
           fixedEnd={null}
        />
      )}


      {/* MODAL PROLONGATION */}
      {showProlongModal && eq?.user_active_location_id && (
        <ProlongationModal 
          request={{
            id: eq.user_active_location_id,
            equipment: { nom: eq.nom },
            end_date: eq.user_active_location_end_date
          }}
          onClose={() => setShowProlongModal(false)}
          onSuccess={() => {
            // Recharger les données pour mettre à jour le bouton
            getEquipementDetail(id!)
              .then(res => setEq(res.data));
          }}
        />
      )}


    </div>
  );
};

export default EquipmentDetails;