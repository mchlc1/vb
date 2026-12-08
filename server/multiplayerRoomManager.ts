import {
  GLADIATOR_CHARACTERS,
  getCharactersForLocation,
  type CharacterId,
} from '../src/game/characters.ts';
import {
  createInitialDuelState,
  stepDuelSimulation,
  type CombatEvent,
  type DuelState,
  type PlayerActionInputs,
} from '../src/game/combatEngine.ts';
import {
  WORLD_LOCATIONS,
  isMajapahitLocation,
  type LocationId,
} from '../src/game/locations.ts';
import {
  serializeDuelSnapshot,
  validateClientWsMessage,
  type ClientWsMessage,
  type LobbyPlayerInfo,
  type PlayerSlotNumber,
  type PublicRoomSummary,
  type RoomSnapshot,
  type RoomStatus,
  type ServerWsMessage,
} from '../src/game/multiplayerProtocol.ts';
import {
  GLADIATOR_WEAPONS,
  getWeaponsForLocation,
  type AttackDirection,
  type AttackPattern,
  type WeaponId,
} from '../src/game/weapons.ts';

export interface ClientTransport {
  send: (msg: ServerWsMessage) => void;
}

export interface RoomManagerOptions {
  disconnectGraceMs?: number;
  staleRoomMs?: number;
  gameoverIdleMs?: number;
  maxInputsPerSec?: number;
  maxControlMsgsPerSec?: number;
}

interface SlotInputState {
  moveDir: number;
  strafeDir: number;
  guardHeld: boolean;
  pendingAttack: boolean;
  pendingHeavy: boolean;
  pendingFeint: boolean;
  pendingDash: boolean;
  pendingEvade: boolean;
  attackDir: AttackDirection;
  attackPattern?: AttackPattern;
  lastSeq: number;
  rejectedSeqCount: number;
}

interface TransportRateState {
  inputWindowStart: number;
  inputCount: number;
  controlWindowStart: number;
  controlCount: number;
  droppedInputs: number;
  lastWarningAt: number;
}

interface PlayerSlot {
  slot: PlayerSlotNumber;
  clientId: string;
  name: string;
  character: CharacterId;
  weapon: WeaponId;
  ready: boolean;
  connected: boolean;
  disconnectedAt: number | null;
  rematchRequested: boolean;
  transport: ClientTransport | null;
  input: SlotInputState;
}

interface RoomRecord {
  code: string;
  location: LocationId;
  status: RoomStatus;
  createdAt: number;
  lastActivityAt: number;
  lastGraceSecondsNotice: number | null;
  slots: {
    1: PlayerSlot | null;
    2: PlayerSlot | null;
  };
  duelState: DuelState | null;
  seq: number;
  tickCount: number;
  pendingEvents: CombatEvent[];
  disconnectNotice: string | null;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DEFAULT_DISCONNECT_GRACE_MS = 10_000;
const DEFAULT_STALE_ROOM_MS = 30 * 60_000;
const DEFAULT_GAMEOVER_IDLE_MS = 5 * 60_000;
const DEFAULT_MAX_INPUTS_PER_SEC = 90;
const DEFAULT_MAX_CONTROL_MSGS_PER_SEC = 25;

function sanitizeName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 20);
  return cleaned.length > 0 ? cleaned : fallback;
}

function normalizeCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

function resolveLocationId(raw: unknown): LocationId {
  if (typeof raw === 'string' && raw in WORLD_LOCATIONS) {
    return raw as LocationId;
  }
  return 'colosseum';
}

function resolveEraLoadout(
  location: LocationId,
  characterRaw: unknown,
  weaponRaw: unknown
): { character: CharacterId; weapon: WeaponId } {
  const validChars = getCharactersForLocation(location);
  const validWeapons = getWeaponsForLocation(location);

  const charCandidate =
    typeof characterRaw === 'string' && characterRaw in GLADIATOR_CHARACTERS
      ? (characterRaw as CharacterId)
      : validChars[0].id;
  const matchedChar = validChars.find((c) => c.id === charCandidate) ?? validChars[0];

  const weaponCandidate =
    typeof weaponRaw === 'string' && weaponRaw in GLADIATOR_WEAPONS
      ? (weaponRaw as WeaponId)
      : matchedChar.defaultWeapon;
  const matchedWeapon =
    validWeapons.find((w) => w.id === weaponCandidate) ??
    validWeapons.find((w) => w.id === matchedChar.defaultWeapon) ??
    validWeapons[0];

  return {
    character: matchedChar.id,
    weapon: matchedWeapon.id,
  };
}

