
import React, { useState, useEffect } from 'react';
import { Bell, Search, AlertTriangle, FileText, Shield, CheckCircle } from 'lucide-react';


import { cn, timeAgo, getMediaUrl } from '@/lib/utils';
import type { UserRole } from '@/types';
import axios from 'axios';

import { useAuthStore } from '@/store/authStore';
import { useNavigate } from 'react-router-dom';



import NotificationBell from '@/components/NotificationBell';


const roleColors: Record<UserRole, string> = {
  ADMIN:      'bg-rose-500',
  IT_MANAGER: 'bg-indigo-500',
  TECHNICIAN: 'bg-amber-500',
  EMPLOYEE:   'bg-emerald-500',
  CLIENT:     'bg-cyan-500',
};

const roleLabels: Record<UserRole, string> = {
  ADMIN:      'Admin',
  IT_MANAGER: 'IT Manager',
  TECHNICIAN: 'Technicien',
  EMPLOYEE:   'Employé',
  CLIENT:     'Client',
};


// ─── Profile route per role ───────────────────────────────

const PROFILE_ROUTES: Record<UserRole, string> = {
  ADMIN:      '/admin/profile',
  IT_MANAGER: '/it-manager/profile',
  TECHNICIAN: '/technician/profile',
  EMPLOYEE:   '/employee/profile',
  CLIENT:     '/client/profile',
};


interface LiveNotif {
  id: string;
  title: string;
  message: string;
  type: 'warning' | 'error' | 'info' | 'success';
  icon: React.ReactNode;
  read: boolean;
  createdAt: string;
}

const api = axios.create({ baseURL: 'http://localhost:8000' });
api.interceptors.request.use(cfg => {
  try {
    const auth = localStorage.getItem('it-park-auth');
    if (auth) {
      const token = JSON.parse(auth)?.state?.accessToken;
      if (token) cfg.headers.Authorization = `Bearer ${token}`;
    }
  } catch {}
  return cfg;
});

const TYPE_BG: Record<string, string> = {
  error:   'bg-rose-50',
  warning: 'bg-amber-50',
  info:    'bg-indigo-50',
  success: 'bg-emerald-50',
};

const DOT_COLOR: Record<string, string> = {
  error:   'bg-rose-500',
  warning: 'bg-amber-400',
  info:    'bg-indigo-500',
  success: 'bg-emerald-500',
};

