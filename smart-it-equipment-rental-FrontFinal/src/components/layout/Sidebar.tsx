import React, { useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Package, CalendarDays, Users, Wrench, AlertTriangle,
  FileText, BarChart3, Settings, ChevronLeft, ChevronRight, LogOut,

  CreditCard, Bell, ShoppingCart, Star, ClipboardList, Computer, History, RotateCcw, Shield, CalendarPlus, Activity,
  CheckCircle,
  Clock,
  Building2,

} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { cn, getMediaUrl } from '@/lib/utils';
import type { UserRole } from '@/types';

interface NavItem {
  label: string;
  icon: React.ReactNode;
  to: string;
  badge?: number;
}

interface NavGroup {
  group?: string;
  items: NavItem[];
}

const navByRole: Record<UserRole, NavGroup[]> = {
  ADMIN: [
    {
      items: [
        { label: 'Dashboard', icon: <LayoutDashboard size={18} />, to: '/admin/dashboard' },
      ],
    },
    {
      group: 'Gestion',
      items: [
        { label: 'Utilisateurs', icon: <Users size={18} />, to: '/admin/users' },
        { label: 'Employés', icon: <Building2 size={18} />, to: '/admin/employees' },
        { label: 'Équipements', icon: <Computer size={18} />, to: '/admin/equipments' },
        { label: 'Catégories', icon: <Package size={18} />, to: '/admin/categories' },
      ],
    },
    {
      group: 'Opérations',
      items: [

        { label: 'Demandes', icon: <Building2 size={18} />, to: '/admin/rentals' },
        { label: 'Maintenance', icon: <Wrench size={18} />, to: '/admin/maintenance' },

      

      ],
    },
    {
      group: 'Finance',
      items: [

        { label: 'Contrats',  icon: <FileText size={18} />, to: '/admin/contracts' },
        { label: 'Factures',  icon: <CreditCard size={18} />, to: '/admin/invoices' },

      ],
    },
    {
      group: 'Analyse',
      items: [


        { label: 'Analytique BI', icon: <BarChart3 size={18} />, to: '/admin/analytics' },
        { label: 'Notifications', icon: <Bell size={18} />, to: '/admin/notifications' },
        { label: 'Paramètres', icon: <Settings size={18} />, to: '/admin/settings' },
      ],
    },
  ],

  IT_MANAGER: [
    {
      items: [
        { label: 'Dashboard', icon: <LayoutDashboard size={18} />, to: '/it-manager/dashboard' },
      ],
    },
    {
      group: 'Inventaire',
      items: [
        { label: 'Cycle de vie', icon: <Activity size={18} />,    to: '/it-manager/lifecycle' },
        { label: 'Équipements', icon: <Computer size={18} />, to: '/it-manager/equipments' },
      ],
    },
    {
      group: 'Gestion Interne',
      items: [
        { label: 'Suivi du Parc', icon: <LayoutDashboard size={18} />, to: '/it-manager/locations/internal' },
        { label: 'Demandes Employés', icon: <ClipboardList size={18} />, to: '/it-manager/rentals/internal' },
        { label: 'Récupérations', icon: <RotateCcw size={18} />, to: '/it-manager/returns/pending?tab=interne' },
        { label: 'Historique Retours', icon: <CheckCircle size={18} />, to: '/it-manager/returns/list?tab=interne' },
        { label: 'Abus & Scoring', icon: <Shield size={18} />, to: '/it-manager/abus' },
      ],
    },
    {
      group: 'Gestion Externe',
      items: [
        { label: 'Suivi des Locations', icon: <Package size={18} />, to: '/it-manager/rentals/tracking' },
        { label: 'Demandes externes', icon: <Building2 size={18} />, to: '/it-manager/rentals/external' },
        { label: 'Prolongations', icon: <CalendarPlus size={18} />, to: '/it-manager/prolongations' },
        { label: 'Facturation & Suivi', icon: <FileText size={18} />, to: '/it-manager/locations/external?tab=facturation' },
        { label: 'Récupérations', icon: <RotateCcw size={18} />, to: '/it-manager/returns/pending?tab=externe' },
        { label: 'Pénalités & Réclamations', icon: <Shield size={18} />, to: '/it-manager/penalties' },
        { label: 'Historique Retours', icon: <CheckCircle size={18} />, to: '/it-manager/returns/list?tab=externe' },
      ],
    },
    {
      group: 'Technique',
      items: [
        { label: 'Rapports & Coûts', icon: <Wrench size={18} />, to: '/it-manager/maintenance' },
      ],
    },
    {
      group: 'Analyses & Archives',
      items: [
        { label: 'Retards', icon: <Clock size={18} />, to: '/it-manager/retards' },
        { label: 'Analytics BI', icon: <BarChart3 size={18} />, to: '/it-manager/analytics' },
        { label: 'Notifications', icon: <Bell size={18} />, to: '/it-manager/notifications' },
      ],
    },
  ],

  TECHNICIAN: [
    {
      items: [
        { label: 'Dashboard', icon: <LayoutDashboard size={18} />, to: '/technician/dashboard' },
      ],
    },
    {
      group: 'Missions',
      items: [
        { label: 'Maintenances', icon: <Wrench size={18} />, to: '/technician/maintenance' },
      ],
    },
    {
      group: 'Retours',
      items: [
        { label: 'Contrôles retour', icon: <ClipboardList size={18} />, to: '/technician/returns' },
        { label: 'Équipements', icon: <Computer size={18} />, to: '/technician/equipments' },


        { label: 'Notifications', icon: <Bell size={18} />, to: '/technician/notifications' },


      ],
    },
  ],

  EMPLOYEE: [
    {
      items: [
        { label: 'Dashboard', icon: <LayoutDashboard size={18} />, to: '/employee/dashboard' },
      ],
    },
    {
      group: 'Mes locations',
      items: [
        { label: 'Nouvelle demande', icon: <ShoppingCart size={18} />, to: '/employee/new-request' },
        { label: 'Mes demandes', icon: <ClipboardList size={18} />, to: '/employee/rentals' },
        { label: 'Equipements', icon: <Package size={18} />, to: '/employee/catalog' },


        { label: 'Mes Recommendations', icon: <ClipboardList size={18} />, to: '/employee/recommendations' },


      ],
    },
    {
      group: 'Mon espace',
      items: [
        { label: 'Mon score', icon: <Star size={18} />, to: '/employee/score' },
        { label: 'Notifications', icon: <Bell size={18} />, to: '/employee/notifications' },
      ],
    },
  ],

  CLIENT: [
    {
      items: [
        { label: 'Tableau de bord', icon: <LayoutDashboard size={18} />, to: '/client/dashboard' },
      ],
    },
    {
      group: 'Catalogue',
      items: [
        { label: 'Équipements', icon: <Package size={18} />, to: '/client/catalog' },
        { label: 'Recommandations', icon: <ClipboardList size={18} />, to: '/client/recommendations' },
      ],
    },
    {
      group: 'Mes locations',
      items: [
        { label: 'Mes réservations', icon: <CalendarDays size={18} />, to: '/client/rentals' },
        { label: 'Pénalités', icon: <Shield size={18} />, to: '/client/penalties' },
        { label: 'Factures', icon: <CreditCard size={18} />, to: '/client/invoices' },
        { label: 'Contrats', icon: <FileText size={18} />, to: '/client/contracts' },

      ],
    },
    {
      group: 'Mon profil',
      items: [
        { label: 'Mon score', icon: <Star size={18} />, to: '/client/score' },
        { label: 'Notifications', icon: <Bell size={18} />, to: '/client/notifications' },
      ],
    },
  ],
};

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggle }) => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const navGroups = user ? (navByRole[user.role] ?? []) : [];
  const roleLabel: Record<UserRole, string> = {
    ADMIN: 'Administrateur',
    IT_MANAGER: 'Responsable IT',
    TECHNICIAN: 'Technicien',
    EMPLOYEE: 'Employé',
    CLIENT: 'Client',
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };
  const getInitials = () => {
    return `${user?.firstName?.[0] ?? user?.email?.[0] ?? '?'}${user?.lastName?.[0] ?? ''}`;
  };

  if (!user) return null;

  return (
    <aside
      className={cn(
        'fixed top-0 left-0 h-full flex flex-col sidebar-transition z-30 select-none',
        collapsed ? 'w-16' : 'w-64'
      )}
      style={{ background: 'linear-gradient(175deg, #0f172a 0%, #1e293b 100%)' }}
    >
      {/* Logo */}
      <div className={cn('flex items-center gap-3 px-4 py-5 border-b border-white/10 flex-shrink-0', collapsed && 'justify-center px-0')}>
        <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center flex-shrink-0">
          <Computer size={16} className="text-white" />
        </div>
        {!collapsed && (
          <div>
            <p className="text-white text-sm font-bold leading-tight">IT Park</p>
            <p className="text-slate-400 text-[10px] leading-tight">Equipment Manager</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-2">
        {navGroups.map((group, gi) => (
          <div key={gi} className="mb-4">
            {group.group && !collapsed && (
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 px-3 mb-1.5">
                {group.group}
              </p>
            )}
            {group.items.map((item) => {
              const [targetPath, targetSearch] = item.to.split('?');
              const isItemActive = location.pathname === targetPath &&
                (!targetSearch || location.search.replace('?', '') === targetSearch);

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2 mb-0.5 text-sm transition-all duration-150 group relative',
                    isItemActive
                      ? 'bg-indigo-500/20 text-indigo-300'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white',
                    collapsed && 'justify-center px-0'
                  )}
                >
                  <span className={cn('flex-shrink-0', isItemActive ? 'text-indigo-400' : 'text-slate-400 group-hover:text-white')}>
                    {item.icon}
                  </span>
                  {!collapsed && <span className="flex-1 font-medium">{item.label}</span>}
                  {!collapsed && item.badge && (
                    <span className="text-[10px] bg-rose-500 text-white rounded-full px-1.5 py-0.5 font-bold">
                      {item.badge}
                    </span>
                  )}
                  {isItemActive && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-indigo-400 rounded-r-full" />
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      {/* User + Logout */}
      <div className={cn('border-t border-white/10 p-3 flex-shrink-0', collapsed ? 'flex justify-center' : '')}>
        {!collapsed && user && (
          <div className="flex items-center gap-3 mb-3 px-1">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center flex-shrink-0 overflow-hidden">
              {user.photo_profil ? (
                <img 
                  src={getMediaUrl(user.photo_profil)} 
                  alt="avatar" 
                  className="w-full h-full object-cover" 
                />
              ) : (
                <span className="text-indigo-400 text-xs font-bold uppercase">
                  {getInitials()}
                </span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white text-xs font-semibold truncate">
                {user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : user.email}
              </p>
              <p className="text-slate-400 text-[10px] truncate">{roleLabel[user.role]}</p>
            </div>
          </div>
        )}
        <button
          onClick={handleLogout}
          className={cn(
            'flex items-center gap-2 rounded-lg px-3 py-2 text-slate-400 hover:bg-white/5 hover:text-rose-400 transition-all text-sm w-full',
            collapsed && 'justify-center px-0'
          )}
        >
          <LogOut size={16} />
          {!collapsed && <span>Déconnexion</span>}
        </button>
      </div>

      {/* Collapse toggle */}
      <button
        onClick={onToggle}
        className="absolute -right-3 top-20 w-6 h-6 rounded-full bg-indigo-500 text-white flex items-center justify-center shadow-md hover:bg-indigo-600 transition-colors"
      >
        {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
      </button>
    </aside>
  );
};


export default Sidebar;

