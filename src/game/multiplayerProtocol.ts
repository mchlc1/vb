import { GLADIATOR_CHARACTERS, type CharacterId } from './characters.ts';
import {
  type CombatEvent,
  type DuelState,
  type FighterState,
  type GameScreenState,
  type MatchStats,
} from './combatEngine.ts';
import { WORLD_LOCATIONS, type LocationId } from './locations.ts';
import {
  GLADIATOR_WEAPONS,
  type AttackDirection,
  type AttackPattern,
  type WeaponId,
} from './weapons.ts';

export type PlayerSlotNumber = 1 | 2;
export type RoomStatus = 'waiting' | 'countdown' | 'playing' | 'gameover';

export interface LobbyPlayerInfo {
  slot: PlayerSlotNumber;
  name: string;
  character: CharacterId;
  weapon: WeaponId;
  ready: boolean;
  connected: boolean;
  rematchRequested: boolean;
}

export interface PublicRoomSummary {
  code: string;
  location: LocationId;
  hostName: string;
  playerCount: number;
  status: RoomStatus;
  createdAt: number;
}

export interface RoomSnapshot {
  code: string;
  location: LocationId;
  status: RoomStatus;
  players: {
    1: LobbyPlayerInfo | null;
    2: LobbyPlayerInfo | null;
  };
  disconnectNotice: string | null;
}

export interface SerializedDuelSnapshot {
  seq: number;
  serverTime: number;
  ackSeq: {
    1: number;
    2: number;
  };
  location: LocationId;
  countdownTimer: number;
  winner: 'player' | 'bot' | null;
  screen: GameScreenState;
  hitstopTimer: number;
  cameraTrauma: number;
  player: FighterState;
  bot: FighterState;
  stats: MatchStats;
  events: CombatEvent[];
}

export type ClientWsMessage =
  | { type: 'rooms:list' }
  | {
      type: 'room:create';
      clientId: string;
      name: string;
      location: LocationId;
      character: CharacterId;
      weapon: WeaponId;
      preferredCode?: string;
    }
  | {
      type: 'room:join';
      code: string;
      clientId: string;
      name: string;
      character?: CharacterId;
      weapon?: WeaponId;
    }
  | {
      type: 'room:quickmatch';
      clientId: string;
      name: string;
      location: LocationId;
      character: CharacterId;
      weapon: WeaponId;
    }
  | { type: 'room:leave' }
  | {
      type: 'room:update_loadout';
      character?: CharacterId;
      weapon?: WeaponId;
      name?: string;
    }
  | { type: 'room:set_location'; location: LocationId }
  | { type: 'room:set_ready'; ready: boolean }
  | { type: 'room:rematch' }
  | {
      type: 'duel:input';
      seq: number;
      moveDir: number;
      strafeDir?: number;
      guardHeld: boolean;
      attackEdge: boolean;
      dashEdge: boolean;
      evadeEdge?: boolean;
      attackDir?: AttackDirection;
      attackPattern?: AttackPattern;
      heavyEdge?: boolean;
      feintEdge?: boolean;
    }
  | { type: 'ping'; ts: number };

export type ServerWsMessage =
  | { type: 'rooms:list'; rooms: PublicRoomSummary[] }
  | { type: 'room:joined'; code: string; slot: PlayerSlotNumber; room: RoomSnapshot }
  | { type: 'room:state'; room: RoomSnapshot }
  | { type: 'room:left'; reason?: string }
  | { type: 'duel:start'; duel: SerializedDuelSnapshot }
  | { type: 'duel:state'; duel: SerializedDuelSnapshot }
  | { type: 'pong'; ts: number }
  | { type: 'error'; message: string };

export type ClientMessageValidationResult =
  | { ok: true; message: ClientWsMessage }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown, maxLen = 64): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLen;
}

function isOptionalString(value: unknown, maxLen = 64): value is string | undefined {
  return value === undefined || (typeof value === 'string' && value.length <= maxLen);
}

function isValidLocationId(value: unknown): value is LocationId {
  return typeof value === 'string' && value in WORLD_LOCATIONS;
}

function isValidCharacterId(value: unknown): value is CharacterId {
  return typeof value === 'string' && value in GLADIATOR_CHARACTERS;
}

function isValidWeaponId(value: unknown): value is WeaponId {
  return typeof value === 'string' && value in GLADIATOR_WEAPONS;
}

function isValidAttackDirection(value: unknown): value is AttackDirection {
  return value === 'high' || value === 'mid' || value === 'low';
}

