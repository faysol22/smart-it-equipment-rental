import React, { useState } from 'react';
import {
  Mail, Phone, ArrowLeft, CheckCircle,
  RefreshCw, Briefcase, Send, AlertCircle,
  Plus, Hash, MapPin, Building, Lock, Shield, User
} from 'lucide-react';
import { PageHeader, Button } from '@/components/ui';
import { useNavigate } from 'react-router-dom';
import { createEmployee } from '@/lib/adminUsers';

// ─── Role options ─────────────────────────────────────────
const ROLE_OPTIONS = [
  {
    value: 'employee',
    label: 'Employé',
    description: 'Accès standard — demandes de location',
    active: 'border-emerald-500 bg-emerald-50',
    dot: 'bg-emerald-500',
  },
  {
    value: 'responsable_it',
    label: 'Responsable IT',
    description: 'Gère les équipements et validations',
    active: 'border-indigo-500 bg-indigo-50',
    dot: 'bg-indigo-500',
  },
  {
    value: 'technicien',
    label: 'Technicien',
    description: 'Maintenance et rapports techniques',
    active: 'border-amber-500 bg-amber-50',
    dot: 'bg-amber-500',
  },
  {
    value: 'admin',
    label: 'Administrateur',
    description: 'Accès complet à la plateforme',
    active: 'border-rose-500 bg-rose-50',
    dot: 'bg-rose-500',
  },
] as const;

type RoleName = typeof ROLE_OPTIONS[number]['value'];

// ─── Field config ─────────────────────────────────────────
interface Field {
  key: 'nom' | 'prenom' | 'email' | 'password' | 'telephone' | 'adresse' | 'matricule' | 'departement';
  label: string;
  placeholder: string;
  type: string;
  icon: React.ReactNode;
  required: boolean;
  pattern?: RegExp;
  patternMsg?: string;
}

const FIELDS: Field[] = [
  {
    key: 'nom',
    label: 'Nom',
    placeholder: 'Ex: BENALI',
    type: 'text',
    icon: <User size={15} />,
    required: true,
  },
  {
    key: 'prenom',
    label: 'Prénom',
    placeholder: 'Ex: Mohamed',
    type: 'text',
    icon: <User size={15} />,
    required: true,
  },
  {
    key: 'email',
    label: 'Adresse e-mail',
    placeholder: 'employe@entreprise.com',
    type: 'email',
    icon: <Mail size={15} />,
    required: true,
    pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    patternMsg: 'Adresse email invalide',
  },
  {
    key: 'password',
    label: 'Mot de passe temporaire',
    placeholder: 'Minimum 8 caractères',
    type: 'text',
    icon: <Lock size={15} />,
    required: true,
  },
  {
    key: 'matricule',
    label: 'Matricule',
    placeholder: 'Ex: EMP-123',
    type: 'text',
    icon: <Hash size={15} />,
    required: true,
  },
  {
    key: 'departement',
    label: 'Département',
    placeholder: 'Ex: IT, RH, Finance',
    type: 'text',
    icon: <Building size={15} />,
    required: true,
  },
  {
    key: 'telephone',
    label: 'Téléphone',
    placeholder: '+213 6XX XXX XXX',
    type: 'tel',
    icon: <Phone size={15} />,
    required: false,
    pattern: /^[+\d\s\-().]{7,20}$/,
    patternMsg: 'Numéro de téléphone invalide',
  },
  {
    key: 'adresse',
    label: 'Adresse',
    placeholder: 'Ex: 123 Rue de la République',
    type: 'text',
    icon: <MapPin size={15} />,
    required: false,
  },
];

// ─── Types ────────────────────────────────────────────────
type FormData = {
  nom:         string;
  prenom:      string;
  email:       string;
  password:    string;
  telephone:   string;
  adresse:     string;
  matricule:   string;
  departement: string;
};

type FormErrors = Partial<Record<keyof FormData, string>>;

// ─── Validation ───────────────────────────────────────────
const validate = (data: FormData): FormErrors => {
  const errors: FormErrors = {};
  for (const field of FIELDS) {
    const value = data[field.key].trim();
    if (field.required && !value) {
      errors[field.key] = `${field.label} est requis`;
    } else if (value && field.pattern && !field.pattern.test(value)) {
      errors[field.key] = field.patternMsg!;
    }
    if (field.key === 'password' && value && value.length < 8) {
      errors[field.key] = 'Le mot de passe doit contenir au moins 8 caractères';
    }
  }
  return errors;
};

