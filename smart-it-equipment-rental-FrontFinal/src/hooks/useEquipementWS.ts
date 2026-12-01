// src/hooks/useEquipementWS.ts

import { useEffect, useRef, useState, useCallback } from 'react'

export type WSEvent =
  | { type: 'etat_initial';             payload: any }
  | { type: 'reservation_creee';        payload: any }
  | { type: 'reservation_annulee';      payload: any }
  | { type: 'statut_change';            payload: any }
  | { type: 'disponibilite_mise_a_jour';payload: any }
  | { type: 'connection_lost';          message: string }
  | { type: 'check_dispo_resultat';     payload: any }
  | { type: 'erreur';                   message: string }

interface UseEquipementWSOptions {
  equipementId: number
  onEvent: (event: WSEvent) => void
}

export function useEquipementWS({ equipementId, onEvent }: UseEquipementWSOptions) {
  const ws        = useRef<WebSocket | null>(null)
  const onEventRef = useRef(onEvent)
  const [connected, setConnected] = useState(false)
  const [offline,   setOffline]   = useState(false)

  // garde la callback à jour sans re-créer le WS
  useEffect(() => { onEventRef.current = onEvent }, [onEvent])

  useEffect(() => {
    const WS_BASE = import.meta.env.VITE_WS_URL ?? 'ws://localhost:8000'
    const url     = `${WS_BASE}/ws/equipement/${equipementId}/disponibilite/`
    const socket  = new WebSocket(url)
    ws.current    = socket

    socket.onopen = () => {
      setConnected(true)
      setOffline(false)
    }

    socket.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data) as WSEvent
        if (data.type === 'connection_lost') setOffline(true)
        onEventRef.current(data)
      } catch { /* JSON invalide */ }
    }

    socket.onclose = () => {
      setConnected(false)
      setOffline(true)
    }

    socket.onerror = () => setOffline(true)

    // keepalive ping toutes les 30s
    const ping = setInterval(() => {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'ping' }))
      }
    }, 30_000)

    return () => {
      clearInterval(ping)
      socket.close()
    }
  }, [equipementId])

  const checkDispo = useCallback((start: string, end: string) => {
    ws.current?.send(JSON.stringify({ type: 'check_dispo', start, end }))
  }, [])

  const refresh = useCallback(() => {
    ws.current?.send(JSON.stringify({ type: 'refresh' }))
  }, [])

  return { connected, offline, checkDispo, refresh }
}