function isValidAttackPattern(value: unknown): value is AttackPattern {
  return value === 'horizontal' || value === 'vertical' || value === 'diagonal' || value === 'thrust';
}

export function validateClientWsMessage(raw: unknown): ClientMessageValidationResult {
  if (!isRecord(raw) || typeof raw.type !== 'string') {
    return { ok: false, error: 'Format pesan client tidak valid.' };
  }

  switch (raw.type) {
    case 'rooms:list':
    case 'room:leave':
    case 'room:rematch':
      return { ok: true, message: { type: raw.type } };

    case 'ping': {
      if (typeof raw.ts !== 'number' || !Number.isFinite(raw.ts) || raw.ts < 0) {
        return { ok: false, error: 'Timestamp ping tidak valid.' };
      }
      return { ok: true, message: { type: 'ping', ts: raw.ts } };
    }

    case 'room:create': {
      if (!isNonEmptyString(raw.clientId, 80)) {
        return { ok: false, error: 'clientId tidak valid pada room:create.' };
      }
      if (typeof raw.name !== 'string' || raw.name.length > 40) {
        return { ok: false, error: 'Nama pemain tidak valid.' };
      }
      if (!isValidLocationId(raw.location)) {
        return { ok: false, error: 'Lokasi arena tidak dikenal.' };
      }
      if (!isValidCharacterId(raw.character)) {
        return { ok: false, error: 'Karakter tidak dikenal.' };
      }
      if (!isValidWeaponId(raw.weapon)) {
        return { ok: false, error: 'Senjata tidak dikenal.' };
      }
      if (!isOptionalString(raw.preferredCode, 12)) {
        return { ok: false, error: 'preferredCode tidak valid.' };
      }
      return {
        ok: true,
        message: {
          type: 'room:create',
          clientId: raw.clientId,
          name: raw.name,
          location: raw.location,
          character: raw.character,
          weapon: raw.weapon,
          ...(raw.preferredCode !== undefined ? { preferredCode: raw.preferredCode } : {}),
        },
      };
    }

    case 'room:join': {
      if (!isNonEmptyString(raw.code, 16)) {
        return { ok: false, error: 'Kode room tidak valid.' };
      }
      if (!isNonEmptyString(raw.clientId, 80)) {
        return { ok: false, error: 'clientId tidak valid pada room:join.' };
      }
      if (typeof raw.name !== 'string' || raw.name.length > 40) {
        return { ok: false, error: 'Nama pemain tidak valid.' };
      }
      if (raw.character !== undefined && !isValidCharacterId(raw.character)) {
        return { ok: false, error: 'Karakter tidak dikenal.' };
      }
      if (raw.weapon !== undefined && !isValidWeaponId(raw.weapon)) {
        return { ok: false, error: 'Senjata tidak dikenal.' };
      }
      return {
        ok: true,
        message: {
          type: 'room:join',
          code: raw.code,
          clientId: raw.clientId,
          name: raw.name,
          ...(raw.character !== undefined ? { character: raw.character } : {}),
          ...(raw.weapon !== undefined ? { weapon: raw.weapon } : {}),
        },
      };
    }

    case 'room:quickmatch': {
      if (!isNonEmptyString(raw.clientId, 80)) {
        return { ok: false, error: 'clientId tidak valid pada room:quickmatch.' };
      }
      if (typeof raw.name !== 'string' || raw.name.length > 40) {
        return { ok: false, error: 'Nama pemain tidak valid.' };
      }
      if (!isValidLocationId(raw.location)) {
        return { ok: false, error: 'Lokasi arena tidak dikenal.' };
      }
      if (!isValidCharacterId(raw.character)) {
        return { ok: false, error: 'Karakter tidak dikenal.' };
      }
      if (!isValidWeaponId(raw.weapon)) {
        return { ok: false, error: 'Senjata tidak dikenal.' };
      }
      return {
        ok: true,
        message: {
          type: 'room:quickmatch',
          clientId: raw.clientId,
          name: raw.name,
          location: raw.location,
          character: raw.character,
          weapon: raw.weapon,
        },
      };
    }

    case 'room:update_loadout': {
      if (raw.character !== undefined && !isValidCharacterId(raw.character)) {
        return { ok: false, error: 'Karakter tidak dikenal.' };
      }
      if (raw.weapon !== undefined && !isValidWeaponId(raw.weapon)) {
        return { ok: false, error: 'Senjata tidak dikenal.' };
      }
      if (raw.name !== undefined && (typeof raw.name !== 'string' || raw.name.length > 40)) {
        return { ok: false, error: 'Nama pemain tidak valid.' };
      }
      return {
        ok: true,
        message: {
          type: 'room:update_loadout',
          ...(raw.character !== undefined ? { character: raw.character } : {}),
          ...(raw.weapon !== undefined ? { weapon: raw.weapon } : {}),
          ...(raw.name !== undefined ? { name: raw.name } : {}),
        },
      };
    }

    case 'room:set_location': {
      if (!isValidLocationId(raw.location)) {
        return { ok: false, error: 'Lokasi arena tidak dikenal.' };
      }
      return { ok: true, message: { type: 'room:set_location', location: raw.location } };
    }

    case 'room:set_ready': {
      if (typeof raw.ready !== 'boolean') {
        return { ok: false, error: 'Status ready harus boolean.' };
      }
      return { ok: true, message: { type: 'room:set_ready', ready: raw.ready } };
    }

    case 'duel:input': {
      if (
        typeof raw.seq !== 'number' ||
        !Number.isInteger(raw.seq) ||
        raw.seq <= 0 ||
        raw.seq > Number.MAX_SAFE_INTEGER
      ) {
        return { ok: false, error: 'Nomor urut input (seq) harus integer positif.' };
      }
      if (typeof raw.moveDir !== 'number' || !Number.isFinite(raw.moveDir)) {
        return { ok: false, error: 'Arah gerak (moveDir) tidak valid.' };
      }
      if (raw.strafeDir !== undefined && (typeof raw.strafeDir !== 'number' || !Number.isFinite(raw.strafeDir))) {
        return { ok: false, error: 'Arah langkah samping (strafeDir) tidak valid.' };
      }
      if (
        typeof raw.guardHeld !== 'boolean' ||
        typeof raw.attackEdge !== 'boolean' ||
        typeof raw.dashEdge !== 'boolean'
      ) {
        return { ok: false, error: 'Status aksi duel:input harus boolean.' };
      }
      if (raw.evadeEdge !== undefined && typeof raw.evadeEdge !== 'boolean') {
        return { ok: false, error: 'evadeEdge harus boolean.' };
      }
      if (raw.attackDir !== undefined && !isValidAttackDirection(raw.attackDir)) {
        return { ok: false, error: 'Arah serangan (attackDir) tidak valid.' };
      }
      if (raw.attackPattern !== undefined && !isValidAttackPattern(raw.attackPattern)) {
        return { ok: false, error: 'Pola serangan (attackPattern) tidak valid.' };
      }
      if (raw.heavyEdge !== undefined && typeof raw.heavyEdge !== 'boolean') {
        return { ok: false, error: 'heavyEdge harus boolean.' };
      }
      if (raw.feintEdge !== undefined && typeof raw.feintEdge !== 'boolean') {
        return { ok: false, error: 'feintEdge harus boolean.' };
      }
      return {
        ok: true,
        message: {
          type: 'duel:input',
          seq: raw.seq,
          moveDir: Math.max(-1, Math.min(1, raw.moveDir)),
          ...(raw.strafeDir !== undefined ? { strafeDir: Math.max(-1, Math.min(1, raw.strafeDir)) } : {}),
          guardHeld: raw.guardHeld,
          attackEdge: raw.attackEdge,
          dashEdge: raw.dashEdge,
          ...(raw.evadeEdge !== undefined ? { evadeEdge: raw.evadeEdge } : {}),
          ...(raw.attackDir !== undefined ? { attackDir: raw.attackDir } : {}),
          ...(raw.attackPattern !== undefined ? { attackPattern: raw.attackPattern } : {}),
          ...(raw.heavyEdge !== undefined ? { heavyEdge: raw.heavyEdge } : {}),
          ...(raw.feintEdge !== undefined ? { feintEdge: raw.feintEdge } : {}),
        },
      };
    }

    default:
      return { ok: false, error: 'Pesan tidak dikenal.' };
  }
}

export function serializeDuelSnapshot(
  state: DuelState,
  seq: number,
  events: CombatEvent[] = state.events,
  ackSeq: { 1: number; 2: number } = { 1: 0, 2: 0 },
  serverTime: number = Date.now()
): SerializedDuelSnapshot {
  return {
    seq,
    serverTime,
    ackSeq: { 1: ackSeq[1], 2: ackSeq[2] },
    location: state.location,
    countdownTimer: state.countdownTimer,
    winner: state.winner,
    screen: state.screen,
    hitstopTimer: state.hitstopTimer,
    cameraTrauma: state.cameraTrauma,
    player: { ...state.player },
    bot: { ...state.bot },
    stats: { ...state.stats },
    events: events.map((e) => ({ ...e })),
  };
}
