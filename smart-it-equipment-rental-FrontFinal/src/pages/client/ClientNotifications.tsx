// src/pages/client/ClientNotifications.tsx
import { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  notificationService,
  Notification,
  formatDate,
} from '@/services/notificationService';
import {
  Bell, CheckCircle2, Monitor, Loader2,
  ChevronRight, Inbox, Clock, ShieldAlert,
  Calendar, AlertCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button, Badge } from '@/components/ui';

const TYPE_CONFIG: Record<string, {
  label: string;
  icon: any;
  color: string;
  bg: string;
  actionLabel?: string;
  actionRoute?: (id?: number) => string;
}> = {
  RETARD_J1: {
    label: 'Retard J+1', icon: Clock,
    color: 'text-amber-600', bg: 'bg-amber-50',
    actionLabel: 'Voir mes pénalités', actionRoute: () => '/client/penalties',
  },
  RETARD_J3: {
    label: 'Escalade J+3', icon: ShieldAlert,
    color: 'text-orange-600', bg: 'bg-orange-50',
    actionLabel: 'Régulariser maintenant', actionRoute: () => '/client/penalties',
  },
  RETARD_J7: {
    label: 'Critique J+7', icon: AlertCircle,
    color: 'text-rose-600', bg: 'bg-rose-50',
    actionLabel: 'Voir mes pénalités', actionRoute: () => '/client/penalties',
  },
  EXPIRATION_48H: {
    label: 'Expiration 48h', icon: Calendar,
    color: 'text-indigo-600', bg: 'bg-indigo-50',
    actionLabel: 'Voir la location', actionRoute: (id) => id ? `/client/rentals/${id}` : '#',
  },
  EXPIRATION_JOUR: {
    label: "Retour aujourd'hui", icon: Bell,
    color: 'text-rose-600', bg: 'bg-rose-50',
    actionLabel: 'Voir la location', actionRoute: (id) => id ? `/client/rentals/${id}` : '#',
  },
  GENERAL: {
    label: 'Information', icon: Inbox,
    color: 'text-slate-600', bg: 'bg-slate-50',
  },
};

