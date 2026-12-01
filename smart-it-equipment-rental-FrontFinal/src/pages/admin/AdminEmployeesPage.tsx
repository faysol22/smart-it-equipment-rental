import React, { useState, useEffect } from 'react';
import { 
  Users, Search, RefreshCw, Plus, Mail, Phone, Clock, 
  Shield, User, Building2, Wrench, Eye, Edit2, Trash2, 
  MoreHorizontal, ChevronRight, X, ShieldX
} from 'lucide-react';
import { PageHeader, Button, StatusBadge } from '@/components/ui';
import { formatDate, timeAgo } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';
import { getUsers, deleteUser, updateUser } from '../../lib/adminUsers';

interface EmployeeUser {
  id: number;
  email: string;
  nom: string;
  prenom: string;
  telephone: string;
  adresse?: string;
  actif: boolean;
  role_name: string;
  date_creation: string;
  employe_profile?: {
    matricule: string;
    departement: string;
  };
  responsable_it_profile?: {
    matricule: string;
    departement: string;
  };
  technicien_profile?: {
    matricule: string;
    departement: string;
    specialite: string;
  };
}

const ROLE_CONFIG: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  admin:          { label: 'Administrateur', icon: <Shield size={12} />,      color: 'bg-rose-50 text-rose-700 border-rose-200' },
  responsable_it: { label: 'Responsable IT', icon: <Building2 size={12} />,  color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  technicien:     { label: 'Technicien',     icon: <Wrench size={12} />,     color: 'bg-amber-50 text-amber-700 border-amber-200' },
  employee:       { label: 'Employé',        icon: <User size={12} />,       color: 'bg-blue-50 text-blue-700 border-blue-200' },
};

