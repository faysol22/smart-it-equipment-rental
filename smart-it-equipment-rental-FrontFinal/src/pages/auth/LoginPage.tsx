import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import {
  Computer, Eye, EyeOff, Lock, Mail, ArrowRight,
  Server, AlertCircle, Laptop, Cpu, Wifi, Smartphone, HardDrive
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { Button, Input } from '@/components/ui';
import type { UserRole } from '@/types';

const schema = z.object({
  email: z.string().email('Email invalide'),
  password: z.string().min(4, 'Mot de passe requis'),
});
type FormData = z.infer<typeof schema>;

const dashboardRoutes: Record<UserRole, string> = {
  ADMIN: '/admin/dashboard',
  IT_MANAGER: '/it-manager/dashboard',
  TECHNICIAN: '/technician/dashboard',
  EMPLOYEE: '/employee/dashboard',
  CLIENT: '/client/dashboard',
};

// ── Main Component ────────────────────────────────────────────────────────────
const LoginPage: React.FC = () => {
  const { login } = useAuthStore();
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const result = await login(data.email, data.password);
      if (result === 'success') {
        const { user } = useAuthStore.getState();
        const role = user?.role as UserRole | undefined;
        navigate(role && dashboardRoutes[role] ? dashboardRoutes[role] : '/');
      } else if (result === '2fa_required') {
        navigate('/verify-otp', {
          state: { email: data.email, password: data.password },
          replace: true,
        });
      }
    } catch (error: any) {
      const raw = error?.response?.data;
      const msg = (Array.isArray(raw) ? raw[0]?.detail : raw?.detail) || 'Identifiants incorrects.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex relative overflow-hidden mesh-bg perspective-1000">
      
      {/* ── 3D Floating Elements ────────────────────────────────────────────── */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {/* Blobs */}
        <div className="absolute top-[-10%] left-[-5%] w-[40%] h-[40%] bg-indigo-600/20 blur-[120px] rounded-full animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-5%] w-[40%] h-[40%] bg-blue-600/20 blur-[120px] rounded-full animate-pulse" style={{ animationDelay: '2s' }} />
        
        {/* Flying IT Icons - Denser cluster */}
        <div className="absolute top-[10%] left-[5%] floating-icon" style={{ animationDuration: '7s' }}>
          <div className="p-4 bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 shadow-2xl">
            <Computer size={42} className="text-indigo-400/60" />
          </div>
        </div>

        <div className="absolute top-[45%] left-[2%] floating-icon" style={{ animationDuration: '9s', animationDelay: '0.5s' }}>
          <div className="p-3 bg-white/5 backdrop-blur-md rounded-xl border border-white/10 shadow-xl">
            <Laptop size={32} className="text-blue-400/50" />
          </div>
        </div>
        
        <div className="absolute bottom-[15%] left-[20%] floating-icon" style={{ animationDuration: '8s', animationDelay: '1.2s' }}>
          <div className="p-5 bg-white/5 backdrop-blur-md rounded-3xl border border-white/10 shadow-2xl">
            <Server size={48} className="text-indigo-400/40" />
          </div>
        </div>

        <div className="absolute top-[25%] right-[40%] floating-icon" style={{ animationDuration: '11s', animationDelay: '2.5s' }}>
          <div className="p-3 bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 shadow-2xl">
            <Cpu size={36} className="text-cyan-400/40" />
          </div>
        </div>

        <div className="absolute top-[60%] right-[30%] floating-icon" style={{ animationDuration: '13s', animationDelay: '1.5s' }}>
          <div className="p-2.5 bg-white/5 backdrop-blur-md rounded-xl border border-white/10 shadow-lg">
            <Wifi size={24} className="text-indigo-300/30" />
          </div>
        </div>

        <div className="absolute bottom-[35%] right-[45%] floating-icon" style={{ animationDuration: '10s', animationDelay: '3s' }}>
          <div className="p-3 bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 shadow-xl">
            <Smartphone size={28} className="text-blue-300/40" />
          </div>
        </div>

        <div className="absolute bottom-[5%] right-[10%] floating-icon" style={{ animationDuration: '12s', animationDelay: '0.8s' }}>
          <div className="p-4 bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 shadow-2xl">
            <HardDrive size={34} className="text-cyan-300/40" />
          </div>
        </div>

        {/* Decorative 3D Elements */}
        <div className="absolute top-[70%] left-[45%] w-32 h-32 bg-gradient-to-br from-blue-500/10 to-transparent rounded-full blur-2xl animate-pulse" />
        <div className="absolute top-[60%] right-[15%] w-24 h-24 bg-gradient-to-br from-indigo-500/20 to-transparent rounded-3xl rotate-12 floating-icon shadow-[0_0_40px_rgba(79,70,229,0.1)]" style={{ animationDuration: '7s' }} />
      </div>

      {/* Left Panel */}
      <div className="hidden lg:flex flex-1 flex-col justify-center px-16 py-12 z-10">
        <div className="flex items-center gap-3 mb-12 animate-fade-in">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/20 tilt-3d">
            <Computer size={24} className="text-white" />
          </div>
          <div>
            <p className="text-white text-xl font-black tracking-tight leading-tight">IT Park</p>
            <p className="text-slate-400 text-xs font-medium uppercase tracking-widest">Equipment Manager</p>
          </div>
        </div>

        <h1 className="text-5xl font-black text-white leading-[1.1] mb-6 animate-slide-in">
          Gérez votre parc<br />
          <span className="gradient-text brightness-125">informatique</span><br />
          avec intelligence.
        </h1>

        <p className="text-slate-400 text-base max-w-sm leading-relaxed mb-12 animate-fade-in" style={{ animationDelay: '0.2s' }}>
          Plateforme unifiée pour la gestion et la location d'équipements IT.
          Inventaire, réservations et maintenance : tout en un endroit.
        </p>

        <div className="grid grid-cols-3 gap-6 max-w-lg">
          {[
            { label: 'Équipements', value: '208+', color: 'from-indigo-500 to-blue-500' },
            { label: 'Utilisateurs', value: '142', color: 'from-blue-500 to-cyan-500' },
            { label: 'Locations', value: '53', color: 'from-cyan-500 to-teal-500' },
          ].map((s, i) => (
            <div 
              key={s.label} 
              className="glass-3d rounded-2xl p-5 border border-white/10 tilt-3d animate-fade-in group"
              style={{ animationDelay: `${0.3 + i * 0.1}s` }}
            >
              <div className={`w-8 h-1 bg-gradient-to-r ${s.color} rounded-full mb-3 group-hover:w-full transition-all duration-500`} />
              <p className="text-2xl font-black text-white">{s.value}</p>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mt-1">{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Right Panel */}
      <div className="flex-1 lg:max-w-[540px] flex items-center justify-center px-8 py-12 z-10">
        <div className="w-full max-w-sm animate-fade-in" style={{ animationDelay: '0.5s' }}>
          <div className="bg-white rounded-[2.5rem] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.3)] p-10 border border-slate-100 relative overflow-hidden group">
            
            {/* Soft Glow */}
            <div className="absolute -top-24 -right-24 w-48 h-48 bg-indigo-50 rounded-full blur-3xl opacity-50 group-hover:opacity-100 transition-opacity duration-700" />

            <div className="relative">
              {/* Mobile logo */}
              <div className="lg:hidden flex items-center gap-3 mb-8">
                <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
                  <Computer size={20} className="text-white" />
                </div>
                <p className="text-slate-900 font-black text-lg">IT Park</p>
              </div>

              <h2 className="text-3xl font-black text-slate-900 mb-2">Connexion</h2>
              <p className="text-slate-500 text-sm mb-8 font-medium">Accédez à votre tableau de bord</p>

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                <Input
                  label="Email"
                  type="email"
                  id="login-email"
                  icon={<Mail size={16} />}
                  placeholder="votre@email.com"
                  autoComplete="username"
                  className="bg-slate-50/50 border-slate-200 focus:bg-white transition-all py-3 rounded-2xl"
                  error={errors.email?.message}
                  {...register('email')}
                />

                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-bold text-slate-700 ml-1">Mot de passe</label>
                  <div className="relative">
                    <Lock size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="••••••••"
                      autoComplete="current-password"
                      className="w-full pl-11 pr-12 py-3 text-sm rounded-2xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-medium"
                      {...register('password')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(s => !s)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-600 transition-colors"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {errors.password && <p className="text-[10px] font-bold text-rose-500 mt-1 ml-1">{errors.password.message}</p>}
                </div>

                <div className="flex items-center justify-between px-1">
                  <label className="flex items-center gap-2.5 text-xs text-slate-600 font-bold cursor-pointer group">
                    <input type="checkbox" className="w-4 h-4 rounded-md border-slate-300 text-indigo-600 focus:ring-indigo-500 transition-all" />
                    Se souvenir
                  </label>
                  <button
                    type="button"
                    onClick={() => navigate('/forgot-password')}
                    className="text-xs text-indigo-600 font-bold hover:text-indigo-700 transition-colors"
                  >
                    Oublié ?
                  </button>
                </div>

                {errorMsg && (
                  <div className="bg-rose-50 border border-rose-100 rounded-2xl px-4 py-3 text-xs text-rose-600 font-bold flex items-center gap-2 animate-shake">
                    <AlertCircle size={14} /> {errorMsg}
                  </div>
                )}

                <Button
                  id="login-submit"
                  type="submit"
                  loading={loading}
                  className="w-full justify-center py-6 rounded-2xl text-sm font-black tracking-wide shadow-xl shadow-indigo-500/20 hover:shadow-indigo-500/40 active:scale-[0.98] transition-all"
                  icon={<ArrowRight size={18} />}
                >
                  Se connecter
                </Button>
              </form>

              <div className="mt-8 pt-8 border-t border-slate-100 text-center">
                <p className="text-xs text-slate-400 font-bold">
                  Nouveau client ?{' '}
                  <button
                    onClick={() => navigate('/register')}
                    className="text-indigo-600 hover:text-indigo-700 transition-colors"
                  >
                    Créer un compte
                  </button>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;