import axios from 'axios';

const BASE = 'http://localhost:8000/api/users';

// ── Generic Axios helper ─────────────────────────────────
const api = axios.create({
  baseURL: BASE,
});

// Helper to extract error message
const getErrorMessage = (error: any, defaultMessage: string = 'Request failed') => {
  if (error.response && error.response.data) {
    const data = error.response.data;
    return data.detail || data.message || (data.email && data.email[0]) || defaultMessage;
  }
  return error.message || defaultMessage;
};

// ── Step 1 — Pre-register + trigger OTP ─────────────────
export async function preRegister(payload: {
  email:     string;
  password:  string;
  nom:       string;
  prenom:    string;

  telephone: string;
  adresse:   string;
}) {
  try {
    const res = await api.post('/pre-register/', payload);
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Registration failed'));
  }
}

// ── Step 2 — Verify OTP ──────────────────────────────────
export async function verifyOtp(email: string, otp: string) {
  try {
    const res = await api.post('/verify-otp/', { email, otp });
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Invalid or expired code'));
  }
}

// ── Step 2 — Resend OTP ──────────────────────────────────
export async function resendOtp(email: string) {
  try {
    const res = await api.post('/resend-otp/', { email });
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Failed to resend code'));
  }
}

// ── Step 3 — Complete client profile ────────────────────
export async function completeProfile(formData: FormData) {
  try {
    const res = await api.post('/complete-profile/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Failed to complete profile'));
  }
}

// ── Get current user profile ─────────────────────────────
export async function getMe(token: string) {

  try {
    const res = await api.get('/me/', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Unauthorized'));
  }
}

// ── Change password ──────────────────────────────────────
export async function changePassword(
  token: string,
  payload: { old_password: string; new_password: string }
) {
  try {
    const res = await api.put('/me/change-password/', payload, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Password change failed'));
  }
}

// ── Password Reset — Step 1: إرسال OTP ──────────────────
export async function passwordResetRequest(email: string) {
  try {
    const res = await api.post('/password-reset/request/', { email });
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Request failed'));
  }
}

// ── Password Reset — Step 2: التحقق من OTP ──────────────
export async function passwordResetVerifyOtp(email: string, otp: string) {
  try {
    const res = await api.post('/password-reset/verify-otp/', { email, otp });
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Invalid OTP'));
  }
}

// ── Password Reset — Step 3: تغيير كلمة المرور ──────────
export async function passwordResetConfirm(
  email: string,
  new_password: string,
  confirm_password: string
) {
  try {
    const res = await api.post('/password-reset/confirm/', { email, new_password, confirm_password });
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Reset failed'));
  }
}
