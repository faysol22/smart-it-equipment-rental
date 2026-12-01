// src/hooks/useUC23Calendar.ts

import { useState, useEffect, useCallback, useRef } from 'react';

type CalendarStatus = 'FREE' | 'BUSY';
type CalendarMap = Record<string, CalendarStatus>;


// ✅ Détermine l'URL de base backend (8000 en dev par défaut)
const VITE_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const BACKEND_BASE = VITE_API_URL.replace(/\/api$/, ''); // Enlever /api final si présent
const WS_BASE      = BACKEND_BASE.replace(/^http/, 'ws');

export function useUC23Calendar(equipmentId: number | string | undefined) {
  const [calendarMap, setCalendarMap] = useState<CalendarMap>({});
  const [loading, setLoading] = useState(true);
  const [wsConnected, setWsConnected] = useState(false);
  const socketRef = useRef<WebSocket | null>(null);

  // Helper pour récupérer le token JWT
  const getAuthToken = () => {
    const authStr = localStorage.getItem('it-park-auth');
    if (!authStr) return null;
    try {
      const parsed = JSON.parse(authStr);
      return parsed?.state?.accessToken || null;
    } catch {
      return null;
    }
  };


  const fetchAvailability = useCallback(async (start?: string, end?: string) => {
    if (!equipmentId) return;
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (start) params.append('start', start);

      if (end) params.append('end', end);
      
      const token = getAuthToken();
      // ✅ Utilise l'URL absolue du backend (8000)
      const url = `${BACKEND_BASE}/api/catalogue/equipment/${equipmentId}/availability/?${params.toString()}`;

      const response = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      
      const data = await response.json();
      if (data.equipement?.availability_map) {
        setCalendarMap(data.equipement.availability_map);
      }
    } catch (err) {
      console.error('[Calendar] Fetch error:', err);
    } finally {

      setLoading(false);
    }
  }, [equipmentId]);

  useEffect(() => {
    if (!equipmentId) return;

    fetchAvailability();

    // ✅ WebSocket avec l'URL absolue du backend (8000)
    const wsUrl = `${WS_BASE}/ws/disponibilite/${equipmentId}/`;
    console.log('[Calendar] Connecting WS to:', wsUrl);

    const socket = new WebSocket(wsUrl);
    socketRef.current = socket;

    socket.onopen = () => {

      console.log('[Calendar] WS Connected');

      setWsConnected(true);
    };

    socket.onclose = (e) => {

      console.warn('[Calendar] WS Disconnected:', e.code, e.reason);
      setWsConnected(false);
    };

    socket.onerror = (err) => {
      console.error('[Calendar] WS Error:', err);
    };

    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'etat_initial' && data.payload?.availability_map) {
        setCalendarMap(data.payload.availability_map);
      } else if (data.type === 'refresh_required') {
        console.log('[Calendar] Refresh triggered via WS');
        fetchAvailability();
      }
    };

    return () => {
      socket.close();
    };
  }, [equipmentId, fetchAvailability]);

  const refreshWithRange = useCallback((start: string, end: string) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: 'refresh', start, end }));
    } else {
      fetchAvailability(start, end);
    }
  }, [fetchAvailability]);

  return { calendarMap, loading, wsConnected, refreshWithRange };
}
