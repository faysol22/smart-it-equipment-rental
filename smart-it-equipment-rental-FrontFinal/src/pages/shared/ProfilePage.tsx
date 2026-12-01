// src/pages/shared/ProfilePage.tsx
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mail, Phone, MapPin, Shield, CheckCircle,
  Camera, Lock, LogOut, User, Calendar,
  Save, AlertTriangle, RefreshCw,
  Sparkles, Eye, EyeOff, ShieldCheck
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { PageHeader, SectionCard, Button, Badge } from '@/components/ui';
import { formatDate, getMediaUrl } from '@/lib/utils';
import apiClient from '@/lib/apiClient';

// ─── Role colors & labels ────────────────────────────────
const ROLE_COLORS: Record<string, string> = {
  ADMIN:      'bg-rose-100 text-rose-700 border border-rose-200',
  IT_MANAGER: 'bg-indigo-100 text-indigo-700 border border-indigo-200',
  TECHNICIAN: 'bg-amber-100 text-amber-700 border border-amber-200',
  EMPLOYEE:   'bg-emerald-100 text-emerald-700 border border-emerald-200',
  CLIENT:     'bg-cyan-100 text-cyan-700 border border-cyan-200',
};

const ROLE_LABELS: Record<string, string> = {
  ADMIN:      'Administrator',
  IT_MANAGER: 'IT Manager',
  TECHNICIAN: 'Technician',
  EMPLOYEE:   'Employee',
  CLIENT:     'Client',
};

// ─── Reusable input wrapper ──────────────────────────────
const FieldInput: React.FC<{
  icon: React.ReactNode;
  children: React.ReactNode;
}> = ({ icon, children }) => (
  <div className="relative">
    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
      {icon}
    </span>
    {children}
  </div>
);

const inputClass =
  'w-full pl-9 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-white ' +
  'focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all placeholder:text-slate-300';

// ─── Alert banners ───────────────────────────────────────
const AlertBanner: React.FC<{ type: 'success' | 'error'; msg: string }> = ({ type, msg }) => (
  <div className={`flex items-center gap-2 p-3 rounded-xl text-xs font-medium border
    ${type === 'success'
      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
      : 'bg-rose-50 border-rose-200 text-rose-600'}`}>
    {type === 'success' ? <CheckCircle size={13} /> : <AlertTriangle size={13} />}
    {msg}
  </div>
);

