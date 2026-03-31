import { useCallback, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../store/authStore';
import { useNotificationStore } from '../store/notificationStore';

let socket: Socket | null = null;

export function useSocket() {
  const { accessToken, isAuthenticated } = useAuthStore();
  const addNotification = useNotificationStore((s) => s.addNotification);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) return;

    const wsUrl = import.meta.env.VITE_WS_URL || undefined;

    socket = io(wsUrl, {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      console.log('[Socket] Connected');
    });

    socket.on('notification', (notification) => {
      addNotification(notification);
    });

    socket.on('connect_error', (err) => {
      console.error('[Socket] Connection error:', err.message);
    });

    socketRef.current = socket;

    return () => {
      if (socket) {
        socket.disconnect();
        socket = null;
      }
    };
  }, [isAuthenticated, accessToken, addNotification]);

  const joinBoard = useCallback((boardId) => {
    if (socket) socket.emit('board:join', boardId);
  }, []);

  const leaveBoard = useCallback((boardId) => {
    if (socket) socket.emit('board:leave', boardId);
  }, []);

  return { socket: socketRef.current, joinBoard, leaveBoard };
}

export function getSocket() {
  return socket;
}