export default function ClientNotifications() {
  const navigate = useNavigate();
  const [notifs, setNotifs] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await notificationService.getMesNotifications({ per_page: 100 });
      setNotifs(res.results);
    } catch (e) {
      console.error('Erreur chargement notifs', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const unreadCount = useMemo(() => notifs.filter(n => n.statut !== 'READ').length, [notifs]);

  const filteredNotifs = useMemo(() => {
    if (activeTab === 'unread') return notifs.filter(n => n.statut !== 'READ');
    return notifs;
  }, [notifs, activeTab]);

  // Mark all as read visually (badge → 0) but notifications stay in the list
  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllRead();
      // Only update visual state — don't remove from list
      setNotifs(prev => prev.map(n => ({ ...n, statut: 'READ' as any })));
      window.dispatchEvent(new CustomEvent('notifications-viewed', { detail: { unread: 0 } }));
    } catch (e) {}
  };

  // Mark one as read — stays in list, just loses the blue dot
  const handleMarkOneRead = async (id: number) => {
    try {
      await notificationService.markRead([id]);
      setNotifs(prev => prev.map(n => n.id === id ? { ...n, statut: 'READ' as any } : n));
      window.dispatchEvent(new CustomEvent('notifications-viewed', { detail: { decrementBy: 1 } }));
    } catch (e) {}
  };

  if (loading) return (
    <div className="py-24 flex flex-col items-center justify-center gap-4">
      <Loader2 size={32} className="text-indigo-600 animate-spin" />
      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest animate-pulse">
        Chargement des notifications…
      </p>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-16">

      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-200 text-white">
            <Bell size={24} />
          </div>
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Mes Notifications</h1>
            <p className="text-slate-400 text-sm font-medium mt-0.5">
              {notifs.length} notification{notifs.length > 1 ? 's' : ''} — {unreadCount} non lue{unreadCount > 1 ? 's' : ''}
            </p>
          </div>
        </div>

        {unreadCount > 0 && (
          <Button
            onClick={handleMarkAllRead}
            variant="secondary"
            className="rounded-2xl h-11 px-6 border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-xs uppercase tracking-widest"
          >
            <CheckCircle2 size={15} className="mr-2 text-emerald-500" />
            Tout marquer comme lu
          </Button>
        )}
      </div>

      {/* ── Tabs ── */}
      <div className="flex gap-2 p-1.5 bg-slate-100 rounded-2xl w-fit">
        {([
          ['all', 'Toutes', notifs.length],
          ['unread', 'Non lues', unreadCount],
        ] as const).map(([key, label, badge]) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={cn(
              'px-6 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2',
              activeTab === key ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            )}
          >
            {label}
            {badge > 0 && (
              <span className={cn(
                'w-5 h-5 flex items-center justify-center text-[9px] rounded-full font-black',
                activeTab === key ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-600'
              )}>
                {badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ── List ── */}
      <div className="space-y-3">
        {filteredNotifs.length === 0 ? (
          <div className="bg-white rounded-[2rem] border border-slate-100 p-20 text-center shadow-sm">
            <div className="w-20 h-20 bg-emerald-50 text-emerald-500 rounded-[2.5rem] flex items-center justify-center mx-auto mb-6">
              <Inbox size={32} />
            </div>
            <h3 className="text-xl font-black text-slate-900">Tout est à jour !</h3>
            <p className="text-slate-400 mt-2">
              {activeTab === 'unread' ? 'Aucune notification non lue.' : 'Aucune notification pour le moment.'}
            </p>
          </div>
        ) : (
          filteredNotifs.map((n) => {
            const isRead = n.statut === 'READ';
            const cfg = TYPE_CONFIG[n.type_notif] || TYPE_CONFIG.GENERAL;
            const Icon = cfg.icon;

            return (
              <div
                key={n.id}
                className={cn(
                  'group relative bg-white rounded-3xl border transition-all duration-200',
                  isRead
                    ? 'border-slate-50 opacity-70'
                    : 'border-slate-100 shadow-sm hover:shadow-md hover:border-indigo-100'
                )}
              >
                <div className="p-6 flex items-start gap-5">

                  {/* Icon */}
                  <div className={cn(
                    'w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110',
                    cfg.bg, cfg.color
                  )}>
                    <Icon size={24} />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3 mb-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h4 className={cn(
                          'text-base tracking-tight',
                          isRead ? 'font-semibold text-slate-500' : 'font-black text-slate-900'
                        )}>
                          {n.titre}
                        </h4>
                        {/* Blue dot for unread */}
                        {!isRead && (
                          <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse shrink-0" />
                        )}
                      </div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest whitespace-nowrap shrink-0">
                        {formatDate(n.created_at)}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 mb-3 flex-wrap">
                      <Badge
                        variant={isRead ? 'slate' : 'indigo'}
                        className="rounded-lg text-[10px] font-black uppercase tracking-tighter"
                      >
                        {cfg.label}
                      </Badge>
                      {n.nom_equipement && (
                        <span className="flex items-center gap-1 px-2.5 py-0.5 bg-slate-50 border border-slate-100 rounded-lg text-xs font-semibold text-slate-500">
                          <Monitor size={11} className="opacity-50" />
                          {n.nom_equipement}
                        </span>
                      )}
                      {isRead && (
                        <span className="text-[10px] font-semibold text-emerald-500">✓ Lu</span>
                      )}
                    </div>

                    <p className={cn(
                      'text-sm leading-relaxed mb-4',
                      isRead ? 'text-slate-400' : 'text-slate-600 font-medium'
                    )}>
                      {n.message}
                    </p>

                    {/* Action buttons */}
                    <div className="flex items-center gap-3 flex-wrap">
                      {cfg.actionLabel && (
                        <Button
                          onClick={() => cfg.actionRoute && navigate(cfg.actionRoute(n.location_id ?? undefined))}
                          className={cn(
                            'rounded-xl h-9 px-5 text-xs font-black uppercase tracking-widest',
                            isRead
                              ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                              : 'bg-indigo-600 text-white shadow-md shadow-indigo-100 hover:bg-indigo-700'
                          )}
                        >
                          {cfg.actionLabel}
                          <ChevronRight size={13} className="ml-1" />
                        </Button>
                      )}
                      {/* Mark single as read — stays visible */}
                      {!isRead && (
                        <button
                          onClick={() => handleMarkOneRead(n.id)}
                          className="text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-indigo-600 transition-colors flex items-center gap-1"
                        >
                          <CheckCircle2 size={12} />
                          Marquer comme lu
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}