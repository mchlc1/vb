import { type CharacterId } from './characters.ts';
import {
  type CombatEvent,
  type DuelState,
  type FighterState,
  type GameScreenState,
  type MatchStats,
} from './combatEngine.ts';
import { type LocationId } from './locations.ts';
import { type WeaponId } from './weapons.ts';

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
      guardHeld: boolean;
      attackEdge: boolean;
      dashEdge: boolean;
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

export function serializeDuelSnapshot(
  state: DuelState,
  seq: number,
  events: CombatEvent[] = state.events
): SerializedDuelSnapshot {
  return {
    seq,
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
