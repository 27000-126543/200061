import { io, Socket } from 'socket.io-client';

const SOCKET_URL = (import.meta as any).env.VITE_SOCKET_URL || 'http://localhost:3001';

class SocketClient {
  private socket: Socket | null = null;
  private token: string | null = null;

  connect(token?: string): Socket {
    if (token) {
      this.token = token;
    }

    if (this.socket && this.socket.connected) {
      return this.socket;
    }

    this.socket = io(SOCKET_URL, {
      auth: {
        token: this.token || undefined
      },
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      timeout: 20000
    });

    this.socket.on('connect', () => {
      console.log('WebSocket 已连接');
    });

    this.socket.on('disconnect', () => {
      console.log('WebSocket 已断开');
    });

    this.socket.on('connect_error', (error) => {
      console.error('WebSocket 连接错误:', error.message);
    });

    return this.socket;
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  getSocket(): Socket | null {
    return this.socket;
  }

  emit(event: string, data?: any): void {
    if (!this.socket) {
      this.connect();
    }
    
    if (this.socket) {
      if (this.socket.connected) {
        this.socket.emit(event, data);
      } else {
        this.socket.once('connect', () => {
          this.socket?.emit(event, data);
        });
      }
    }
  }

  on(event: string, callback: (data: any) => void): void {
    if (this.socket) {
      this.socket.on(event, callback);
    }
  }

  off(event: string, callback?: (data: any) => void): void {
    if (this.socket) {
      if (callback) {
        this.socket.off(event, callback);
      } else {
        this.socket.off(event);
      }
    }
  }
}

export const socketClient = new SocketClient();