const AdminEmployeesPage: React.FC = () => {
  const navigate = useNavigate();
  const [users, setUsers] = useState<EmployeeUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const [editingUser, setEditingUser] = useState<EmployeeUser | null>(null);
  const [deletingUser, setDeletingUser] = useState<EmployeeUser | null>(null);

  const fetchEmployees = async () => {
    setLoading(true);
    try {
      // Fetch all users and filter on client side or via API if possible
      // AdminUserListView in backend supports ?role= filter
      const params: any = {};
      if (search) params.search = search;
      
      const data = await getUsers(params);
      const all: EmployeeUser[] = data.results || data;
      
      const staff = all.filter(u => u.role_name !== 'client');
      setUsers(staff);
    } catch (error: any) {
      setToast({ msg: `Erreur: ${error.message}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchEmployees(); }, []);

  const filteredEmployees = users.filter(u => {
    const matchRole = roleFilter === 'all' || u.role_name === roleFilter;
    const matchSearch = u.email.toLowerCase().includes(search.toLowerCase()) || 
                       u.nom.toLowerCase().includes(search.toLowerCase()) ||
                       u.prenom.toLowerCase().includes(search.toLowerCase());
    return matchRole && matchSearch;
  });

  const handleDelete = async (userId: number) => {
    setLoading(true);
    try {
      await deleteUser(userId);
      setToast({ msg: '✅ Employé supprimé avec succès', type: 'success' });
      await fetchEmployees();
      setDeletingUser(null);
    } catch (error: any) {
      setToast({ msg: `❌ Erreur: ${error.message}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const stats = {
    total: users.length,
    admins: users.filter(u => u.role?.name === 'admin').length,
    it: users.filter(u => u.role?.name === 'responsable_it').length,
    techs: users.filter(u => u.role?.name === 'technicien').length,
  };

  const handleUpdate = async (userId: number, payload: any) => {
    setLoading(true);
    try {
      await updateUser(userId, payload);
      setToast({ msg: '✅ Employé mis à jour avec succès', type: 'success' });
      await fetchEmployees();
      setEditingUser(null);
    } catch (error: any) {
      setToast({ msg: `❌ Erreur: ${error.message}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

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
        title="Gestion du personnel"
        subtitle="Consultez et gérez les membres de l'équipe IT Park"
        breadcrumb={['Administration', 'Employés']}
        actions={
          <Button
            icon={<Plus size={14} />}
            onClick={() => navigate('/admin/employers/new')}
          >
            Nouvel employé
          </Button>
        }
      />

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Staff', value: stats.total, icon: <Users size={18} />, color: 'text-indigo-600', bg: 'bg-indigo-50' },
          { label: 'Admins', value: stats.admins, icon: <Shield size={18} />, color: 'text-rose-600', bg: 'bg-rose-50' },
          { label: 'Responsables IT', value: stats.it, icon: <Building2 size={18} />, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'Techniciens', value: stats.techs, icon: <Wrench size={18} />, color: 'text-amber-600', bg: 'bg-amber-50' },
        ].map((s, idx) => (
          <div key={idx} className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
            <div className={`w-12 h-12 rounded-2xl ${s.bg} flex items-center justify-center ${s.color}`}>
              {s.icon}
            </div>
            <div>
              <p className="text-2xl font-black text-slate-900">{s.value}</p>
              <p className="text-xs text-slate-400 font-medium">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters & Search */}
      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-wrap items-center gap-4">
        <div className="flex-1 min-w-[300px] relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input 
            type="text" 
            placeholder="Rechercher par nom, email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-transparent rounded-xl focus:bg-white focus:border-indigo-500 focus:outline-none transition-all text-sm"
          />
        </div>
        <div className="flex gap-2">
          {['all', 'admin', 'responsable_it', 'technicien', 'employee'].map(r => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border ${
                roleFilter === r 
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-100' 
                : 'bg-white text-slate-500 border-slate-100 hover:border-slate-300'
              }`}
            >
              {r === 'all' ? 'Tous' : ROLE_CONFIG[r]?.label || r}
            </button>
          ))}
        </div>
        <Button 
          variant="secondary" 
          icon={<RefreshCw size={14} className={loading ? 'animate-spin' : ''} />} 
          onClick={fetchEmployees}
          disabled={loading}
        >
          Actualiser
        </Button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="px-6 py-4 text-[11px] font-black text-slate-400 uppercase tracking-widest">Membre</th>
                <th className="px-6 py-4 text-[11px] font-black text-slate-400 uppercase tracking-widest">Rôle & Département</th>
                <th className="px-6 py-4 text-[11px] font-black text-slate-400 uppercase tracking-widest">Contact</th>
                <th className="px-6 py-4 text-[11px] font-black text-slate-400 uppercase tracking-widest">Statut</th>
                <th className="px-6 py-4 text-[11px] font-black text-slate-400 uppercase tracking-widest">Inscrit le</th>
                <th className="px-6 py-4"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={6} className="px-6 py-4 h-16 bg-slate-50/20" />
                  </tr>
                ))
              ) : filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-20 text-center">
                    <Users size={40} className="mx-auto text-slate-200 mb-4" />
                    <p className="text-slate-500 font-bold">Aucun employé trouvé</p>
                    <p className="text-xs text-slate-400 mt-1">Essayez d'ajuster vos filtres de recherche.</p>
                  </td>
                </tr>
              ) : filteredEmployees.map((emp) => {
                const config = ROLE_CONFIG[emp.role_name] || { label: emp.role_name, icon: <User size={12}/>, color: 'bg-slate-50' };
                const profile = emp.employe_profile || emp.responsable_it_profile || emp.technicien_profile;
                
                return (
                  <tr key={emp.id} className="hover:bg-slate-50/50 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center text-slate-600 font-bold border border-white shadow-sm overflow-hidden">
                          {emp.prenom?.[0]}{emp.nom?.[0]}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900">{emp.prenom} {emp.nom}</p>
                          <p className="text-[11px] text-slate-400 font-mono uppercase">{profile?.matricule || 'N/A'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="space-y-1.5">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase border ${config.color}`}>
                          {config.icon} {config.label}
                        </span>
                        <p className="text-[11px] text-slate-500 font-medium">
                          {profile?.departement || 'Non assigné'} 
                          {emp.technicien_profile?.specialite && ` · ${emp.technicien_profile.specialite}`}
                        </p>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs text-slate-600">
                          <Mail size={12} className="text-slate-300" /> {emp.email}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-600">
                          <Phone size={12} className="text-slate-300" /> {emp.telephone || '—'}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={emp.actif ? 'ACTIVE' : 'ANNULEE'} />
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-500">
                      {formatDate(emp.date_creation)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button className="p-2 hover:bg-white rounded-xl text-slate-400 hover:text-indigo-600 transition-all border border-transparent hover:border-slate-100 shadow-sm">
                          <Eye size={16} />
                        </button>
                        <button 
                          onClick={() => setEditingUser(emp)}
                          className="p-2 hover:bg-white rounded-xl text-slate-400 hover:text-indigo-600 transition-all border border-transparent hover:border-slate-100 shadow-sm"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button 
                          onClick={() => setDeletingUser(emp)}
                          disabled={loading}
                          className="p-2 hover:bg-white rounded-xl text-slate-400 hover:text-rose-600 transition-all border border-transparent hover:border-slate-100 shadow-sm disabled:opacity-50"
                          title="Supprimer l'employé"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        
        {/* Footer info */}
        <div className="px-6 py-4 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between">
          <p className="text-[11px] text-slate-400 font-medium">
            Affichage de {filteredEmployees.length} membres du personnel
          </p>
          <div className="flex gap-2">
            <button className="px-3 py-1 bg-white border border-slate-200 rounded-lg text-[10px] font-bold text-slate-500 hover:bg-slate-50 transition-colors">Précédent</button>
            <button className="px-3 py-1 bg-white border border-slate-200 rounded-lg text-[10px] font-bold text-slate-500 hover:bg-slate-50 transition-colors">Suivant</button>
          </div>
        </div>
      </div>
      {/* Edit Modal */}
      {editingUser && (
        <EditEmployeeModal 
          user={editingUser} 
          onClose={() => setEditingUser(null)} 
          onUpdate={handleUpdate}
          loading={loading}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletingUser && (
        <DeleteConfirmationModal
          user={deletingUser}
          onClose={() => setDeletingUser(null)}
          onConfirm={() => handleDelete(deletingUser.id)}
          loading={loading}
        />
      )}
    </div>
  );
};

// ── Delete Confirmation Modal ──────────────────────────────────────────────

interface DeleteModalProps {
  user: EmployeeUser;
  onClose: () => void;
  onConfirm: () => void;
  loading: boolean;
}

const DeleteConfirmationModal: React.FC<DeleteModalProps> = ({ user, onClose, onConfirm, loading }) => {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-8 text-center">
          <div className="w-16 h-16 rounded-2xl bg-rose-50 flex items-center justify-center text-rose-500 mx-auto mb-5">
            <Trash2 size={32} />
          </div>
          <h2 className="text-xl font-black text-slate-900 mb-2">Supprimer l'employé ?</h2>
          <p className="text-sm text-slate-500 leading-relaxed">
            Êtes-vous sûr de vouloir supprimer <strong>{user.prenom} {user.nom}</strong> ?<br />
            Cette action est irréversible et supprimera toutes ses données.
          </p>
        </div>
        
        <div className="p-6 bg-slate-50/80 border-t border-slate-100 flex gap-3">
          <button 
            onClick={onClose}
            className="flex-1 py-3 text-sm font-bold text-slate-600 hover:bg-white rounded-xl transition-all border border-transparent hover:border-slate-200"
          >
            Annuler
          </button>
          <button 
            onClick={onConfirm}
            disabled={loading}
            className="flex-1 py-3 text-sm font-bold text-white bg-rose-500 hover:bg-rose-600 rounded-xl shadow-lg shadow-rose-100 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? <RefreshCw size={14} className="animate-spin" /> : <ShieldX size={14} />}
            Supprimer
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Edit Modal Component ───────────────────────────────────────────────────

interface EditModalProps {
  user: EmployeeUser;
  onClose: () => void;
  onUpdate: (id: number, payload: any) => void;
  loading: boolean;
}

const EditEmployeeModal: React.FC<EditModalProps> = ({ user, onClose, onUpdate, loading }) => {
  const profile = user.employe_profile || user.responsable_it_profile || user.technicien_profile;
  const [form, setForm] = useState({
    nom: user.nom,
    prenom: user.prenom,
    email: user.email,
    telephone: user.telephone,
    adresse: user.adresse || '',
    matricule: profile?.matricule || '',
    departement: profile?.departement || '',
    actif: user.actif
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdate(user.id, form);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Modifier l'employé</h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
            <X size={18} className="text-slate-500" />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Prénom</label>
              <input 
                type="text" value={form.prenom} 
                onChange={e => setForm({...form, prenom: e.target.value})}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:outline-none text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Nom</label>
              <input 
                type="text" value={form.nom} 
                onChange={e => setForm({...form, nom: e.target.value})}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:outline-none text-sm"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Email</label>
            <input 
              type="email" value={form.email} 
              onChange={e => setForm({...form, email: e.target.value})}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:outline-none text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Téléphone</label>
              <input 
                type="text" value={form.telephone} 
                onChange={e => setForm({...form, telephone: e.target.value})}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:outline-none text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Matricule</label>
              <input 
                type="text" value={form.matricule} 
                onChange={e => setForm({...form, matricule: e.target.value})}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:outline-none text-sm"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Département</label>
            <input 
              type="text" value={form.departement} 
              onChange={e => setForm({...form, departement: e.target.value})}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:outline-none text-sm"
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <label className="relative inline-flex items-center cursor-pointer">
              <input 
                type="checkbox" checked={form.actif} 
                onChange={e => setForm({...form, actif: e.target.checked})}
                className="sr-only peer" 
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
              <span className="ml-3 text-sm font-medium text-slate-700">Compte actif</span>
            </label>
          </div>
        </form>

        <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex gap-3">
          <button 
            type="button" onClick={onClose}
            className="flex-1 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
          >
            Annuler
          </button>
          <button 
            type="submit" onClick={handleSubmit}
            disabled={loading}
            className="flex-1 py-2.5 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-lg shadow-indigo-100 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading && <RefreshCw size={14} className="animate-spin" />}
            Enregistrer
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdminEmployeesPage;
