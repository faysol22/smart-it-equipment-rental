import React, { useState, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Computer, MailCheck, RefreshCw } from 'lucide-react';

const VerifyEmailPage: React.FC = () => {
  const { state }  = useLocation();
  const navigate   = useNavigate();
  const [otp, setOtp]         = useState(['', '', '', '', '', '']);
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);
  const [resent, setResent]   = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  // Auto-focus next input
  const handleChange = (value: string, index: number) => {
    if (!/^\d?$/.test(value)) return;
    const updated = [...otp];
    updated[index] = value;
    setOtp(updated);
    if (value && index < 5) inputs.current[index + 1]?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  const handleVerify = async () => {
    const code = otp.join('');
    if (code.length < 6) return;

    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/verify-email/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: state?.email, otp: code }),
      });

      if (res.ok) {
        navigate('/login', { state: { verified: true } });
      } else {
        const data = await res.json();
        setError(data.detail || 'Invalid or expired code.');
        setOtp(['', '', '', '', '', '']);
        inputs.current[0]?.focus();
      }
    } catch {
      setError('Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    try {
      await fetch('/api/auth/resend-otp/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: state?.email }),
      });
      setResent(true);
      setTimeout(() => setResent(false), 30000);
    } catch {
      setError('Failed to resend code.');
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center"
      style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #0c1a2e 100%)' }}
    >
      <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-sm">

        {/* Icon */}
        <div className="w-14 h-14 rounded-2xl bg-indigo-50 flex items-center justify-center mb-6 mx-auto">
          <MailCheck size={28} className="text-indigo-500" />
        </div>

        <h2 className="text-2xl font-bold text-slate-900 text-center mb-1">
          Check your email
        </h2>
        <p className="text-slate-500 text-sm text-center mb-6">
          We sent a 6-digit code to{' '}
          <span className="font-semibold text-slate-700">{state?.email}</span>
        </p>

        {/* OTP Inputs */}
        <div className="flex gap-2 justify-center mb-4">
          {otp.map((digit, i) => (
            <input
              key={i}
              ref={el => { inputs.current[i] = el; }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={e => handleChange(e.target.value, i)}
              onKeyDown={e => handleKeyDown(e, i)}
              className={`w-11 h-12 text-center text-xl font-bold border-2 rounded-xl
                focus:outline-none focus:border-indigo-500 transition-colors
                ${error ? 'border-rose-400 bg-rose-50' : 'border-slate-200'}`}
            />
          ))}
        </div>

        {/* Error */}
        {error && (
          <p className="text-xs text-rose-500 text-center mb-3">{error}</p>
        )}

        {/* Verify Button */}
        <button
          onClick={handleVerify}
          disabled={otp.join('').length < 6 || loading}
          className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50
            text-white font-medium rounded-lg transition-colors text-sm"
        >
          {loading ? 'Verifying...' : 'Verify Email'}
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

        {/* Back to login */}
        <p className="text-center text-xs text-slate-400 mt-5">
          Wrong email?{' '}
          <button
            onClick={() => navigate('/register')}
            className="text-indigo-600 font-medium hover:underline"
          >
            Go back
          </button>
        </p>
      </div>
    </div>
  );
};

export default VerifyEmailPage;