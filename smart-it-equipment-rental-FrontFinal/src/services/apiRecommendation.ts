// services/api.ts
/**
 * Instance Axios centralisée — UC-2.4
 *
 * - baseURL depuis variable d'environnement
 * - Injection automatique du token JWT dans chaque requête
 * - Intercepteur de réponse : gestion globale 401 (redirection login)
 * - Timeout 10s
 */

import axios, {
  AxiosInstance,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from "axios";

const api: AxiosInstance = axios.create({
   baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api',
  timeout: 10_000,
  headers: { "Content-Type": "application/json" },
});

// ── Intercepteur requête : injecter le token JWT ───────────
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig): InternalAxiosRequestConfig => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: unknown) => Promise.reject(error)
);

// ── Intercepteur réponse : gestion globale des erreurs ────
api.interceptors.response.use(
  (response: AxiosResponse): AxiosResponse => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      // Token expiré ou invalide → redirection vers la page de connexion
      localStorage.removeItem("token");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export default api;