// src/pages/shared/QRScanPage.tsx
/**
 * QR Scan Landing Page
 * ────────────────────
 * Loaded when a QR code is scanned. The QR encodes:
 *   http://localhost:5173/equipement/<qr_uuid>
 *
 * This page:
 *  1. Reads the qr_uuid from the URL param
 *  2. Calls the backend  GET /api/catalogue/equipement/scan/<qr_uuid>/
 *  3. Shows the equipment name + key info
 *  4. Offers a "Voir la fiche complète" button that navigates to the
 *     role-appropriate EquipmentDetails page
 */

import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Package, CheckCircle, AlertTriangle, Wrench, XCircle,
  ArrowRight, QrCode, RefreshCw, Info, Calendar, Tag,
  Cpu, DollarSign, Hash
} from 'lucide-react';
import { getEquipementByQR } from '@/services/AdminApi';
import { useAuthStore } from '@/store/authStore';
import type { Equipment } from '@/types';
import { getMediaUrl } from '@/lib/utils';

// ── Status config ──────────────────────────────────────────────────────────────
const STATUT_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  DISPONIBLE:    { label: 'Disponible',    color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-200', icon: <CheckCircle size={15} /> },
  EN_LOCATION:   { label: 'En location',   color: 'text-blue-600',    bg: 'bg-blue-50 border-blue-200',       icon: <Package size={15} /> },
  MAINTENANCE:   { label: 'Maintenance',   color: 'text-amber-600',   bg: 'bg-amber-50 border-amber-200',     icon: <Wrench size={15} /> },
  RESERVE:       { label: 'Réservé',       color: 'text-violet-600',  bg: 'bg-violet-50 border-violet-200',   icon: <AlertTriangle size={15} /> },
  'HORS SERVICE': { label: 'Hors service', color: 'text-rose-600',    bg: 'bg-rose-50 border-rose-200',       icon: <XCircle size={15} /> },
};

// ── Role → detail path ────────────────────────────────────────────────────────
const ROLE_BASE: Record<string, string> = {
  ADMIN:      '/admin/equipments',
  IT_MANAGER: '/it-manager/equipments',
  TECHNICIAN: '/technician/equipments',
  EMPLOYEE:   '/employee/catalog',
  CLIENT:     '/client/catalog',
};

