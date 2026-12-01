import React, { useState, useEffect } from 'react';
import { useAuthStore } from '@/store/authStore';
import { getRoles, getRoleDetail, syncRolePermissions } from '@/lib/adminUsers';
import { Check, Shield, Search, Loader2, Save, X, Plus, AlertCircle } from 'lucide-react';

interface Permission {
  id: number;
  name: string;
  codename: string;
  app_label: string;
  model: string;
  action: 'view' | 'add' | 'change' | 'delete' | 'custom';
}

interface Role {
  id: number;
  name: string;
  display_name: string;
  description: string;
  permissions: Permission[];
  permission_count: number;
}

const actionColors = {
  view: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  add: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  change: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  delete: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  custom: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400'
};

const actionLabels = {
  view: 'Afficher',
  add: 'Ajouter',
  change: 'Modifier',
  delete: 'Supprimer',
  custom: 'Spécial'
};

// Map of english model names to french for UI
const modelTranslations: Record<string, string> = {
  user: 'Utilisateur',
  employe: 'Employé',
  client: 'Client',
  role: 'Rôle',
  permission: 'Permission',
  usergroup: 'Groupe / Rôle',
  administrateur: 'Administrateur',
  responsableit: 'Responsable IT',
  technicienm: 'Technicien'
};