// ─── Card wrapper ────────────────────────────────────────
const Card: React.FC<{
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, action, children, className = '' }) => (
  <div className={`bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden ${className}`}>
    {(title || action) && (
      <div className="flex items-center justify-between px-5 pt-5 pb-0">
        <div>
          {title && <p className="text-sm font-semibold text-slate-800">{title}</p>}
          {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
        {action}
      </div>
    )}
    {children}
  </div>
);

// ════════════════════════════════════════════════════════
const ProfilePage: React.FC = () => {
  const navigate                          = useNavigate();
  const { user, logout, refreshToken, fetchUser }    = useAuthStore();
  const fileRef                           = useRef<HTMLInputElement>(null);

  // ── Profile state ──────────────────────────────────────
  const [profile, setProfile]             = useState<any>(null);
  const [loading, setLoading]             = useState(true);
  const [saving, setSaving]               = useState(false);
  const [successMsg, setSuccessMsg]       = useState('');
  const [errorMsg, setErrorMsg]           = useState('');
  const [telephone, setTelephone]         = useState('');
  const [adresse, setAdresse]             = useState('');
  const [photoFile, setPhotoFile]         = useState<File | null>(null);
  const [photoPreview, setPhotoPreview]   = useState<string | null>(null);

  // ── Password state ─────────────────────────────────────
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [oldPassword, setOldPassword]           = useState('');
  const [newPassword, setNewPassword]           = useState('');
  const [confirmPassword, setConfirmPassword]   = useState('');
  const [showPasswords, setShowPasswords]       = useState(false);
  const [passwordError, setPasswordError]       = useState('');
  const [passwordSuccess, setPasswordSuccess]   = useState('');
  const [savingPassword, setSavingPassword]     = useState(false);

  // ── 2FA state (Email OTP flow) ─────────────────────────────
  const [twoFaLoading, setTwoFaLoading]     = useState(false);
  const [twoFaError, setTwoFaError]         = useState('');
  const [twoFaSuccess, setTwoFaSuccess]     = useState('');
  // Enable flow steps: 'idle' | 'password' | 'otp'
  const [enableStep, setEnableStep]         = useState<'idle'|'password'|'otp'>('idle');
  const [enablePassword, setEnablePassword] = useState('');
  const [showEnablePass, setShowEnablePass] = useState(false);
  const [enableOtp, setEnableOtp]           = useState('');
  const [backupCodes, setBackupCodes]       = useState<string[]>([]);
  // Disable flow steps: 'idle' | 'password' | 'otp'
  const [disableStep, setDisableStep]       = useState<'idle'|'password'|'otp'>('idle');
  const [disablePassword, setDisablePassword] = useState('');
  const [showDisablePass, setShowDisablePass] = useState(false);
  const [disableOtp, setDisableOtp]         = useState('');

  // ── Email change state ─────────────────────────────────
  const [showEmailForm, setShowEmailForm]   = useState(false);
  const [newEmail, setNewEmail]             = useState('');
  const [emailPassword, setEmailPassword]   = useState('');
  const [emailError, setEmailError]         = useState('');
  const [emailSuccess, setEmailSuccess]     = useState('');
  const [savingEmail, setSavingEmail]       = useState(false);

  // ── Fetch profile ──────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const res = await apiClient.get('/users/me/');
        setProfile(res.data);
        setTelephone(res.data.telephone || '');
        setAdresse(res.data.adresse     || '');
      } catch {
        setErrorMsg('Failed to load profile.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // ── Photo ──────────────────────────────────────────────
  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  // ── Save profile ───────────────────────────────────────
  const handleSaveProfile = async () => {
    setSaving(true); setErrorMsg(''); setSuccessMsg('');
    try {
      const fd = new FormData();
      fd.append('telephone', telephone);
      fd.append('adresse',   adresse);
      if (photoFile) fd.append('photo_profil', photoFile);
      const res = await apiClient.patch('/users/me/', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setProfile((p: any) => ({ ...p, ...res.data }));
      await fetchUser(); // Refresh global auth store
      setPhotoFile(null);
      setSuccessMsg('Profile updated successfully.');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  // ── Change password ────────────────────────────────────
  const handleChangePassword = async () => {
    setPasswordError(''); setPasswordSuccess('');
    if (!oldPassword || !newPassword || !confirmPassword) {
      setPasswordError('All fields are required.'); return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.'); return;
    }
    if (newPassword.length < 8) {
      setPasswordError('Minimum 8 characters.'); return;
    }
    setSavingPassword(true);
    try {
      await apiClient.post('/users/me/change-password/', {
        old_password: oldPassword, new_password: newPassword, confirm_password: confirmPassword,
      });
      setPasswordSuccess('Password changed successfully.');
      setOldPassword(''); setNewPassword(''); setConfirmPassword('');
      setTimeout(() => { setPasswordSuccess(''); setShowPasswordForm(false); }, 2000);
    } catch (err: any) {
      setPasswordError(err.response?.data?.detail || 'Failed to change password.');
    } finally {
      setSavingPassword(false);
    }
  };

  // ── helpers ────────────────────────────────────────────
  const resetEnableFlow  = () => { setEnableStep('idle');  setEnablePassword('');  setEnableOtp('');  setTwoFaError(''); setTwoFaSuccess(''); };
  const resetDisableFlow = () => { setDisableStep('idle'); setDisablePassword(''); setDisableOtp(''); setTwoFaError(''); setTwoFaSuccess(''); };

  // ── 2FA Enable: Step 1 — verify password, then send OTP ─
  const handle2FaPasswordStep = async (mode: 'enable'|'disable') => {
    const pwd = mode === 'enable' ? enablePassword : disablePassword;
    if (!pwd) { setTwoFaError('Veuillez saisir votre mot de passe.'); return; }
    setTwoFaLoading(true); setTwoFaError('');
    try {
      // Verify password by calling /users/me/change-password/ with same pwd won't work;
      // Instead we call setup (enable) or send-otp (disable) — backend will reject invalid password separately.
      // We verify password by attempting a short check via a dedicated endpoint if available,
      // or proceed directly to sending OTP (backend is the source of truth).
      if (mode === 'enable') {
        // Verify password then trigger OTP send
        await apiClient.post('/auth/2fa/setup/', { password: pwd });
        setEnableStep('otp');
      } else {
        // For disable: send OTP to email for confirmation
        await apiClient.post('/auth/2fa/send-otp/', { email: profile?.email });
        setDisableStep('otp');
      }
      setTwoFaSuccess('Un code de vérification a été envoyé à votre adresse email.');
    } catch (err: any) {
      setTwoFaError(err.response?.data?.detail || 'Erreur lors de l\'envoi du code.');
    } finally {
      setTwoFaLoading(false);
    }
  };

  // ── 2FA Enable: Step 2 — verify OTP & enable ─────────
  const handle2FaEnable = async () => {
    if (enableOtp.length < 6) { setTwoFaError('Entrez le code à 6 chiffres.'); return; }
    setTwoFaLoading(true); setTwoFaError('');
    try {
      await apiClient.post('/auth/2fa/enable/', { code: enableOtp });
      setTwoFaSuccess('Authentification à deux facteurs activée avec succès !');
      setProfile((p: any) => ({ ...p, two_factor_enabled: true }));
      resetEnableFlow();
    } catch (err: any) {
      setTwoFaError(err.response?.data?.detail || 'Code invalide.');
    } finally {
      setTwoFaLoading(false);
    }
  };

  // ── 2FA Disable: Step 2 — verify OTP & disable ───────
  const handle2FaDisable = async () => {
    if (disableOtp.length < 6) { setTwoFaError('Entrez le code à 6 chiffres.'); return; }
    setTwoFaLoading(true); setTwoFaError('');
    try {
      await apiClient.post('/auth/2fa/disable/', { code: disableOtp });
      setTwoFaSuccess('Authentification à deux facteurs désactivée.');
      setProfile((p: any) => ({ ...p, two_factor_enabled: false }));
      resetDisableFlow();
      setTimeout(() => setTwoFaSuccess(''), 3000);
    } catch (err: any) {
      setTwoFaError(err.response?.data?.detail || 'Code invalide.');
    } finally {
      setTwoFaLoading(false);
    }
  };

  // ── Logout current device ──────────────────────────────
  const handleLogout = async () => {
    try { await apiClient.post('/auth/logout/', { refresh: refreshToken }); } catch { /* ignore */ }
    logout();
    navigate('/login');
  };

  // ── Loading spinner ────────────────────────────────────
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const role      = profile?.role as string;
  const avatarUrl = photoPreview
    || (profile?.photo_profil ? getMediaUrl(profile.photo_profil) : null);

  const strengthLevel = newPassword.length === 0 ? 0
    : newPassword.length < 6 ? 1
    : newPassword.length < 10 ? 2
    : /[A-Z]/.test(newPassword) && /\d/.test(newPassword) ? 4 : 3;

  const strengthColor = ['bg-slate-200', 'bg-rose-400', 'bg-amber-400', 'bg-blue-400', 'bg-emerald-500'];
  const strengthLabel = ['', 'Weak', 'Fair', 'Good', 'Strong'];

  return (
    <div className="space-y-6 pb-10">

      {/* ── Page Header ─────────────────────────────────── */}
      <PageHeader
        title="My Profile"
        subtitle="Manage your personal information and security"
        breadcrumb={['Account', 'Profile']}
      />

      {/* ── Global banners ──────────────────────────────── */}
      {successMsg && <AlertBanner type="success" msg={successMsg} />}
      {errorMsg   && <AlertBanner type="error"   msg={errorMsg}   />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ══ LEFT COLUMN ══════════════════════════════════ */}
        <div className="space-y-4">

          {/* ── Avatar card ─────────────────────────────── */}
          <Card>
            {/* gradient header strip */}
            <div className="h-20 bg-gradient-to-br from-indigo-500 via-indigo-600 to-violet-600 rounded-t-2xl" />

            <div className="px-5 pb-6 flex flex-col items-center text-center -mt-10">
              {/* Avatar */}
              <div className="relative mb-4">
                <div className="w-20 h-20 rounded-2xl bg-white ring-4 ring-white shadow-lg
                  flex items-center justify-center overflow-hidden">
                  {avatarUrl
                    ? <img src={avatarUrl} alt="avatar" className="w-full h-full object-cover" />
                    : <User size={32} className="text-indigo-300" />}
                </div>
                <button
                  onClick={() => fileRef.current?.click()}
                  className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-xl bg-indigo-500
                    hover:bg-indigo-600 flex items-center justify-center text-white
                    shadow-md transition-all hover:scale-110"
                >
                  <Camera size={12} />
                </button>
                <input ref={fileRef} type="file" accept="image/*"
                  className="hidden" onChange={handlePhotoChange} />
              </div>

              <p className="text-sm font-bold text-slate-900 truncate max-w-full">
                {profile?.first_name && profile?.last_name
                  ? `${profile.first_name} ${profile.last_name}`
                  : profile?.email}
              </p>
              <p className="text-xs text-slate-400 truncate max-w-full mt-0.5">{profile?.email}</p>

              {role && (
                <span className={`mt-3 px-3 py-1 rounded-full text-xs font-semibold
                  ${ROLE_COLORS[role] || 'bg-slate-100 text-slate-600'}`}>
                  {ROLE_LABELS[role] || role}
                </span>
              )}

              <div className="flex gap-2 mt-3 flex-wrap justify-center">
                <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium
                  ${profile?.actif ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${profile?.actif ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                  {profile?.actif ? 'Active' : 'Inactive'}
                </span>
                <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium
                  ${profile?.email_verified ? 'bg-indigo-50 text-indigo-600' : 'bg-amber-50 text-amber-600'}`}>
                  <CheckCircle size={11} />
                  {profile?.email_verified ? 'Verified' : 'Unverified'}
                </span>
              </div>
            </div>
          </Card>

          {/* ── Account details ──────────────────────────── */}
          <Card title="Account Details">
            <div className="px-5 pb-5 pt-4 space-y-3">
              {[
                {
                  icon: <Calendar size={13} className="text-indigo-400" />,
                  label: 'Member since',
                  value: profile?.date_creation ? formatDate(profile.date_creation) : '—',
                },
                {
                  icon: <Shield size={13} className={profile?.two_factor_enabled ? 'text-emerald-500' : 'text-slate-400'} />,
                  label: 'Two-Factor Auth',
                  value: profile?.two_factor_enabled ? '✓ Enabled' : 'Disabled',
                  valueClass: profile?.two_factor_enabled ? 'text-emerald-600' : 'text-slate-400',
                },
                {
                  icon: <User size={13} className="text-slate-400" />,
                  label: 'Account type',
                  value: profile?.user_type || '—',
                },
              ].map(row => (
                <div key={row.label} className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-slate-50 border border-slate-100
                    flex items-center justify-center flex-shrink-0">
                    {row.icon}
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">{row.label}</p>
                    <p className={`text-xs font-semibold ${(row as any).valueClass || 'text-slate-700'} capitalize`}>
                      {row.value}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* ── Session / Sign out ────────────────────────── */}
          <Card title="Session">
            <div className="px-5 pb-5 pt-4">
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 py-2.5 px-4 rounded-xl
                  border border-rose-200 text-rose-600 hover:bg-rose-50
                  text-sm font-medium transition-all hover:border-rose-300 group"
              >
                <LogOut size={14} className="group-hover:-translate-x-0.5 transition-transform" />
                Sign out this device
              </button>
            </div>
          </Card>

        </div>

        {/* ══ RIGHT COLUMN ═════════════════════════════════ */}
        <div className="lg:col-span-2 space-y-4">

          {/* ── Personal Information ────────────────────── */}
          <Card title="Personal Information" subtitle="Update your contact details">
            <div className="p-5 space-y-4 pt-4">

              {/* Email — read only */}
              <div>
                <label className="text-xs font-medium text-slate-500 mb-1.5 block">Email Address</label>
                <div className="flex items-center gap-2.5 px-3 py-2.5 bg-slate-50
                  border border-slate-200 rounded-xl text-sm text-slate-500">
                  <Mail size={14} className="text-slate-400 flex-shrink-0" />
                  <span className="truncate flex-1 text-sm">{profile?.email}</span>
                  <button
                    onClick={() => { setShowEmailForm(v => !v); setEmailError(''); setEmailSuccess(''); }}
                    className="text-xs text-indigo-600 font-semibold hover:text-indigo-800 flex-shrink-0 transition-colors"
                  >
                    {showEmailForm ? 'Cancel' : 'Change'}
                  </button>
                </div>
              </div>

              {/* Email change form */}
              {showEmailForm && (
                <div className="p-4 bg-indigo-50/60 border border-indigo-100 rounded-xl space-y-3">
                  <p className="text-xs font-semibold text-indigo-700 flex items-center gap-1.5">
                    <Sparkles size={12} /> Change Email Address
                  </p>
                  {emailError   && <AlertBanner type="error"   msg={emailError}   />}
                  {emailSuccess && <AlertBanner type="success" msg={emailSuccess} />}
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">New Email</label>
                    <FieldInput icon={<Mail size={13} />}>
                      <input type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)}
                        placeholder="new@email.com"
                        className={inputClass} />
                    </FieldInput>
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">Confirm with password</label>
                    <FieldInput icon={<Lock size={13} />}>
                      <input type="password" value={emailPassword}
                        onChange={e => setEmailPassword(e.target.value)}
                        placeholder="••••••••"
                        className={inputClass} />
                    </FieldInput>
                  </div>
                  <div className="flex justify-end">
                    <Button loading={savingEmail} onClick={async () => {
                      if (!newEmail || !emailPassword) { setEmailError('All fields are required.'); return; }
                      setSavingEmail(true); setEmailError('');
                      try {
                        await apiClient.post('/users/me/change-email/', { new_email: newEmail, password: emailPassword });
                        setEmailSuccess('Email updated. Please verify your new email.');
                        setProfile((p: any) => ({ ...p, email: newEmail }));
                        setNewEmail(''); setEmailPassword('');
                        setTimeout(() => { setEmailSuccess(''); setShowEmailForm(false); }, 3000);
                      } catch (err: any) {
                        setEmailError(err.response?.data?.detail || 'Failed to change email.');
                      } finally { setSavingEmail(false); }
                    }} icon={<Save size={13} />} size="sm">
                      Update Email
                    </Button>
                  </div>
                </div>
              )}

              {/* Phone */}
              <div>
                <label className="text-xs font-medium text-slate-500 mb-1.5 block">Phone Number</label>
                <FieldInput icon={<Phone size={14} />}>
                  <input type="tel" value={telephone} onChange={e => setTelephone(e.target.value)}
                    placeholder="+216 XX XXX XXX" className={inputClass} />
                </FieldInput>
              </div>

              {/* Address */}
              <div>
                <label className="text-xs font-medium text-slate-500 mb-1.5 block">Address</label>
                <div className="relative">
                  <MapPin size={14} className="absolute left-3 top-3 text-slate-400 pointer-events-none" />
                  <textarea value={adresse} onChange={e => setAdresse(e.target.value)}
                    placeholder="State, City" rows={3}
                    className={`${inputClass} pt-2.5 resize-none`} />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <Button onClick={handleSaveProfile} loading={saving} icon={<Save size={14} />}>
                  Save Changes
                </Button>
              </div>
            </div>
          </Card>

          {/* ── Change Password ──────────────────────────── */}
          <Card
            title="Password"
            subtitle="Keep your account secure"
            action={
              <button
                onClick={() => {
                  setShowPasswordForm(v => !v);
                  setPasswordError(''); setPasswordSuccess('');
                  setOldPassword(''); setNewPassword(''); setConfirmPassword('');
                }}
                className="text-xs text-indigo-600 font-semibold hover:text-indigo-800 transition-colors"
              >
                {showPasswordForm ? 'Cancel' : 'Change Password'}
              </button>
            }
          >
            {!showPasswordForm ? (
              <div className="px-5 pb-5 pt-4">
                <div className="flex items-center gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="w-9 h-9 rounded-xl bg-white border border-slate-200
                    flex items-center justify-center flex-shrink-0 shadow-sm">
                    <Lock size={15} className="text-slate-400" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-slate-700">Password</p>
                    <p className="text-xs text-slate-400">Click "Change Password" to update</p>
                  </div>
                  <span className="text-xs font-mono tracking-widest text-slate-300 select-none">
                    ••••••••
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-5 space-y-4 pt-4">
                {passwordError   && <AlertBanner type="error"   msg={passwordError}   />}
                {passwordSuccess && <AlertBanner type="success" msg={passwordSuccess} />}

                {[
                  { label: 'Current Password', val: oldPassword, set: setOldPassword },
                  { label: 'New Password',      val: newPassword, set: setNewPassword },
                  { label: 'Confirm Password',  val: confirmPassword, set: setConfirmPassword },
                ].map(f => (
                  <div key={f.label}>
                    <label className="text-xs font-medium text-slate-500 mb-1.5 block">{f.label}</label>
                    <div className="relative">
                      <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type={showPasswords ? 'text' : 'password'}
                        value={f.val}
                        onChange={e => f.set(e.target.value)}
                        placeholder="••••••••"
                        className={`${inputClass} pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-500 transition-colors"
                      >
                        {showPasswords ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>

                    {f.label === 'New Password' && newPassword && (
                      <div className="mt-2 space-y-1">
                        <div className="flex gap-1">
                          {[1,2,3,4].map(n => (
                            <div key={n} className={`h-1 flex-1 rounded-full transition-all duration-300
                              ${strengthLevel >= n ? strengthColor[strengthLevel] : 'bg-slate-200'}`} />
                          ))}
                        </div>
                        <p className={`text-xs font-medium ${strengthColor[strengthLevel].replace('bg-', 'text-')}`}>
                          {strengthLabel[strengthLevel]}
                        </p>
                      </div>
                    )}
                    {f.label === 'Confirm Password' && confirmPassword && (
                      <p className={`text-xs mt-1 font-medium ${newPassword === confirmPassword ? 'text-emerald-600' : 'text-rose-500'}`}>
                        {newPassword === confirmPassword ? '✓ Passwords match' : '✗ Do not match'}
                      </p>
                    )}
                  </div>
                ))}

                <div className="flex justify-end pt-1">
                  <Button
                    onClick={handleChangePassword}
                    loading={savingPassword}
                    icon={<Save size={14} />}
                    disabled={!oldPassword || !newPassword || !confirmPassword
                      || newPassword !== confirmPassword || newPassword.length < 8}
                  >
                    Update Password
                  </Button>
                </div>
              </div>
            )}
          </Card>

          {/* ── Two-Factor Authentication (Email OTP) ─────── */}
          <Card title="Two-Factor Authentication" subtitle="Protégez votre compte avec un code envoyé par email">
            <div className="p-5 space-y-4 pt-4">

              {/* Status row */}
              <div className={`flex items-center justify-between p-4 rounded-xl border
                ${profile?.two_factor_enabled
                  ? 'bg-emerald-50/60 border-emerald-200'
                  : 'bg-slate-50 border-slate-100'}`}>
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0
                    ${profile?.two_factor_enabled ? 'bg-emerald-100' : 'bg-white border border-slate-200'}`}>
                    <ShieldCheck size={18} className={profile?.two_factor_enabled ? 'text-emerald-600' : 'text-slate-400'} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-800">Vérification par Email</p>
                    <p className={`text-xs ${profile?.two_factor_enabled ? 'text-emerald-600' : 'text-slate-400'}`}>
                      {profile?.two_factor_enabled
                        ? `✓ Activé — codes envoyés à ${profile?.email}`
                        : 'Un code à 6 chiffres sera envoyé à votre email'}
                    </p>
                  </div>
                </div>

                {!profile?.two_factor_enabled ? (
                  <Button size="sm"
                    onClick={() => { resetEnableFlow(); setEnableStep('password'); }}
                    icon={<Shield size={13} />}>
                    Activer
                  </Button>
                ) : (
                  <button
                    onClick={() => {
                      resetDisableFlow();
                      setDisableStep(disableStep === 'idle' ? 'password' : 'idle');
                    }}
                    className="text-xs text-rose-600 font-semibold hover:text-rose-800 transition-colors"
                  >
                    {disableStep !== 'idle' ? 'Annuler' : 'Désactiver'}
                  </button>
                )}
              </div>

              {/* Alerts */}
              {twoFaError   && <AlertBanner type="error"   msg={twoFaError}   />}
              {twoFaSuccess && <AlertBanner type="success" msg={twoFaSuccess} />}

              {/* ── ENABLE: Step 1 — Password ──────────────────── */}
              {enableStep === 'password' && (
                <div className="p-4 bg-indigo-50/60 border border-indigo-100 rounded-xl space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-indigo-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Lock size={14} className="text-indigo-600" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-indigo-700">Confirmation de votre mot de passe</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Entrez votre mot de passe pour recevoir un code par email.
                      </p>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">Mot de passe actuel</label>
                    <div className="relative">
                      <Lock size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type={showEnablePass ? 'text' : 'password'}
                        value={enablePassword}
                        onChange={e => setEnablePassword(e.target.value)}
                        placeholder="••••••••"
                        className={`${inputClass} pr-10`}
                      />
                      <button type="button"
                        onClick={() => setShowEnablePass(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-500 transition-colors">
                        {showEnablePass ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <button onClick={resetEnableFlow}
                      className="text-xs text-slate-400 hover:text-slate-600 font-medium transition-colors">Annuler</button>
                    <Button loading={twoFaLoading} size="sm"
                      onClick={() => handle2FaPasswordStep('enable')}
                      disabled={!enablePassword}
                      icon={<Mail size={13} />}>
                      Envoyer le code
                    </Button>
                  </div>
                </div>
              )}

              {/* ── ENABLE: Step 2 — OTP ───────────────────────── */}
              {enableStep === 'otp' && (
                <div className="p-4 bg-indigo-50/60 border border-indigo-100 rounded-xl space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-indigo-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Mail size={14} className="text-indigo-600" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-indigo-700">Code envoyé à votre email</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Entrez le code à 6 chiffres reçu à <strong>{profile?.email}</strong>. Valable 10 minutes.
                      </p>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">Code de vérification</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={enableOtp}
                      onChange={e => setEnableOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="· · · · · ·"
                      className="w-full py-3 text-lg rounded-xl border border-slate-200
                        focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all
                        tracking-[0.5em] font-mono text-center font-bold text-slate-800"
                    />
                    <div className="flex gap-1.5 justify-center mt-2">
                      {[...Array(6)].map((_, i) => (
                        <div key={i} className={`w-1.5 h-1.5 rounded-full transition-all
                          ${i < enableOtp.length ? 'bg-indigo-500 scale-110' : 'bg-slate-200'}`} />
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <button
                      onClick={() => handle2FaPasswordStep('enable')}
                      disabled={twoFaLoading}
                      className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600 font-medium transition-colors disabled:opacity-50">
                      <RefreshCw size={11} /> Renvoyer
                    </button>
                    <Button loading={twoFaLoading} onClick={handle2FaEnable}
                      disabled={enableOtp.length < 6} icon={<CheckCircle size={13} />} size="sm">
                      Vérifier &amp; Activer
                    </Button>
                  </div>
                  <button onClick={resetEnableFlow}
                    className="w-full text-center text-xs text-slate-400 hover:text-slate-600 transition-colors">
                    ← Retour
                  </button>
                </div>
              )}

              {/* ── DISABLE: Step 1 — Password ─────────────────── */}
              {disableStep === 'password' && (
                <div className="p-4 bg-rose-50/60 border border-rose-100 rounded-xl space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-rose-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Lock size={14} className="text-rose-600" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-rose-700">Confirmation avant désactivation</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Entrez votre mot de passe pour recevoir un code de confirmation.
                      </p>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">Mot de passe actuel</label>
                    <div className="relative">
                      <Lock size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type={showDisablePass ? 'text' : 'password'}
                        value={disablePassword}
                        onChange={e => setDisablePassword(e.target.value)}
                        placeholder="••••••••"
                        className={`${inputClass} pr-10`}
                      />
                      <button type="button"
                        onClick={() => setShowDisablePass(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-500 transition-colors">
                        {showDisablePass ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <button onClick={resetDisableFlow}
                      className="text-xs text-slate-400 hover:text-slate-600 font-medium transition-colors">Annuler</button>
                    <button
                      onClick={() => handle2FaPasswordStep('disable')}
                      disabled={!disablePassword || twoFaLoading}
                      className="flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700
                        disabled:opacity-50 text-white text-xs font-semibold rounded-xl transition-all">
                      {twoFaLoading
                        ? <span className="animate-spin w-3 h-3 border-2 border-white border-t-transparent rounded-full" />
                        : <Mail size={13} />}
                      Envoyer le code
                    </button>
                  </div>
                </div>
              )}

              {/* ── DISABLE: Step 2 — OTP ──────────────────────── */}
              {disableStep === 'otp' && (
                <div className="p-4 bg-rose-50/60 border border-rose-100 rounded-xl space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-rose-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Mail size={14} className="text-rose-600" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-rose-700">Code de confirmation envoyé</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Entrez le code à 6 chiffres reçu à <strong>{profile?.email}</strong>.
                      </p>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">Code de vérification</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={disableOtp}
                      onChange={e => setDisableOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="· · · · · ·"
                      className="w-full py-3 text-lg rounded-xl border border-slate-200
                        focus:outline-none focus:ring-2 focus:ring-rose-400 transition-all
                        tracking-[0.5em] font-mono text-center font-bold text-slate-800"
                    />
                    <div className="flex gap-1.5 justify-center mt-2">
                      {[...Array(6)].map((_, i) => (
                        <div key={i} className={`w-1.5 h-1.5 rounded-full transition-all
                          ${i < disableOtp.length ? 'bg-rose-400 scale-110' : 'bg-slate-200'}`} />
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <button
                      onClick={() => handle2FaPasswordStep('disable')}
                      disabled={twoFaLoading}
                      className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600 font-medium transition-colors disabled:opacity-50">
                      <RefreshCw size={11} /> Renvoyer
                    </button>
                    <button
                      onClick={handle2FaDisable}
                      disabled={disableOtp.length < 6 || twoFaLoading}
                      className="flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700
                        disabled:opacity-50 text-white text-xs font-semibold rounded-xl transition-all">
                      {twoFaLoading
                        ? <span className="animate-spin w-3 h-3 border-2 border-white border-t-transparent rounded-full" />
                        : <CheckCircle size={13} />}
                      Confirmer la désactivation
                    </button>
                  </div>
                  <button onClick={resetDisableFlow}
                    className="w-full text-center text-xs text-slate-400 hover:text-slate-600 transition-colors">
                    ← Retour
                  </button>
                </div>
              )}



            </div>
          </Card>

        </div>
      </div>
    </div>
  );
};

export default ProfilePage;