import { Equipment } from "@/types";

import apiClient from '@/lib/apiClient';

export const api = apiClient;


// =========================
// 📦 CATEGORIES
// =========================


export const getCategories = () => apiClient.get('/catalogue/categories/');

export const createCategorie = (data: { nom: string; description?: string }) =>
  apiClient.post('/catalogue/categories/', data);

export const updateCategorie = (id: number, data: { nom: string; description?: string }) =>
  apiClient.put(`/catalogue/categories/${id}/update/`, data);

export const deleteCategorie = (id: number) =>
  apiClient.delete(`/catalogue/categories/${id}/delete/`);


// =========================
// 📦 EQUIPEMENTS
// =========================


export const getEquipements = (params?: any) =>
  apiClient.get("/catalogue/equipements/", { params });

export const createEquipement = (data: FormData) =>
  apiClient.post("/catalogue/equipements/create/", data, {

    headers: { "Content-Type": "multipart/form-data" },
  });

export const deleteEquipement = (id: string | number) =>

  apiClient.delete(`/catalogue/equipements/${id}/delete/`);

export const getEquipementDetail = (id: string | number) =>
  apiClient.get(`/catalogue/equipements/${id}/`);

export const updateEquipement = (id: string | number, data: FormData) =>
  apiClient.put(`/catalogue/equipements/${id}/put/`, data, {

    headers: { "Content-Type": "multipart/form-data" },
  });

export const getEquipmentCatalog = (params?: any) =>

  apiClient.get(`/catalogue/AfficheCatalogue/`, { params });


// =========================
// 📦 QR CODE
// =========================

export const getEquipementByQR = async (qr_uuid: string): Promise<Equipment> => {

  const res = await apiClient.get(`/catalogue/equipement/scan/${qr_uuid}/`);

  return res.data;
};


// =========================
// 🔧 MAINTENANCE
// =========================

export const planifierMaintenance = (
  id: string | number,
  data: { date_debut: string; date_fin: string; motif?: string }
) => apiClient.post(`/catalogue/equipements/${id}/planifier-maintenance/`, data);


// =========================
// 📊 LIFECYCLE STATS
// =========================

export const getLifecycleStats = () =>
  apiClient.get<{
    total: number;
    inService: number;
    maintenance: number;
    outOfService: number;
    totalCycles: number;
    totalDays: number;
    avgHealthScore: number;
  }>('/catalogue/lifecycle-stats/');