const AdminGroupsPage = () => {
  const { token } = useAuthStore();
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  
  // For edit mode
  const [isEditing, setIsEditing] = useState(false);
  const [allPermissions, setAllPermissions] = useState<Permission[]>([]);
  const [selectedPermIds, setSelectedPermIds] = useState<Set<number>>(new Set());
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchRoles = async () => {
    try {
      setLoading(true);
      const data = await getRoles(token!);
      setRoles(data);
      
      // Extract all unique permissions from all roles to populate the master list for editing
      const allPermsMap = new Map<number, Permission>();
      data.forEach((r: Role) => {
        r.permissions.forEach(p => allPermsMap.set(p.id, p));
      });
      setAllPermissions(Array.from(allPermsMap.values()));
      
    } catch (error: any) {
      alert("Erreur lors du chargement des rôles : " + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoles();
  }, [token]);

  const handleSelectRole = async (role: Role) => {
    setSelectedRole(role);
    setSelectedPermIds(new Set(role.permissions.map(p => p.id)));
    setIsEditing(false);
    setSearchTerm('');
  };

  const togglePermission = (permId: number) => {
    const next = new Set(selectedPermIds);
    if (next.has(permId)) {
      next.delete(permId);
    } else {
      next.add(permId);
    }
    setSelectedPermIds(next);
  };

  const handleSavePermissions = async () => {
    if (!selectedRole) return;
    try {
      setSaving(true);
      await syncRolePermissions(selectedRole.id, Array.from(selectedPermIds), token!);
      alert("Permissions mises à jour avec succès");
      setIsEditing(false);
      fetchRoles(); // Refresh the full list
    } catch (error: any) {
      alert("Erreur lors de la mise à jour : " + error.message);
    } finally {
      setSaving(false);
    }
  };

  // Group permissions by model for the selected role
  const groupedPermissions = selectedRole?.permissions.reduce((acc, perm) => {
    const model = perm.model;
    if (!acc[model]) acc[model] = [];
    acc[model].push(perm);
    return acc;
  }, {} as Record<string, Permission[]>) || {};

  // Group all available permissions for edit mode
  const filteredAllPermissions = allPermissions.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    p.model.toLowerCase().includes(searchTerm.toLowerCase())
  );
  
  const groupedAllPermissions = filteredAllPermissions.reduce((acc, perm) => {
    const model = perm.model;
    if (!acc[model]) acc[model] = [];
    acc[model].push(perm);
    return acc;
  }, {} as Record<string, Permission[]>);

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center gap-3">
          <Shield className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
          Groupes et Rôles
        </h1>
        <p className="text-slate-500 mt-2">
          Gérez les différents rôles du système et leurs permissions d'accès.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left column: Role List */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-semibold text-slate-800 dark:text-white flex justify-between items-center">
              <span>Rôles système</span>
              <span className="bg-indigo-100 text-indigo-700 text-xs px-2 py-1 rounded-full">
                {roles.length}
              </span>
            </div>
            
            {loading ? (
              <div className="p-8 flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {roles.map(role => (
                  <button
                    key={role.id}
                    onClick={() => handleSelectRole(role)}
                    className={`w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors flex flex-col gap-2 ${
                      selectedRole?.id === role.id ? 'bg-indigo-50/50 dark:bg-indigo-900/10 border-l-4 border-indigo-600' : 'border-l-4 border-transparent'
                    }`}
                  >
                    <div className="flex justify-between items-center w-full">
                      <span className="font-medium text-slate-900 dark:text-white">
                        {role.display_name}
                      </span>
                      <span className="text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 px-2 py-1 rounded-full">
                        {role.permission_count} perms
                      </span>
                    </div>
                    <span className="text-xs text-slate-500 line-clamp-2">
                      {role.description}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right column: Role Details & Permissions */}
        <div className="lg:col-span-2">
          {selectedRole ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col h-full">
              
              {/* Header */}
              <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-800 dark:text-white">
                    {selectedRole.display_name}
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    {selectedRole.description}
                  </p>
                </div>
                
                {selectedRole.name !== 'admin' && (
                  <button
                    onClick={() => setIsEditing(!isEditing)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isEditing 
                        ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                        : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-900/30 dark:text-indigo-400'
                    }`}
                  >
                    {isEditing ? 'Annuler' : 'Modifier les accès'}
                  </button>
                )}
                
                {selectedRole.name === 'admin' && (
                  <div className="flex items-center gap-2 text-amber-600 bg-amber-50 px-3 py-1.5 rounded-lg text-sm">
                    <AlertCircle className="w-4 h-4" />
                    <span>Inéditable (SuperAdmin)</span>
                  </div>
                )}
              </div>

              {/* Content */}
              <div className="p-6 flex-1 overflow-y-auto">
                {isEditing ? (
                  <div className="space-y-6">
                    <div className="relative">
                      <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Rechercher une permission ou un modèle..."
                        className="w-full pl-9 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-slate-800 dark:border-slate-700"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                      />
                    </div>

                    <div className="space-y-8">
                      {Object.entries(groupedAllPermissions).map(([model, perms]) => (
                        <div key={model} className="space-y-3">
                          <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500 border-b pb-2">
                            Entité : {modelTranslations[model] || model}
                          </h3>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {perms.map(perm => {
                              const isSelected = selectedPermIds.has(perm.id);
                              return (
                                <label 
                                  key={perm.id}
                                  className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                                    isSelected 
                                      ? 'border-indigo-500 bg-indigo-50/30 dark:border-indigo-400 dark:bg-indigo-900/10' 
                                      : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'
                                  }`}
                                >
                                  <div className="pt-0.5">
                                    <input
                                      type="checkbox"
                                      className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                                      checked={isSelected}
                                      onChange={() => togglePermission(perm.id)}
                                    />
                                  </div>
                                  <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                      <span className={`text-xs px-2 py-0.5 rounded-md font-medium ${actionColors[perm.action]}`}>
                                        {actionLabels[perm.action]}
                                      </span>
                                    </div>
                                    <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                                      {perm.name}
                                    </div>
                                    <div className="text-xs text-slate-400 font-mono mt-1">
                                      {perm.codename}
                                    </div>
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-8">
                    {selectedRole.permissions.length === 0 ? (
                      <div className="text-center py-12 text-slate-500">
                        Ce rôle n'a aucune permission spécifique.
                      </div>
                    ) : (
                      Object.entries(groupedPermissions).map(([model, perms]) => (
                        <div key={model} className="space-y-3">
                          <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500 border-b pb-2">
                            {modelTranslations[model] || model}
                          </h3>
                          <div className="flex flex-wrap gap-2">
                            {perms.map(perm => (
                              <div 
                                key={perm.id} 
                                className={`flex flex-col gap-1 px-3 py-2 rounded-lg border ${
                                  perm.action === 'view' ? 'bg-slate-50 border-slate-200/60 dark:bg-slate-800/50 dark:border-slate-700' :
                                  perm.action === 'add' ? 'bg-green-50/50 border-green-200 dark:bg-green-900/10 dark:border-green-800' :
                                  perm.action === 'change' ? 'bg-amber-50/50 border-amber-200 dark:bg-amber-900/10 dark:border-amber-800' :
                                  perm.action === 'delete' ? 'bg-red-50/50 border-red-200 dark:bg-red-900/10 dark:border-red-800' :
                                  'bg-slate-50 border-slate-200 dark:bg-slate-800 dark:border-slate-700'
                                }`}
                                title={perm.codename}
                              >
                                <span className={`text-[10px] uppercase font-bold tracking-wider ${
                                  perm.action === 'view' ? 'text-slate-500' :
                                  perm.action === 'add' ? 'text-green-600 dark:text-green-400' :
                                  perm.action === 'change' ? 'text-amber-600 dark:text-amber-400' :
                                  perm.action === 'delete' ? 'text-red-600 dark:text-red-400' :
                                  'text-slate-500'
                                }`}>
                                  {actionLabels[perm.action]}
                                </span>
                                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                                  {perm.name.replace('Can ', 'Peut ').replace(' can ', ' peut ')}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Footer Actions (Edit mode only) */}
              {isEditing && (
                <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex justify-end gap-3 rounded-b-2xl">
                  <button
                    onClick={() => setIsEditing(false)}
                    className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-white dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700 transition"
                  >
                    Annuler
                  </button>
                  <button
                    onClick={handleSavePermissions}
                    disabled={saving}
                    className="flex items-center gap-2 px-5 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition"
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Enregistrer les accès
                  </button>
                </div>
              )}

            </div>
          ) : (
            <div className="h-full bg-slate-50 dark:bg-slate-800/30 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-2xl flex flex-col items-center justify-center text-slate-400">
               <Shield className="w-12 h-12 mb-4 text-slate-300 dark:text-slate-600" />
               <p>Sélectionnez un rôle pour voir ou modifier ses permissions</p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};

export default AdminGroupsPage;