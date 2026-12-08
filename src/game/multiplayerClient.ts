import Peer, { type DataConnection } from 'peerjs';
import { MultiplayerRoomManager, type ClientTransport } from '../../server/multiplayerRoomManager.ts';
import { type CharacterId } from './characters.ts';
import { type LocationId } from './locations.ts';
import {
  validateClientWsMessage,
  type ClientWsMessage,
  type PlayerSlotNumber,
  type PublicRoomSummary,
  type RoomSnapshot,
  type SerializedDuelSnapshot,
  type ServerWsMessage,
} from './multiplayerProtocol.ts';
import { type AttackDirection, type AttackPattern, type WeaponId } from './weapons.ts';

export type WsConnectionStatus = 'disconnected' | 'connecting' | 'connected';
export type TransportMode = 'ws' | 'p2p';

export interface MultiplayerClientHandlers {
  onConnectionChange?: (status: WsConnectionStatus) => void;
  onTransportModeChange?: (mode: TransportMode) => void;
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
const PEER_PREFIX = 'aetherblade-pvp-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const PEER_CONFIG = {
  host: '0.peerjs.com',
  port: 443,
  path: '/',
  secure: true,
  debug: 0,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ],
  },
};

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

function resolveConfiguredWsUrl(): string | null {
  const raw = (import.meta.env?.VITE_WS_URL as string | undefined)?.trim();
  if (!raw) return null;
  if (raw.startsWith('ws://') || raw.startsWith('wss://')) return raw;
  if (raw.startsWith('https://')) return `wss://${raw.slice('https://'.length)}`;
  if (raw.startsWith('http://')) return `ws://${raw.slice('http://'.length)}`;
  return raw;
}

function parseServerMessage(raw: unknown): ServerWsMessage | null {
  try {
    const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (obj && typeof obj === 'object' && typeof (obj as ServerWsMessage).type === 'string') {
      return obj as ServerWsMessage;
    }
  } catch {
    // ignore malformed packet
  }
  return null;
}