// ─── Page ─────────────────────────────────────────────────
const AdminCreateEmployerPage: React.FC = () => {
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] = useState<RoleName>('employee');
  const [form, setForm] = useState<FormData>({
    nom: '', prenom: '',
    email: '', password: '', telephone: '',
    adresse: '', matricule: '', departement: '',
  });
  const [errors, setErrors]     = useState<FormErrors>({});
  const [touched, setTouched]   = useState<Partial<Record<keyof FormData, boolean>>>({});
  const [loading, setLoading]   = useState(false);
  const [success, setSuccess]   = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const handleChange = (key: keyof FormData, value: string) => {
    setForm(prev => ({ ...prev, [key]: value }));
    if (touched[key]) {
      const newErrors = validate({ ...form, [key]: value });
      setErrors(prev => ({ ...prev, [key]: newErrors[key] }));
    }
    setServerError(null);
  };

  const handleBlur = (key: keyof FormData) => {
    setTouched(prev => ({ ...prev, [key]: true }));
    const newErrors = validate(form);
    setErrors(prev => ({ ...prev, [key]: newErrors[key] }));
  };

  const handleSubmit = async () => {
    const allTouched = Object.fromEntries(
      FIELDS.map(f => [f.key, true])
    ) as typeof touched;
    setTouched(allTouched);

    const validationErrors = validate(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setLoading(true);
    setServerError(null);
    try {
      await createEmployee({
          nom:         form.nom.trim(),
          prenom:      form.prenom.trim(),
          email:       form.email.trim(),
          password:    form.password,
          telephone:   form.telephone.trim(),
          adresse:     form.adresse.trim(),
          matricule:   form.matricule.trim(),
          departement: form.departement.trim(),
          role_name:   selectedRole,
        });
      setSuccess(true);
    } catch (err: any) {
      setServerError(err.message || 'Une erreur est survenue lors de la création');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setForm({ nom: '', prenom: '', email: '', password: '', telephone: '', adresse: '', matricule: '', departement: '' });
    setErrors({});
    setTouched({});
    setSuccess(false);
    setServerError(null);
    setSelectedRole('employee');
  };

  // ── Success screen ─────────────────────────────────────
  if (success) {
    const roleLabel = ROLE_OPTIONS.find(r => r.value === selectedRole)?.label;
    return (
      <div className="space-y-6">
        <PageHeader
          title="Créer un employé"
          subtitle="Ajouter un nouveau membre d'équipe"
          breadcrumb={['Administration', 'Employés', 'Nouveau']}
        />
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            icon={<Briefcase size={15} />}
            onClick={() => navigate('/admin/users')}
          >
            Gérer les utilisateurs
          </Button>
          <Button
            icon={<Plus size={15} />}
            onClick={() => navigate('/admin/equipments/new')}
          >
            Ajouter un équipement
          </Button>
        </div>

        <div className="max-w-lg mx-auto">
          <div className="bg-white rounded-2xl border border-emerald-100 p-10 text-center shadow-sm">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 flex items-center justify-center mx-auto mb-4">
              <CheckCircle size={28} className="text-emerald-500" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 mb-1">
              Compte créé avec succès
            </h2>
            <p className="text-sm text-slate-500 mb-1">
              <span className="font-semibold text-slate-700">{form.prenom} {form.nom}</span> ({form.email}){' '}
              a été ajouté en tant que{' '}
              <span className="font-semibold text-slate-700">{roleLabel}</span>.
            </p>
            <p className="text-xs text-slate-400 mb-8">
              Il peut maintenant se connecter avec l'email et le mot de passe définis.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={handleReset}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-medium
                  text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors"
              >
                <RefreshCw size={14} /> Créer un autre
              </button>
              <button
                onClick={() => navigate('/admin/users')}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-medium
                  text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors"
              >
                Retour aux utilisateurs
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Form ───────────────────────────────────────────────
  return (
    <div className="space-y-6">
      <PageHeader
        title="Créer un employé"
        subtitle="Ajouter un nouveau membre d'équipe"
        breadcrumb={['Administration', 'Employés', 'Nouveau']}
        actions={
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-sm text-slate-500
              hover:text-slate-700 transition-colors"
          >
            <ArrowLeft size={15} /> Retour
          </button>
        }
      />

      <div className="max-w-xl mx-auto space-y-4">

        {/* ── Role Selector ──────────────────────────────── */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="flex items-center gap-3 px-6 py-4 border-b border-slate-100 bg-slate-50/40">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 flex items-center justify-center">
              <Shield size={16} className="text-indigo-600" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Rôle du compte</h3>
              <p className="text-xs text-slate-400">Choisissez le rôle à attribuer</p>
            </div>
          </div>
          <div className="p-4 grid grid-cols-3 gap-3">
            {ROLE_OPTIONS.map(role => (
              <button
                key={role.value}
                type="button"
                onClick={() => setSelectedRole(role.value)}
                className={`p-3.5 rounded-xl border-2 text-left transition-all
                  ${selectedRole === role.value
                    ? role.active + ' shadow-sm'
                    : 'border-slate-200 hover:border-slate-300 bg-white'}`}
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${role.dot}`} />
                  <span className="text-xs font-semibold text-slate-800">{role.label}</span>
                </div>
                <p className="text-[10px] text-slate-400 leading-tight">{role.description}</p>
              </button>
            ))}
          </div>
        </div>

        {/* ── Form fields ────────────────────────────────── */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="flex items-center gap-3 px-6 py-5 border-b border-slate-100 bg-slate-50/40">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center">
              <Briefcase size={18} className="text-indigo-600" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Informations du compte
              </h3>
              <p className="text-xs text-slate-400">
                Renseignez les détails du nouveau membre
              </p>
            </div>
          </div>

          <div className="p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {FIELDS.map(field => (
                <div
                  key={field.key}
                  className={field.key === 'adresse' ? 'md:col-span-2' : ''}
                >
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    {field.label}
                    {field.required && <span className="text-rose-400 ml-0.5">*</span>}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                      {field.icon}
                    </span>
                    <input
                      type={field.type}
                      value={form[field.key]}
                      onChange={e => handleChange(field.key, e.target.value)}
                      onBlur={() => handleBlur(field.key)}
                      placeholder={field.placeholder}
                      className={`w-full pl-9 pr-3 py-2.5 text-sm border rounded-xl
                        focus:outline-none transition-colors
                        ${errors[field.key] && touched[field.key]
                          ? 'border-rose-300 bg-rose-50 focus:border-rose-400'
                          : 'border-slate-200 bg-slate-50 focus:border-indigo-400 focus:bg-white'
                        }`}
                    />
                  </div>
                  {errors[field.key] && touched[field.key] && (
                    <p className="mt-1 text-xs text-rose-500 flex items-center gap-1">
                      <AlertCircle size={10} /> {errors[field.key]}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {/* Server error */}
            {serverError && (
              <div className="flex items-start gap-2.5 p-3.5 bg-rose-50 border
                border-rose-200 rounded-xl">
                <AlertCircle size={15} className="text-rose-500 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-rose-600 font-medium whitespace-pre-line">
                  {serverError}
                </p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between px-6 py-4
            border-t border-slate-100 bg-slate-50/30">
            <button
              onClick={handleReset}
              disabled={loading}
              className="text-xs text-slate-400 hover:text-slate-600
                transition-colors disabled:opacity-50"
            >
              Réinitialiser
            </button>
            <button
              onClick={handleSubmit}
              disabled={loading}
              className="flex items-center gap-2 px-6 py-2.5 text-sm font-semibold
                text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors
                disabled:opacity-60 shadow-sm shadow-indigo-200"
            >
              {loading
                ? <><RefreshCw size={14} className="animate-spin" /> Création...</>
                : <><Send size={14} /> Créer le compte</>
              }
            </button>
          </div>
        </div>

        <p className="text-center text-xs text-slate-400">
          Le compte sera actif immédiatement. Le membre devra utiliser le mot de passe temporaire fourni.
        </p>
      </div>
    </div>
  );
};

export default AdminCreateEmployerPage;