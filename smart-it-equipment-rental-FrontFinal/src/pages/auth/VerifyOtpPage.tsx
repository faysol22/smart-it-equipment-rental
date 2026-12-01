import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Computer, ShieldCheck, Mail, RefreshCw, CheckCircle, ArrowLeft,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import type { UserRole } from '@/types';

/* ── Route state passed from LoginPage ─────────────────────────────────── */
interface OtpRouteState {
  email: string;
  password: string;
}

/* ── Dashboard routes by role ───────────────────────────────────────────── */
const dashboardRoutes: Record<UserRole, string> = {
  ADMIN: '/admin/dashboard',
  IT_MANAGER: '/it-manager/dashboard',
  TECHNICIAN: '/technician/dashboard',
  EMPLOYEE: '/employee/dashboard',
  CLIENT: '/client/dashboard',
};

/* ── Countdown hook ─────────────────────────────────────────────────────── */
const useCountdown = (seconds: number) => {
  const [remaining, setRemaining] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const start = () => {
    setRemaining(seconds);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setRemaining(prev => {
        if (prev <= 1) { clearInterval(timerRef.current!); return 0; }
        return prev - 1;
      });
    }, 1000);
  };

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  return { remaining, start };
};

/* ── OTP 6-box input ────────────────────────────────────────────────────── */
const OtpInput: React.FC<{ value: string; onChange: (v: string) => void; hasError: boolean }> = ({
  value, onChange, hasError,
}) => {
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = value.padEnd(6, '').split('').slice(0, 6);

  const handleKey = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      const next = [...digits];
      if (next[i]) {
        next[i] = '';
        onChange(next.join('').trim());
      } else if (i > 0) {
        inputs.current[i - 1]?.focus();
      }
    }
  };

  const handleChange = (i: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const char = e.target.value.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[i] = char;
    onChange(next.join('').trim());
    if (char && i < 5) inputs.current[i + 1]?.focus();
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    onChange(pasted);
    const focusIdx = Math.min(pasted.length, 5);
    inputs.current[focusIdx]?.focus();
  };

  // Auto-focus first box on mount
  useEffect(() => { inputs.current[0]?.focus(); }, []);

  return (
    <div className="flex gap-2 justify-center" onPaste={handlePaste}>
      {Array.from({ length: 6 }).map((_, i) => (
        <input
          key={i}
          id={`otp-digit-${i}`}
          ref={el => { inputs.current[i] = el; }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={digits[i] || ''}
          onChange={e => handleChange(i, e)}
          onKeyDown={e => handleKey(i, e)}
          onClick={() => inputs.current[i]?.select()}
          className={`
            w-12 h-14 text-center text-xl font-bold rounded-xl border-2 transition-all outline-none
            ${hasError
              ? 'border-rose-400 bg-rose-50 text-rose-700'
              : digits[i]
                ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 bg-white text-slate-800 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100'
            }
          `}
        />
      ))}
    </div>
  );
};

