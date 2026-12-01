// src/services/availabilityApi.ts

import axios from "axios"

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api/catalogue', // ✅ corrigé
})

// ✅ Ajout de l'intercepteur pour le token d'authentification
api.interceptors.request.use((config) => {
  try {
    const auth = JSON.parse(localStorage.getItem("it-park-auth") || "{}");
    const token = auth?.state?.accessToken;

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch (err) {
    console.error("Error setting auth header", err);
  }
  return config;
});

// src/services/availabilityApi.ts



export const availabilityApi = {
  getCalendrier: (id: number, start?: string, end?: string) => {
    return api.get(`/equipment/${id}/availability/`, {
      params: { ...(start && { start }), ...(end && { end }) }
    })
  },
  checkDisponibilite: (id: number, start: string, end: string) => {
    return api.get(`/equipment/${id}/check/`, {
      params: { start, end }
    })
  },
}