{/*}
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { User, UserRole } from '@/types';


interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  login: (email: string, _password: string) => Promise<boolean>;

  logout: () => void;
  switchRole: (role: UserRole) => void;
}


export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,

      login: async (email, _password) => {
        // Mock login: set role based on email for testing
        let role: UserRole = 'ADMIN';
        if (email.startsWith('client')) role = 'CLIENT';
        else if (email.startsWith('employee')) role = 'EMPLOYEE';
        else if (email.startsWith('tech')) role = 'TECHNICIAN';
        else if (email.startsWith('manager')) role = 'IT_MANAGER';

        const user: User = {
          id: 'temp-id',
          firstName: email.split('@')[0],
          lastName: 'Guest',
          email,
          role,
          status: 'ACTIVE',
          department: 'IT',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        
        set({ user, isAuthenticated: true });
        return true;
      },

      logout: () => {
        set({ user: null, isAuthenticated: false });
      },

/*************  ✨ Windsurf Command ⭐  *************/
/**
 * Switch the current user's role to the given role.
 *
 * If the current user is not null, the role will be updated and the isAuthenticated flag will be set to true.
 * If the current user is null, the state will not be modified.
 *
 * @param {UserRole} role - The new role for the user.
 * @returns The updated state.
 
{/*{/*}=======
import type { UserRole } from '@/types';


interface User {
  id: string;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  is_staff: boolean;
  isDemo: boolean;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<boolean>;
 {/*
  =======
const API_BASE = 'http://127.0.0.1:8000/api';

function decodeJWT(token: string): Record<string, unknown> {
  try {
    const base64 = token.split('.')[1];
    const decoded = atob(base64.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(decoded);
  } catch {
    return {};
  }
}

function getRoleFromToken(payload: Record<string, unknown>): UserRole {
  const role = String(payload.role || '').toLowerCase();
  if (role === 'responsable_it') return 'IT_MANAGER';
  if (role === 'employee') return 'EMPLOYEE';
  if (payload.is_staff) return 'IT_MANAGER';
  return 'EMPLOYEE';
}

// Mock users pour demo rapide (boutons demo)
const mockUsersByRole: Record<UserRole, User> = {
  ADMIN:      { id: 'u1', email: 'admin@itpark.dz',      username: 'admin',      firstName: 'Karim',   lastName: 'Benali',  role: 'ADMIN',      is_staff: true },
  IT_MANAGER: { id: 'u2', email: 'it.manager@itpark.dz', username: 'itmanager',  firstName: 'Sara',    lastName: 'Meziane', role: 'IT_MANAGER', is_staff: true },
  TECHNICIAN: { id: 'u3', email: 'tech@itpark.dz',       username: 'technicien', firstName: 'Youcef',  lastName: 'Hamdi',   role: 'TECHNICIAN', is_staff: false },
  EMPLOYEE:   { id: 'u4', email: 'employee@itpark.dz',   username: 'employe',    firstName: 'Amina',   lastName: 'Khelil',  role: 'EMPLOYEE',   is_staff: false },
  CLIENT:     { id: 'u5', email: 'client@techcorp.dz',   username: 'client',     firstName: 'Mohamed', lastName: 'Saidi',   role: 'CLIENT',     is_staff: false },
};

>>>>>>> locationinterneFRONT*/}
 {/* 
  =======
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
      
      login: async (email: string, password: string) => {
        set({ isLoading: true, error: null });
      
        try {
          const response = await fetch(`${API_BASE}/auth/login/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
          });
      
          if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            const msg = errData?.detail || errData?.error || 'Email ou mot de passe incorrect';
            set({ isLoading: false, error: msg, isAuthenticated: false });
            return false;
          }
      
          const { access, refresh } = await response.json();
          const payload = decodeJWT(access);
          const role = getRoleFromToken(payload);
      
          const user: User = {
            id: String(payload.user_id ?? ''),
            email: String(payload.email ?? email),
            username: String(payload.username ?? email),
            firstName: String(payload.first_name ?? ''),
            lastName: String(payload.last_name ?? ''),
            role,
            is_staff: Boolean(payload.is_staff),
          };
      
          set({
            user,
            accessToken: access,
            refreshToken: refresh,
            isAuthenticated: true,
            isLoading: false,
            error: null,
          });
      
          return true;
      
        } catch (err) {
          set({
            isLoading: false,
            error: 'Erreur de connexion',
            isAuthenticated: false,
          });
          return false;
        }
      },

      logout: () => {
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
          error: null,
        });
      },

      switchRole: (role: UserRole) => {
        const user = mockUsersByRole[role];
        if (user) set({ user, isAuthenticated: true, accessToken: 'demo-token', });
>>>>>>> locationinterneFRONT */}
 {/**
  =======
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated,
      }),
>>>>>>> locationinterneFRONT */}

 import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User, UserRole } from '@/types';
import apiClient from '@/lib/apiClient';

interface AuthState {
  token: any;
  user: User | null;
  isAuthenticated: boolean;
  accessToken: string | null;
  refreshToken: string | null;
  // 2FA state — held temporarily during login
  pending2FA: { email: string; password: string } | null;
  login: (email: string, password: string, twoFaCode?: string) => Promise<'success' | '2fa_required' | 'error'>;
  send2FAOtp: (email: string) => Promise<void>;
  logout: () => void;
  setTokens: (access: string, refresh: string) => void;
  fetchUser: () => Promise<void>;
  clearPending2FA: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      accessToken: null,
      refreshToken: null,
      pending2FA: null,

      setTokens: (access, refresh) => {
        set({ accessToken: access, refreshToken: refresh });
      },

      clearPending2FA: () => set({ pending2FA: null }),

      login: async (email, password, twoFaCode?) => {
        try {
          const payload: Record<string, string> = { email, password };
          if (twoFaCode) payload.two_fa_code = twoFaCode;

          const res = await apiClient.post('/auth/login/', payload);
          const { access, refresh } = res.data;

          set({
            accessToken: access,
            refreshToken: refresh,
            isAuthenticated: true,
            pending2FA: null,
          });

          await get().fetchUser();
          return 'success';
        } catch (error: any) {
          const data = error?.response?.data;
          // DRF wraps ValidationError dict values in arrays,
          // so data.code may be "2fa_required" OR ["2fa_required"]
          const code = Array.isArray(data?.code) ? data.code[0] : data?.code;
          const requires2fa = Array.isArray(data?.requires_2fa) ? data.requires_2fa[0] : data?.requires_2fa;

          if (code === '2fa_required' && requires2fa) {
            set({ pending2FA: { email, password } });
            return '2fa_required';
          }
          throw error;
        }
      },

      send2FAOtp: async (email: string) => {
        await apiClient.post('/auth/2fa/send-otp/', { email });
      },

      fetchUser: async () => {
        try {
          const res = await apiClient.get('/users/me/');
          set({ user: res.data });
        } catch (error) {
          console.error('Fetch user failed:', error);
          get().logout();
        }
      },

      logout: () => {
        set({
          user: null,
          isAuthenticated: false,
          accessToken: null,
          refreshToken: null,
          pending2FA: null,
        });
      },
    }),
    {
      name: 'it-park-auth',
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
      }),
    }
  )
);