/* ── Main Page ──────────────────────────────────────────────────────────── */
const VerifyOtpPage: React.FC = () => {
  const navigate   = useNavigate();
  const location   = useLocation();
  const state      = location.state as OtpRouteState | null;

  const { login, send2FAOtp } = useAuthStore();

  const [otpValue,    setOtpValue]    = useState('');
  const [otpSent,     setOtpSent]     = useState(false);
  const [loading,     setLoading]     = useState(false);
  const [errorMsg,    setErrorMsg]    = useState('');
  const [successMsg,  setSuccessMsg]  = useState('');

  const { remaining: resendCountdown, start: startCountdown } = useCountdown(60);

  // Redirect to login if no state (user landed here directly)
  useEffect(() => {
    if (!state?.email || !state?.password) {
      navigate('/login', { replace: true });
    }
  }, [state, navigate]);

  const email = state?.email ?? '';

  /* ── Send OTP email ─────────────────────────────────────────────────── */
  const handleSendOtp = async () => {
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await send2FAOtp(email);
      setOtpSent(true);
      startCountdown();
      setSuccessMsg(`Code envoyé à ${email}. Valable 10 minutes.`);
    } catch {
      setErrorMsg("Impossible d'envoyer le code. Veuillez réessayer.");
    } finally {
      setLoading(false);
    }
  };

  /* ── Verify OTP ─────────────────────────────────────────────────────── */
  const handleVerifyOtp = async () => {
    if (otpValue.length < 6) {
      setErrorMsg('Entrez le code à 6 chiffres.');
      return;
    }
    if (!state) return;

    setLoading(true);
    setErrorMsg('');
    try {
      const result = await login(state.email, state.password, otpValue);
      if (result === 'success') {
        const { user } = useAuthStore.getState();
        const role = user?.role as UserRole | undefined;
        navigate(role && dashboardRoutes[role] ? dashboardRoutes[role] : '/');
      }
    } catch (error: any) {
      const raw = error?.response?.data;
      const msg =
        (Array.isArray(raw) ? raw[0]?.detail : raw?.detail) ||
        'Code invalide ou expiré.';
      setErrorMsg(msg);
      setOtpValue('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex"
      style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #0c1a2e 100%)' }}
    >
      {/* ── Left panel ─────────────────────────────────────────────────── */}
      <div className="hidden lg:flex flex-1 flex-col justify-center px-16 py-12">
        <div className="flex items-center gap-3 mb-12">
          <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center">
            <Computer size={20} className="text-white" />
          </div>
          <div>
            <p className="text-white text-lg font-bold leading-tight">IT Park</p>
            <p className="text-slate-400 text-xs">Equipment Manager</p>
          </div>
        </div>

        <h1 className="text-4xl font-black text-white leading-tight mb-4">
          Vérification<br />
          <span className="gradient-text">en deux étapes</span><br />
          sécurisée.
        </h1>

        <p className="text-slate-400 text-sm max-w-sm leading-relaxed">
          Un code à usage unique a été envoyé à votre adresse email pour confirmer votre identité.
          Ce code est valable <strong className="text-white">10 minutes</strong>.
        </p>

        {/* Security steps */}
        <div className="mt-10 space-y-4">
          {[
            { step: '01', text: 'Entrez vos identifiants', done: true },
            { step: '02', text: 'Recevez le code par email', done: otpSent },
            { step: '03', text: 'Validez votre identité',  done: false },
          ].map(s => (
            <div key={s.step} className={`flex items-center gap-3 ${s.done ? 'opacity-100' : 'opacity-40'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold
                ${s.done ? 'bg-indigo-500 text-white' : 'border border-slate-600 text-slate-500'}`}>
                {s.done ? '✓' : s.step}
              </div>
              <span className={`text-sm ${s.done ? 'text-white' : 'text-slate-500'}`}>{s.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Right panel ────────────────────────────────────────────────── */}
      <div className="flex-1 lg:max-w-md flex items-center justify-center px-8 py-12">
        <div className="w-full max-w-sm">
          <div className="bg-white rounded-2xl shadow-2xl p-8">

            {/* Mobile logo */}
            <div className="lg:hidden flex items-center gap-2 mb-6">
              <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center">
                <Computer size={15} className="text-white" />
              </div>
              <p className="text-slate-800 font-bold">IT Park</p>
            </div>

            {/* Header */}
            <div className="flex flex-col items-center mb-6">
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3"
                style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}
              >
                <ShieldCheck size={28} className="text-white" />
              </div>
              <h2 className="text-xl font-bold text-slate-900">Vérification en 2 étapes</h2>
              <p className="text-slate-500 text-xs text-center mt-1">
                Votre compte est protégé par l'authentification à deux facteurs
              </p>
              {email && (
                <p className="text-indigo-600 text-xs font-semibold mt-2 bg-indigo-50 px-3 py-1 rounded-full">
                  {email}
                </p>
              )}
            </div>

            {/* ── Before first send: prompt to send code ─────────────── */}
            {!otpSent ? (
              <div className="mb-4">
                <div className="bg-slate-50 rounded-xl p-4 mb-5 text-center">
                  <Mail size={20} className="text-indigo-500 mx-auto mb-2" />
                  <p className="text-sm text-slate-600">
                    Un code de vérification est requis.<br />
                    Cliquez sur <strong>« Envoyer le code »</strong> pour recevoir votre code par email.
                  </p>
                </div>

                <button
                  id="send-otp-btn"
                  onClick={handleSendOtp}
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-all disabled:opacity-60"
                >
                  {loading ? (
                    <span className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                  ) : (
                    <Mail size={15} />
                  )}
                  Envoyer le code
                </button>

                {errorMsg && (
                  <div className="mt-3 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 text-xs text-rose-600 text-center">
                    {errorMsg}
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* Success: code sent */}
                {successMsg && (
                  <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 text-xs text-emerald-700 mb-4">
                    <CheckCircle size={14} className="shrink-0" />
                    {successMsg}
                  </div>
                )}

                {/* OTP boxes */}
                <div className="mb-5">
                  <label className="block text-sm font-medium text-slate-700 text-center mb-3">
                    Entrez le code à 6 chiffres
                  </label>
                  <OtpInput
                    value={otpValue}
                    onChange={v => { setOtpValue(v); setErrorMsg(''); }}
                    hasError={!!errorMsg}
                  />
                </div>

                {/* Error */}
                {errorMsg && (
                  <div className="bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 text-xs text-rose-600 mb-4 text-center">
                    {errorMsg}
                  </div>
                )}

                {/* Verify */}
                <button
                  id="verify-otp-btn"
                  onClick={handleVerifyOtp}
                  disabled={loading || otpValue.length < 6}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-all disabled:opacity-50 mb-3"
                >
                  {loading ? (
                    <span className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                  ) : (
                    <ShieldCheck size={15} />
                  )}
                  Vérifier le code
                </button>

                {/* Resend */}
                <button
                  id="resend-otp-btn"
                  onClick={handleSendOtp}
                  disabled={loading || resendCountdown > 0}
                  className="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-xl border border-slate-200 text-slate-600 text-xs font-medium hover:bg-slate-50 transition-all disabled:opacity-50"
                >
                  <RefreshCw size={13} />
                  {resendCountdown > 0
                    ? `Renvoyer dans ${resendCountdown}s`
                    : 'Renvoyer le code'}
                </button>
              </>
            )}

            {/* Back to login */}
            <button
              onClick={() => navigate('/login')}
              className="mt-5 w-full flex items-center justify-center gap-1.5 text-xs text-slate-400 hover:text-slate-600 transition-colors"
            >
              <ArrowLeft size={13} />
              Retour à la connexion
            </button>

          </div>
        </div>
      </div>
    </div>
  );
};

export default VerifyOtpPage;