function parseRawJson(raw: unknown): unknown {
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  return raw;
}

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
  private transportMode: TransportMode = 'ws';
  private detectedBackend: TransportMode | null = null;
  private probingBackend = false;
  private wsOpenedOnce = false;
  private shouldStayConnected = false;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private reconnectAttempt = 0;
  private activeRoomCode: string | null = null;
  private activePlayerName = 'Petarung';
  private pendingQueue: ClientWsMessage[] = [];

  // WebRTC P2P state (used automatically when deployed on static hosts like Netlify without /ws)
  private peer: Peer | null = null;
  private guestConn: DataConnection | null = null;
  private p2pJoinTimeout: number | null = null;
  private p2pManager: MultiplayerRoomManager | null = null;
  private p2pHostTransport: ClientTransport | null = null;
  private p2pTickTimer: number | null = null;
  private p2pGuests = new Map<DataConnection, ClientTransport>();

  private inputSeq = 0;
  private lastSentMoveDir = 0;
  private lastSentStrafeDir = 0;
  private lastSentGuard = false;
  private lastSentAttackDir: AttackDirection = 'mid';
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

  getTransportMode(): TransportMode {
    return this.transportMode;
  }

  getCurrentInputSeq(): number {
    return Math.max(1, this.inputSeq);
  }

  resetInputSequence(): void {
    this.inputSeq = 0;
    this.lastSentMoveDir = 0;
    this.lastSentStrafeDir = 0;
    this.lastSentGuard = false;
    this.lastSentAttackDir = 'mid';
    this.lastSentAt = 0;
  }

  connect(): void {
    if (typeof window === 'undefined') return;
    this.shouldStayConnected = true;

    const configuredUrl = resolveConfiguredWsUrl();
    if (configuredUrl) {
      this.setTransportMode('ws');
      if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
        return;
      }
      this.openSocket(configuredUrl);
      return;
    }

    if (this.detectedBackend === 'p2p') {
      this.activateP2pMode();
      return;
    }

    if (this.detectedBackend === 'ws') {
      if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
        return;
      }
      this.openSocket(this.getDefaultWsUrl());
      return;
    }

    const host = window.location.hostname.toLowerCase();
    const isKnownStaticHost =
      host.endsWith('.netlify.app') ||
      host.endsWith('.netlify.live') ||
      host.endsWith('.pages.dev') ||
      host.endsWith('.github.io') ||
      host.endsWith('.vercel.app');
    if (isKnownStaticHost) {
      this.detectedBackend = 'p2p';
      this.activateP2pMode();
      return;
    }

    if (this.probingBackend) return;
    this.probingBackend = true;
    this.setStatus('connecting');
    void this.probeBackendAndConnect();
  }

  disconnect(): void {
    this.shouldStayConnected = false;
    this.probingBackend = false;
    this.activeRoomCode = null;
    this.pendingQueue = [];
    this.clearTimers();
    this.teardownP2p();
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
    if (this.transportMode === 'p2p') {
      this.handlers.onRoomsList?.([]);
      return;
    }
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
    if (this.transportMode === 'p2p') {
      if (this.p2pManager && this.p2pHostTransport) {
        this.p2pManager.handleMessage(this.p2pHostTransport, { type: 'room:leave' });
      } else if (this.guestConn && this.guestConn.open) {
        this.guestConn.send(JSON.stringify({ type: 'room:leave' } satisfies ClientWsMessage));
      }
      this.teardownP2p();
      this.handlers.onRoomLeft?.();
      return;
    }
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
    dashEdge: boolean,
    attackDir: AttackDirection = 'mid',
    heavyEdge = false,
    feintEdge = false,
    strafeDir = 0,
    attackPattern?: AttackPattern,
    evadeEdge = false
  ): { sent: boolean; seq: number } {
    const now = performance.now();
    const normalizedMove = Math.abs(moveDir) < 0.05 ? 0 : Math.max(-1, Math.min(1, moveDir));
    const normalizedStrafe = Math.abs(strafeDir) < 0.05 ? 0 : Math.max(-1, Math.min(1, strafeDir));
    const changed =
      attackEdge ||
      heavyEdge ||
      feintEdge ||
      dashEdge ||
      evadeEdge ||
      guardHeld !== this.lastSentGuard ||
      attackDir !== this.lastSentAttackDir ||
      Math.abs(normalizedMove - this.lastSentMoveDir) > 0.08 ||
      Math.abs(normalizedStrafe - this.lastSentStrafeDir) > 0.08;

    if (!changed && now - this.lastSentAt < 33) {
      return { sent: false, seq: Math.max(1, this.inputSeq) };
    }

    this.lastSentMoveDir = normalizedMove;
    this.lastSentStrafeDir = normalizedStrafe;
    this.lastSentGuard = guardHeld;
    this.lastSentAttackDir = attackDir;
    this.lastSentAt = now;
    this.inputSeq += 1;

    const msg: ClientWsMessage = {
      type: 'duel:input',
      seq: this.inputSeq,
      moveDir: normalizedMove,
      strafeDir: normalizedStrafe,
      guardHeld,
      attackEdge,
      dashEdge,
      evadeEdge,
      attackDir,
      ...(attackPattern ? { attackPattern } : {}),
      heavyEdge,
      feintEdge,
    };

    if (this.transportMode === 'p2p') {
      this.dispatchP2pOutgoing(msg);
      return { sent: true, seq: this.inputSeq };
    }

    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return { sent: false, seq: this.inputSeq };
    }
    this.send(msg);
    return { sent: true, seq: this.inputSeq };
  }

  private getDefaultWsUrl(): string {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  private async probeBackendAndConnect(): Promise<void> {
    let hasWsBackend = false;
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 1600);
      const res = await fetch('/api/health', {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      window.clearTimeout(timer);
      const contentType = res.headers.get('content-type') ?? '';
      if (res.ok && contentType.includes('application/json')) {
        const body = (await res.json()) as { ok?: unknown };
        hasWsBackend = body?.ok === true;
      }
    } catch {
      hasWsBackend = false;
    }

    this.probingBackend = false;
    if (!this.shouldStayConnected) return;

    if (hasWsBackend) {
      this.detectedBackend = 'ws';
      this.setTransportMode('ws');
      this.openSocket(this.getDefaultWsUrl());
    } else {
      this.detectedBackend = 'p2p';
      this.activateP2pMode();
    }
  }

  private activateP2pMode(): void {
    this.setTransportMode('p2p');
    this.setStatus('connected');
    this.handlers.onRoomsList?.([]);
    this.flushPendingQueue();
  }

  private setStatus(next: WsConnectionStatus): void {
    if (this.status === next) return;
    this.status = next;
    this.handlers.onConnectionChange?.(next);
  }

  private setTransportMode(mode: TransportMode): void {
    if (this.transportMode === mode) return;
    this.transportMode = mode;
    this.handlers.onTransportModeChange?.(mode);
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

  private openSocket(url: string): void {
    this.clearTimers();
    this.setStatus('connecting');
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.wsOpenedOnce = true;
      this.reconnectAttempt = 0;
      this.resetInputSequence();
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

      this.flushPendingQueue();

      this.pingTimer = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping', ts: Date.now() } satisfies ClientWsMessage));
        }
      }, 4000);
    };

    ws.onmessage = (event) => {
      const msg = parseServerMessage(event.data);
      if (msg) {
        this.dispatchServerMessage(msg);
      }
    };

    ws.onclose = () => {
      if (this.ws === ws) {
        this.ws = null;
      }
      this.clearTimers();

      // If same-origin /ws never connected on static hosting, fall back immediately to WebRTC P2P
      if (this.shouldStayConnected && !this.wsOpenedOnce && !resolveConfiguredWsUrl()) {
        this.detectedBackend = 'p2p';
        this.activateP2pMode();
        return;
      }

      this.setStatus('disconnected');
      if (this.shouldStayConnected) {
        const delay = Math.min(3000, 600 * Math.pow(1.6, this.reconnectAttempt));
        this.reconnectAttempt += 1;
        this.reconnectTimer = window.setTimeout(() => {
          if (this.shouldStayConnected) {
            this.openSocket(url);
          }
        }, delay);
      }
    };

    ws.onerror = () => {
      // onclose handles retry or P2P fallback
    };
  }

  private flushPendingQueue(): void {
    if (this.pendingQueue.length === 0) return;
    const queued = [...this.pendingQueue];
    this.pendingQueue = [];
    for (const msg of queued) {
      this.send(msg);
    }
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
        this.resetInputSequence();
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
    if (this.transportMode === 'p2p') {
      if (this.status !== 'connected') {
        if (msg.type !== 'duel:input' && msg.type !== 'ping') {
          this.pendingQueue.push(msg);
          this.connect();
        }
        return;
      }
      this.dispatchP2pOutgoing(msg);
      return;
    }

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else if (msg.type !== 'duel:input' && msg.type !== 'ping') {
      this.pendingQueue.push(msg);
      this.connect();
    }
  }

  // -------------------- WebRTC P2P Transport (Netlify / Static Hosting) --------------------

  private teardownP2p(): void {
    if (this.p2pJoinTimeout !== null) {
      window.clearTimeout(this.p2pJoinTimeout);
      this.p2pJoinTimeout = null;
    }
    if (this.p2pTickTimer !== null) {
      window.clearInterval(this.p2pTickTimer);
      this.p2pTickTimer = null;
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    for (const conn of this.p2pGuests.keys()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.p2pGuests.clear();
    if (this.guestConn) {
      try {
        this.guestConn.close();
      } catch {
        // ignore
      }
      this.guestConn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    this.p2pManager = null;
    this.p2pHostTransport = null;
  }

  private dispatchP2pOutgoing(msg: ClientWsMessage): void {
    if (msg.type === 'rooms:list') {
      this.handlers.onRoomsList?.([]);
      return;
    }

    if (msg.type === 'room:create') {
      this.startP2pHost(msg, 0);
      return;
    }

    if (msg.type === 'room:join') {
      this.startP2pGuest(msg);
      return;
    }

    if (msg.type === 'room:quickmatch') {
      this.handlers.onError?.(
        'Mode P2P (Netlify) tidak memiliki daftar publik lintas jaringan. Klik "Buat Room" lalu bagikan Kode/Link ke lawan, atau masukkan Kode Room.'
      );
      return;
    }

    if (this.p2pManager && this.p2pHostTransport) {
      this.p2pManager.handleMessage(this.p2pHostTransport, msg);
      return;
    }

    if (this.guestConn && this.guestConn.open) {
      this.guestConn.send(JSON.stringify(msg));
    }
  }

  private startP2pHost(
    createMsg: Extract<ClientWsMessage, { type: 'room:create' }>,
    attempt: number
  ): void {
    this.teardownP2p();
    const code = generateRoomCode();
    const peerId = `${PEER_PREFIX}${code}`;
    const peer = new Peer(peerId, PEER_CONFIG);
    this.peer = peer;

    let opened = false;
    const openTimeout = window.setTimeout(() => {
      if (!opened && this.peer === peer) {
        this.teardownP2p();
        this.handlers.onError?.('Gagal membuka koneksi P2P untuk membuat room. Coba lagi.');
      }
    }, 10_000);

    peer.on('open', () => {
      if (this.peer !== peer) return;
      opened = true;
      window.clearTimeout(openTimeout);

      const manager = new MultiplayerRoomManager();
      const hostTransport: ClientTransport = {
        send: (serverMsg) => {
          this.dispatchServerMessage(serverMsg);
        },
      };
      this.p2pManager = manager;
      this.p2pHostTransport = hostTransport;
      manager.registerConnection(hostTransport);

      let lastTickMs = Date.now();
      this.p2pTickTimer = window.setInterval(() => {
        const now = Date.now();
        const dt = Math.max(0.001, (now - lastTickMs) / 1000);
        lastTickMs = now;
        manager.tickRooms(dt, now);
      }, 1000 / 60);

      manager.handleMessage(hostTransport, {
        ...createMsg,
        preferredCode: code,
      });
    });

    peer.on('connection', (conn: DataConnection) => {
      if (this.peer !== peer || !this.p2pManager) {
        conn.close();
        return;
      }
      const manager = this.p2pManager;
      const guestTransport: ClientTransport = {
        send: (serverMsg) => {
          if (conn.open) {
            conn.send(JSON.stringify(serverMsg));
          }
        },
      };
      this.p2pGuests.set(conn, guestTransport);

      conn.on('open', () => {
        manager.registerConnection(guestTransport);
      });

      conn.on('data', (raw) => {
        const parsed = parseRawJson(raw);
        const validated = validateClientWsMessage(parsed);
        if (!validated.ok) {
          guestTransport.send({ type: 'error', message: validated.error });
          return;
        }
        manager.handleMessage(guestTransport, validated.message);
      });

      const handleDisconnect = () => {
        if (!this.p2pGuests.has(conn)) return;
        this.p2pGuests.delete(conn);
        manager.unregisterConnection(guestTransport);
      };
      conn.on('close', handleDisconnect);
      conn.on('error', handleDisconnect);
    });

    peer.on('error', (err) => {
      if (this.peer !== peer) return;
      window.clearTimeout(openTimeout);
      if (!opened && err.type === 'unavailable-id' && attempt < 3) {
        this.startP2pHost(createMsg, attempt + 1);
        return;
      }
      if (!opened) {
        this.teardownP2p();
      }
      this.handlers.onError?.(
        `Gagal membuat room P2P (${err.type || 'network'}). Periksa koneksi internet Anda.`
      );
    });
  }

  private startP2pGuest(joinMsg: Extract<ClientWsMessage, { type: 'room:join' }>): void {
    const cleanCode = joinMsg.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!cleanCode) {
      this.handlers.onError?.('Kode room tidak valid.');
      return;
    }

    this.teardownP2p();
    const peer = new Peer(PEER_CONFIG);
    this.peer = peer;

    let joinedRoom = false;
    this.p2pJoinTimeout = window.setTimeout(() => {
      if (!joinedRoom && this.peer === peer) {
        this.teardownP2p();
        this.handlers.onError?.(
          `Room "${cleanCode}" tidak merespons. Pastikan kode benar dan Host masih di halaman.`
        );
      }
    }, 12_000);

    peer.on('open', () => {
      if (this.peer !== peer) return;
      const conn = peer.connect(`${PEER_PREFIX}${cleanCode}`, {
        reliable: true,
        serialization: 'json',
      });
      this.guestConn = conn;

      conn.on('open', () => {
        if (this.guestConn !== conn) return;
        conn.send(JSON.stringify({ ...joinMsg, code: cleanCode } satisfies ClientWsMessage));

        this.pingTimer = window.setInterval(() => {
          if (conn.open) {
            conn.send(JSON.stringify({ type: 'ping', ts: Date.now() } satisfies ClientWsMessage));
          }
        }, 4000);
      });

      conn.on('data', (raw) => {
        const msg = parseServerMessage(raw);
        if (!msg) return;
        if (msg.type === 'room:joined') {
          joinedRoom = true;
          if (this.p2pJoinTimeout !== null) {
            window.clearTimeout(this.p2pJoinTimeout);
            this.p2pJoinTimeout = null;
          }
        }
        this.dispatchServerMessage(msg);
      });

      conn.on('close', () => {
        if (this.guestConn !== conn) return;
        const wasActive = this.activeRoomCode !== null;
        this.teardownP2p();
        if (wasActive) {
          this.activeRoomCode = null;
          this.handlers.onRoomLeft?.('Koneksi ke Host room terputus.');
        } else if (!joinedRoom) {
          this.handlers.onError?.(`Tidak dapat terhubung ke Room "${cleanCode}".`);
        }
      });

      conn.on('error', () => {
        if (this.guestConn !== conn) return;
        if (!joinedRoom) {
          this.teardownP2p();
          this.handlers.onError?.(`Gagal menghubungi Room "${cleanCode}".`);
        }
      });
    });

    peer.on('error', (err) => {
      if (this.peer !== peer) return;
      if (err.type === 'peer-unavailable') {
        this.teardownP2p();
        this.handlers.onError?.(`Room "${cleanCode}" tidak ditemukan atau Host sudah keluar.`);
        return;
      }
      if (!joinedRoom) {
        this.teardownP2p();
        this.handlers.onError?.(`Gagal terhubung ke Room "${cleanCode}" (${err.type || 'network'}).`);
      }
    });
  }
}
