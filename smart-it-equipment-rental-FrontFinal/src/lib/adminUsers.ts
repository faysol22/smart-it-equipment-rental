import apiClient from './apiClient';  // ← utilise le client avec l'intercepteur JWT

// French labels for known backend field names
const FIELD_LABELS: Record<string, string> = {
  email:       'Adresse e-mail',
  password:    'Mot de passe',
  nom:         'Nom',
  prenom:      'Prénom',
  matricule:   'Matricule',
  departement: 'Département',
  telephone:   'Téléphone',
  adresse:     'Adresse',
  role_name:   'Rôle',
  non_field_errors: '',
  detail:      '',
};

// Helper to extract a human-readable error message
const getErrorMessage = (error: any, defaultMessage: string = 'Requête échouée') => {
  if (error.response && error.response.data) {
    const data = error.response.data;
    if (typeof data === 'object') {
      return Object.entries(data)
        .map(([key, val]) => {
          const label = FIELD_LABELS[key] ?? key;
          const msg   = Array.isArray(val) ? val.join(', ') : String(val);
          return label ? `${label} : ${msg}` : msg;
        })
        .join('\n');
    }
    return String(data);
  }
  return error.message || defaultMessage;
};

// ── جلب قائمة كل المستخدمين ───────────────────────────────
export const getUsers = async (
  params?: { role?: string; actif?: boolean; search?: string }
) => {
  try {
    const res = await apiClient.get('/users/admin/users/', { params });
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// ── جلب تفاصيل مستخدم واحد ───────────────────────────────
export const getUserDetail = async (userId: number) => {
  try {
    const res = await apiClient.get(`/users/admin/users/${userId}/`);
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// ── موافقة على طلب العميل ────────────────────────────────
export const approveClient = async (clientId: number) => {
  try {
    const res = await apiClient.post(
      `/users/admin/clients/${clientId}/verify/`,
      { action: 'approve' }
    );
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// ── رفض طلب العميل ───────────────────────────────────────
export const rejectClient = async (
  clientId: number,
  reason: string
) => {
  try {
    const res = await apiClient.post(
      `/users/admin/clients/${clientId}/verify/`,
      { action: 'reject', reason }
    );
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// ── تعديل حالة أو دور مستخدم ─────────────────────────────
export const updateUser = async (
  userId: number,
  payload: { 
    email?: string;
    nom?: string;
    prenom?: string;
    telephone?: string;
    adresse?: string;
    actif?: boolean; 
    role_id?: number;
    matricule?: string;
    departement?: string;
  }
) => {
  try {
    const res = await apiClient.patch(`/users/admin/users/${userId}/`, payload);
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// ── فك قفل حساب مستخدم ───────────────────────────────────
export const unlockUser = async (userId: number) => {
  try {
    const res = await apiClient.post(`/users/admin/users/${userId}/unlock/`, {});
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// ── حذف مستخدم ──────────────────────────────────────────
export const deleteUser = async (userId: number) => {
  try {
    const res = await apiClient.delete(`/users/admin/users/${userId}/`);
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// ── إنشاء حساب موظف/Employé ──────────────────────────────
export const createEmployee = async (
  payload: {
    email:       string;
    nom:         string;
    prenom:      string;
    password?:   string;
    telephone?:  string;
    adresse?:    string;
    matricule:   string;
    departement: string;
    role_name:   'employee' | 'responsable_it' | 'technicien' | 'admin';
  }
) => {
  try {
    const res = await apiClient.post('/users/admin/employees/', payload);
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// ── جلب قائمة الأدوار ─────────────────────────────────────
export const getRoles = async (token: string) => {
  try {
    const res = await apiClient.get('/users/admin/roles/', {
      headers: { Authorization: `Bearer ${token}` }
    });
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// ── تحديث صلاحيات الدور ──────────────────────────────────
export const syncRolePermissions = async (roleId: number, permissionIds: number[], token: string) => {
  try {
    const res = await apiClient.post(`/users/admin/roles/${roleId}/sync-permissions/`, 
      { permission_ids: permissionIds },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

// ── جلب تفاصيل دور ───────────────────────────────────────
export const getRoleDetail = async (roleId: number, token: string) => {
  try {
    const res = await apiClient.get(`/users/admin/roles/${roleId}/`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};