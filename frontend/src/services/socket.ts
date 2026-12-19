import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../stores/authStore';
import { 
  ServerSocketEvents, 
  ClientSocketEvents,
  SystemMetrics,
  Task,
  CalendarEvent,
  FocusSession,
  Notification,
  PCStatus,
  User 
} from '@dayline/shared';

type EventMap = ServerSocketEvents & {
  'auth:success': { user: User };
  'auth:error': { message: string };
  'error': { code: string; message: string };
  'sync:full': {
    tasks: Task[];
    events: CalendarEvent[];
    projects: any[];
    notes: any[];
    settings: any;
    focusStats: any;
  };
  'sync:delta': {
    tasks?: { created: Task[]; updated: Task[]; deleted: string[] };
    events?: { created: CalendarEvent[]; updated: CalendarEvent[]; deleted: string[] };
    notes?: { created: any[]; updated: any[]; deleted: string[] };
  };
};

type ClientEventMap = ClientSocketEvents;

class SocketService {
  private socket: Socket<EventMap, ClientEventMap> | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private reconnectDelay = 1000;
  private listeners: Map<string, Set<Function>> = new Map();
  private isConnecting = false;

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.socket?.connected) {
        resolve();
        return;
      }

      if (this.isConnecting) {
        // Wait for existing connection attempt
        const checkConnected = setInterval(() => {
          if (this.socket?.connected) {
            clearInterval(checkConnected);
            resolve();
          }
        }, 100);
        return;
      }

      const { accessToken } = useAuthStore.getState();
      if (!accessToken) {
        reject(new Error('No access token available'));
        return;
      }

      this.isConnecting = true;
      const wsUrl = import.meta.env.VITE_WS_URL || 'http://localhost:4000';

      this.socket = io(wsUrl, {
        auth: { token: accessToken },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: this.maxReconnectAttempts,
        reconnectionDelay: this.reconnectDelay,
        reconnectionDelayMax: 10000,
        timeout: 20000,
        autoConnect: true,
      });

      this.socket.on('connect', () => {
        console.log('[Socket] Connected:', this.socket?.id);
        this.reconnectAttempts = 0;
        this.isConnecting = false;
        this.emitToListeners('connected', undefined);
        resolve();
      });

      this.socket.on('disconnect', (reason) => {
        console.log('[Socket] Disconnected:', reason);
        this.isConnecting = false;
        this.emitToListeners('disconnected', { reason });
      });

      this.socket.on('connect_error', (error) => {
        console.error('[Socket] Connection error:', error.message);
        this.isConnecting = false;
        this.reconnectAttempts++;
        
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
          this.emitToListeners('connection_failed', { error: error.message });
          reject(new Error(`Connection failed after ${this.maxReconnectAttempts} attempts`));
        }
      });

      this.socket.on('reconnect_attempt', (attemptNumber) => {
        console.log('[Socket] Reconnection attempt:', attemptNumber);
      });

      this.socket.on('reconnect', (attemptNumber) => {
        console.log('[Socket] Reconnected after', attemptNumber, 'attempts');
        this.reconnectAttempts = 0;
        this.emitToListeners('reconnected', { attemptNumber });
      });

      // Set up event forwarding for all known events
      this.setupEventForwarding();

      // Timeout for initial connection
      setTimeout(() => {
        if (this.isConnecting && !this.socket?.connected) {
          this.isConnecting = false;
          reject(new Error('Connection timeout'));
        }
      }, 20000);
    });
  }

  private setupEventForwarding() {
    if (!this.socket) return;

    const events: (keyof EventMap)[] = [
      'device:connected',
      'device:disconnected',
      'system:metrics',
      'system:heartbeat',
      'task:created',
      'task:updated',
      'task:completed',
      'task:deleted',
      'calendar:event-created',
      'calendar:event-updated',
      'calendar:event-deleted',
      'focus:started',
      'focus:paused',
      'focus:resumed',
      'focus:completed',
      'notification:new',
      'pc:action-response',
      'auth:success',
      'auth:error',
      'error',
      'sync:full',
      'sync:delta',
    ];

    events.forEach((event) => {
      this.socket?.on(event, (data) => {
        this.emitToListeners(event, data);
      });
    });
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.listeners.clear();
      this.reconnectAttempts = 0;
    }
  }

  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }

  getSocketId(): string | undefined {
    return this.socket?.id;
  }

  // Client -> Server events
  emitToServer<K extends keyof ClientEventMap>(event: K, data: ClientEventMap[K]) {
    this.socket?.emit(event, data);
  }

  // Focus events
  startFocus(type: 'focus' | 'short_break' | 'long_break', taskId?: string, projectId?: string) {
    this.emitToServer('focus:start', { type, taskId, projectId });
  }

  pauseFocus(sessionId: string) {
    this.emitToServer('focus:pause', { sessionId });
  }

  resumeFocus(sessionId: string) {
    this.emitToServer('focus:resume', { sessionId });
  }

  completeFocus(sessionId: string, notes?: string) {
    this.emitToServer('focus:complete', { sessionId, notes });
  }

  // PC Actions
  executePcAction(actionId: string, payload: Record<string, unknown>) {
    this.emitToServer('pc:action-execute', { actionId, payload });
  }

  requestPcMetrics(deviceId: string) {
    this.emitToServer('pc:request-metrics', { deviceId });
  }

  // Subscriptions
  subscribe(channels: string[]) {
    this.emitToServer('subscribe', { channels });
  }

  unsubscribe(channels: string[]) {
    this.emitToServer('unsubscribe', { channels });
  }

  // Event listener management
  on<K extends keyof EventMap>(event: K, callback: (data: EventMap[K]) => void) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);
  }

  off<K extends keyof EventMap>(event: K, callback: (data: EventMap[K]) => void) {
    this.listeners.get(event)?.delete(callback);
  }

  private emitToListeners<K extends keyof EventMap>(event: K, data: EventMap[K] | undefined) {
    this.listeners.get(event)?.forEach((callback) => {
      try {
        callback(data as EventMap[K]);
      } catch (error) {
        console.error(`[Socket] Error in ${event} listener:`, error);
      }
    });
  }

  // Connection state listeners
  onConnected(callback: () => void) {
    this.on('connected' as any, callback);
  }

  offConnected(callback: () => void) {
    this.off('connected' as any, callback);
  }

  onDisconnected(callback: (data: { reason: string }) => void) {
    this.on('disconnected' as any, callback);
  }

  offDisconnected(callback: (data: { reason: string }) => void) {
    this.off('disconnected' as any, callback);
  }

  onReconnected(callback: (data: { attemptNumber: number }) => void) {
    this.on('reconnected' as any, callback);
  }

  offReconnected(callback: (data: { attemptNumber: number }) => void) {
    this.off('reconnected' as any, callback);
  }

  onConnectionFailed(callback: (data: { error: string }) => void) {
    this.on('connection_failed' as any, callback);
  }

  offConnectionFailed(callback: (data: { error: string }) => void) {
    this.off('connection_failed' as any, callback);
  }
}