function createEmptyInput(): SlotInputState {
  return {
    moveDir: 0,
    strafeDir: 0,
    guardHeld: false,
    pendingAttack: false,
    pendingHeavy: false,
    pendingFeint: false,
    pendingDash: false,
    pendingEvade: false,
    attackDir: 'mid',
    attackPattern: undefined,
    lastSeq: 0,
    rejectedSeqCount: 0,
  };
}

function createRateState(now: number): TransportRateState {
  return {
    inputWindowStart: now,
    inputCount: 0,
    controlWindowStart: now,
    controlCount: 0,
    droppedInputs: 0,
    lastWarningAt: 0,
  };
}

function toLobbyPlayerInfo(slot: PlayerSlot | null): LobbyPlayerInfo | null {
  if (!slot) return null;
  return {
    slot: slot.slot,
    name: slot.name,
    character: slot.character,
    weapon: slot.weapon,
    ready: slot.ready,
    connected: slot.connected,
    rematchRequested: slot.rematchRequested,
  };
}

export class MultiplayerRoomManager {
  private rooms = new Map<string, RoomRecord>();
  private clientRoomMap = new Map<string, { code: string; slot: PlayerSlotNumber }>();
  private transportClientMap = new Map<ClientTransport, string>();
  private transportRates = new Map<ClientTransport, TransportRateState>();
  private lobbyWatchers = new Set<ClientTransport>();

  private readonly disconnectGraceMs: number;
  private readonly staleRoomMs: number;
  private readonly gameoverIdleMs: number;
  private readonly maxInputsPerSec: number;
  private readonly maxControlMsgsPerSec: number;

  constructor(options: RoomManagerOptions = {}) {
    this.disconnectGraceMs = options.disconnectGraceMs ?? DEFAULT_DISCONNECT_GRACE_MS;
    this.staleRoomMs = options.staleRoomMs ?? DEFAULT_STALE_ROOM_MS;
    this.gameoverIdleMs = options.gameoverIdleMs ?? DEFAULT_GAMEOVER_IDLE_MS;
    this.maxInputsPerSec = options.maxInputsPerSec ?? DEFAULT_MAX_INPUTS_PER_SEC;
    this.maxControlMsgsPerSec = options.maxControlMsgsPerSec ?? DEFAULT_MAX_CONTROL_MSGS_PER_SEC;
  }

  registerConnection(transport: ClientTransport, now = Date.now()): void {
    this.lobbyWatchers.add(transport);
    this.transportRates.set(transport, createRateState(now));
    transport.send({ type: 'rooms:list', rooms: this.listPublicRooms() });
  }

  unregisterConnection(transport: ClientTransport, now = Date.now()): void {
    this.lobbyWatchers.delete(transport);
    this.transportRates.delete(transport);
    const clientId = this.transportClientMap.get(transport);
    this.transportClientMap.delete(transport);
    if (!clientId) return;

    const binding = this.clientRoomMap.get(clientId);
    if (!binding) return;

    const room = this.rooms.get(binding.code);
    if (!room) {
      this.clientRoomMap.delete(clientId);
      return;
    }

    const slotObj = room.slots[binding.slot];
    if (!slotObj || slotObj.transport !== transport) return;

    if (room.status === 'waiting') {
      this.removePlayerFromRoom(room, binding.slot);
    } else {
      slotObj.connected = false;
      slotObj.disconnectedAt = now;
      slotObj.transport = null;
      slotObj.input.moveDir = 0;
      slotObj.input.strafeDir = 0;
      slotObj.input.guardHeld = false;
      slotObj.input.pendingAttack = false;
      slotObj.input.pendingHeavy = false;
      slotObj.input.pendingFeint = false;
      slotObj.input.pendingDash = false;
      slotObj.input.pendingEvade = false;
      slotObj.input.attackDir = 'mid';
      slotObj.input.attackPattern = undefined;
      const secs = Math.max(1, Math.ceil(this.disconnectGraceMs / 1000));
      room.lastGraceSecondsNotice = secs;
      room.disconnectNotice = `${slotObj.name} terputus · menunggu sambung ulang (${secs}d)...`;
      this.broadcastRoomState(room);
    }
  }