const Header: React.FC = () => {
  const { user } = useAuthStore();
  const navigate  = useNavigate();
  const [showNotifs, setShowNotifs] = useState(false);
  const [liveNotifs, setLiveNotifs] = useState<LiveNotif[]>([]);
  const [readIds, setReadIds]       = useState<Set<string>>(new Set());

  // ── Fetch live notifications from real APIs ────────────────────────────────
  useEffect(() => {
    if (!user) return;

    const buildNotifs = async () => {
      const notifs: LiveNotif[] = [];
      try {
        if (['ADMIN', 'IT_MANAGER'].includes(user.role)) {
          // 1. Overdue external rentals
          const ext = await api.get('/api/location_externe/admin/demandes/');
          const now = new Date();
          (ext.data?.results ?? []).forEach((loc: any) => {
            if (loc.statut === 'ACTIVE' && new Date(loc.date_fin) < now) {
              const days = Math.floor((now.getTime() - new Date(loc.date_fin).getTime()) / 86400000);
              notifs.push({
                id: `overdue-${loc.id}`,
                title: `Retard — Location #${loc.id}`,
                message: `${loc.client_nom} · équipement non retourné depuis ${days} jour(s)`,
                type: 'error',
                icon: <AlertTriangle size={13} className="text-rose-500" />,
                read: false,
                createdAt: loc.date_fin,
              });
            }
          });

          // 2. Unpaid / overdue invoices
          const fac = await api.get('/api/location_externe/admin/factures/');
          (fac.data?.results ?? []).forEach((f: any) => {
            if (f.statut === 'EN_ATTENTE' || f.statut === 'RETARD') {
              notifs.push({
                id: `facture-${f.id}`,
                title: `Facture ${f.statut === 'RETARD' ? 'en retard' : 'impayée'} — ${f.numero}`,
                message: `${f.client_nom} · ${parseFloat(f.montant_ttc).toFixed(2)} DT`,
                type: f.statut === 'RETARD' ? 'error' : 'warning',
                icon: <FileText size={13} className={f.statut === 'RETARD' ? 'text-rose-500' : 'text-amber-500'} />,
                read: false,
                createdAt: f.date_emission,
              });
            }
          });

          // 3. Pending penalties
          const pen = await api.get('/api/location_externe/admin/penalites/');
          (pen.data?.results ?? []).forEach((p: any) => {
            if (p.statut === 'EN_ATTENTE') {
              notifs.push({
                id: `penalite-${p.id}`,
                title: `Pénalité en attente — #${p.id}`,
                message: `${p.client_nom} · ${p.type_penalite} · ${parseFloat(p.montant).toFixed(2)} DT`,
                type: 'warning',
                icon: <Shield size={13} className="text-amber-500" />,
                read: false,
                createdAt: p.created_at,
              });
            }
          });
        } else {
          // Client / Employee: show their own penalties and overdue rentals
          const pen = await api.get('/api/location_externe/penalites/mes/');
          (pen.data?.results ?? []).forEach((p: any) => {
            notifs.push({
              id: `my-penalite-${p.id}`,
              title: `Pénalité — ${p.type_penalite}`,
              message: `Montant : ${parseFloat(p.montant).toFixed(2)} DT · Statut : ${p.statut}`,
              type: p.statut === 'EN_ATTENTE' ? 'warning' : 'info',
              icon: <Shield size={13} className="text-amber-500" />,
              read: false,
              createdAt: p.created_at,
            });
          });

          const fac = await api.get('/api/location_externe/factures/mes/');
          (fac.data?.results ?? []).forEach((f: any) => {
            if (f.statut === 'EN_ATTENTE' || f.statut === 'RETARD') {
              notifs.push({
                id: `my-facture-${f.id}`,
                title: `Facture à payer — ${f.numero}`,
                message: `Montant : ${parseFloat(f.montant_ttc).toFixed(2)} DT`,
                type: 'warning',
                icon: <FileText size={13} className="text-amber-500" />,
                read: false,
                createdAt: f.date_emission,
              });
            }
          });
        }
      } catch {
        // Fail silently
      }
      setLiveNotifs(notifs);
    };

    buildNotifs();
    const interval = setInterval(buildNotifs, 60_000);
    return () => clearInterval(interval);
  }, [user]);

  const displayNotifs = liveNotifs.map(n => ({ ...n, read: readIds.has(n.id) }));
  const unreadCount   = displayNotifs.filter(n => !n.read).length;
  const markAllRead   = () => setReadIds(new Set(liveNotifs.map(n => n.id)));


  const handleProfileClick = () => {
    if (user) navigate(PROFILE_ROUTES[user.role]);
    else navigate('/login');
  };

  return (
    <header className="sticky top-0 z-20 bg-white/80 backdrop-blur-sm border-b border-slate-100 px-6 h-16 flex items-center justify-between gap-4 shadow-sm">


      {/* ── Search ────────────────────────────────────── */}
      <div className="relative flex-1 max-w-md">


      </div>

      <div className="flex items-center gap-2">

       

       {/* ── Notifications ──────────────────────────── */}
       <NotificationBell />



        {/* ── Profile button → redirect by role ─────── */}
        <button
          onClick={handleProfileClick}
          className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-xl
            hover:bg-slate-100 transition-colors"
        >
          <div className={cn(
            'w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden shadow-sm border border-white/50',
            user ? roleColors[user.role] : 'bg-slate-300'
          )}>
            {user?.photo_profil ? (
              <img 
                src={getMediaUrl(user.photo_profil)} 
                alt="avatar" 
                className="w-full h-full object-cover" 
              />
            ) : (
              <span className="text-white text-xs font-bold uppercase">
                {user ? (
                  <>
                    {user.firstName ? user.firstName[0] : user.email[0]}
                    {user.lastName  ? user.lastName[0]  : ''}
                  </>
                ) : '?'}
              </span>
            )}
          </div>
          <div className="text-left hidden sm:block">
            <p className="text-xs font-semibold text-slate-800 leading-tight truncate max-w-[120px]">
              {user?.firstName && user?.lastName
                ? `${user.firstName} ${user.lastName}`
                : user?.email}
            </p>
            <p className="text-[10px] text-slate-400 leading-tight">
              {user ? roleLabels[user.role] : ''}
            </p>
          </div>
        </button>

      </div>
    </header>
  );
};

export default Header;