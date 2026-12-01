// src/pages/auth/ForgotPasswordPage.tsx
import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Computer, Mail, Lock, ArrowRight,
  MailCheck, RefreshCw, CheckCircle
} from 'lucide-react';
import { Input, Button } from '@/components/ui';
import {
  passwordResetRequest,
  passwordResetVerifyOtp,
  passwordResetConfirm,
} from '@/lib/auth';

// ─── Step Labels ─────────────────────────────────────────
const STEPS = [
  { n: 1, label: 'Enter your email' },
  { n: 2, label: 'Verify OTP code'  },
  { n: 3, label: 'New password'     },
];

const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();

  // UI state
  const [step, setStep]         = useState<1 | 2 | 3 | 4>(1); // 4 = success
  const [loading, setLoading]   = useState(false);
  const [apiError, setApiError] = useState('');
  const [savedEmail, setSavedEmail] = useState('');

  // Step 1
  const [email, setEmail] = useState('');

  // Step 2 — OTP
  const [otp, setOtp]       = useState(['', '', '', '', '', '']);
  const [resent, setResent] = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  // Step 3 — New password
  const [newPassword, setNewPassword]         = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword]       = useState(false);

  // ─── Step 1 — Request OTP ──────────────────────────────
  const handleRequestOtp = async () => {
    if (!email) return;
    setLoading(true);
    setApiError('');
    try {
      await passwordResetRequest(email);
      setSavedEmail(email);
      setStep(2);
    } catch (err: any) {
      setApiError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // ─── Step 2 — Verify OTP ───────────────────────────────
  const handleVerifyOtp = async () => {
    const code = otp.join('');
    if (code.length < 6) return;
    setLoading(true);
    setApiError('');
    try {
      await passwordResetVerifyOtp(savedEmail, code);
      setStep(3);
    } catch (err: any) {
      setApiError(err.message);
      setOtp(['', '', '', '', '', '']);
      inputs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  // ─── Step 3 — Confirm new password ─────────────────────
  const handleConfirm = async () => {
    if (!newPassword || !confirmPassword) return;
    if (newPassword !== confirmPassword) {
      setApiError('Passwords do not match');
      return;
    }
    if (newPassword.length < 8) {
      setApiError('Password must be at least 8 characters');
      return;
    }
    setLoading(true);
    setApiError('');
    try {
      await passwordResetConfirm(savedEmail, newPassword, confirmPassword);
      setStep(4); // success screen
    } catch (err: any) {
      setApiError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // ─── OTP input handlers ─────────────────────────────────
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

  const handleResend = async () => {
    setApiError('');
    try {
      await passwordResetRequest(savedEmail);
      setResent(true);
      setOtp(['', '', '', '', '', '']);
      setTimeout(() => setResent(false), 30000);
    } catch (err: any) {
      setApiError(err.message);
    }
  };

  // ─── Render ─────────────────────────────────────────────
  return (
    <div
      className="min-h-screen flex"
      style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #0c1a2e 100%)' }}
    >
      {/* ══ Left Panel ══════════════════════════════════ */}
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
          Reset your<br />
          <span className="gradient-text">password</span><br />
          securely.
        </h1>
        <p className="text-slate-400 text-sm max-w-sm leading-relaxed">
          Enter your email address and we'll send you a verification
          code to reset your password safely.
        </p>

        {/* Steps indicator — hide on success */}
        {step !== 4 && (
          <div className="mt-12 space-y-4">
            {STEPS.map(s => (
              <div key={s.n} className="flex items-center gap-3">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all
                  ${step > s.n
                    ? 'bg-emerald-500 text-white'
                    : step === s.n
                      ? 'bg-indigo-500 text-white'
                      : 'bg-white/10 text-slate-400'}`}>
                  {step > s.n ? '✓' : s.n}
                </div>
                <p className={`text-sm transition-all
                  ${step >= s.n ? 'text-white' : 'text-slate-500'}`}>
                  {s.label}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ══ Right Panel ═════════════════════════════════ */}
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

            {/* Progress bar — hide on success */}
            {step !== 4 && (
              <div className="flex gap-1 mb-6">
                {[1, 2, 3].map(n => (
                  <div key={n} className={`h-1 flex-1 rounded-full transition-all duration-300
                    ${step > n
                      ? 'bg-emerald-500'
                      : step === n
                        ? 'bg-indigo-500'
                        : 'bg-slate-200'}`} />
                ))}
              </div>
            )}

            {/* Error banner */}
            {apiError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-600">
                {apiError}
              </div>
            )}

            {/* ════════════════════════════════════════
                STEP 1 — Enter Email
            ════════════════════════════════════════ */}
            {step === 1 && (
              <>
                <h2 className="text-2xl font-bold text-slate-900 mb-1">
                  Forgot Password?
                </h2>
                <p className="text-slate-500 text-sm mb-6">
                  Enter your email and we'll send you a reset code
                </p>

                <div className="space-y-4">
                  <div className="flex flex-col gap-1">
                    <label className="text-sm font-medium text-slate-700">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="email"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleRequestOtp()}
                        placeholder="your@email.com"
                        className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-slate-200
                          focus:outline-none focus:ring-2 focus:ring-indigo-500
                          focus:border-indigo-500 transition-all"
                      />
                    </div>
                  </div>

                  <button
                    onClick={handleRequestOtp}
                    disabled={!email || loading}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4
                      bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50
                      text-white text-sm font-medium rounded-lg transition-colors"
                  >
                    {loading ? 'Sending...' : <> Send Reset Code <ArrowRight size={15} /> </>}
                  </button>
                </div>
              </>
            )}

            {/* ════════════════════════════════════════
                STEP 2 — OTP Verification
            ════════════════════════════════════════ */}
            {step === 2 && (
              <>
                <div className="w-14 h-14 rounded-2xl bg-indigo-50 flex items-center justify-center mb-5 mx-auto">
                  <MailCheck size={28} className="text-indigo-500" />
                </div>

                <h2 className="text-2xl font-bold text-slate-900 text-center mb-1">
                  Check your email
                </h2>
                <p className="text-slate-500 text-sm text-center mb-6">
                  We sent a 6-digit code to{' '}
                  <span className="font-semibold text-slate-700">{savedEmail}</span>
                </p>

                {/* OTP inputs */}
                <div className="flex gap-2 justify-center mb-4">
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
                      className={`w-11 h-12 text-center text-xl font-bold border-2 rounded-xl
                        focus:outline-none focus:border-indigo-500 transition-colors
                        ${apiError ? 'border-rose-400 bg-rose-50' : 'border-slate-200'}`}
                    />
                  ))}
                </div>

                {/* Verify button */}
                <button
                  onClick={handleVerifyOtp}
                  disabled={otp.join('').length < 6 || loading}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700
                    disabled:opacity-50 text-white font-medium rounded-lg
                    transition-colors text-sm"
                >
                  {loading ? 'Verifying...' : 'Verify Code'}
                </button>

                {/* Resend */}
                <div className="text-center mt-4">
                  {resent ? (
                    <p className="text-xs text-emerald-600 font-medium">
                      ✓ Code resent successfully
                    </p>
                  ) : (
                    <button
                      onClick={handleResend}
                      className="flex items-center gap-1.5 text-xs text-slate-500
                        hover:text-indigo-600 transition-colors mx-auto"
                    >
                      <RefreshCw size={12} /> Resend code
                    </button>
                  )}
                </div>
              </>
            )}

            {/* ════════════════════════════════════════
                STEP 3 — New Password
            ════════════════════════════════════════ */}
            {step === 3 && (
              <>
                <h2 className="text-2xl font-bold text-slate-900 mb-1">
                  New Password
                </h2>
                <p className="text-slate-500 text-sm mb-6">
                  Choose a strong password for your account
                </p>

                <div className="space-y-4">
                  {/* New password */}
                  <div className="flex flex-col gap-1">
                    <label className="text-sm font-medium text-slate-700">
                      New Password
                    </label>
                    <div className="relative">
                      <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={e => setNewPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-slate-200
                          focus:outline-none focus:ring-2 focus:ring-indigo-500
                          focus:border-indigo-500 transition-all"
                      />
                    </div>
                    {/* Password strength bar */}
                    {newPassword && (
                      <div className="flex gap-1 mt-1">
                        {[1, 2, 3, 4].map(n => (
                          <div key={n} className={`h-1 flex-1 rounded-full transition-all
                            ${newPassword.length >= n * 3
                              ? newPassword.length >= 10 ? 'bg-emerald-500'
                                : newPassword.length >= 7  ? 'bg-amber-500'
                                : 'bg-rose-500'
                              : 'bg-slate-200'}`} />
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Confirm password */}
                  <div className="flex flex-col gap-1">
                    <label className="text-sm font-medium text-slate-700">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={e => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-slate-200
                          focus:outline-none focus:ring-2 focus:ring-indigo-500
                          focus:border-indigo-500 transition-all"
                      />
                    </div>
                    {/* Match indicator */}
                    {confirmPassword && (
                      <p className={`text-xs mt-0.5 ${
                        newPassword === confirmPassword
                          ? 'text-emerald-600'
                          : 'text-rose-500'}`}>
                        {newPassword === confirmPassword
                          ? '✓ Passwords match'
                          : '✗ Passwords do not match'}
                      </p>
                    )}
                  </div>

                  {/* Show/hide toggle */}
                  <label className="flex items-center gap-2 text-xs text-slate-500 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showPassword}
                      onChange={e => setShowPassword(e.target.checked)}
                      className="rounded"
                    />
                    Show passwords
                  </label>

                  <button
                    onClick={handleConfirm}
                    disabled={
                      !newPassword ||
                      !confirmPassword ||
                      newPassword !== confirmPassword ||
                      newPassword.length < 8 ||
                      loading
                    }
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4
                      bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50
                      text-white text-sm font-medium rounded-lg transition-colors"
                  >
                    {loading ? 'Saving...' : <> Reset Password <ArrowRight size={15} /> </>}
                  </button>
                </div>
              </>
            )}

            {/* ════════════════════════════════════════
                STEP 4 — Success Screen
            ════════════════════════════════════════ */}
            {step === 4 && (
              <div className="text-center py-4">
                <div className="w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-5">
                  <CheckCircle size={32} className="text-emerald-500" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900 mb-2">
                  Password Reset!
                </h2>
                <p className="text-slate-500 text-sm mb-8">
                  Your password has been reset successfully.
                  You can now sign in with your new password.
                </p>
                <button
                  onClick={() => navigate('/login')}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4
                    bg-indigo-600 hover:bg-indigo-700 text-white text-sm
                    font-medium rounded-lg transition-colors"
                >
                  Go to Login <ArrowRight size={15} />
                </button>
              </div>
            )}

            {/* Back to login link */}
            {step !== 4 && (
              <p className="text-center text-xs text-slate-400 mt-5">
                Remember your password?{' '}
                <button
                  onClick={() => navigate('/login')}
                  className="text-indigo-600 font-medium hover:underline"
                >
                  Sign in
                </button>
              </p>
            )}

          </div>
        </div>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;