  listPublicRooms(): PublicRoomSummary[] {
    const out: PublicRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      const count = (room.slots[1] ? 1 : 0) + (room.slots[2] ? 1 : 0);
      if (count === 0) continue;
      if (room.status === 'waiting' && count < 2) {
        out.push({
          code: room.code,
          location: room.location,
          hostName: room.slots[1]?.name ?? room.slots[2]?.name ?? 'Petarung',
          playerCount: count,
          status: room.status,
          createdAt: room.createdAt,
        });
      }
    }
    out.sort((a, b) => b.createdAt - a.createdAt);
    return out.slice(0, 16);
  }

  getSlotInputDiagnostics(
    code: string,
    slot: PlayerSlotNumber
  ): { lastSeq: number; rejectedSeqCount: number } | null {
    const room = this.rooms.get(normalizeCode(code));
    const slotObj = room?.slots[slot];
    if (!slotObj) return null;
    return {
      lastSeq: slotObj.input.lastSeq,
      rejectedSeqCount: slotObj.input.rejectedSeqCount,
    };
  }

  getTransportDroppedInputs(transport: ClientTransport): number {
    return this.transportRates.get(transport)?.droppedInputs ?? 0;
  }

  handleMessage(transport: ClientTransport, rawMsg: unknown, now = Date.now()): void {
    const validated = validateClientWsMessage(rawMsg);
    if (!validated.ok) {
      transport.send({ type: 'error', message: validated.error });
      return;
    }

    const msg = validated.message;
    if (!this.consumeRateQuota(transport, msg.type === 'duel:input', now)) {
      return;
    }

    switch (msg.type) {
      case 'ping':
        transport.send({ type: 'pong', ts: msg.ts });
        break;
      case 'rooms:list':
        transport.send({ type: 'rooms:list', rooms: this.listPublicRooms() });
        break;
      case 'room:create':
        this.handleCreateRoom(transport, msg, now);
        break;
      case 'room:join':
        this.handleJoinRoom(transport, msg, now);
        break;
      case 'room:quickmatch':
        this.handleQuickMatch(transport, msg, now);
        break;
      case 'room:leave':
        this.handleLeaveRoom(transport);
        break;
      case 'room:update_loadout':
        this.handleUpdateLoadout(transport, msg, now);
        break;
      case 'room:set_location':
        this.handleSetLocation(transport, msg.location, now);
        break;
      case 'room:set_ready':
        this.handleSetReady(transport, msg.ready, now);
        break;
      case 'room:rematch':
        this.handleRematch(transport, now);
        break;
      case 'duel:input':
        this.handleDuelInput(transport, msg, now);
        break;
      default:
        transport.send({ type: 'error', message: 'Pesan tidak dikenal.' });
        break;
    }
  }

  tickRooms(dt: number, now = Date.now()): void {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    for (const room of Array.from(this.rooms.values())) {
      const bothDisconnected =
        (!room.slots[1] || !room.slots[1].connected) &&
        (!room.slots[2] || !room.slots[2].connected);
      const idleLimit =
        room.status === 'gameover'
          ? bothDisconnected
            ? Math.min(this.gameoverIdleMs, 30_000)
            : this.gameoverIdleMs
          : this.staleRoomMs;

      if (now - room.lastActivityAt > idleLimit) {
        this.destroyRoom(room);
        continue;
      }

      if ((room.status === 'countdown' || room.status === 'playing') && room.duelState) {
        const p1 = room.slots[1];
        const p2 = room.slots[2];
        const p1Expired =
          p1 &&
          !p1.connected &&
          p1.disconnectedAt !== null &&
          now - p1.disconnectedAt >= this.disconnectGraceMs;
        const p2Expired =
          p2 &&
          !p2.connected &&
          p2.disconnectedAt !== null &&
          now - p2.disconnectedAt >= this.disconnectGraceMs;

        if (p1Expired || p2Expired) {
          room.duelState.winner = p1Expired ? 'bot' : 'player';
          room.duelState.screen = 'gameover';
          room.status = 'gameover';
          room.lastActivityAt = now;
          room.lastGraceSecondsNotice = null;
          room.disconnectNotice = p1Expired
            ? `${p1?.name ?? 'Pemain 1'} keluar dari arena (Menang WO)`
            : `${p2?.name ?? 'Pemain 2'} keluar dari arena (Menang WO)`;
          room.duelState.events = [
            {
              type: room.duelState.winner === 'player' ? 'VICTORY' : 'DEFEAT',
              x: 0,
              y: 1.5,
            },
          ];
          room.seq += 1;
          this.broadcastToRoom(room, {
            type: 'duel:state',
            duel: this.buildSnapshot(room, room.duelState.events, now),
          });
          this.broadcastRoomState(room);
          continue;
        }

        // Broadcast live remaining grace countdown seconds when a slot is disconnected
        const disconnectedSlot =
          p1 && !p1.connected && p1.disconnectedAt !== null
            ? p1
            : p2 && !p2.connected && p2.disconnectedAt !== null
            ? p2
            : null;
        if (disconnectedSlot && disconnectedSlot.disconnectedAt !== null) {
          const remainingSec = Math.max(
            1,
            Math.ceil((this.disconnectGraceMs - (now - disconnectedSlot.disconnectedAt)) / 1000)
          );
          if (room.lastGraceSecondsNotice !== remainingSec) {
            room.lastGraceSecondsNotice = remainingSec;
            room.disconnectNotice = `${disconnectedSlot.name} terputus · menunggu sambung ulang (${remainingSec}d)...`;
            this.broadcastRoomState(room);
          }
        }

        if (!p1 || !p2) continue;

        const prevCountdown = room.duelState.countdownTimer;
        const p1Inputs: PlayerActionInputs = {
          moveDir: p1.input.moveDir,
          strafeDir: p1.input.strafeDir,
          guardHeld: p1.input.guardHeld,
          attackJustPressed: p1.input.pendingAttack,
          heavyAttackJustPressed: p1.input.pendingHeavy,
          feintJustPressed: p1.input.pendingFeint,
          dashJustPressed: p1.input.pendingDash,
          evadeJustPressed: p1.input.pendingEvade,
          attackDirection: p1.input.attackDir,
          attackPattern: p1.input.attackPattern,
        };
        const p2Inputs: PlayerActionInputs = {
          moveDir: p2.input.moveDir,
          strafeDir: p2.input.strafeDir,
          guardHeld: p2.input.guardHeld,
          attackJustPressed: p2.input.pendingAttack,
          heavyAttackJustPressed: p2.input.pendingHeavy,
          feintJustPressed: p2.input.pendingFeint,
          dashJustPressed: p2.input.pendingDash,
          evadeJustPressed: p2.input.pendingEvade,
          attackDirection: p2.input.attackDir,
          attackPattern: p2.input.attackPattern,
        };
        p1.input.pendingAttack = false;
        p1.input.pendingHeavy = false;
        p1.input.pendingFeint = false;
        p1.input.pendingDash = false;
        p1.input.pendingEvade = false;
        p1.input.attackPattern = undefined;
        p2.input.pendingAttack = false;
        p2.input.pendingHeavy = false;
        p2.input.pendingFeint = false;
        p2.input.pendingDash = false;
        p2.input.pendingEvade = false;
        p2.input.attackPattern = undefined;

        stepDuelSimulation(room.duelState, safeDt, {
          ...p1Inputs,
          p2Inputs,
          realDt: safeDt,
        });

        if (room.duelState.events.length > 0) {
          room.pendingEvents.push(...room.duelState.events);
        }

        if (room.status === 'countdown' && room.duelState.countdownTimer <= 0) {
          room.status = 'playing';
          this.broadcastRoomState(room);
        }

        if (room.duelState.screen === 'gameover') {
          room.status = 'gameover';
          room.lastActivityAt = now;
          this.broadcastRoomState(room);
        }

        room.tickCount += 1;
        const countdownChanged =
          Math.ceil(prevCountdown) !== Math.ceil(room.duelState.countdownTimer);
        const shouldFlush =
          room.pendingEvents.length > 0 ||
          countdownChanged ||
          room.duelState.screen === 'gameover' ||
          room.tickCount % 2 === 0;

        if (shouldFlush) {
          room.seq += 1;
          const snap = this.buildSnapshot(room, room.pendingEvents, now);
          room.pendingEvents.length = 0;
          this.broadcastToRoom(room, { type: 'duel:state', duel: snap });
        }
      }
    }
  }

  getRoomSnapshot(code: string): RoomSnapshot | null {
    const room = this.rooms.get(normalizeCode(code));
    return room ? this.toRoomSnapshot(room) : null;
  }

  getRoomDuelState(code: string): DuelState | null {
    return this.rooms.get(normalizeCode(code))?.duelState ?? null;
  }

  private consumeRateQuota(transport: ClientTransport, isInput: boolean, now: number): boolean {
    let rate = this.transportRates.get(transport);
    if (!rate) {
      rate = createRateState(now);
      this.transportRates.set(transport, rate);
    }

    if (isInput) {
      if (now - rate.inputWindowStart >= 1000) {
        rate.inputWindowStart = now;
        rate.inputCount = 0;
      }
      rate.inputCount += 1;
      if (rate.inputCount > this.maxInputsPerSec) {
        rate.droppedInputs += 1;
        if (now - rate.lastWarningAt >= 2000) {
          rate.lastWarningAt = now;
          transport.send({
            type: 'error',
            message: 'Frekuensi input melebihi batas server.',
          });
        }
        return false;
      }
      return true;
    }

    if (now - rate.controlWindowStart >= 1000) {
      rate.controlWindowStart = now;
      rate.controlCount = 0;
    }
    rate.controlCount += 1;
    if (rate.controlCount > this.maxControlMsgsPerSec) {
      if (now - rate.lastWarningAt >= 2000) {
        rate.lastWarningAt = now;
        transport.send({
          type: 'error',
          message: 'Terlalu banyak permintaan. Tunggu sebentar.',
        });
      }
      return false;
    }
    return true;
  }

  private buildSnapshot(room: RoomRecord, events: CombatEvent[], now: number) {
    return serializeDuelSnapshot(
      room.duelState!,
      room.seq,
      events,
      {
        1: room.slots[1]?.input.lastSeq ?? 0,
        2: room.slots[2]?.input.lastSeq ?? 0,
      },
      now
    );
  }

  private generateUniqueCode(): string {
    for (let attempt = 0; attempt < 24; attempt++) {
      let code = '';
      for (let i = 0; i < 5; i++) {
        code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return `R${Date.now().toString(36).toUpperCase().slice(-4)}`;
  }

  private bindTransportClient(transport: ClientTransport, clientId: string): string {
    const cleanId = clientId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `anon_${Date.now()}`;
    this.transportClientMap.set(transport, cleanId);
    return cleanId;
  }

  private detachClientFromCurrentRoom(clientId: string): void {
    const prev = this.clientRoomMap.get(clientId);
    if (!prev) return;
    const prevRoom = this.rooms.get(prev.code);
    this.clientRoomMap.delete(clientId);
    if (prevRoom) {
      this.removePlayerFromRoom(prevRoom, prev.slot);
    }
  }

  private handleCreateRoom(
    transport: ClientTransport,
    msg: Extract<ClientWsMessage, { type: 'room:create' }>,
    now: number
  ): void {
    const clientId = this.bindTransportClient(transport, msg.clientId);
    this.detachClientFromCurrentRoom(clientId);

    const location = resolveLocationId(msg.location);
    const loadout = resolveEraLoadout(location, msg.character, msg.weapon);
    const requested = normalizeCode(msg.preferredCode);
    const code =
      requested.length >= 4 && !this.rooms.has(requested)
        ? requested
        : this.generateUniqueCode();
    const slot1: PlayerSlot = {
      slot: 1,
      clientId,
      name: sanitizeName(msg.name, 'Petarung 1'),
      character: loadout.character,
      weapon: loadout.weapon,
      ready: false,
      connected: true,
      disconnectedAt: null,
      rematchRequested: false,
      transport,
      input: createEmptyInput(),
    };

    const room: RoomRecord = {
      code,
      location,
      status: 'waiting',
      createdAt: now,
      lastActivityAt: now,
      lastGraceSecondsNotice: null,
      slots: { 1: slot1, 2: null },
      duelState: null,
      seq: 0,
      tickCount: 0,
      pendingEvents: [],
      disconnectNotice: null,
    };

    this.rooms.set(code, room);
    this.clientRoomMap.set(clientId, { code, slot: 1 });

    transport.send({
      type: 'room:joined',
      code,
      slot: 1,
      room: this.toRoomSnapshot(room),
    });
    this.broadcastRoomsList();
  }

  private handleJoinRoom(
    transport: ClientTransport,
    msg: Extract<ClientWsMessage, { type: 'room:join' }>,
    now: number
  ): void {
    const clientId = this.bindTransportClient(transport, msg.clientId);
    const code = normalizeCode(msg.code);
    const room = this.rooms.get(code);
    if (!room) {
      transport.send({ type: 'error', message: `Room "${code || '?'}" tidak ditemukan.` });
      return;
    }

    // Check reconnect to existing slot first
    const existingSlotNum: PlayerSlotNumber | null =
      room.slots[1]?.clientId === clientId
        ? 1
        : room.slots[2]?.clientId === clientId
        ? 2
        : null;

    if (existingSlotNum !== null) {
      const slotObj = room.slots[existingSlotNum]!;
      const oldTransport = slotObj.transport;
      if (oldTransport && oldTransport !== transport) {
        this.transportClientMap.delete(oldTransport);
      }
      // Reset input sequence state when a new transport reconnects so client's fresh seq starts at 1 cleanly
      if (oldTransport !== transport) {
        slotObj.input = createEmptyInput();
      }
      slotObj.transport = transport;
      slotObj.connected = true;
      slotObj.disconnectedAt = null;
      if (msg.name) slotObj.name = sanitizeName(msg.name, slotObj.name);
      room.lastActivityAt = now;
      room.lastGraceSecondsNotice = null;
      room.disconnectNotice = null;
      this.clientRoomMap.set(clientId, { code, slot: existingSlotNum });

      transport.send({
        type: 'room:joined',
        code,
        slot: existingSlotNum,
        room: this.toRoomSnapshot(room),
      });
      this.broadcastRoomState(room);
      if (room.duelState && room.status !== 'waiting') {
        transport.send({
          type: 'duel:start',
          duel: this.buildSnapshot(room, [], now),
        });
      }
      return;
    }

    if (room.status !== 'waiting') {
      transport.send({ type: 'error', message: 'Pertarungan di room ini sudah berlangsung.' });
      return;
    }

    const openSlot: PlayerSlotNumber | null = !room.slots[1] ? 1 : !room.slots[2] ? 2 : null;
    if (openSlot === null) {
      transport.send({ type: 'error', message: `Room ${code} sudah penuh (2/2 pemain).` });
      return;
    }

    this.detachClientFromCurrentRoom(clientId);

    const loadout = resolveEraLoadout(room.location, msg.character, msg.weapon);
    const newSlot: PlayerSlot = {
      slot: openSlot,
      clientId,
      name: sanitizeName(msg.name, `Petarung ${openSlot}`),
      character: loadout.character,
      weapon: loadout.weapon,
      ready: false,
      connected: true,
      disconnectedAt: null,
      rematchRequested: false,
      transport,
      input: createEmptyInput(),
    };
    room.slots[openSlot] = newSlot;
    room.lastActivityAt = now;
    room.lastGraceSecondsNotice = null;
    room.disconnectNotice = null;
    this.clientRoomMap.set(clientId, { code, slot: openSlot });

    transport.send({
      type: 'room:joined',
      code,
      slot: openSlot,
      room: this.toRoomSnapshot(room),
    });
    this.broadcastRoomState(room);
    this.broadcastRoomsList();
  }

  private handleQuickMatch(
    transport: ClientTransport,
    msg: Extract<ClientWsMessage, { type: 'room:quickmatch' }>,
    now: number
  ): void {
    const preferredLoc = resolveLocationId(msg.location);
    let candidate: RoomRecord | null = null;
    for (const room of this.rooms.values()) {
      const count = (room.slots[1] ? 1 : 0) + (room.slots[2] ? 1 : 0);
      if (room.status === 'waiting' && count === 1 && room.slots[1]?.clientId !== msg.clientId) {
        if (room.location === preferredLoc) {
          candidate = room;
          break;
        }
        if (!candidate) candidate = room;
      }
    }

    if (candidate) {
      this.handleJoinRoom(
        transport,
        {
          type: 'room:join',
          code: candidate.code,
          clientId: msg.clientId,
          name: msg.name,
          character: msg.character,
          weapon: msg.weapon,
        },
        now
      );
      return;
    }

    this.handleCreateRoom(
      transport,
      {
        type: 'room:create',
        clientId: msg.clientId,
        name: msg.name,
        location: preferredLoc,
        character: msg.character,
        weapon: msg.weapon,
      },
      now
    );
  }

  private handleLeaveRoom(transport: ClientTransport): void {
    const clientId = this.transportClientMap.get(transport);
    if (!clientId) {
      transport.send({ type: 'room:left' });
      return;
    }
    const binding = this.clientRoomMap.get(clientId);
    if (!binding) {
      transport.send({ type: 'room:left' });
      return;
    }
    const room = this.rooms.get(binding.code);
    this.clientRoomMap.delete(clientId);
    transport.send({ type: 'room:left' });

    if (room) {
      this.removePlayerFromRoom(room, binding.slot);
    }
  }

  private removePlayerFromRoom(room: RoomRecord, slotNum: PlayerSlotNumber, now = Date.now()): void {
    const leaving = room.slots[slotNum];
    room.slots[slotNum] = null;

    if (!room.slots[1] && !room.slots[2]) {
      this.rooms.delete(room.code);
      this.broadcastRoomsList();
      return;
    }

    // If active match and one player intentionally left, award win
    if ((room.status === 'countdown' || room.status === 'playing') && room.duelState) {
      const remainingSlot: PlayerSlotNumber = slotNum === 1 ? 2 : 1;
      room.duelState.winner = remainingSlot === 1 ? 'player' : 'bot';
      room.duelState.screen = 'gameover';
      room.status = 'gameover';
      room.lastActivityAt = now;
      room.lastGraceSecondsNotice = null;
      room.disconnectNotice = `${leaving?.name ?? 'Lawan'} meninggalkan duel`;
      room.duelState.events = [
        {
          type: room.duelState.winner === 'player' ? 'VICTORY' : 'DEFEAT',
          x: 0,
          y: 1.5,
        },
      ];
      room.seq += 1;
      this.broadcastToRoom(room, {
        type: 'duel:state',
        duel: this.buildSnapshot(room, room.duelState.events, now),
      });
      this.broadcastRoomState(room);
      this.broadcastRoomsList();
      return;
    }

    // Promote Slot 2 -> Slot 1 if Host left while waiting / gameover
    if (slotNum === 1 && room.slots[2]) {
      const promoted = room.slots[2];
      promoted.slot = 1;
      promoted.ready = false;
      promoted.rematchRequested = false;
      room.slots[1] = promoted;
      room.slots[2] = null;
      this.clientRoomMap.set(promoted.clientId, { code: room.code, slot: 1 });
      if (room.status === 'gameover') {
        room.status = 'waiting';
        room.duelState = null;
      }
      room.lastActivityAt = now;
      promoted.transport?.send({
        type: 'room:joined',
        code: room.code,
        slot: 1,
        room: this.toRoomSnapshot(room),
      });
    } else {
      if (room.status === 'gameover') {
        room.status = 'waiting';
        room.duelState = null;
      }
      if (room.slots[1]) {
        room.slots[1].ready = false;
        room.slots[1].rematchRequested = false;
      }
      room.lastActivityAt = now;
      room.disconnectNotice = `${leaving?.name ?? 'Lawan'} keluar dari room`;
      this.broadcastRoomState(room);
    }

    this.broadcastRoomsList();
  }

  private handleUpdateLoadout(
    transport: ClientTransport,
    msg: Extract<ClientWsMessage, { type: 'room:update_loadout' }>,
    now: number
  ): void {
    const resolved = this.getSlotForTransport(transport);
    if (!resolved) return;
    const { room, slot } = resolved;
    if (room.status !== 'waiting' && room.status !== 'gameover') return;

    if (typeof msg.name === 'string') {
      slot.name = sanitizeName(msg.name, slot.name);
    }

    const nextLoadout = resolveEraLoadout(
      room.location,
      msg.character ?? slot.character,
      msg.weapon ?? slot.weapon
    );
    const gearChanged =
      nextLoadout.character !== slot.character || nextLoadout.weapon !== slot.weapon;
    slot.character = nextLoadout.character;
    slot.weapon = nextLoadout.weapon;
    if (gearChanged) {
      slot.ready = false;
    }
    room.lastActivityAt = now;
    this.broadcastRoomState(room);
  }

  private handleSetLocation(
    transport: ClientTransport,
    rawLoc: LocationId,
    now: number
  ): void {
    const resolved = this.getSlotForTransport(transport);
    if (!resolved) return;
    const { room, slot } = resolved;
    if (slot.slot !== 1) {
      transport.send({ type: 'error', message: 'Hanya Host (Pemain 1) yang bisa memilih tempat.' });
      return;
    }
    if (room.status !== 'waiting' && room.status !== 'gameover') return;

    const nextLoc = resolveLocationId(rawLoc);
    const eraChanged = isMajapahitLocation(room.location) !== isMajapahitLocation(nextLoc);
    room.location = nextLoc;
    room.lastActivityAt = now;

    if (eraChanged) {
      for (const s of [room.slots[1], room.slots[2]]) {
        if (!s) continue;
        const adapted = resolveEraLoadout(nextLoc, undefined, undefined);
        s.character = adapted.character;
        s.weapon = adapted.weapon;
        s.ready = false;
        s.rematchRequested = false;
      }
    }

    this.broadcastRoomState(room);
    this.broadcastRoomsList();
  }

  private handleSetReady(transport: ClientTransport, ready: boolean, now: number): void {
    const resolved = this.getSlotForTransport(transport);
    if (!resolved) return;
    const { room, slot } = resolved;
    if (room.status !== 'waiting') return;

    slot.ready = ready;
    room.lastActivityAt = now;
    room.disconnectNotice = null;
    this.broadcastRoomState(room);

    const p1 = room.slots[1];
    const p2 = room.slots[2];
    if (p1 && p2 && p1.connected && p2.connected && p1.ready && p2.ready) {
      this.startRoomDuel(room, now);
    }
  }

  private handleRematch(transport: ClientTransport, now: number): void {
    const resolved = this.getSlotForTransport(transport);
    if (!resolved) return;
    const { room, slot } = resolved;
    if (room.status !== 'gameover') return;

    const p1 = room.slots[1];
    const p2 = room.slots[2];
    if (!p1 || !p2 || !p1.connected || !p2.connected) {
      transport.send({ type: 'error', message: 'Lawan belum tersambung untuk tanding ulang.' });
      return;
    }

    slot.rematchRequested = true;
    room.lastActivityAt = now;
    room.disconnectNotice = null;
    this.broadcastRoomState(room);

    if (p1.rematchRequested && p2.rematchRequested) {
      this.startRoomDuel(room, now);
    }
  }

  private handleDuelInput(
    transport: ClientTransport,
    msg: Extract<ClientWsMessage, { type: 'duel:input' }>,
    now: number
  ): void {
    const resolved = this.getSlotForTransport(transport);
    if (!resolved) return;
    const { room, slot } = resolved;
    if (room.status !== 'playing' && room.status !== 'countdown') return;

    // Strict monotonic positive integer sequence validation: drop duplicates (<=) and out-of-order packets
    if (!Number.isInteger(msg.seq) || msg.seq <= slot.input.lastSeq) {
      slot.input.rejectedSeqCount += 1;
      return;
    }

    slot.input.lastSeq = msg.seq;
    const clampedMove = Number.isFinite(msg.moveDir)
      ? Math.max(-1, Math.min(1, msg.moveDir))
      : 0;
    slot.input.moveDir = Math.abs(clampedMove) < 0.05 ? 0 : clampedMove;
    const clampedStrafe =
      typeof msg.strafeDir === 'number' && Number.isFinite(msg.strafeDir)
        ? Math.max(-1, Math.min(1, msg.strafeDir))
        : 0;
    slot.input.strafeDir = Math.abs(clampedStrafe) < 0.05 ? 0 : clampedStrafe;
    slot.input.guardHeld = Boolean(msg.guardHeld);
    if (msg.attackDir) slot.input.attackDir = msg.attackDir;
    if (msg.attackPattern) slot.input.attackPattern = msg.attackPattern;
    if (msg.attackEdge) slot.input.pendingAttack = true;
    if (msg.heavyEdge) slot.input.pendingHeavy = true;
    if (msg.feintEdge) slot.input.pendingFeint = true;
    if (msg.dashEdge) slot.input.pendingDash = true;
    if (msg.evadeEdge) slot.input.pendingEvade = true;
    room.lastActivityAt = now;
  }

  private startRoomDuel(room: RoomRecord, now: number): void {
    const p1 = room.slots[1];
    const p2 = room.slots[2];
    if (!p1 || !p2) return;

    p1.ready = false;
    p2.ready = false;
    p1.rematchRequested = false;
    p2.rematchRequested = false;
    p1.input = createEmptyInput();
    p2.input = createEmptyInput();

    room.status = 'countdown';
    room.lastActivityAt = now;
    room.lastGraceSecondsNotice = null;
    room.disconnectNotice = null;
    room.seq = 1;
    room.tickCount = 0;
    room.pendingEvents = [];

    const duel = createInitialDuelState(
      'playing',
      p1.weapon,
      p2.weapon,
      p1.character,
      room.location,
      'normal',
      3,
      false,
      'multiplayer',
      p2.character
    );
    duel.events = [{ type: 'COUNTDOWN_TICK', label: '3', x: 0, y: 1.8 }];
    room.duelState = duel;

    this.broadcastRoomState(room);
    this.broadcastToRoom(room, {
      type: 'duel:start',
      duel: this.buildSnapshot(room, duel.events, now),
    });
    this.broadcastRoomsList();
  }

  private getSlotForTransport(
    transport: ClientTransport
  ): { room: RoomRecord; slot: PlayerSlot } | null {
    const clientId = this.transportClientMap.get(transport);
    if (!clientId) return null;
    const binding = this.clientRoomMap.get(clientId);
    if (!binding) return null;
    const room = this.rooms.get(binding.code);
    if (!room) return null;
    const slot = room.slots[binding.slot];
    if (!slot || slot.transport !== transport) return null;
    return { room, slot };
  }

  private toRoomSnapshot(room: RoomRecord): RoomSnapshot {
    return {
      code: room.code,
      location: room.location,
      status: room.status,
      players: {
        1: toLobbyPlayerInfo(room.slots[1]),
        2: toLobbyPlayerInfo(room.slots[2]),
      },
      disconnectNotice: room.disconnectNotice,
    };
  }

  private broadcastRoomState(room: RoomRecord): void {
    this.broadcastToRoom(room, {
      type: 'room:state',
      room: this.toRoomSnapshot(room),
    });
  }

  private broadcastToRoom(room: RoomRecord, msg: ServerWsMessage): void {
    room.slots[1]?.transport?.send(msg);
    room.slots[2]?.transport?.send(msg);
  }

  private broadcastRoomsList(): void {
    const rooms = this.listPublicRooms();
    for (const watcher of this.lobbyWatchers) {
      const resolved = this.getSlotForTransport(watcher);
      if (resolved && (resolved.room.status === 'countdown' || resolved.room.status === 'playing')) {
        continue;
      }
      watcher.send({ type: 'rooms:list', rooms });
    }
  }

  private destroyRoom(room: RoomRecord): void {
    for (const slot of [room.slots[1], room.slots[2]]) {
      if (!slot) continue;
      this.clientRoomMap.delete(slot.clientId);
      slot.transport?.send({ type: 'room:left', reason: 'Room kedaluwarsa karena tidak aktif.' });
    }
    this.rooms.delete(room.code);
    this.broadcastRoomsList();
  }
}
