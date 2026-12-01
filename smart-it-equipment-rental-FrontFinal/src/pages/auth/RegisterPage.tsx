import React, { useState, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import {
  Computer, Mail, Lock, Phone, MapPin, User,
  ArrowRight, Building2, MailCheck, RefreshCw,
  Laptop, Cpu, Wifi, Smartphone, HardDrive, Server, Eye, AlertCircle, CheckCircle
} from 'lucide-react';
import { Button, Input } from '@/components/ui';
import { preRegister, verifyOtp, resendOtp, completeProfile } from '@/lib/auth';

// ─── Validation Schema ───────────────────────────────────
const schema = z.object({
  email:           z.string().email('Invalid email address'),
  nom:             z.string().min(2, 'Last name is required'),
  prenom:          z.string().min(2, 'First name is required'),

  password:        z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
  telephone:       z.string().min(8, 'Phone number is required'),
  adresse:         z.string().min(5, 'Address is required'),
  type_client:     z.enum(['particulier', 'professionnel', 'entreprise']),
  siret:           z.string().optional(),
}).refine(d => d.password === d.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

type FormData = z.infer<typeof schema>;

// ─── Client Types ────────────────────────────────────────
const CLIENT_TYPES = [
  { value: 'particulier',   label: 'Individual',   icon: '👤' },
  { value: 'professionnel', label: 'Professional', icon: '💼' },
  { value: 'entreprise',    label: 'Company',      icon: '🏢' },
];

// ─── Step Labels ─────────────────────────────────────────
const STEPS = [
  { n: 1, label: 'Account Information' },
  { n: 2, label: 'Email Verification' },
  { n: 3, label: 'Client Type & Documents' },
];

const RegisterPage: React.FC = () => {
  const navigate = useNavigate();

  // UI state
  const [step, setStep]             = useState<1 | 2 | 3 | 4>(1);
  const [loading, setLoading]       = useState(false);
  const [apiError, setApiError]     = useState('');
  const [selectedType, setSelectedType] = useState('particulier');
  const [savedEmail, setSavedEmail] = useState(''); // saved after Step 1

  // OTP state
  const [otp, setOtp]       = useState(['', '', '', '', '', '']);
  const [resent, setResent] = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    trigger,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { type_client: 'particulier' },
  });

  const watchType = watch('type_client');

  // ─────────────────────────────────────────────
  // Step 1 — Validate fields then call pre-register
  // ─────────────────────────────────────────────
  const handleStep1Next = async () => {
    // Validate only Step 1 fields
    const valid = await trigger(['email', 'nom', 'prenom', 'password', 'confirmPassword', 'telephone', 'adresse']);

    if (!valid) return;

    setLoading(true);
    setApiError('');
    try {
      const values = getValues();
      await preRegister({
        email:     values.email,
        password:  values.password,
        nom:       values.nom,
        prenom:    values.prenom,

        telephone: values.telephone,
        adresse:   values.adresse,
      });
      setSavedEmail(values.email);
      setStep(2);
    } catch (err: any) {
      setApiError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // ─────────────────────────────────────────────
  // Step 2 — Verify OTP
  // ─────────────────────────────────────────────
  const handleVerify = async () => {
    const code = otp.join('');
    if (code.length < 6) return;
    setLoading(true);
    setApiError('');
    try {
      await verifyOtp(savedEmail, code);
      setStep(3); // OTP verified → go to client type
    } catch (err: any) {
      setApiError(err.message);
      setOtp(['', '', '', '', '', '']);
      inputs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setApiError('');
    try {
      await resendOtp(savedEmail);
      setResent(true);
      setTimeout(() => setResent(false), 30000);
    } catch (err: any) {
      setApiError(err.message);
    }
  };

  const handleOtpChange = (value: string, index: number) => {
    if (!/^\d?$/.test(value)) return;
    const updated = [...otp];
    updated[index] = value;
    setOtp(updated);
    if (value && index < 5) inputs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  // ─────────────────────────────────────────────
  // Step 3 — Complete profile + documents
  // ─────────────────────────────────────────────
  const onSubmitStep3 = async (data: FormData) => {
    setLoading(true);
    setApiError('');
    try {
      const formData = new FormData();
      formData.append('email',       savedEmail);
      formData.append('type_client', data.type_client);
      if (data.siret) formData.append('siret', data.siret);

      const idFile =
        (document.getElementById('piece_identite') as HTMLInputElement)?.files?.[0];
      if (idFile) formData.append('piece_identite', idFile);

      if (data.type_client === 'entreprise') {
        const kbisFile =
          (document.getElementById('kbis') as HTMLInputElement)?.files?.[0];
        if (kbisFile) formData.append('kbis', kbisFile);
      }

      await completeProfile(formData);
      setStep(4); // Show confirmation screen instead of redirecting
    } catch (err: any) {
      setApiError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // ─────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────
  return (
    <div className="min-h-screen flex relative overflow-hidden mesh-bg perspective-1000">
      
      {/* ── 3D Floating Elements ────────────────────────────────────────────── */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {/* Blobs */}
        <div className="absolute top-[-10%] left-[-5%] w-[40%] h-[40%] bg-indigo-600/20 blur-[120px] rounded-full animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-5%] w-[40%] h-[40%] bg-blue-600/20 blur-[120px] rounded-full animate-pulse" style={{ animationDelay: '2s' }} />
        
        {/* Flying IT Icons */}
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

        {/* Decorative 3D Elements */}
        <div className="absolute top-[70%] left-[45%] w-32 h-32 bg-gradient-to-br from-blue-500/10 to-transparent rounded-full blur-2xl animate-pulse" />
      </div>

      {/* ══ Left Panel ══════════════════════════════ */}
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
          Rejoignez le parc<br />
          <span className="gradient-text brightness-125">informatique</span><br />
          du futur.
        </h1>
        <p className="text-slate-400 text-base max-w-sm leading-relaxed mb-12 animate-fade-in" style={{ animationDelay: '0.2s' }}>
          Créez votre compte client en quelques étapes et accédez au meilleur matériel IT du marché.
        </p>

        {/* Steps indicator */}
        <div className="space-y-5">
          {STEPS.map((s, i) => (
            <div 
              key={s.n} 
              className="flex items-center gap-4 group cursor-default"
              style={{ transitionDelay: `${i * 100}ms` }}
            >
              <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-sm font-bold transition-all duration-500 glass-3d tilt-3d
                ${step >= s.n ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20 border-indigo-400/30' : 'text-slate-400'}`}>
                {step > s.n ? '✓' : s.n}
              </div>
              <p className={`text-base font-bold transition-all duration-500 ${step >= s.n ? 'text-white' : 'text-slate-500'}`}>
                {s.label}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* ══ Right Panel ═════════════════════════════ */}
      <div className="flex-1 lg:max-w-[600px] flex items-center justify-center px-8 py-12 z-10">
        <div className="w-full max-w-md animate-fade-in" style={{ animationDelay: '0.5s' }}>
          <div className="bg-white rounded-[2.5rem] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.3)] p-10 border border-slate-100 relative overflow-hidden group">
            
            {/* Soft Glow */}
            <div className="absolute -top-24 -right-24 w-48 h-48 bg-indigo-50 rounded-full blur-3xl opacity-50" />

            <div className="relative">
              {/* Mobile logo */}
              <div className="lg:hidden flex items-center gap-3 mb-8">
                <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
                  <Computer size={20} className="text-white" />
                </div>
                <p className="text-slate-900 font-black text-lg">IT Park</p>
              </div>

              {/* Progress bar */}
              <div className="flex gap-2 mb-8">
                {[1, 2, 3].map(n => (
                  <div key={n} className={`h-1.5 flex-1 rounded-full transition-all duration-700
                    ${step >= n ? 'bg-indigo-600 shadow-[0_0_10px_rgba(79,70,229,0.4)]' : 'bg-slate-100'}`} />
                ))}
              </div>

              {/* Error banner */}
              {apiError && (
                <div className="mb-6 p-4 bg-rose-50 border border-rose-100 rounded-2xl text-xs text-rose-600 font-bold flex items-center gap-2 animate-shake">
                  <AlertCircle size={14} /> {apiError}
                </div>
              )}

              {/* STEP 1 */}
              {step === 1 && (
                <>
                  <h2 className="text-3xl font-black text-slate-900 mb-2">Inscription</h2>
                  <p className="text-slate-500 text-sm mb-8 font-medium">Informations de base de votre compte</p>

                  <div className="space-y-5">
                    <div className="flex gap-4">
                      <Input
                        label="Prénom"
                        type="text"
                        icon={<User size={16} />}
                        placeholder="Jean"
                        className="bg-slate-50/50 border-slate-200 py-3 rounded-2xl"
                        error={errors.prenom?.message}
                        {...register('prenom')}
                      />
                      <Input
                        label="Nom"
                        type="text"
                        icon={<User size={16} />}
                        placeholder="Dupont"
                        className="bg-slate-50/50 border-slate-200 py-3 rounded-2xl"
                        error={errors.nom?.message}
                        {...register('nom')}
                      />
                    </div>

                    <Input
                      label="Email"
                      type="email"
                      icon={<Mail size={16} />}
                      placeholder="votre@email.com"
                      className="bg-slate-50/50 border-slate-200 py-3 rounded-2xl"
                      error={errors.email?.message}
                      {...register('email')}
                    />
                    
                    <div className="grid grid-cols-2 gap-4">
                      <Input
                        label="Téléphone"
                        type="tel"
                        icon={<Phone size={16} />}
                        placeholder="55 123 456"
                        className="bg-slate-50/50 border-slate-200 py-3 rounded-2xl"
                        error={errors.telephone?.message}
                        {...register('telephone')}
                      />
                      <Input
                        label="Adresse"
                        type="text"
                        icon={<MapPin size={16} />}
                        placeholder="Tunis, Lac 2"
                        className="bg-slate-50/50 border-slate-200 py-3 rounded-2xl"
                        error={errors.adresse?.message}
                        {...register('adresse')}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <Input
                        label="Mot de passe"
                        type="password"
                        icon={<Lock size={16} />}
                        placeholder="••••••••"
                        className="bg-slate-50/50 border-slate-200 py-3 rounded-2xl"
                        error={errors.password?.message}
                        {...register('password')}
                      />
                      <Input
                        label="Confirmation"
                        type="password"
                        icon={<Lock size={16} />}
                        placeholder="••••••••"
                        className="bg-slate-50/50 border-slate-200 py-3 rounded-2xl"
                        error={errors.confirmPassword?.message}
                        {...register('confirmPassword')}
                      />
                    </div>

                    <Button
                      type="button"
                      loading={loading}
                      onClick={handleStep1Next}
                      className="w-full justify-center py-6 rounded-2xl text-sm font-black tracking-wide shadow-xl shadow-indigo-500/20 hover:shadow-indigo-500/40 active:scale-[0.98] transition-all"
                      icon={<ArrowRight size={18} />}
                    >
                      Suivant
                    </Button>
                  </div>
                </>
              )}

              {/* STEP 2 */}
              {step === 2 && (
                <>
                  <div className="w-20 h-20 rounded-[2rem] bg-indigo-50 flex items-center justify-center mb-6 mx-auto shadow-inner">
                    <MailCheck size={40} className="text-indigo-600" />
                  </div>

                  <h2 className="text-3xl font-black text-slate-900 text-center mb-2">Vérification</h2>
                  <p className="text-slate-500 text-sm text-center mb-8 font-medium">
                    Nous avons envoyé un code à{' '}
                    <span className="font-bold text-indigo-600">{savedEmail}</span>
                  </p>

                  <div className="flex gap-2.5 justify-center mb-8">
                    {otp.map((digit, i) => (
                      <input
                        key={i}
                        ref={el => { inputs.current[i] = el; }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={e => handleOtpChange(e.target.value, i)}
                        onKeyDown={e => handleOtpKeyDown(e, i)}
                        className={`w-12 h-14 text-center text-2xl font-black border-2 rounded-2xl
                          focus:outline-none focus:border-indigo-600 focus:ring-4 focus:ring-indigo-500/10 transition-all
                          ${apiError ? 'border-rose-200 bg-rose-50 text-rose-600' : 'border-slate-100 bg-slate-50/50 text-slate-900'}`}
                      />
                    ))}
                  </div>

                  <Button
                    onClick={handleVerify}
                    disabled={otp.join('').length < 6 || loading}
                    className="w-full justify-center py-6 rounded-2xl text-sm font-black tracking-wide shadow-xl shadow-indigo-500/20"
                  >
                    {loading ? 'Vérification...' : 'Vérifier l\'email'}
                  </Button>

                  <div className="text-center mt-6">
                    {resent ? (
                      <p className="text-xs text-emerald-600 font-bold flex items-center justify-center gap-1.5">
                        <CheckCircle size={14} /> Code renvoyé avec succès
                      </p>
                    ) : (
                      <button
                        onClick={handleResend}
                        className="flex items-center gap-2 text-xs text-slate-500 font-bold hover:text-indigo-600 transition-colors mx-auto"
                      >
                        <RefreshCw size={14} /> Renvoyer le code
                      </button>
                    )}
                  </div>
                </>
              )}

              {/* STEP 3 */}
              {step === 3 && (
                <>
                  <h2 className="text-3xl font-black text-slate-900 mb-2">Finalisation</h2>
                  <p className="text-slate-500 text-sm mb-8 font-medium">Type de client et documents justificatifs</p>

                  <form onSubmit={handleSubmit(onSubmitStep3)} className="space-y-6">
                    <div>
                      <label className="text-sm font-bold text-slate-700 mb-3 block ml-1">Type de Client</label>
                      <div className="grid grid-cols-3 gap-3">
                        {CLIENT_TYPES.map(t => (
                          <button
                            key={t.value}
                            type="button"
                            onClick={() => {
                              setSelectedType(t.value);
                              setValue('type_client', t.value as FormData['type_client']);
                            }}
                            className={`p-4 rounded-[1.5rem] border-2 text-center transition-all duration-300
                              ${selectedType === t.value
                                ? 'border-indigo-600 bg-indigo-50/50 shadow-lg shadow-indigo-500/10'
                                : 'border-slate-100 bg-slate-50/50 hover:border-slate-200 opacity-70 hover:opacity-100'}`}
                          >
                            <div className="text-2xl mb-1.5">{t.icon}</div>
                            <div className={`text-[10px] font-black uppercase tracking-wider ${selectedType === t.value ? 'text-indigo-600' : 'text-slate-500'}`}>
                              {t.label}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {watchType === 'entreprise' && (
                      <Input
                        label="Numéro SIRET"
                        type="text"
                        icon={<Building2 size={16} />}
                        placeholder="12345678901234"
                        className="bg-slate-50/50 border-slate-200 py-3 rounded-2xl"
                        error={errors.siret?.message}
                        {...register('siret')}
                      />
                    )}

                    <div className="space-y-4">
                      <div>
                        <label className="text-sm font-bold text-slate-700 mb-2 block ml-1">
                          Pièce d'identité <span className="text-slate-400 font-medium">(PDF/JPG)</span>
                        </label>
                        <div className="relative group">
                          <input
                            id="piece_identite"
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            className="w-full text-xs text-slate-500 bg-slate-50/50 rounded-2xl p-3 border-2 border-slate-100 border-dashed hover:border-indigo-400 transition-all cursor-pointer file:hidden"
                          />
                          <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 group-hover:text-indigo-500">
                            <ArrowRight size={16} />
                          </div>
                        </div>
                      </div>

                      {watchType === 'entreprise' && (
                        <div>
                          <label className="text-sm font-bold text-slate-700 mb-2 block ml-1">
                            Extrait KBIS <span className="text-slate-400 font-medium">(PDF uniquement)</span>
                          </label>
                          <div className="relative group">
                            <input
                              id="kbis"
                              type="file"
                              accept=".pdf"
                              className="w-full text-xs text-slate-500 bg-slate-50/50 rounded-2xl p-3 border-2 border-slate-100 border-dashed hover:border-indigo-400 transition-all cursor-pointer file:hidden"
                            />
                            <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 group-hover:text-indigo-500">
                              <ArrowRight size={16} />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <Button
                      type="submit"
                      loading={loading}
                      className="w-full justify-center py-6 rounded-2xl text-sm font-black tracking-wide shadow-xl shadow-indigo-500/20"
                      icon={<ArrowRight size={18} />}
                    >
                      Terminer l'inscription
                    </Button>
                  </form>
                </>
              )}

              {/* STEP 4 */}
              {step === 4 && (
                <div className="flex flex-col items-center text-center space-y-6 py-6">
                  <div className="w-24 h-24 rounded-[2.5rem] bg-emerald-50 flex items-center justify-center shadow-inner animate-fade-in">
                    <CheckCircle size={48} className="text-emerald-500" />
                  </div>

                  <div>
                    <h2 className="text-3xl font-black text-slate-900">Demande envoyée !</h2>
                    <p className="text-slate-500 text-sm mt-2 font-medium">Votre profil est en cours de révision par nos équipes.</p>
                  </div>

                  <div className="w-full p-6 bg-slate-50 border border-slate-100 rounded-[2rem] text-left space-y-4">
                    <div className="flex items-center gap-3 text-indigo-600">
                      <MailCheck size={20} />
                      <p className="text-sm font-black uppercase tracking-wider">Prochaines étapes</p>
                    </div>
                    <ul className="text-xs text-slate-600 space-y-3">
                      <li className="flex items-start gap-3">
                        <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold flex-shrink-0">1</span>
                        <span>Validation de vos documents justificatifs.</span>
                      </li>
                      <li className="flex items-start gap-3">
                        <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold flex-shrink-0">2</span>
                        <span>Notification par email à <span className="font-bold text-slate-900">{savedEmail}</span>.</span>
                      </li>
                      <li className="flex items-start gap-3">
                        <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold flex-shrink-0">3</span>
                        <span>Accès complet à la plateforme après approbation.</span>
                      </li>
                    </ul>
                  </div>

                  <Button
                    onClick={() => navigate('/login')}
                    className="w-full justify-center py-6 rounded-2xl text-sm font-black tracking-wide shadow-xl shadow-indigo-500/20"
                  >
                    Retour à la connexion
                  </Button>
                </div>
              )}

              {/* Bottom link */}
              {step !== 2 && step !== 4 && (
                <div className="mt-10 pt-8 border-t border-slate-100 text-center">
                  <p className="text-xs text-slate-400 font-bold">
                    Déjà inscrit ?{' '}
                    <button
                      onClick={() => navigate('/login')}
                      className="text-indigo-600 hover:text-indigo-700 transition-colors"
                    >
                      Se connecter
                    </button>
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;