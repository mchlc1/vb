/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AuditModal } from './components/AuditModal';
import {
  CombatHud,
  type CalloutItem,
  type HudSnapshot,
  type ScreenFxEvent,
  type ScreenFxKind,
} from './components/CombatHud';
import { GameModal } from './components/GameModal';
import { GuideBookModal } from './components/GuideBookModal';
import { ProgressionModal } from './components/ProgressionModal';
import { TitleOverlay } from './components/TitleOverlay';
import { mountArenaScene, type ArenaSceneHandle, type CameraPerspective } from './game/arenaScene';
import {
  classifyFighterMovementState,
  createInitialDuelState,
  setDuelDifficulty,
  setPlayerCharacter,
  setPlayerLocation,
  setPlayerWeapon,
  stepDuelSimulation,
  type CombatEvent,
  type DifficultyId,
  type DuelMode,
  type DuelState,
  type GameScreenState,
  type MatchStats,
  type PlayerActionInputs,
} from './game/combatEngine';
import { getCharactersForLocation, getCharacterSpec, type CharacterId } from './game/characters';
import {
  getLocationSpec,
  getNextLocationId,
  isMajapahitLocation,
  isSengokuLocation,
  type LocationId,
} from './game/locations';
import {
  generateReferenceDemoInputs,
  getReferenceMoveSpec,
  getReferenceMovesForCategory,
  REFERENCE_MOVES,
  type ReferenceCategoryId,
  type ReferenceMoveId,
} from './game/movementReference';
import {
  MultiplayerClient,
  type TransportMode,
  type WsConnectionStatus,
} from './game/multiplayerClient';
import { ClientNetcodeController } from './game/multiplayerNetcode';
import {
  type PlayerSlotNumber,
  type PublicRoomSummary,
  type RoomSnapshot,
  type SerializedDuelSnapshot,
} from './game/multiplayerProtocol';
import {
  getWeaponByHotkey,
  getWeaponsForLocation,
  type AttackDirection,
  type AttackPattern,
  type WeaponId,
} from './game/weapons';
import { SoundFX } from './game/soundFx';
import {
  createDefaultVisionSnapshot,
  VisionController,
  type VisionStateSnapshot,
} from './game/visionInput';
import {
  getNextGraphicsQualityId,
  loadSavedGraphicsQuality,
  saveGraphicsQuality,
  type GraphicsQualityId,
  type RenderMetricsSnapshot,
} from './game/renderConfig';
import {
  loadPlayerProfile,
  recordMatchOutcome,
  savePlayerProfile,
  type MatchRewardSummary,
  type PlayerProfile,
} from './game/progression';
import { syncProfileToServer } from './game/progressionClient';

function getInitialParams(): {
  screen: GameScreenState;
  roomCode: string | null;
  perspective: CameraPerspective;
  mode: DuelMode;
} {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const perspective: CameraPerspective =
      params.get('perspective') === 'tpp' ? 'tpp' : 'fpp';
    const room = params.get('room');
    if (room && room.trim().length > 0) {
      return { screen: 'title', roomCode: room.trim().toUpperCase(), perspective, mode: 'multiplayer' };
    }
    const modeParam: DuelMode = params.get('mode') === 'reference' ? 'reference' : 'solo';
    if (params.get('autostart') === '1') {
      return { screen: 'playing', roomCode: null, perspective, mode: modeParam };
    }
    return { screen: 'title', roomCode: null, perspective, mode: modeParam };
  }
  return { screen: 'title', roomCode: null, perspective: 'fpp', mode: 'solo' };
}

function buildHudSnapshot(
  state: DuelState,
  heldDirection?: AttackDirection,
  isSlot2 = false
): HudSnapshot {
  const playerDir =
    !isSlot2 && heldDirection ? heldDirection : state.player.attackDirection;
  const botDir =
    isSlot2 && heldDirection ? heldDirection : state.bot.attackDirection;
  const trackedFighter = isSlot2 ? state.bot : state.player;
  return {
    mode: state.mode,
    location: state.location,
    difficulty: state.difficulty,
    waitingForCamera: state.waitingForCamera,
    countdownTimer: state.countdownTimer,
    playerCharacter: state.player.character,
    playerWeapon: state.player.weapon,
    playerHp: state.player.hp,
    playerMaxHp: state.player.maxHp,
    playerGhostHp: state.player.ghostHp,
    playerStamina: state.player.stamina,
    playerPhase: state.player.phase,
    playerGuarding: state.player.isGuarding,
    playerDirection: playerDir,
    playerComboStep: state.player.comboStep,
    playerMovementState: classifyFighterMovementState(trackedFighter, isSlot2 ? -1 : 1),
    botCharacter: state.bot.character,
    botWeapon: state.bot.weapon,
    botHp: state.bot.hp,
    botMaxHp: state.bot.maxHp,
    botGhostHp: state.bot.ghostHp,
    botStamina: state.bot.stamina,
    botPhase: state.bot.phase,
    botGuarding: state.bot.isGuarding,
    botDirection: botDir,
    combo: state.stats.currentCombo,
    p2Combo: state.stats.p2CurrentCombo,
    elapsedTime: state.stats.elapsedTime,
  };
}

