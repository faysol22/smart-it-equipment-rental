/**
 * AdminUsersPage.tsx
 * صفحة إدارة المستخدمين — متصلة بالـ API الحقيقي
 */
import React, { useState, useEffect } from 'react';
import {
  Users, Search, Filter, CheckCircle, XCircle, Eye,
  Clock, FileText, ChevronDown, X, Download, AlertTriangle,
  User, Building2, Briefcase, Mail, Phone, MapPin,
  Shield, ShieldCheck, ShieldX, RefreshCw, SlidersHorizontal,
  Plus
} from 'lucide-react';
import { PageHeader, Button, Badge, StatusBadge } from '@/components/ui';
import { formatDate, timeAgo } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';

// ─── API Imports ────────────────────────────────────────────────────────────
import { 
  getUsers, 
  getUserDetail, 
  approveClient, 
  rejectClient, 
  updateUser, 
  unlockUser 
} from  '../../lib/adminUsers';

// ─── Types ───────────────────────────────────────────────────────────────────

type ClientType = 'particulier' | 'professionnel' | 'entreprise';
type ApprovalStatus = 'pending' | 'approved' | 'rejected';

interface ClientUser {
  id: number;
  email: string;
  telephone: string;
  adresse: string;
  date_creation: string;
  actif: boolean;
  email_verified: boolean;
  client_profile: {
    id: number;
    type_client: ClientType;
    siret?: string;
    verifie: boolean;
    date_verification?: string;
    piece_identite?: string | null;
    kbis?: string | null;
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const BACKEND_URL = 'http://localhost:8000';

/** Convert a relative media path (e.g. "documents/identity/foo.pdf") to a full URL.
 *  Handles: null/undefined, already-absolute URLs, paths with or without leading /media/
 */
const getFileUrl = (path?: string | null): string | null => {
  if (!path || path === '' || path === 'null') return null;
  // Already a full URL
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  // Strip any leading slash or media/ prefix then rebuild
  const clean = path.replace(/^\/?(media\/)?/, '');
  return `${BACKEND_URL}/media/${clean}`;
};

const getFileName = (path?: string | null) =>
  path ? path.split('/').pop() ?? path : '—';

const getApprovalStatus = (user: ClientUser): ApprovalStatus => {
  if (!user.client_profile) return 'rejected';
  if (user.client_profile.verifie) return 'approved';
  // Pending = email verified but admin hasn't approved yet
  if (user.email_verified && !user.client_profile.verifie) return 'pending';
  return 'rejected';
};

const TYPE_CONFIG: Record<ClientType, { label: string; icon: React.ReactNode; color: string }> = {
  particulier:   { label: 'Particulier',   icon: <User size={12} />,      color: 'bg-blue-50 text-blue-700 border-blue-200' },
  professionnel: { label: 'Professionnel', icon: <Briefcase size={12} />, color: 'bg-violet-50 text-violet-700 border-violet-200' },
  entreprise:    { label: 'Entreprise',    icon: <Building2 size={12} />, color: 'bg-amber-50 text-amber-700 border-amber-200' },
};

const STATUS_CONFIG: Record<ApprovalStatus, { label: string; color: string; dot: string }> = {
  pending:  { label: 'En attente', color: 'bg-orange-50 text-orange-700 border-orange-200', dot: 'bg-orange-400' },
  approved: { label: 'Approuvé',   color: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  rejected: { label: 'Refusé',     color: 'bg-rose-50 text-rose-700 border-rose-200', dot: 'bg-rose-500' },
};

// ─── Modal: Détails Client ────────────────────────────────────────────────────

interface DetailModalProps {
  user: ClientUser;
  onClose: () => void;
  onApprove: (id: number) => void;
  onReject: (id: number, reason: string) => void;
  loading?: boolean;
}

const DetailModal: React.FC<DetailModalProps> = ({ user, onClose, onApprove, onReject, loading }) => {
  const [rejectMode, setRejectMode] = useState(false);
  const [reason, setReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const status = getApprovalStatus(user);
  const type = TYPE_CONFIG[user.client_profile.type_client];

  const handleApprove = async () => {
    setActionLoading(true);
    await onApprove(user.client_profile.id);
    setActionLoading(false);
  };

  const handleReject = async () => {
    if (!reason.trim()) return;
    setActionLoading(true);
    await onReject(user.client_profile.id, reason);
    setActionLoading(false);
  };

  return (


    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 py-12 overflow-y-auto">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />


      {/* Modal */}
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">

        {/* Header */}
        <div className="flex items-start justify-between p-6 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-indigo-50 flex items-center justify-center">
              <User size={20} className="text-indigo-600" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">{user.email}</h2>
              <div className="flex items-center gap-2 mt-0.5">
                <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border ${type.color}`}>
                  {type.icon} {type.label}
                </span>
                <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-full border ${STATUS_CONFIG[status].color}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${STATUS_CONFIG[status].dot}`} />
                  {STATUS_CONFIG[status].label}
                </span>
              </div>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center transition-colors">
            <X size={16} className="text-slate-500" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[60vh] overflow-y-auto">

          {/* Infos personnelles */}
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Informations personnelles</p>
            <div className="space-y-2.5">
              {[
                { icon: <Mail size={13} />, label: 'Email', value: user.email },
                { icon: <Phone size={13} />, label: 'Téléphone', value: user.telephone },
                { icon: <MapPin size={13} />, label: 'Adresse', value: user.adresse },
                { icon: <Clock size={13} />, label: 'Inscrit', value: `${formatDate(user.date_creation)} · ${timeAgo(user.date_creation)}` },
              ].map(row => (
                <div key={row.label} className="flex items-center gap-3 text-sm">
                  <span className="w-7 h-7 rounded-lg bg-slate-50 flex items-center justify-center text-slate-400 flex-shrink-0">
                    {row.icon}
                  </span>
                  <span className="text-slate-400 w-20 flex-shrink-0 text-xs">{row.label}</span>
                  <span className="text-slate-700 font-medium text-xs">{row.value}</span>
                </div>
              ))}
              {user.client_profile.siret && (
                <div className="flex items-center gap-3 text-sm">
                  <span className="w-7 h-7 rounded-lg bg-slate-50 flex items-center justify-center text-slate-400 flex-shrink-0">
                    <Building2 size={13} />
                  </span>
                  <span className="text-slate-400 w-20 flex-shrink-0 text-xs">SIRET</span>
                  <span className="text-slate-700 font-mono text-xs">{user.client_profile.siret}</span>
                </div>
              )}
            </div>
          </div>

          {/* Documents */}
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Documents soumis</p>
            <div className="space-y-2">
              {user.client_profile.piece_identite ? (
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center">
                      <FileText size={14} className="text-indigo-600" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-700">Pièce d'identité</p>
                      <p className="text-xs text-slate-400 truncate max-w-[180px]">{getFileName(user.client_profile.piece_identite)}</p>
                    </div>
                  </div>
                  <a
                    href={getFileUrl(user.client_profile.piece_identite) ?? '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-xs text-indigo-600 font-medium hover:text-indigo-700 transition-colors px-2.5 py-1.5 rounded-lg hover:bg-indigo-50"
                  >
                    <Download size={12} /> Voir
                  </a>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 p-3 bg-rose-50 rounded-xl border border-rose-100">
                  <AlertTriangle size={14} className="text-rose-500 flex-shrink-0" />
                  <p className="text-xs text-rose-600">Aucune pièce d'identité soumise</p>
                </div>
              )}

              {user.client_profile.kbis && (
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center">
                      <FileText size={14} className="text-amber-600" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-700">KBIS</p>
                      <p className="text-xs text-slate-400 truncate max-w-[180px]">{getFileName(user.client_profile.kbis)}</p>
                    </div>
                  </div>
                  <a
                    href={getFileUrl(user.client_profile.kbis) ?? '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-xs text-indigo-600 font-medium hover:text-indigo-700 transition-colors px-2.5 py-1.5 rounded-lg hover:bg-indigo-50"
                  >
                    <Download size={12} /> Voir
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Zone de rejet */}
          {rejectMode && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Motif du refus</p>
              <textarea
                value={reason}
                onChange={e => setReason(e.target.value)}
                placeholder="Ex: Documents illisibles, KBIS expiré, informations incorrectes..."
                rows={3}
                className="w-full text-xs border border-rose-200 rounded-xl p-3 focus:outline-none focus:border-rose-400 resize-none bg-rose-50 placeholder-rose-300 text-slate-700"
              />
            </div>
          )}
        </div>

        {/* Footer — Actions */}
        {status === 'pending' && (
          <div className="flex items-center gap-2 p-5 border-t border-slate-100 bg-slate-50/50">
            {!rejectMode ? (
              <>
                <button
                  onClick={() => setRejectMode(true)}
                  disabled={actionLoading || loading}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors disabled:opacity-50"
                >
                  <ShieldX size={15} /> Refuser
                </button>
                <button
                  onClick={handleApprove}
                  disabled={actionLoading || loading}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-white bg-emerald-500 hover:bg-emerald-600 rounded-xl transition-colors disabled:opacity-60"
                >
                  {actionLoading ? <RefreshCw size={14} className="animate-spin" /> : <ShieldCheck size={15} />}
                  Approuver
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => setRejectMode(false)}
                  disabled={actionLoading || loading}
                  className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition-colors disabled:opacity-50"
                >
                  Annuler
                </button>
                <button
                  onClick={handleReject}
                  disabled={!reason.trim() || actionLoading || loading}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-white bg-rose-500 hover:bg-rose-600 rounded-xl transition-colors disabled:opacity-50"
                >
                  {actionLoading ? <RefreshCw size={14} className="animate-spin" /> : <XCircle size={15} />}
                  Confirmer le refus
                </button>
              </>
            )}
          </div>
        )}

        {status === 'approved' && (
          <div className="flex items-center gap-2 p-5 border-t border-slate-100">
            <div className="flex items-center gap-2 text-emerald-600 text-sm font-medium">
              <CheckCircle size={16} /> Approuvé le {formatDate(user.client_profile.date_verification!)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ─── Main Page ────────────────────────────────────────────────────────────────

const AdminUsersPage: React.FC = () => {
  const navigate = useNavigate();                              // ← NEW

  const [users, setUsers]           = useState<ClientUser[]>([]);
  const [loading, setLoading]       = useState(false);
  const [search, setSearch]         = useState('');
  const [filterStatus, setFilterStatus] = useState<ApprovalStatus | 'all'>('all');
  const [filterType, setFilterType] = useState<ClientType | 'all'>('all');
  const [selectedUser, setSelectedUser] = useState<ClientUser | null>(null);
  const [toast, setToast]           = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  // ── Fetch users from real API ───────────────────────────────────────────────
  const fetchUsers = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (filterStatus !== 'all') params.actif = filterStatus === 'approved';
      if (filterType !== 'all') params.role = filterType;
      if (search) params.search = search;

      const data = await getUsers(params);
      const all = data.results || data;
      setUsers(all.filter((u: ClientUser) => u.client_profile !== null));
      setToast({ msg: '✅ Données chargées', type: 'success' });
    } catch (error: any) {
      setToast({ msg: `❌ Erreur: ${error.message || 'Connexion échouée'}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, [filterStatus, filterType]);

  useEffect(() => {
    const timer = setTimeout(() => { fetchUsers(); }, 500);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (toast) { 
      const t = setTimeout(() => setToast(null), 3500); 
      return () => clearTimeout(t); 
    }
  }, [toast]);

  // ── Actions ─────────────────────────────────────────────────────────────────
  const handleApprove = async (clientId: number) => {
    try {
      await approveClient(clientId);
      setToast({ msg: '✅ Client approuvé — Email de bienvenue envoyé', type: 'success' });
      await fetchUsers();
    } catch (error: any) {
      setToast({ msg: `❌ Erreur: ${error.message}`, type: 'error' });
    }
  };

  const handleReject = async (clientId: number, reason: string) => {
    try {
      await rejectClient(clientId, reason);
      setToast({ msg: '❌ Client refusé — Email de notification envoyé', type: 'error' });
      await fetchUsers();
    } catch (error: any) {
      setToast({ msg: `❌ Erreur: ${error.message}`, type: 'error' });
    }
  };

  const handleUnlock = async (userId: number) => {
    try {
      await unlockUser(userId);
      setToast({ msg: '🔓 Compte déverrouillé', type: 'success' });
      await fetchUsers();
    } catch (error: any) {
      setToast({ msg: `❌ Erreur: ${error.message}`, type: 'error' });
    }
  };

  // Stats
  const stats = {
    total:    users.length,
    pending:  users.filter(u => getApprovalStatus(u) === 'pending').length,
    approved: users.filter(u => getApprovalStatus(u) === 'approved').length,
    rejected: users.filter(u => getApprovalStatus(u) === 'rejected').length,
  };

  // Client-side filter
  const filtered = users.filter(u => {
    const matchSearch = u.email.toLowerCase().includes(search.toLowerCase()) ||
                        u.telephone.includes(search) || u.adresse.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === 'all' || getApprovalStatus(u) === filterStatus;
    const matchType   = filterType === 'all'   || u.client_profile.type_client === filterType;
    return matchSearch && matchStatus && matchType;
  });

  return (
    <div className="space-y-6">

      {/* Toast */}
      {toast && (
        <div className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-xl text-sm font-medium text-white transition-all
          ${toast.type === 'success' ? 'bg-emerald-500' : 'bg-rose-500'}`}>
          {toast.msg}
        </div>
      )}

      <PageHeader
        title="Gestion des utilisateurs"
        subtitle="Validation et suivi des demandes clients"
        breadcrumb={['Administration', 'Utilisateurs']}
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="warning">{stats.pending} en attente</Badge>
            <Button
              variant="secondary"
              icon={<RefreshCw size={14} className={loading ? 'animate-spin' : ''} />}
              size="sm"
              onClick={fetchUsers}
              disabled={loading}
            >
              Actualiser
            </Button>
            {/* ── NEW: Ajouter un employeur ── */}
            <Button
              icon={<Plus size={14} />}
              size="sm"
              onClick={() => navigate('/admin/employers/new')}
            >
              Ajouter un employeur
            </Button>
          </div>
        }
      />

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total clients', value: stats.total,    icon: <Users size={16} />,      bg: 'bg-indigo-50',  text: 'text-indigo-600',  border: 'border-indigo-100' },
          { label: 'En attente',    value: stats.pending,  icon: <Clock size={16} />,       bg: 'bg-orange-50',  text: 'text-orange-600',  border: 'border-orange-100' },
          { label: 'Approuvés',     value: stats.approved, icon: <ShieldCheck size={16} />, bg: 'bg-emerald-50', text: 'text-emerald-600', border: 'border-emerald-100' },
          { label: 'Refusés',       value: stats.rejected, icon: <ShieldX size={16} />,     bg: 'bg-rose-50',    text: 'text-rose-600',    border: 'border-rose-100' },
        ].map(s => (
          <div key={s.label} className={`bg-white rounded-xl border ${s.border} p-4 flex items-center gap-3`}>
            <div className={`w-10 h-10 rounded-xl ${s.bg} flex items-center justify-center ${s.text} flex-shrink-0`}>
              {s.icon}
            </div>
            <div>
              <p className="text-2xl font-black text-slate-900">{s.value}</p>
              <p className="text-xs text-slate-500">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-56 relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Rechercher par email, téléphone, adresse..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400 bg-slate-50 focus:bg-white transition-colors"
            />
          </div>

          <div className="flex items-center gap-1 bg-slate-50 rounded-xl p-1 border border-slate-200">
            {(['all', 'pending', 'approved', 'rejected'] as const).map(s => (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all
                  ${filterStatus === s ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                {s === 'all' ? 'Tous' : STATUS_CONFIG[s].label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-slate-50 rounded-xl p-1 border border-slate-200">
            {(['all', 'particulier', 'professionnel', 'entreprise'] as const).map(t => (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all
                  ${filterType === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                {t === 'all' ? 'Tous types' : TYPE_CONFIG[t].label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Liste des clients</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {loading ? 'Chargement...' : `${filtered.length} résultat${filtered.length !== 1 ? 's' : ''}`}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60">
                {['Client', 'Type', 'Contact', 'Inscription', 'Documents', 'Statut', 'Actions'].map(h => (
                  <th key={h} className="text-left text-xs font-semibold text-slate-500 px-5 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center">
                    <RefreshCw size={32} className="mx-auto mb-2 text-slate-300 animate-spin" />
                    <p className="text-sm text-slate-400">Chargement des données...</p>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-sm text-slate-400">
                    <Users size={32} className="mx-auto mb-2 text-slate-200" />
                    Aucun utilisateur trouvé
                  </td>
                </tr>
              ) : filtered.map(user => {
                const status = getApprovalStatus(user);
                const type   = TYPE_CONFIG[user.client_profile.type_client];
                const hasAllDocs = !!user.client_profile.piece_identite &&
                  (user.client_profile.type_client !== 'entreprise' || !!user.client_profile.kbis);

                return (
                  <tr key={user.id} className="hover:bg-slate-50/50 transition-colors group">

                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-indigo-50 flex items-center justify-center flex-shrink-0">
                          <span className="text-sm font-bold text-indigo-600">
                            {user.email[0].toUpperCase()}
                          </span>
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-slate-800">{user.email}</p>
                          <p className="text-xs text-slate-400">{user.adresse}</p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-3.5">
                      <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full border ${type.color}`}>
                        {type.icon} {type.label}
                      </span>
                    </td>

                    <td className="px-5 py-3.5">
                      <p className="text-xs text-slate-600">{user.telephone}</p>
                    </td>

                    <td className="px-5 py-3.5">
                      <p className="text-xs text-slate-500">{timeAgo(user.date_creation)}</p>
                      <p className="text-xs text-slate-300">{formatDate(user.date_creation)}</p>
                    </td>

                    <td className="px-5 py-3.5">
                      {hasAllDocs ? (
                        <span className="inline-flex items-center gap-1 text-xs text-emerald-600 font-medium">
                          <CheckCircle size={12} /> Complets
                        </span>
                      ) : user.client_profile.piece_identite ? (
                        <span className="inline-flex items-center gap-1 text-xs text-orange-500 font-medium">
                          <AlertTriangle size={12} /> Incomplets
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-rose-500 font-medium">
                          <XCircle size={12} /> Manquants
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-3.5">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border ${STATUS_CONFIG[status].color}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${STATUS_CONFIG[status].dot} ${status === 'pending' ? 'animate-pulse' : ''}`} />
                        {STATUS_CONFIG[status].label}
                      </span>
                    </td>

                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setSelectedUser(user)}
                          className="flex items-center gap-1.5 text-xs text-indigo-600 font-medium hover:text-indigo-700 px-2.5 py-1.5 rounded-lg hover:bg-indigo-50 transition-colors"
                        >
                          <Eye size={12} /> Détails
                        </button>
                        {status === 'pending' && (
                          <>
                            <button
                              onClick={() => handleApprove(user.client_profile.id)}
                              disabled={loading}
                              className="flex items-center gap-1 text-xs text-emerald-600 font-medium hover:text-emerald-700 px-2.5 py-1.5 rounded-lg hover:bg-emerald-50 transition-colors disabled:opacity-50"
                            >
                              <CheckCircle size={12} /> Approuver
                            </button>
                            <button
                              onClick={() => setSelectedUser(user)}
                              className="flex items-center gap-1 text-xs text-rose-500 font-medium hover:text-rose-600 px-2.5 py-1.5 rounded-lg hover:bg-rose-50 transition-colors"
                            >
                              <XCircle size={12} /> Refuser
                            </button>
                          </>
                        )}
                        {!user.actif && status !== 'pending' && (
                          <button
                            onClick={() => handleUnlock(user.id)}
                            disabled={loading}
                            className="flex items-center gap-1 text-xs text-blue-600 font-medium hover:text-blue-700 px-2.5 py-1.5 rounded-lg hover:bg-blue-50 transition-colors disabled:opacity-50"
                          >
                            <RefreshCw size={12} /> Déverrouiller
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer stats */}
        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/30 flex items-center justify-between">
          <p className="text-xs text-slate-400">{stats.pending} demande{stats.pending !== 1 ? 's' : ''} en attente de validation</p>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-orange-400 animate-pulse" /> En attente</span>
            <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Approuvé</span>
            <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-rose-500" /> Refusé</span>
          </div>
        </div>
      </div>

      {/* Detail Modal */}
      {selectedUser && (
        <DetailModal
          user={selectedUser}
          onClose={() => setSelectedUser(null)}
          onApprove={handleApprove}
          onReject={handleReject}
          loading={loading}
        />
      )}
    </div>
  );
};

export default AdminUsersPage;