import type { PhysicalCommand } from '../actions/types';
import { frameCommand, parseInbound, type InboundMessage } from './protocol';

export type RobotLink = 'unconfigured' | 'connecting' | 'open' | 'closed';

type Listener = (message: InboundMessage) => void;

export class Esp32Client {
  private socket: WebSocket | null = null;
  private status: RobotLink = 'unconfigured';
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private ping: ReturnType<typeof setInterval> | null = null;
  private attempt = 0;
  private seq = 1;
  private stopped = true;
  private pending: string | null = null;
  private lastSent = 0;
  private readonly listeners = new Set<Listener>();
  private readonly statusListeners = new Set<(status: RobotLink) => void>();

  constructor(private readonly url: string | undefined) {}

  get link(): RobotLink {
    return this.status;
  }

  start(): void {
    this.stopped = false;
    if (!this.url) {
      this.setStatus('unconfigured');
      return;
    }
    this.connect();
  }

  stop(): void {
    this.stopped = true;
    if (this.flushTimer) clearTimeout(this.flushTimer);
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.ping) clearInterval(this.ping);
    this.flushTimer = null;
    this.reconnectTimer = null;
    this.ping = null;
    this.socket?.close();
    this.socket = null;
    this.setStatus(this.url ? 'closed' : 'unconfigured');
  }

  onMessage(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  onStatus(listener: (status: RobotLink) => void): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  send(command: PhysicalCommand): boolean {
    if (command.type === 'estop') {
      this.pending = null;
      return this.write(JSON.stringify(frameCommand(command, this.seq++)));
    }
    const message = JSON.stringify(frameCommand(command, this.seq++));
    const now = Date.now();
    if (now - this.lastSent < 70) {
      this.pending = message;
      this.flushTimer ??= setTimeout(() => this.flush(), 70);
      return this.socket?.readyState === WebSocket.OPEN;
    }
    return this.write(message);
  }

  private flush(): void {
    this.flushTimer = null;
    if (this.pending) {
      const message = this.pending;
      this.pending = null;
      this.write(message);
    }
  }

  private write(message: string): boolean {
    if (this.socket?.readyState !== WebSocket.OPEN) return false;
    this.socket.send(message);
    this.lastSent = Date.now();
    return true;
  }

  private connect(): void {
    if (this.stopped || !this.url) return;
    this.setStatus('connecting');
    let socket: WebSocket;
    try {
      socket = new WebSocket(this.url);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.socket = socket;
    socket.addEventListener('open', () => {
      this.attempt = 0;
      this.setStatus('open');
      this.ping = setInterval(() => {
        this.write(JSON.stringify({ v: 1, id: this.seq++, type: 'ping' }));
      }, 10_000);
    });
    socket.addEventListener('message', (event) => {
      if (typeof event.data !== 'string') return;
      const message = parseInbound(event.data);
      if (!message || message.type === 'pong') return;
      for (const listener of this.listeners) listener(message);
    });
    socket.addEventListener('close', () => {
      if (this.ping) clearInterval(this.ping);
      this.ping = null;
      if (this.socket === socket) this.socket = null;
      if (!this.stopped) {
        this.setStatus('closed');
        this.scheduleReconnect();
      }
    });
    socket.addEventListener('error', () => {
      socket.close();
    });
  }

  private scheduleReconnect(): void {
    if (this.stopped || this.reconnectTimer) return;
    const delay = Math.min(15_000, 1000 * 2 ** this.attempt);
    this.attempt += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  private setStatus(status: RobotLink): void {
    this.status = status;
    for (const listener of this.statusListeners) listener(status);
  }
}
