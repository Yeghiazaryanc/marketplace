import { io, type Socket } from 'socket.io-client';
import { API_BASE_URL } from '../api/baseApi';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from './socketTypes';

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export function resolveSocketOrigin(): string {
  const explicit = import.meta.env.VITE_SOCKET_URL?.trim();
  if (explicit) return explicit;

  try {
    const base =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'http://localhost:4001';
    return new URL(API_BASE_URL, base).origin;
  } catch {
    return 'http://localhost:4001';
  }
}

class SocketManager {
  private socket: AppSocket | null = null;

  getSocket(): AppSocket | null {
    return this.socket;
  }

  connect(accessToken: string): AppSocket {
    if (!this.socket) {
      this.socket = io(resolveSocketOrigin(), {
        autoConnect: false,
        withCredentials: true,
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 8,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 10000,
        auth: { token: accessToken },
      });
    } else {
      this.socket.auth = { token: accessToken };
    }

    if (!this.socket.connected) {
      this.socket.connect();
    }

    return this.socket;
  }

  updateAuthToken(accessToken: string): void {
    if (!this.socket) return;
    this.socket.auth = { token: accessToken };
  }

  disconnect(): void {
    if (!this.socket) return;
    this.socket.removeAllListeners();
    this.socket.io.removeAllListeners();
    this.socket.disconnect();
    this.socket = null;
  }
}

export const socketManager = new SocketManager();