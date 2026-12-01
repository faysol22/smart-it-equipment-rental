// src/components/NotificationBell.tsx
import { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import {
  notificationService,
  Notification,
  formatDate,
} from '@/services/notificationService';
import type { UserRole } from '@/types';
import { Bell, CheckCircle2, Monitor, Loader2, ChevronRight, Inbox } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui';

const NOTIF_ROUTES: Record<UserRole, string> = {
  ADMIN:      '/admin/notifications',
  IT_MANAGER: '/it-manager/retards',
  TECHNICIAN: '/technician/notifications',
  EMPLOYEE:   '/employee/notifications',
  CLIENT:     '/client/notifications',
};

// Mapping simple pour Lucide icons basé sur NOTIF_TYPE_ICON
const getIcon = (type: string) => {
  if (type.includes('RETARD')) return <ClockIcon className="text-rose-500" />;
  if (type.includes('MAINTENANCE')) return <ToolIcon className="text-amber-500" />;
  return <Inbox className="text-indigo-500" />;
};

const ClockIcon = ({ className }: { className?: string }) => (
  <div className={cn("w-8 h-8 rounded-lg bg-rose-50 flex items-center justify-center", className)}>
    <Bell size={14} />
  </div>
);

const ToolIcon = ({ className }: { className?: string }) => (
  <div className={cn("w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center", className)}>
    <Monitor size={14} />
  </div>
);

export default function NotificationBell() {
  const { user, accessToken } = useAuthStore();
  const navigate = useNavigate();

  const [count, setCount]     = useState(0);
  const [open, setOpen]       = useState(false);
  const [notifs, setNotifs]   = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const fetchCount = useCallback(async () => {
    if (!accessToken) return;
    try {
      const c = await notificationService.getUnreadCount();
      setCount(c);
    } catch {}
  }, [accessToken]);

  useEffect(() => {
    fetchCount();
    const interval = setInterval(fetchCount, 30_000);
    return () => clearInterval(interval);
  }, [fetchCount]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (typeof detail?.unread === 'number') {
        setCount(detail.unread);
        if (detail.unread === 0) setNotifs([]);
      } else if (typeof detail?.decrementBy === 'number') {
        setCount((prev) => Math.max(0, prev - detail.decrementBy));
      }
    };
    window.addEventListener('notifications-viewed', handler);
    return () => window.removeEventListener('notifications-viewed', handler);
  }, []);

  const handleOpen = async () => {
    if (!user) return;
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    // Always load notifications on open (YouTube-style — show all, not just unread)
    setLoading(true);
    try {
      const res = await notificationService.getMesNotifications({ per_page: 5 });
      setNotifs(res.results);
    } catch {
      setNotifs([]);
    } finally {
      setLoading(false);
    }
  };

  const handleVoirTout = (e: React.MouseEvent) => {
    e.preventDefault();
    setOpen(false);
    if (user?.role) navigate(NOTIF_ROUTES[user.role] ?? '/notifications');
  };

  const handleNotifClick = (e: React.MouseEvent, n: Notification) => {
    e.preventDefault();
    setOpen(false);

    const titleLower = n.titre.toLowerCase();

    // Redirections contextuelles
    if (titleLower.includes('contestation') || titleLower.includes('blocage')) {
      if (user?.role === 'IT_MANAGER') navigate('/it-manager/abus');
      else if (user?.role === 'EMPLOYEE') navigate('/employee/score');
      else if (user?.role === 'ADMIN') navigate('/admin/abus');
      return;
    }

    if (titleLower.includes('retard')) {
      if (user?.role === 'IT_MANAGER') navigate('/it-manager/retards');
      else if (user?.role === 'EMPLOYEE') navigate('/employee/rentals');
      else if (user?.role === 'CLIENT') navigate('/client/notifications');
      return;
    }

    if (titleLower.includes('contrôle') || titleLower.includes('retour')) {
      if (user?.role === 'TECHNICIAN') navigate('/technician/returns');
      return;
    }

    // Fallback vers le centre de notifs global
    if (user?.role) navigate(NOTIF_ROUTES[user.role] ?? '/notifications');
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  if (!user) return null;

  return (
    <div ref={ref} className="relative inline-block">
      {/* ── Bouton cloche ── */}
      <button 
        onClick={handleOpen} 
        className={cn(
          "relative p-2.5 rounded-xl transition-all duration-300 active:scale-95 group",
          open ? "bg-indigo-50 text-indigo-600 shadow-inner" : "bg-white text-slate-400 hover:bg-slate-50 hover:text-slate-600"
        )}
      >
        <Bell size={22} className={cn("transition-transform duration-500", open ? "rotate-12" : "group-hover:rotate-12")} />
        {count > 0 && (
          <span className="absolute top-2 right-2 flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
            <span className="relative inline-flex items-center justify-center rounded-full h-4 w-4 bg-rose-500 text-[9px] font-black text-white px-1">
              {count > 9 ? '9+' : count}
            </span>
          </span>
        )}
      </button>

      {/* ── Dropdown ── */}
      {open && (
        <div className="absolute right-0 top-full mt-3 w-80 sm:w-96 bg-white/95 backdrop-blur-xl rounded-[2rem] shadow-2xl shadow-indigo-900/10 border border-slate-200/60 z-[9999] overflow-hidden animate-in fade-in zoom-in-95 duration-200 origin-top-right">
          
          <div className="flex items-center justify-between p-5 border-b border-slate-100">
            <h3 className="font-black text-slate-900 text-sm uppercase tracking-widest">Centre de Alertes</h3>
            {count > 0 && (
              <Badge variant="danger" className="text-[10px] px-2 py-0.5 rounded-lg">
                {count} nouvelle{count > 1 ? 's' : ''}
              </Badge>
            )}
          </div>

          <div className="max-h-[400px] overflow-y-auto custom-scrollbar">
            {loading ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3">
                <Loader2 size={24} className="text-indigo-600 animate-spin" />
                <span className="text-xs font-bold text-slate-400">Synchronisation...</span>
              </div>
            ) : notifs.length === 0 ? (
              <div className="py-12 px-6 text-center">
                <div className="w-16 h-16 rounded-[2rem] bg-emerald-50 flex items-center justify-center text-emerald-500 mx-auto mb-4 border border-emerald-100 shadow-sm shadow-emerald-100/50 animate-bounce">
                  <CheckCircle2 size={32} />
                </div>
                <p className="text-sm font-black text-slate-800">Tout est à jour !</p>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Votre espace de travail est propre.<br/>Aucune nouvelle notification.
                </p>
              </div>
            ) : (
              <div className="py-2">
                {notifs.map((n) => (
                   <button 
                    key={n.id} 
                    onClick={(e) => handleNotifClick(e, n)}
                    className={cn(
                      "w-full flex items-start gap-4 px-5 py-4 hover:bg-indigo-50/40 transition-colors group text-left border-b border-slate-50 last:border-0",
                      n.statut === 'READ' ? "bg-slate-50/20 opacity-70" : "bg-white"
                    )}
                  >
                    <div className="shrink-0 transition-transform group-hover:scale-110">
                      {getIcon(n.type_notif)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start mb-0.5">
                        <p className={cn(
                          "text-sm truncate pr-2 group-hover:text-indigo-700 transition-colors",
                          n.statut === 'READ' ? "font-semibold text-slate-500" : "font-black text-slate-900"
                        )}>
                          {n.titre}
                        </p>
                        <span className="text-[9px] font-bold text-slate-400 whitespace-nowrap uppercase tracking-tighter pt-0.5">
                          {formatDate(n.created_at)}
                        </span>
                      </div>
                      {n.nom_equipement && (
                        <div className="flex items-center gap-1 text-[11px] text-slate-500 mb-1">
                          <Monitor size={12} className="opacity-40" />
                          <span className="truncate">{n.nom_equipement}</span>
                        </div>
                      )}
                      {n.statut !== 'READ' && (
                        <div className="flex items-center gap-1.5 mt-1">
                          <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 shadow-sm shadow-indigo-200" />
                          <span className="text-[10px] font-bold text-indigo-500/80 uppercase tracking-widest">Nouveau</span>
                        </div>
                      )}
                    </div>
                    <ChevronRight size={14} className="shrink-0 text-slate-300 mt-2 group-hover:text-indigo-400 transition-colors" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="p-4 bg-slate-50/80 border-t border-slate-100">
            <button 
              onClick={handleVoirTout}
              className="w-full py-3 bg-white border border-slate-200 rounded-2xl text-xs font-black text-slate-600 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 shadow-sm transition-all flex items-center justify-center gap-2 group"
            >
              Voir tout le journal
              <ChevronRight size={14} className="transition-transform group-hover:translate-x-1" />
            </button>
          </div>

        </div>
      )}
    </div>
  );
}