export default function App() {
  const initialParams = getInitialParams();
  const initialScreen = initialParams.screen;
  const initialRoomCode = initialParams.roomCode;

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pipCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const duelRef = useRef<DuelState>(
    createInitialDuelState(
      initialScreen,
      'gladius',
      'gladius',
      'murmillo',
      'colosseum',
      'hard',
      0,
      false,
      initialParams.mode
    )
  );
  const arenaRef = useRef<ArenaSceneHandle | null>(null);
  const sfxRef = useRef<SoundFX>(new SoundFX());
  const visionRef = useRef<VisionController>(new VisionController());
  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const netcodeRef = useRef<ClientNetcodeController>(new ClientNetcodeController());

  const keysHeldRef = useRef<Set<string>>(new Set());
  const rightMouseHeldRef = useRef(false);
  const touchMoveDirRef = useRef<-1 | 0 | 1>(0);
  const touchGuardHeldRef = useRef(false);
  const touchDirectionRef = useRef<AttackDirection>('mid');
  const attackEdgeRef = useRef(false);
  const heavyAttackEdgeRef = useRef(false);
  const feintEdgeRef = useRef(false);
  const dashEdgeRef = useRef(false);
  const evadeEdgeRef = useRef(false);
  const attackPatternOverrideRef = useRef<AttackPattern | undefined>(undefined);
  const calloutIdRef = useRef(1);
  const screenFxIdRef = useRef(1);
  const screenFxTimerRef = useRef<number | null>(null);
  const lastHudSyncRef = useRef(0);
  const lastFootstepDistRef = useRef(0);
  const lastP2FootstepDistRef = useRef(0);
  const autoJoinAttemptedRef = useRef(false);

  const [duelMode, setDuelMode] = useState<DuelMode>(initialParams.mode);
  const [refMoveId, setRefMoveId] = useState<ReferenceMoveId>('stance_idle');
  const [refCategoryId, setRefCategoryId] = useState<ReferenceCategoryId>('stance');
  const [refAutoCycle, setRefAutoCycle] = useState(false);
  const refMoveIdRef = useRef<ReferenceMoveId>('stance_idle');
  refMoveIdRef.current = refMoveId;
  const refAutoCycleRef = useRef(false);
  refAutoCycleRef.current = refAutoCycle;
  const refCycleTimerRef = useRef(0);

  const [screen, setScreen] = useState<GameScreenState>(initialScreen);
  const [perspective, setPerspective] = useState<CameraPerspective>(initialParams.perspective);
  const [selectedLocation, setSelectedLocation] = useState<LocationId>('colosseum');
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyId>('hard');
  const [selectedCharacter, setSelectedCharacter] = useState<CharacterId>('murmillo');
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>('gladius');
  const [showAudit, setShowAudit] = useState(false);
  const [showGuideBook, setShowGuideBook] = useState(false);
  const [showProgression, setShowProgression] = useState(false);
  const [visionEnabled, setVisionEnabled] = useState(false);
  const [muted, setMuted] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(() => buildHudSnapshot(duelRef.current));
  const [endStats, setEndStats] = useState<{
    winner: 'player' | 'bot' | null;
    botHpRemaining: number;
    playerHpRemaining: number;
    botCharacter: CharacterId;
    stats: MatchStats;
  }>({
    winner: null,
    botHpRemaining: 100,
    playerHpRemaining: 120,
    botCharacter: duelRef.current.bot.character,
    stats: { ...duelRef.current.stats },
  });
  const [callouts, setCallouts] = useState<CalloutItem[]>([]);
  const [screenFx, setScreenFx] = useState<ScreenFxEvent | null>(null);
  const [visionStatus, setVisionStatus] = useState<VisionStateSnapshot>(() =>
    createDefaultVisionSnapshot()
  );
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQualityId>(() =>
    loadSavedGraphicsQuality('high')
  );
  const [renderMetrics, setRenderMetrics] = useState<RenderMetricsSnapshot>({
    fps: 0,
    low1Fps: 0,
    frameTimeMs: 0,
    sampleCount: 0,
    drawCalls: 0,
    triangles: 0,
    quality: loadSavedGraphicsQuality('high'),
  });

  // Progression & Leaderboard State
  const [playerProfile, setPlayerProfile] = useState<PlayerProfile>(() =>
    loadPlayerProfile('Petarung')
  );
  const [lastMatchReward, setLastMatchReward] = useState<MatchRewardSummary | null>(null);
  const matchRecordedRef = useRef(false);
  const playerProfileRef = useRef(playerProfile);
  playerProfileRef.current = playerProfile;

  // Multiplayer UI State
  const [wsStatus, setWsStatus] = useState<WsConnectionStatus>('disconnected');
  const [mpTransportMode, setMpTransportMode] = useState<TransportMode>('ws');
  const [mpBusy, setMpBusy] = useState(false);
  const [mpPlayerName, setMpPlayerName] = useState<string>(() => {
    const loaded = loadPlayerProfile();
    if (loaded.displayName && loaded.displayName !== 'Petarung') {
      return loaded.displayName;
    }
    const suffix = Math.floor(10 + Math.random() * 89);
    return `Petarung-${suffix}`;
  });
  const [mpRoom, setMpRoom] = useState<RoomSnapshot | null>(null);
  const [mpSlot, setMpSlot] = useState<PlayerSlotNumber | null>(null);
  const [mpPublicRooms, setMpPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [mpError, setMpError] = useState<string | null>(null);
  const [mpPingMs, setMpPingMs] = useState<number | null>(null);

  const screenRef = useRef(screen);
  screenRef.current = screen;
  const duelModeRef = useRef(duelMode);
  duelModeRef.current = duelMode;
  const mpSlotRef = useRef(mpSlot);
  mpSlotRef.current = mpSlot;
  const mpRoomRef = useRef(mpRoom);
  mpRoomRef.current = mpRoom;
  const mpPlayerNameRef = useRef(mpPlayerName);
  mpPlayerNameRef.current = mpPlayerName;
  const visionEnabledRef = useRef(visionEnabled);
  visionEnabledRef.current = visionEnabled;
  const selectedLocationRef = useRef(selectedLocation);
  selectedLocationRef.current = selectedLocation;
  const selectedDifficultyRef = useRef(selectedDifficulty);
  selectedDifficultyRef.current = selectedDifficulty;
  const selectedCharacterRef = useRef(selectedCharacter);
  selectedCharacterRef.current = selectedCharacter;
  const selectedWeaponRef = useRef(selectedWeapon);
  selectedWeaponRef.current = selectedWeapon;
  const perspectiveRef = useRef(perspective);
  perspectiveRef.current = perspective;

  const triggerScreenFx = useCallback((kind: ScreenFxKind) => {
    const id = screenFxIdRef.current++;
    setScreenFx({ id, kind });
    if (screenFxTimerRef.current !== null) {
      window.clearTimeout(screenFxTimerRef.current);
    }
    screenFxTimerRef.current = window.setTimeout(() => {
      setScreenFx((cur) => (cur && cur.id === id ? null : cur));
    }, 430);
  }, []);

  const pushCallout = useCallback((text: string, tone: CalloutItem['tone']) => {
    const id = calloutIdRef.current++;
    setCallouts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setCallouts((prev) => prev.filter((item) => item.id !== id));
    }, 740);
  }, []);

  const clearInputs = useCallback(() => {
    keysHeldRef.current.clear();
    rightMouseHeldRef.current = false;
    touchMoveDirRef.current = 0;
    touchGuardHeldRef.current = false;
    touchDirectionRef.current = 'mid';
    attackEdgeRef.current = false;
    heavyAttackEdgeRef.current = false;
    feintEdgeRef.current = false;
    dashEdgeRef.current = false;
    evadeEdgeRef.current = false;
    attackPatternOverrideRef.current = undefined;
    if (screenFxTimerRef.current !== null) {
      window.clearTimeout(screenFxTimerRef.current);
      screenFxTimerRef.current = null;
    }
  }, []);

  const syncBodyState = useCallback((nextScreen: GameScreenState) => {
    document.body.dataset.state = nextScreen;
  }, []);

  const recordCompletedMatch = useCallback(
    (
      state: DuelState,
      isSlot2: boolean,
      opponentLabel: string
    ) => {
      if (matchRecordedRef.current) return;
      matchRecordedRef.current = true;
      const myFighter = isSlot2 ? state.bot : state.player;
      const won = isSlot2 ? state.winner === 'bot' : state.winner === 'player';
      const damageDealt = isSlot2 ? state.stats.damageTaken : state.stats.damageDealt;
      const parries = isSlot2 ? state.stats.p2PerfectParries : state.stats.perfectParries;
      const maxCombo = isSlot2 ? state.stats.p2MaxCombo : state.stats.maxCombo;

      const baseProfile = {
        ...playerProfileRef.current,
        displayName:
          playerProfileRef.current.displayName === 'Petarung' && mpPlayerNameRef.current
            ? mpPlayerNameRef.current
            : playerProfileRef.current.displayName,
      };
      const { nextProfile, reward } = recordMatchOutcome(baseProfile, {
        mode: state.mode,
        location: state.location,
        difficulty: state.difficulty,
        character: myFighter.character,
        weapon: myFighter.weapon,
        opponentName: opponentLabel,
        won,
        damageDealt,
        parries,
        maxCombo,
        durationSec: state.stats.elapsedTime,
      });
      playerProfileRef.current = nextProfile;
      savePlayerProfile(nextProfile);
      setPlayerProfile(nextProfile);
      setLastMatchReward(reward);
      void syncProfileToServer(nextProfile);
    },
    []
  );

  useEffect(() => {
    syncBodyState(screen);
  }, [screen, syncBodyState]);

  const processCombatEvents = useCallback(
    (events: CombatEvent[], isSlot2: boolean) => {
      const handle = arenaRef.current;
      for (const ev of events) {
        switch (ev.type) {
          case 'COUNTDOWN_TICK':
            sfxRef.current.countdownBeep(false);
            break;
          case 'COUNTDOWN_GO':
            sfxRef.current.countdownBeep(true);
            if (ev.label) pushCallout(ev.label, 'amber');
            break;
          case 'PLAYER_SWING':
            sfxRef.current.swing(Boolean(ev.heavy));
            break;
          case 'BOT_SWING':
            sfxRef.current.swing(true);
            break;
          case 'BOT_TELEGRAPH':
            sfxRef.current.telegraph();
            break;
          case 'HIT_BOT':
            sfxRef.current.hit(Boolean(ev.heavy));
            handle?.spawnSparkBurst(ev.x, ev.y, isSlot2 ? 0xdc2626 : 0xfbbf24, ev.heavy ? 22 : 14, 8.5);
            if (ev.heavy) {
              handle?.spawnShockwave(ev.x, ev.y, isSlot2 ? 0xef4444 : 0xf59e0b);
              handle?.spawnFireClash(ev.x, ev.y, 0.72);
            }
            if (isSlot2) triggerScreenFx('hit');
            if (ev.label) pushCallout(ev.label, isSlot2 ? 'rose' : ev.heavy ? 'amber' : 'cyan');
            break;
          case 'HIT_PLAYER':
            sfxRef.current.hit(true);
            handle?.spawnSparkBurst(ev.x, ev.y, isSlot2 ? 0xfbbf24 : 0xdc2626, 20, 8.0);
            handle?.spawnShockwave(ev.x, ev.y, isSlot2 ? 0xf59e0b : 0xef4444);
            if (ev.heavy) handle?.spawnFireClash(ev.x, ev.y, 0.72);
            if (!isSlot2) triggerScreenFx('hit');
            if (ev.label) pushCallout(ev.label, isSlot2 ? 'amber' : 'rose');
            break;
          case 'SWORD_CLASH':
            sfxRef.current.clash(true, true);
            handle?.spawnFireClash(ev.x, ev.y, 1.35);
            triggerScreenFx('clash');
            if (ev.label) pushCallout(ev.label, 'amber');
            break;
          case 'CLASH_BLOCK':
            sfxRef.current.clash(false);
            handle?.spawnFireClash(ev.x, ev.y, 0.85);
            triggerScreenFx('clash');
            if (ev.label) pushCallout(ev.label, 'amber');
            break;
          case 'PERFECT_PARRY':
            sfxRef.current.clash(true);
            handle?.spawnFireClash(ev.x, ev.y, 1.15);
            handle?.spawnShockwave(ev.x, ev.y, 0x22d3ee);
            triggerScreenFx('parry');
            if (ev.label) pushCallout(ev.label, 'cyan');
            break;
          case 'GUARD_BREAK':
            sfxRef.current.hit(true);
            handle?.spawnFireClash(ev.x, ev.y, 1.0);
            handle?.spawnShockwave(ev.x, ev.y, 0xf43f5e);
            triggerScreenFx('guard_break');
            if (ev.label) pushCallout(ev.label, 'rose');
            break;
          case 'FEINT':
            sfxRef.current.dash();
            handle?.spawnSparkBurst(ev.x, ev.y, 0x38bdf8, 8, 3.4);
            if (ev.label) pushCallout(ev.label, 'cyan');
            break;
          case 'EVADE':
            sfxRef.current.dash();
            triggerScreenFx('evade');
            if (ev.label) pushCallout(ev.label, 'cyan');
            break;
          case 'DASH':
            sfxRef.current.dash();
            triggerScreenFx('dash');
            handle?.spawnSparkBurst(
              ev.x,
              duelRef.current.location === 'sengoku_bamboo' ? 0.14 : 0.25,
              duelRef.current.location === 'sengoku_bamboo' ? 0x7a664f : 0xd6b47e,
              10,
              4.2
            );
            break;
          case 'VICTORY':
            sfxRef.current.finish(!isSlot2);
            break;
          case 'DEFEAT':
            sfxRef.current.finish(isSlot2);
            break;
          default:
            break;
        }
      }
    },
    [pushCallout, triggerScreenFx]
  );

  // Sync 3D Title preview fighters when in a Multiplayer Lobby
  const syncLobbyPreviewToArena = useCallback((room: RoomSnapshot, mySlot: PlayerSlotNumber | null) => {
    const state = duelRef.current;
    state.mode = 'multiplayer';
    state.location = room.location;
    const p1 = room.players[1];
    const p2 = room.players[2];
    if (p1) {
      state.player.character = p1.character;
      state.player.weapon = p1.weapon;
      state.player.isHuman = true;
    }
    if (p2) {
      state.bot.character = p2.character;
      state.bot.weapon = p2.weapon;
      state.bot.isHuman = true;
    } else {
      const maj = isMajapahitLocation(room.location);
      const sen = isSengokuLocation(room.location);
      state.bot.character = sen ? 'samurai_guardian' : maj ? 'jawa_prajurit' : 'murmillo';
      state.bot.weapon = sen ? 'yari' : maj ? 'pedang' : 'gladius';
      state.bot.isHuman = false;
    }

    setSelectedLocation(room.location);
    selectedLocationRef.current = room.location;
    const myInfo = mySlot ? room.players[mySlot] : null;
    if (myInfo) {
      setSelectedCharacter(myInfo.character);
      selectedCharacterRef.current = myInfo.character;
      setSelectedWeapon(myInfo.weapon);
      selectedWeaponRef.current = myInfo.weapon;
    }
    setHud(buildHudSnapshot(state));
  }, []);

  const applyServerDuelSnapshot = useCallback(
    (snap: SerializedDuelSnapshot, isStart: boolean) => {
      const prev = duelRef.current;
      const mySlot = mpSlotRef.current ?? 1;
      const isSlot2 = mySlot === 2;

      if (isStart) {
        sfxRef.current.unlock();
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        clearInputs();
        matchRecordedRef.current = false;
        setLastMatchReward(null);
        lastFootstepDistRef.current = 0;
        lastP2FootstepDistRef.current = 0;

        const next = createInitialDuelState(
          'playing',
          snap.player.weapon,
          snap.bot.weapon,
          snap.player.character,
          snap.location,
          'normal',
          snap.countdownTimer,
          false,
          'multiplayer',
          snap.bot.character
        );
        netcodeRef.current.reset(mySlot);
        netcodeRef.current.ingestSnapshot(next, snap, true, mySlot, performance.now());
        duelRef.current = next;

        setSelectedLocation(snap.location);
        setCallouts([]);
        setShowAudit(false);
        setShowGuideBook(false);
        setShowProgression(false);
        setHud(buildHudSnapshot(next));
        setScreen('playing');
        syncBodyState('playing');
        processCombatEvents(snap.events, isSlot2);
        return;
      }

      const accepted = netcodeRef.current.ingestSnapshot(
        prev,
        snap,
        false,
        mySlot,
        performance.now()
      );
      if (!accepted) {
        return;
      }

      processCombatEvents(snap.events, isSlot2);

      if (snap.screen === 'gameover' && screenRef.current !== 'gameover') {
        const oppSlot: PlayerSlotNumber = mySlot === 1 ? 2 : 1;
        const oppName = mpRoomRef.current?.players[oppSlot]?.name ?? 'Lawan Online';
        recordCompletedMatch(prev, isSlot2, oppName);
        setEndStats({
          winner: snap.winner,
          botHpRemaining: snap.bot.hp,
          playerHpRemaining: snap.player.hp,
          botCharacter: snap.bot.character,
          stats: { ...snap.stats },
        });
        setScreen('gameover');
        syncBodyState('gameover');
      }

      setHud(buildHudSnapshot(prev));
    },
    [clearInputs, processCombatEvents, recordCompletedMatch, syncBodyState]
  );

  // Initialize WebSocket MultiplayerClient when in multiplayer mode
  useEffect(() => {
    if (!mpClientRef.current) {
      mpClientRef.current = new MultiplayerClient({});
    }
    const client = mpClientRef.current;

    client.setHandlers({
      onConnectionChange: (status) => {
        setWsStatus(status);
        if (status === 'disconnected') {
          setMpBusy(false);
        }
        if (status === 'connected' && initialRoomCode && !autoJoinAttemptedRef.current) {
          autoJoinAttemptedRef.current = true;
          setMpBusy(true);
          client.joinRoom(
            initialRoomCode,
            mpPlayerNameRef.current,
            selectedCharacterRef.current,
            selectedWeaponRef.current
          );
        }
      },
      onTransportModeChange: (mode) => {
        setMpTransportMode(mode);
      },
      onRoomsList: (rooms) => {
        setMpPublicRooms(rooms);
      },
      onRoomJoined: (_code, slot, room) => {
        setMpBusy(false);
        setMpError(null);
        setMpSlot(slot);
        mpSlotRef.current = slot;
        setMpRoom(room);
        mpRoomRef.current = room;
        syncLobbyPreviewToArena(room, slot);
      },
      onRoomState: (room) => {
        setMpError(null);
        setMpRoom(room);
        mpRoomRef.current = room;
        if (room.status === 'waiting') {
          syncLobbyPreviewToArena(room, mpSlotRef.current);
        }
      },
      onRoomLeft: (reason) => {
        setMpBusy(false);
        setMpRoom(null);
        mpRoomRef.current = null;
        setMpSlot(null);
        mpSlotRef.current = null;
        if (reason) setMpError(reason);
        duelRef.current = createInitialDuelState(
          'title',
          selectedWeaponRef.current,
          'gladius',
          selectedCharacterRef.current,
          selectedLocationRef.current,
          selectedDifficultyRef.current
        );
        setHud(buildHudSnapshot(duelRef.current));
        setScreen('title');
        syncBodyState('title');
      },
      onDuelStart: (duel) => {
        applyServerDuelSnapshot(duel, true);
      },
      onDuelState: (duel) => {
        applyServerDuelSnapshot(duel, false);
      },
      onError: (message) => {
        setMpBusy(false);
        setMpError(message);
      },
      onPingUpdate: (pingMs) => {
        setMpPingMs(pingMs);
        netcodeRef.current.setPingMs(pingMs);
      },
    });

    if (duelMode === 'multiplayer') {
      client.connect();
      client.requestRooms();
    } else {
      client.disconnect();
      setMpBusy(false);
      setMpRoom(null);
      setMpSlot(null);
      setMpError(null);
    }
  }, [duelMode, initialRoomCode, applyServerDuelSnapshot, syncBodyState, syncLobbyPreviewToArena]);

  useEffect(() => {
    const onBeforeUnload = () => {
      mpClientRef.current?.disconnect();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      mpClientRef.current?.disconnect();
    };
  }, []);

  const handleSelectDuelMode = useCallback((nextMode: DuelMode) => {
    setMpError(null);
    setDuelMode(nextMode);
    duelModeRef.current = nextMode;
    if (nextMode === 'solo') {
      duelRef.current.mode = 'solo';
      duelRef.current.bot.isHuman = false;
      setHud(buildHudSnapshot(duelRef.current));
    } else if (nextMode === 'reference') {
      duelRef.current.mode = 'reference';
      duelRef.current.bot.isHuman = true;
      setHud(buildHudSnapshot(duelRef.current));
    } else {
      duelRef.current.mode = 'multiplayer';
      setHud(buildHudSnapshot(duelRef.current));
    }
  }, []);

  const handleSelectLocation = useCallback(
    (location: LocationId) => {
      sfxRef.current.unlock();
      if (duelModeRef.current === 'multiplayer' && mpRoomRef.current) {
        if (mpSlotRef.current === 1) {
          mpClientRef.current?.setLocation(location);
        }
        return;
      }

      setSelectedLocation(location);
      selectedLocationRef.current = location;

      const updated = setPlayerLocation(duelRef.current, location);
      if (updated.changedEra) {
        setSelectedCharacter(updated.character);
        selectedCharacterRef.current = updated.character;
        setSelectedWeapon(updated.weapon);
        selectedWeaponRef.current = updated.weapon;
      }
      setHud(buildHudSnapshot(duelRef.current));
      if (duelRef.current.screen === 'playing') {
        pushCallout(getLocationSpec(location).shortName.toUpperCase(), 'amber');
      }
    },
    [pushCallout]
  );

  const handleSelectCharacter = useCallback((character: CharacterId) => {
    const spec = getCharacterSpec(character);
    setSelectedCharacter(character);
    selectedCharacterRef.current = character;
    setSelectedWeapon(spec.defaultWeapon);
    selectedWeaponRef.current = spec.defaultWeapon;

    if (duelModeRef.current === 'multiplayer' && mpRoomRef.current) {
      mpClientRef.current?.updateLoadout({
        character,
        weapon: spec.defaultWeapon,
      });
      return;
    }

    if (setPlayerCharacter(duelRef.current, character, true)) {
      setHud(buildHudSnapshot(duelRef.current));
    } else if (duelRef.current.screen === 'paused' || duelRef.current.screen === 'gameover') {
      duelRef.current.player.character = character;
      duelRef.current.player.maxHp = spec.maxHp;
      duelRef.current.player.weapon = spec.defaultWeapon;
      setHud(buildHudSnapshot(duelRef.current));
    }
  }, []);

  const handleSelectDifficulty = useCallback((difficulty: DifficultyId) => {
    setSelectedDifficulty(difficulty);
    selectedDifficultyRef.current = difficulty;
    setDuelDifficulty(duelRef.current, difficulty);
    setHud(buildHudSnapshot(duelRef.current));
  }, []);

  const handleSelectWeapon = useCallback((weapon: WeaponId) => {
    setSelectedWeapon(weapon);
    selectedWeaponRef.current = weapon;

    if (duelModeRef.current === 'multiplayer' && mpRoomRef.current) {
      mpClientRef.current?.updateLoadout({ weapon });
      return;
    }

    if (setPlayerWeapon(duelRef.current, weapon)) {
      setHud(buildHudSnapshot(duelRef.current));
    } else if (duelRef.current.screen === 'paused' || duelRef.current.screen === 'gameover') {
      duelRef.current.player.weapon = weapon;
      setHud(buildHudSnapshot(duelRef.current));
    }
  }, []);

  const startNewDuel = useCallback(() => {
    if (duelModeRef.current === 'multiplayer') return;
    const isRef = duelModeRef.current === 'reference';
    sfxRef.current.unlock();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    clearInputs();
    matchRecordedRef.current = false;
    setLastMatchReward(null);
    lastFootstepDistRef.current = 0;
    refCycleTimerRef.current = 0;
    const fresh = createInitialDuelState(
      'playing',
      selectedWeaponRef.current,
      'gladius',
      selectedCharacterRef.current,
      selectedLocationRef.current,
      selectedDifficultyRef.current,
      isRef ? 0 : 3,
      isRef ? false : visionEnabledRef.current,
      isRef ? 'reference' : 'solo'
    );
    duelRef.current = fresh;
    if (!isRef && !visionEnabledRef.current) {
      sfxRef.current.countdownBeep(false);
    }
    setHud(buildHudSnapshot(fresh));
    setCallouts([]);
    setShowAudit(false);
    setShowGuideBook(false);
    setShowProgression(false);
    setScreen('playing');
    syncBodyState('playing');
  }, [clearInputs, syncBodyState]);

  const returnToTitle = useCallback(() => {
    clearInputs();
    lastFootstepDistRef.current = 0;
    refCycleTimerRef.current = 0;
    const targetMode: DuelMode = duelModeRef.current === 'reference' ? 'reference' : 'solo';
    const fresh = createInitialDuelState(
      'title',
      selectedWeaponRef.current,
      'gladius',
      selectedCharacterRef.current,
      selectedLocationRef.current,
      selectedDifficultyRef.current,
      0,
      false,
      targetMode
    );
    duelRef.current = fresh;
    setHud(buildHudSnapshot(fresh));
    setCallouts([]);
    setScreen('title');
    syncBodyState('title');
  }, [clearInputs, syncBodyState]);

  const handleSelectRefCategory = useCallback((category: ReferenceCategoryId) => {
    setRefCategoryId(category);
    const first = getReferenceMovesForCategory(category)[0];
    if (first) {
      setRefMoveId(first.id);
      refMoveIdRef.current = first.id;
      refCycleTimerRef.current = 0;
    }
  }, []);

  const handleSelectRefMove = useCallback((moveId: ReferenceMoveId) => {
    const spec = getReferenceMoveSpec(moveId);
    setRefMoveId(moveId);
    refMoveIdRef.current = moveId;
    setRefCategoryId(spec.category);
    refCycleTimerRef.current = 0;
  }, []);

  const handleToggleRefAutoCycle = useCallback(() => {
    setRefAutoCycle((prev) => {
      const next = !prev;
      refAutoCycleRef.current = next;
      return next;
    });
  }, []);

  const togglePause = useCallback(() => {
    if (duelModeRef.current === 'multiplayer') {
      if (screenRef.current === 'playing') {
        clearInputs();
        setEndStats({
          winner: duelRef.current.winner,
          botHpRemaining: duelRef.current.bot.hp,
          playerHpRemaining: duelRef.current.player.hp,
          botCharacter: duelRef.current.bot.character,
          stats: { ...duelRef.current.stats },
        });
        setScreen('paused');
        syncBodyState('paused');
      } else if (screenRef.current === 'paused') {
        clearInputs();
        setScreen('playing');
        syncBodyState('playing');
      }
      return;
    }

    const cur = duelRef.current.screen;
    if (cur === 'playing') {
      clearInputs();
      duelRef.current.screen = 'paused';
      setEndStats({
        winner: duelRef.current.winner,
        botHpRemaining: duelRef.current.bot.hp,
        playerHpRemaining: duelRef.current.player.hp,
        botCharacter: duelRef.current.bot.character,
        stats: { ...duelRef.current.stats },
      });
      setScreen('paused');
      syncBodyState('paused');
    } else if (cur === 'paused') {
      clearInputs();
      duelRef.current.screen = 'playing';
      setScreen('playing');
      syncBodyState('playing');
    }
  }, [clearInputs, syncBodyState]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      sfxRef.current.muted = next;
      return next;
    });
  }, []);

  const togglePerspective = useCallback(() => {
    setPerspective((prev) => {
      const next: CameraPerspective = prev === 'fpp' ? 'tpp' : 'fpp';
      perspectiveRef.current = next;
      arenaRef.current?.setPerspective(next);
      if (screenRef.current === 'playing') {
        pushCallout(next === 'fpp' ? 'KAMERA FPP' : 'KAMERA 3PP', 'cyan');
      }
      return next;
    });
  }, [pushCallout]);

  const handleRecalibrateVision = useCallback(() => {
    visionRef.current.recalibrate();
  }, []);

  const handleChangeVisionSensitivity = useCallback((sensitivity: number) => {
    visionRef.current.setSwingSensitivity(sensitivity);
  }, []);

  const handleSelectGraphicsQuality = useCallback((quality: GraphicsQualityId) => {
    setGraphicsQuality(quality);
    saveGraphicsQuality(quality);
    arenaRef.current?.setQuality(quality);
    if (arenaRef.current) {
      setRenderMetrics(arenaRef.current.getRenderMetrics());
    }
  }, []);

  const handleCycleGraphicsQuality = useCallback(() => {
    setGraphicsQuality((prev) => {
      const next = getNextGraphicsQualityId(prev);
      saveGraphicsQuality(next);
      arenaRef.current?.setQuality(next);
      if (arenaRef.current) {
        setRenderMetrics(arenaRef.current.getRenderMetrics());
      }
      return next;
    });
  }, []);

  const handleChangeProfileName = useCallback((name: string) => {
    const cleaned = name.slice(0, 20);
    setMpPlayerName(cleaned);
    mpPlayerNameRef.current = cleaned;
    setPlayerProfile((prev) => {
      const updated: PlayerProfile = {
        ...prev,
        displayName: cleaned.trim() || 'Petarung',
        updatedAt: Date.now(),
      };
      playerProfileRef.current = updated;
      savePlayerProfile(updated);
      return updated;
    });
  }, []);

  // Multiplayer Actions
  const handleMpCreateRoom = useCallback(() => {
    sfxRef.current.unlock();
    setMpError(null);
    setMpBusy(true);
    mpClientRef.current?.createRoom(
      mpPlayerNameRef.current,
      selectedLocationRef.current,
      selectedCharacterRef.current,
      selectedWeaponRef.current
    );
  }, []);

  const handleMpQuickMatch = useCallback(() => {
    sfxRef.current.unlock();
    setMpError(null);
    setMpBusy(true);
    mpClientRef.current?.quickMatch(
      mpPlayerNameRef.current,
      selectedLocationRef.current,
      selectedCharacterRef.current,
      selectedWeaponRef.current
    );
  }, []);

  const handleMpJoinRoom = useCallback((code: string) => {
    sfxRef.current.unlock();
    setMpError(null);
    setMpBusy(true);
    mpClientRef.current?.joinRoom(
      code,
      mpPlayerNameRef.current,
      selectedCharacterRef.current,
      selectedWeaponRef.current
    );
  }, []);

  const handleMpLeaveRoom = useCallback(() => {
    mpClientRef.current?.leaveRoom();
    setMpRoom(null);
    mpRoomRef.current = null;
    setMpSlot(null);
    mpSlotRef.current = null;
    returnToTitle();
  }, [returnToTitle]);

  const handleMpToggleReady = useCallback(() => {
    sfxRef.current.unlock();
    const room = mpRoomRef.current;
    const slot = mpSlotRef.current;
    if (!room || !slot) return;
    const currentReady = Boolean(room.players[slot]?.ready);
    mpClientRef.current?.setReady(!currentReady);
  }, []);

  const handleMpRematch = useCallback(() => {
    sfxRef.current.unlock();
    mpClientRef.current?.requestRematch();
  }, []);

  // Manage optional Webcam Computer Vision lifecycle
  useEffect(() => {
    const controller = visionRef.current;
    if (visionEnabled && screen === 'playing' && videoRef.current && pipCanvasRef.current) {
      void controller.start(videoRef.current, pipCanvasRef.current, setVisionStatus);
    } else {
      controller.stop();
    }
    return () => {
      controller.stop();
    };
  }, [visionEnabled, screen]);

  // Mount Three.js Arena ONCE in isolated container
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const handle = mountArenaScene(
      container,
      () => duelRef.current,
      (dt, rawDt) => {
        const state = duelRef.current;
        if (state.screen !== 'playing') return;

        // Read continuous held keys + touch controls + CV tilt
        const isPausedLocal = screenRef.current === 'paused';
        const keys = keysHeldRef.current;
        let moveDir = 0;
        let strafeDir = 0;
        if (!isPausedLocal) {
          if (keys.has('KeyA') || keys.has('ArrowLeft')) moveDir -= 1;
          if (keys.has('KeyD') || keys.has('ArrowRight')) moveDir += 1;
          if (keys.has('KeyZ')) strafeDir -= 1;
          if (keys.has('KeyX')) strafeDir += 1;
          if (moveDir === 0 && touchMoveDirRef.current !== 0) {
            moveDir = touchMoveDirRef.current;
          }
        }

        const cvSnap = visionEnabledRef.current ? visionRef.current.getSnapshot() : null;
        if (!isPausedLocal && moveDir === 0 && cvSnap && cvSnap.active) {
          moveDir = cvSnap.tiltMoveDir;
        }
        if (!isPausedLocal && strafeDir === 0 && cvSnap && cvSnap.active && Math.abs(cvSnap.strafeDir) > 0.25) {
          strafeDir = cvSnap.strafeDir;
        }

        const cvStrikeIntent =
          !isPausedLocal && visionEnabledRef.current
            ? visionRef.current.consumeAttackIntent()
            : null;
        const cvEvadeTriggered =
          !isPausedLocal && visionEnabledRef.current
            ? visionRef.current.consumeEvadeEdge()
            : false;

        const keyDirection: AttackDirection | null =
          !isPausedLocal && (keys.has('KeyW') || keys.has('ArrowUp'))
            ? 'high'
            : !isPausedLocal && (keys.has('KeyS') || keys.has('ArrowDown'))
            ? 'low'
            : null;

        const guardHeld =
          !isPausedLocal &&
          (keys.has('KeyE') ||
            rightMouseHeldRef.current ||
            touchGuardHeldRef.current ||
            Boolean(cvSnap && cvSnap.active && (cvSnap.isShieldRaised || cvSnap.isOpenPalm)));

        const attackDirection: AttackDirection =
          keyDirection ??
          (cvStrikeIntent?.triggered
            ? cvStrikeIntent.direction
            : guardHeld && cvSnap && cvSnap.active && cvSnap.isShieldRaised
            ? cvSnap.guardDirection
            : touchDirectionRef.current);

        const attackJustPressed =
          !isPausedLocal &&
          (attackEdgeRef.current || Boolean(cvStrikeIntent?.triggered));
        attackEdgeRef.current = false;

        const heavyAttackJustPressed = !isPausedLocal && heavyAttackEdgeRef.current;
        heavyAttackEdgeRef.current = false;

        const feintJustPressed = !isPausedLocal && feintEdgeRef.current;
        feintEdgeRef.current = false;

        const dashJustPressed = !isPausedLocal && dashEdgeRef.current;
        dashEdgeRef.current = false;

        const evadeJustPressed = !isPausedLocal && (evadeEdgeRef.current || cvEvadeTriggered);
        evadeEdgeRef.current = false;

        const attackPattern = !isPausedLocal
          ? attackPatternOverrideRef.current ??
            (cvStrikeIntent?.triggered ? cvStrikeIntent.pattern : undefined)
          : undefined;
        attackPatternOverrideRef.current = undefined;

        // Multiplayer: send input to authoritative server, predict local fighter & interpolate remote fighter
        if (state.mode === 'multiplayer') {
          const activeSlot = mpSlotRef.current ?? 1;
          const sendRes = mpClientRef.current?.sendInput(
            moveDir,
            guardHeld,
            attackJustPressed,
            dashJustPressed,
            attackDirection,
            heavyAttackJustPressed,
            feintJustPressed,
            strafeDir,
            attackPattern,
            evadeJustPressed
          );
          const inputSeqForFrame =
            sendRes?.seq ?? mpClientRef.current?.getCurrentInputSeq() ?? 1;

          netcodeRef.current.stepRenderFrame(
            state,
            dt,
            activeSlot,
            inputSeqForFrame,
            moveDir,
            guardHeld,
            attackJustPressed,
            dashJustPressed,
            performance.now(),
            attackDirection,
            heavyAttackJustPressed,
            feintJustPressed,
            strafeDir,
            attackPattern,
            evadeJustPressed
          );

          sfxRef.current.tickAmbient(state.location, true, dt);
          const muddyTerrain =
            state.location === 'majapahit_desa' || state.location === 'sengoku_bamboo';
          if (state.player.walkDistance - lastFootstepDistRef.current >= 0.92) {
            lastFootstepDistRef.current = state.player.walkDistance;
            sfxRef.current.footstep(muddyTerrain);
            if (state.location === 'sengoku_bamboo') {
              arenaRef.current?.spawnSparkBurst(state.player.x, 0.08, 0x7a664f, 5, 3.2);
            }
          }
          if (state.bot.walkDistance - lastP2FootstepDistRef.current >= 0.92) {
            lastP2FootstepDistRef.current = state.bot.walkDistance;
            sfxRef.current.footstep(muddyTerrain);
            if (state.location === 'sengoku_bamboo') {
              arenaRef.current?.spawnSparkBurst(state.bot.x, 0.08, 0x7a664f, 5, 3.2);
            }
          }
          const nowMp = performance.now();
          if (nowMp - lastHudSyncRef.current >= 66) {
            lastHudSyncRef.current = nowMp;
            setHud(buildHudSnapshot(state, attackDirection, activeSlot === 2));
          }
          return;
        }

        // Solo or Movement Reference mode: local simulation step
        const prevPlayerHp = state.player.hp;
        const prevBotHp = state.bot.hp;
        const prevWaitingCam = state.waitingForCamera;
        const prevCountdownCeil = Math.ceil(state.countdownTimer);
        const prevScreen = state.screen;

        if (state.mode === 'reference') {
          const spec = getReferenceMoveSpec(refMoveIdRef.current);
          const prevTimer = refCycleTimerRef.current;
          let nextTimer = prevTimer + dt;
          let wrapped = false;
          if (nextTimer >= spec.durationSec) {
            wrapped = true;
            if (refAutoCycleRef.current) {
              const idx = REFERENCE_MOVES.findIndex((m) => m.id === spec.id);
              const nextSpec = REFERENCE_MOVES[(idx + 1) % REFERENCE_MOVES.length];
              refMoveIdRef.current = nextSpec.id;
              setRefMoveId(nextSpec.id);
              setRefCategoryId(nextSpec.category);
              nextTimer = 0;
            } else {
              nextTimer = nextTimer % spec.durationSec;
            }
          }
          refCycleTimerRef.current = nextTimer;

          const schedule = generateReferenceDemoInputs(
            refMoveIdRef.current,
            nextTimer,
            wrapped ? 0 : prevTimer,
            state
          );
          const p1Inputs: PlayerActionInputs = { ...schedule.p1Inputs };
          if (!isPausedLocal) {
            if (moveDir !== 0) p1Inputs.moveDir = moveDir;
            if (strafeDir !== 0) p1Inputs.strafeDir = strafeDir;
            if (attackJustPressed) {
              p1Inputs.attackJustPressed = true;
              p1Inputs.attackDirection = attackDirection;
              if (attackPattern) p1Inputs.attackPattern = attackPattern;
            }
            if (heavyAttackJustPressed) {
              p1Inputs.heavyAttackJustPressed = true;
              p1Inputs.attackDirection = attackDirection;
              if (attackPattern) p1Inputs.attackPattern = attackPattern;
            }
            if (feintJustPressed) p1Inputs.feintJustPressed = true;
            if (guardHeld) {
              p1Inputs.guardHeld = true;
              p1Inputs.attackDirection = attackDirection;
            }
            if (dashJustPressed) p1Inputs.dashJustPressed = true;
            if (evadeJustPressed) p1Inputs.evadeJustPressed = true;
          }

          stepDuelSimulation(state, dt, {
            ...p1Inputs,
            p2Inputs: schedule.p2Inputs,
            realDt: rawDt,
            cameraReady: true,
          });
        } else {
          stepDuelSimulation(state, dt, {
            moveDir,
            strafeDir,
            attackJustPressed,
            heavyAttackJustPressed,
            feintJustPressed,
            attackDirection,
            attackPattern,
            guardHeld,
            dashJustPressed,
            evadeJustPressed,
            realDt: rawDt,
            cameraReady: !visionEnabledRef.current || Boolean(cvSnap && cvSnap.modelsReady),
            cameraErrored: Boolean(cvSnap && cvSnap.statusTone === 'error'),
          });
        }

        sfxRef.current.tickAmbient(state.location, state.screen === 'playing', dt);
        const muddyTerrain =
          state.location === 'majapahit_desa' || state.location === 'sengoku_bamboo';
        if (state.player.walkDistance - lastFootstepDistRef.current >= 0.92) {
          lastFootstepDistRef.current = state.player.walkDistance;
          sfxRef.current.footstep(muddyTerrain);
          if (state.location === 'sengoku_bamboo') {
            arenaRef.current?.spawnSparkBurst(state.player.x, 0.08, 0x7a664f, 5, 3.2);
          }
        }

        processCombatEvents(state.events, false);

        if (state.screen !== prevScreen && state.screen === 'gameover') {
          const oppName = isSengokuLocation(state.location)
            ? getCharacterSpec(state.bot.character).name
            : getLocationSpec(state.location).opponentName;
          recordCompletedMatch(state, false, oppName);
          setEndStats({
            winner: state.winner,
            botHpRemaining: state.bot.hp,
            playerHpRemaining: state.player.hp,
            botCharacter: state.bot.character,
            stats: { ...state.stats },
          });
          setScreen('gameover');
          syncBodyState('gameover');
        }

        const now = performance.now();
        const hpChanged = state.player.hp !== prevPlayerHp || state.bot.hp !== prevBotHp;
        const countdownChanged =
          state.waitingForCamera !== prevWaitingCam ||
          Math.ceil(state.countdownTimer) !== prevCountdownCeil;
        if (hpChanged || countdownChanged || now - lastHudSyncRef.current >= 66) {
          lastHudSyncRef.current = now;
          setHud(buildHudSnapshot(state, attackDirection, false));
        }
      },
      () =>
        visionEnabledRef.current && (duelRef.current.mode === 'solo' || mpSlotRef.current === 1)
          ? visionRef.current.getSnapshot().armTarget
          : undefined,
      loadSavedGraphicsQuality('high'),
      perspectiveRef.current,
      () => (mpSlotRef.current === 2 ? 2 : 1)
    );

    arenaRef.current = handle;
    const metricsTimer = window.setInterval(() => {
      if (arenaRef.current) {
        setRenderMetrics(arenaRef.current.getRenderMetrics());
      }
    }, 500);
    return () => {
      window.clearInterval(metricsTimer);
      handle.dispose();
      arenaRef.current = null;
    };
  }, [processCombatEvents, recordCompletedMatch, syncBodyState]);

  // Global Keyboard & Focus-Loss Hygiene
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target !== null &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isTextInput) return;

      const cur = screenRef.current;

      if (e.code === 'KeyL' && !e.repeat && !showAudit && !showGuideBook) {
        if (duelModeRef.current !== 'multiplayer' || cur === 'title') {
          e.preventDefault();
          const validLoc = getNextLocationId(selectedLocationRef.current);
          handleSelectLocation(validLoc);
        }
        return;
      }

      const activeLocForHotkeys = mpRoomRef.current?.location ?? selectedLocationRef.current;
      const hotkeyWeapon = getWeaponByHotkey(e.key, activeLocForHotkeys);
      if (hotkeyWeapon && !showAudit && !showGuideBook) {
        if (duelModeRef.current !== 'multiplayer' || cur === 'title') {
          // Ensure hotkey weapon is valid in current era
          const allowed = getWeaponsForLocation(activeLocForHotkeys).some((w) => w.id === hotkeyWeapon);
          if (allowed) {
            e.preventDefault();
            handleSelectWeapon(hotkeyWeapon);
          }
        }
        return;
      }

      if (cur === 'title' && !showAudit && !showGuideBook && !showProgression) {
        if ((e.code === 'Enter' || e.code === 'Space') && duelModeRef.current !== 'multiplayer') {
          e.preventDefault();
          startNewDuel();
        }
        return;
      }

      if (showProgression && e.code === 'Escape') {
        e.preventDefault();
        setShowProgression(false);
        return;
      }

      if (showGuideBook && e.code === 'Escape') {
        e.preventDefault();
        setShowGuideBook(false);
        return;
      }

      if (showAudit && e.code === 'Escape') {
        e.preventDefault();
        setShowAudit(false);
        return;
      }

      if (e.code === 'KeyM') {
        toggleMute();
        return;
      }

      if (e.code === 'KeyV' && !e.repeat && !showAudit && !showGuideBook && !showProgression) {
        e.preventDefault();
        togglePerspective();
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (cur === 'playing' || cur === 'paused') {
          e.preventDefault();
          togglePause();
        }
        return;
      }

      if (e.code === 'KeyR' && cur === 'playing' && duelModeRef.current !== 'multiplayer') {
        e.preventDefault();
        startNewDuel();
        return;
      }

      if (cur !== 'playing') return;

      if (e.code === 'Space' || e.code === 'KeyJ') {
        e.preventDefault();
        if (!e.repeat) {
          sfxRef.current.unlock();
          attackEdgeRef.current = true;
        }
      } else if (e.code === 'KeyT') {
        e.preventDefault();
        if (!e.repeat) {
          sfxRef.current.unlock();
          attackPatternOverrideRef.current = 'thrust';
          attackEdgeRef.current = true;
        }
      } else if (e.code === 'KeyF' || e.code === 'KeyQ') {
        e.preventDefault();
        if (!e.repeat) {
          sfxRef.current.unlock();
          heavyAttackEdgeRef.current = true;
        }
      } else if (e.code === 'KeyC') {
        e.preventDefault();
        if (!e.repeat) {
          sfxRef.current.unlock();
          feintEdgeRef.current = true;
        }
      } else if (e.code === 'KeyG') {
        e.preventDefault();
        if (!e.repeat) {
          sfxRef.current.unlock();
          evadeEdgeRef.current = true;
        }
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyK') {
        e.preventDefault();
        if (!e.repeat) {
          sfxRef.current.unlock();
          dashEdgeRef.current = true;
        }
      }

      keysHeldRef.current.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.code);
    };

    const onVisibilityOrBlur = () => {
      clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onVisibilityOrBlur);
    document.addEventListener('visibilitychange', onVisibilityOrBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onVisibilityOrBlur);
      document.removeEventListener('visibilitychange', onVisibilityOrBlur);
    };
  }, [
    clearInputs,
    handleSelectLocation,
    handleSelectWeapon,
    showAudit,
    showGuideBook,
    showProgression,
    startNewDuel,
    toggleMute,
    togglePause,
    togglePerspective,
  ]);

  // Direct Canvas Pointer Combat Controls (Left Click = Strike, Right Click = Guard/Parry)
  const handleArenaPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (screenRef.current !== 'playing') return;
    sfxRef.current.unlock();
    if (e.button === 0) {
      attackEdgeRef.current = true;
    } else if (e.button === 2) {
      rightMouseHeldRef.current = true;
    }
  };

  const handleArenaPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 2) {
      rightMouseHeldRef.current = false;
    }
  };

  // Ensure selectedCharacter stays valid for location
  const validCharacters = getCharactersForLocation(selectedLocation);
  const safeSelectedCharacter = validCharacters.some((c) => c.id === selectedCharacter)
    ? selectedCharacter
    : validCharacters[0].id;

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#060913]">
      {/* Isolated WebGL Mount Container */}
      <div
        ref={canvasMountRef}
        onPointerDown={handleArenaPointerDown}
        onPointerUp={handleArenaPointerUp}
        onContextMenu={(e) => e.preventDefault()}
        className="fixed inset-0 w-full h-full"
      />

      {screen === 'title' && (
        <TitleOverlay
          duelMode={duelMode}
          onSelectDuelMode={handleSelectDuelMode}
          selectedLocation={selectedLocation}
          onSelectLocation={handleSelectLocation}
          selectedDifficulty={selectedDifficulty}
          onSelectDifficulty={handleSelectDifficulty}
          selectedCharacter={safeSelectedCharacter}
          onSelectCharacter={handleSelectCharacter}
          selectedWeapon={selectedWeapon}
          onSelectWeapon={handleSelectWeapon}
          perspective={perspective}
          onTogglePerspective={togglePerspective}
          visionEnabled={visionEnabled}
          onToggleVision={() => setVisionEnabled((v) => !v)}
          graphicsQuality={graphicsQuality}
          onSelectGraphicsQuality={handleSelectGraphicsQuality}
          playerProfile={playerProfile}
          onOpenProgression={() => setShowProgression(true)}
          onStart={startNewDuel}
          onOpenAudit={() => setShowAudit(true)}
          onOpenGuideBook={() => setShowGuideBook(true)}
          wsStatus={wsStatus}
          mpTransportMode={mpTransportMode}
          mpBusy={mpBusy}
          mpPlayerName={mpPlayerName}
          onChangeMpPlayerName={(name) => {
            handleChangeProfileName(name);
            if (mpRoomRef.current) {
              mpClientRef.current?.updateLoadout({ name });
            }
          }}
          mpRoom={mpRoom}
          mpSlot={mpSlot}
          mpPublicRooms={mpPublicRooms}
          mpError={mpError}
          onMpCreateRoom={handleMpCreateRoom}
          onMpQuickMatch={handleMpQuickMatch}
          onMpJoinRoom={handleMpJoinRoom}
          onMpLeaveRoom={handleMpLeaveRoom}
          onMpToggleReady={handleMpToggleReady}
          onMpRefreshRooms={() => mpClientRef.current?.requestRooms()}
        />
      )}

      {screen === 'playing' && (
        <CombatHud
          hud={hud}
          callouts={callouts}
          screenFx={screenFx}
          muted={muted}
          perspective={perspective}
          onTogglePerspective={togglePerspective}
          visionEnabled={visionEnabled}
          visionStatus={visionStatus}
          videoRef={videoRef}
          pipCanvasRef={pipCanvasRef}
          graphicsQuality={graphicsQuality}
          renderMetrics={renderMetrics}
          onCycleGraphicsQuality={handleCycleGraphicsQuality}
          onSelectLocation={handleSelectLocation}
          onSelectWeapon={handleSelectWeapon}
          onToggleMute={toggleMute}
          onPause={togglePause}
          onRestart={startNewDuel}
          onRecalibrateVision={handleRecalibrateVision}
          onChangeVisionSensitivity={handleChangeVisionSensitivity}
          onTouchMoveDir={(dir) => {
            touchMoveDirRef.current = dir;
          }}
          onTouchAttack={() => {
            sfxRef.current.unlock();
            attackEdgeRef.current = true;
          }}
          onTouchHeavyAttack={() => {
            sfxRef.current.unlock();
            heavyAttackEdgeRef.current = true;
          }}
          onTouchDash={() => {
            sfxRef.current.unlock();
            dashEdgeRef.current = true;
          }}
          onTouchGuard={(held) => {
            sfxRef.current.unlock();
            touchGuardHeldRef.current = held;
          }}
          onTouchCycleDirection={() => {
            const next: AttackDirection =
              touchDirectionRef.current === 'mid'
                ? 'high'
                : touchDirectionRef.current === 'high'
                ? 'low'
                : 'mid';
            touchDirectionRef.current = next;
            const isSlot2 = duelRef.current.mode === 'multiplayer' && mpSlotRef.current === 2;
            setHud(buildHudSnapshot(duelRef.current, next, isSlot2));
          }}
          mpSlot={mpSlot}
          mpRoomCode={mpRoom?.code ?? null}
          mpP1Name={mpRoom?.players[1]?.name ?? 'Pemain 1'}
          mpP2Name={mpRoom?.players[2]?.name ?? 'Pemain 2'}
          mpPingMs={mpPingMs}
          mpDisconnectNotice={mpRoom?.disconnectNotice ?? null}
          refMoveId={refMoveId}
          refCategoryId={refCategoryId}
          refAutoCycle={refAutoCycle}
          onSelectRefCategory={handleSelectRefCategory}
          onSelectRefMove={handleSelectRefMove}
          onToggleRefAutoCycle={handleToggleRefAutoCycle}
        />
      )}

      {(screen === 'paused' || screen === 'gameover') && (
        <GameModal
          duelMode={duelMode}
          screen={screen}
          winner={endStats.winner}
          botHpRemaining={endStats.botHpRemaining}
          playerHpRemaining={endStats.playerHpRemaining}
          botCharacter={endStats.botCharacter}
          stats={endStats.stats}
          lastMatchReward={lastMatchReward}
          onOpenProgression={() => setShowProgression(true)}
          selectedLocation={selectedLocation}
          onSelectLocation={handleSelectLocation}
          selectedDifficulty={selectedDifficulty}
          onSelectDifficulty={handleSelectDifficulty}
          selectedCharacter={safeSelectedCharacter}
          onSelectCharacter={handleSelectCharacter}
          selectedWeapon={selectedWeapon}
          onSelectWeapon={handleSelectWeapon}
          perspective={perspective}
          onTogglePerspective={togglePerspective}
          graphicsQuality={graphicsQuality}
          onSelectGraphicsQuality={handleSelectGraphicsQuality}
          onResume={togglePause}
          onRestart={startNewDuel}
          onReturnTitle={returnToTitle}
          mpSlot={mpSlot}
          mpRoom={mpRoom}
          onMpRematch={handleMpRematch}
          onMpBackToLobby={handleMpLeaveRoom}
        />
      )}

      {showAudit && (
        <AuditModal
          onClose={() => setShowAudit(false)}
          onOpenGuideBook={() => {
            setShowAudit(false);
            setShowGuideBook(true);
          }}
        />
      )}
      {showGuideBook && (
        <GuideBookModal
          onClose={() => setShowGuideBook(false)}
          onOpenPoster={() => {
            setShowGuideBook(false);
            setShowAudit(true);
          }}
        />
      )}
      {showProgression && (
        <ProgressionModal
          profile={playerProfile}
          onChangeDisplayName={handleChangeProfileName}
          onClose={() => setShowProgression(false)}
        />
      )}
    </main>
  );
}