// Singleton instance
export const socket = new SocketService();

// React hook for socket connection
import { useEffect, useState, useCallback } from 'react';

export function useSocket() {
  const [isConnected, setIsConnected] = useState(socket.isConnected());
  const [connectionError, setConnectionError] = useState<string | null>(null);

  useEffect(() => {
    const handleConnected = () => {
      setIsConnected(true);
      setConnectionError(null);
    };

    const handleDisconnected = () => {
      setIsConnected(false);
    };

    const handleConnectionFailed = (data: { error: string }) => {
      setConnectionError(data.error);
      setIsConnected(false);
    };

    socket.onConnected(handleConnected);
    socket.onDisconnected(handleDisconnected);
    socket.onConnectionFailed(handleConnectionFailed);

    // Initial connection
    if (!socket.isConnected()) {
      socket.connect().catch((error) => {
        setConnectionError(error.message);
      });
    }

    return () => {
      socket.offConnected(handleConnected);
      socket.offDisconnected(handleDisconnected);
      socket.offConnectionFailed(handleConnectionFailed);
    };
  }, []);

  const connect = useCallback(() => {
    return socket.connect();
  }, []);

  const disconnect = useCallback(() => {
    socket.disconnect();
    setIsConnected(false);
  }, []);

  return {
    socket,
    isConnected,
    connectionError,
    connect,
    disconnect,
  };
}

// Hook for specific socket events
export function useSocketEvent<K extends keyof EventMap>(
  event: K,
  callback: (data: EventMap[K]) => void,
  deps: unknown[] = []
) {
  useEffect(() => {
    socket.on(event, callback);
    return () => socket.off(event, callback);
  }, [event, callback, ...deps]);
}