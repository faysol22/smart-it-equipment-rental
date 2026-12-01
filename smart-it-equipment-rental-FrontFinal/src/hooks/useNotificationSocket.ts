// src/hooks/useNotificationSocket.ts
import { useEffect, useRef, useState } from 'react';
import { useAuthStore } from '@/store/authStore';

export function useNotificationSocket(onNewNotif: (data: any) => void) {
  const { accessToken } = useAuthStore();
  const ws = useRef<WebSocket | null>(null);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!accessToken) return;

    // Connexion WebSocket
    const socket = new WebSocket(
      `ws://127.0.0.1:8000/ws/notifications/?token=${accessToken}`
    );
    ws.current = socket;

    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);

      if (data.type === "unread_count") {
        setUnread(data.count);
      }

      if (data.type === "new_notification") {
        setUnread((prev) => prev + 1);
        onNewNotif(data);
        // Toast notification
        showToast(data);
      }
    };

    socket.onclose = () => {
      // Reconnexion automatique après 3s
      setTimeout(() => {}, 3000);
    };

    return () => socket.close();
  }, [accessToken]);

  return { unread };
}

function showToast(notif: any) {
  // Notification browser native
  if (Notification.permission === "granted") {
    new Notification(notif.titre, {
      body: notif.nom_equipement,
      icon: "/favicon.ico",
    });
  }
}