const QRScanPage: React.FC = () => {
  const { qr_uuid }  = useParams<{ qr_uuid: string }>();
  const navigate     = useNavigate();
  const { user }     = useAuthStore();

  const [equipment, setEquipment] = useState<Equipment | null>(null);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState('');

  useEffect(() => {
    if (!qr_uuid) { setError('QR code invalide.'); setLoading(false); return; }

    setLoading(true);
    setError('');
    getEquipementByQR(qr_uuid)
      .then(eq => setEquipment(eq))
      .catch(() => setError("Équipement introuvable. Ce QR code est peut-être invalide ou l'équipement a été supprimé."))
      .finally(() => setLoading(false));
  }, [qr_uuid]);

  const goToDetail = () => {
    if (!equipment) return;
    const base = ROLE_BASE[user?.role ?? ''] ?? '/admin/equipments';
    navigate(`${base}/${equipment.id}`);
  };

  const statut = equipment?.statut ?? '';
  const cfg    = STATUT_CONFIG[statut] ?? STATUT_CONFIG['DISPONIBLE'];

  // ── First photo ──
  const photo = equipment?.photos?.[0]?.image;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-4">

      {/* Background orbs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-1/4 -left-32 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-violet-500/10 rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-md">

        {/* ── Header ── */}
        <div className="flex items-center gap-3 mb-6 px-1">
          <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center">
            <QrCode size={20} className="text-indigo-400" />
          </div>
          <div>
            <p className="text-white font-black text-base">IT Park</p>
            <p className="text-indigo-300 text-[11px] font-medium">Scan QR · Fiche Équipement</p>
          </div>
        </div>

        {/* ── Card ── */}
        <div className="bg-white rounded-[2.5rem] shadow-2xl overflow-hidden">

          {/* ── Loading ── */}
          {loading && (
            <div className="p-12 flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-3xl bg-indigo-50 flex items-center justify-center">
                <RefreshCw size={28} className="text-indigo-500 animate-spin" />
              </div>
              <div className="text-center">
                <p className="font-black text-slate-800 text-lg">Identification…</p>
                <p className="text-slate-400 text-sm mt-1">Recherche de l'équipement dans le système</p>
              </div>
            </div>
          )}

          {/* ── Error ── */}
          {!loading && error && (
            <div className="p-10 flex flex-col items-center gap-4 text-center">
              <div className="w-20 h-20 rounded-3xl bg-rose-50 flex items-center justify-center">
                <XCircle size={36} className="text-rose-500" />
              </div>
              <div>
                <p className="font-black text-slate-800 text-lg">QR Code inconnu</p>
                <p className="text-slate-400 text-sm mt-2 leading-relaxed">{error}</p>
              </div>
              <button
                onClick={() => navigate(-1)}
                className="mt-2 px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm rounded-2xl transition-all"
              >
                Retour
              </button>
            </div>
          )}

          {/* ── Equipment Found ── */}
          {!loading && !error && equipment && (
            <>
              {/* Photo hero */}
              <div className="relative h-52 bg-gradient-to-br from-slate-100 to-slate-200 overflow-hidden">
                {photo ? (
                  <img
                    src={getMediaUrl(photo)}
                    alt={equipment.nom}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Package size={64} className="text-slate-300" />
                  </div>
                )}
                {/* Status badge */}
                <div className={`absolute top-4 right-4 flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border ${cfg.bg} ${cfg.color}`}>
                  {cfg.icon} {cfg.label}
                </div>
                {/* Gradient overlay */}
                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white to-transparent" />
              </div>

              {/* Content */}
              <div className="px-7 pb-8 pt-2 space-y-5">

                {/* Name & brand */}
                <div>
                  <h1 className="text-2xl font-black text-slate-900 leading-tight">{equipment.nom}</h1>
                  <p className="text-slate-500 text-sm font-medium mt-0.5">
                    {equipment.marque} {equipment.modele ? `· ${equipment.modele}` : ''}
                  </p>
                </div>

                {/* Info grid */}
                <div className="grid grid-cols-2 gap-3">
                  {[
                    {
                      icon: <Hash size={14} className="text-indigo-500" />,
                      label: 'ID', value: `#${equipment.id}`
                    },
                    {
                      icon: <Tag size={14} className="text-violet-500" />,
                      label: 'Catégorie',
                      value: typeof equipment.categorie === 'object'
                        ? (equipment.categorie as any)?.nom ?? '—'
                        : String(equipment.categorie ?? '—')
                    },
                    {
                      icon: <DollarSign size={14} className="text-emerald-500" />,
                      label: 'Prix/jour',
                      value: equipment.prix ? `${parseFloat(String(equipment.prix)).toFixed(2)} DT` : '—'
                    },
                    {
                      icon: <Calendar size={14} className="text-amber-500" />,
                      label: "Date d'achat",
                      value: equipment.dateAchat
                        ? new Date(equipment.dateAchat).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })
                        : '—'
                    },
                  ].map(item => (
                    <div key={item.label} className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100">
                      <div className="flex items-center gap-1.5 mb-1.5">
                        {item.icon}
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{item.label}</p>
                      </div>
                      <p className="text-sm font-black text-slate-800 truncate">{item.value}</p>
                    </div>
                  ))}
                </div>

                {/* Description */}
                {equipment.description && (
                  <div className="bg-indigo-50/50 rounded-2xl p-4 border border-indigo-50">
                    <div className="flex items-center gap-1.5 mb-2">
                      <Info size={13} className="text-indigo-500" />
                      <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">Description</p>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">{equipment.description}</p>
                  </div>
                )}

                {/* CTA */}
                {user ? (
                  <button
                    onClick={goToDetail}
                    className="w-full flex items-center justify-center gap-2.5 py-4 bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white font-black text-sm rounded-2xl shadow-lg shadow-indigo-200 transition-all"
                  >
                    Voir la fiche complète
                    <ArrowRight size={18} />
                  </button>
                ) : (
                  <button
                    onClick={() => navigate('/login')}
                    className="w-full flex items-center justify-center gap-2.5 py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm rounded-2xl shadow-lg shadow-indigo-200 transition-all"
                  >
                    Se connecter pour voir les détails
                    <ArrowRight size={18} />
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <p className="text-center text-indigo-400/50 text-xs mt-5 font-medium">
          IT Park © {new Date().getFullYear()} · Plateforme de gestion d'équipements
        </p>
      </div>
    </div>
  );
};

export default QRScanPage;
