import { type CharacterId } from './characters';
import { type LocationId } from './locations';
import {
  type ClientWsMessage,
  type PlayerSlotNumber,
  type PublicRoomSummary,
  type RoomSnapshot,
  type SerializedDuelSnapshot,
  type ServerWsMessage,
} from './multiplayerProtocol';
import { type WeaponId } from './weapons';

export type WsConnectionStatus = 'disconnected' | 'connecting' | 'connected';

export interface MultiplayerClientHandlers {
  onConnectionChange?: (status: WsConnectionStatus) => void;
  onRoomsList?: (rooms: PublicRoomSummary[]) => void;
  onRoomJoined?: (code: string, slot: PlayerSlotNumber, room: RoomSnapshot) => void;
  onRoomState?: (room: RoomSnapshot) => void;
  onRoomLeft?: (reason?: string) => void;
  onDuelStart?: (duel: SerializedDuelSnapshot) => void;
  onDuelState?: (duel: SerializedDuelSnapshot) => void;
  onError?: (message: string) => void;
  onPingUpdate?: (pingMs: number) => void;
}

const CLIENT_ID_STORAGE_KEY = 'aether_blade_mp_client_id';

export function getOrCreateTabClientId(): string {
  if (typeof window === 'undefined') return 'server_test';
  try {
    const existing = window.sessionStorage.getItem(CLIENT_ID_STORAGE_KEY);
    if (existing && existing.length >= 6) return existing;
    const next =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem(CLIENT_ID_STORAGE_KEY, next);
    return next;
  } catch {
    return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

export class MultiplayerClient {
  readonly clientId: string;
  private ws: WebSocket | null = null;
  private handlers: MultiplayerClientHandlers;
  private status: WsConnectionStatus = 'disconnected';
  private shouldStayConnected = false;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private reconnectAttempt = 0;
  private activeRoomCode: string | null = null;
  private activePlayerName = 'Petarung';
  private pendingQueue: ClientWsMessage[] = [];

  private inputSeq = 0;
  private lastSentMoveDir = 0;
  private lastSentGuard = false;
  private lastSentAt = 0;

  constructor(handlers: MultiplayerClientHandlers) {
    this.handlers = handlers;
    this.clientId = getOrCreateTabClientId();
  }

  setHandlers(handlers: MultiplayerClientHandlers): void {
    this.handlers = handlers;
  }

  getStatus(): WsConnectionStatus {
    return this.status;
  }

  connect(): void {
    if (typeof window === 'undefined') return;
    this.shouldStayConnected = true;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.openSocket();
  }

  disconnect(): void {
    this.shouldStayConnected = false;
    this.activeRoomCode = null;
    this.pendingQueue = [];
    this.clearTimers();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore close errors
      }
      this.ws = null;
    }
    this.setStatus('disconnected');
  }

  requestRooms(): void {
    this.send({ type: 'rooms:list' });
  }

  createRoom(
    name: string,
    location: LocationId,
    character: CharacterId,
    weapon: WeaponId
  ): void {
    this.activePlayerName = name;
    this.send({
      type: 'room:create',
      clientId: this.clientId,
      name,
      location,
      character,
      weapon,
    });
  }

  joinRoom(
    code: string,
    name: string,
    character?: CharacterId,
    weapon?: WeaponId
  ): void {
    this.activePlayerName = name;
    this.send({
      type: 'room:join',
      code: code.trim().toUpperCase(),
      clientId: this.clientId,
      name,
      character,
      weapon,
    });
  }

  quickMatch(
    name: string,
    location: LocationId,
    character: CharacterId,
    weapon: WeaponId
  ): void {
    this.activePlayerName = name;
    this.send({
      type: 'room:quickmatch',
      clientId: this.clientId,
      name,
      location,
      character,
      weapon,
    });
  }

  leaveRoom(): void {
    this.activeRoomCode = null;
    this.send({ type: 'room:leave' });
  }

  updateLoadout(loadout: { character?: CharacterId; weapon?: WeaponId; name?: string }): void {
    if (loadout.name) this.activePlayerName = loadout.name;
    this.send({
      type: 'room:update_loadout',
      ...loadout,
    });
  }

  setLocation(location: LocationId): void {
    this.send({ type: 'room:set_location', location });
  }

  setReady(ready: boolean): void {
    this.send({ type: 'room:set_ready', ready });
  }

  requestRematch(): void {
    this.send({ type: 'room:rematch' });
  }

  sendInput(
    moveDir: number,
    guardHeld: boolean,
    attackEdge: boolean,
    dashEdge: boolean
  ): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    const normalizedMove = Math.abs(moveDir) < 0.05 ? 0 : Math.max(-1, Math.min(1, moveDir));
    const changed =
      attackEdge ||
      dashEdge ||
      guardHeld !== this.lastSentGuard ||
      Math.abs(normalizedMove - this.lastSentMoveDir) > 0.08;

    if (!changed && now - this.lastSentAt < 50) {
      return;
    }

    this.lastSentMoveDir = normalizedMove;
    this.lastSentGuard = guardHeld;
    this.lastSentAt = now;
    this.inputSeq += 1;

    this.send({
      type: 'duel:input',
      seq: this.inputSeq,
      moveDir: normalizedMove,
      guardHeld,
      attackEdge,
      dashEdge,
    });
  }

  private setStatus(next: WsConnectionStatus): void {
    if (this.status === next) return;
    this.status = next;
    this.handlers.onConnectionChange?.(next);
  }

  private clearTimers(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private openSocket(): void {
    this.clearTimers();
    this.setStatus('connecting');
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.reconnectAttempt = 0;
      this.setStatus('connected');

      // Rejoin room automatically if socket dropped mid-session
      if (this.activeRoomCode) {
        ws.send(
          JSON.stringify({
            type: 'room:join',
            code: this.activeRoomCode,
            clientId: this.clientId,
            name: this.activePlayerName,
          } satisfies ClientWsMessage)
        );
      }

      if (this.pendingQueue.length > 0) {
        for (const msg of this.pendingQueue) {
          ws.send(JSON.stringify(msg));
        }
        this.pendingQueue = [];
      }

      this.pingTimer = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping', ts: Date.now() } satisfies ClientWsMessage));
        }
      }, 4000);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as ServerWsMessage;
        this.dispatchServerMessage(msg);
      } catch {
        // ignore malformed packets
      }
    };

    ws.onclose = () => {
      if (this.ws === ws) {
        this.ws = null;
      }
      this.clearTimers();
      this.setStatus('disconnected');
      if (this.shouldStayConnected) {
        const delay = Math.min(3000, 600 * Math.pow(1.6, this.reconnectAttempt));
        this.reconnectAttempt += 1;
        this.reconnectTimer = window.setTimeout(() => {
          if (this.shouldStayConnected) {
            this.openSocket();
          }
        }, delay);
      }
    };

    ws.onerror = () => {
      // onclose handles retry
    };
  }

  private dispatchServerMessage(msg: ServerWsMessage): void {
    switch (msg.type) {
      case 'pong':
        this.handlers.onPingUpdate?.(Math.max(1, Date.now() - msg.ts));
        break;
      case 'rooms:list':
        this.handlers.onRoomsList?.(msg.rooms);
        break;
      case 'room:joined':
        this.activeRoomCode = msg.code;
        this.handlers.onRoomJoined?.(msg.code, msg.slot, msg.room);
        break;
      case 'room:state':
        this.handlers.onRoomState?.(msg.room);
        break;
      case 'room:left':
        this.activeRoomCode = null;
        this.handlers.onRoomLeft?.(msg.reason);
        break;
      case 'duel:start':
        this.handlers.onDuelStart?.(msg.duel);
        break;
      case 'duel:state':
        this.handlers.onDuelState?.(msg.duel);
        break;
      case 'error':
        this.handlers.onError?.(msg.message);
        break;
      default:
        break;
    }
  }

  private send(msg: ClientWsMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else {
      if (msg.type !== 'duel:input' && msg.type !== 'ping') {
        this.pendingQueue.push(msg);
        this.connect();
      }
    }
  }
}
