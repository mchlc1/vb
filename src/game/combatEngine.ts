import { getCharacterSpec, type CharacterId } from './characters.ts';
import { isMajapahitLocation, isSengokuLocation, type LocationId } from './locations.ts';
import {
  getWeaponSpec,
  type AttackDirection,
  type AttackKind,
  type AttackPattern,
  type WeaponId,
} from './weapons.ts';

export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';
export type DuelMode = 'solo' | 'multiplayer' | 'reference';

export type CombatPhase =
  | 'IDLE'
  | 'WINDUP'
  | 'ACTIVE'
  | 'RECOVERY'
  | 'STUNNED'
  | 'KO';

export type BotPolicy = 'RUSHER' | 'COUNTER' | 'FEINT';

export type MovementStateId =
  | 'IDLE_STANCE'
  | 'WALK_FORWARD'
  | 'ADVANCE'
  | 'RETREAT'
  | 'STRAFE_LEFT'
  | 'STRAFE_RIGHT'
  | 'DIAGONAL_MOVE'
  | 'REPOSITION_DASH'
  | 'STOP_RECOVER'
  | 'GUARD_HIGH'
  | 'GUARD_MID'
  | 'GUARD_LOW'
  | 'DEFLECT_PARRY'
  | 'EVADE_SLIP'
  | 'ATK_HORIZONTAL'
  | 'ATK_VERTICAL'
  | 'ATK_DIAGONAL'
  | 'ATK_THRUST'
  | 'FEINT_CANCEL'
  | 'RECOVER_STANCE'
  | 'STUNNED'
  | 'KO';

export type CombatEventType =
  | 'COUNTDOWN_TICK'
  | 'COUNTDOWN_GO'
  | 'PLAYER_SWING'
  | 'BOT_SWING'
  | 'BOT_TELEGRAPH'
  | 'HIT_BOT'
  | 'HIT_PLAYER'
  | 'CLASH_BLOCK'
  | 'SWORD_CLASH'
  | 'PERFECT_PARRY'
  | 'GUARD_BREAK'
  | 'FEINT'
  | 'EVADE'
  | 'WHIFF'
  | 'DASH'
  | 'VICTORY'
  | 'DEFEAT';

export interface CombatEvent {
  type: CombatEventType;
  label?: string;
  damage?: number;
  x: number;
  y: number;
  heavy?: boolean;
  direction?: AttackDirection;
  pattern?: AttackPattern;
}

export interface FighterState {
  id: 'player' | 'bot';
  isHuman: boolean;
  character: CharacterId;
  weapon: WeaponId;
  x: number;
  z: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  ghostHp: number;
  stamina: number;
  maxStamina: number;
  phase: CombatPhase;
  phaseTimer: number;
  phaseDuration: number;
  hasRegisteredHit: boolean;
  isGuarding: boolean;
  guardTimer: number;
  guardDirection: AttackDirection;
  parryCooldown: number;
  attackDirection: AttackDirection;
  attackKind: AttackKind;
  attackPattern: AttackPattern;
  feintCooldown: number;
  feintVisualTimer: number;
  deflectTimer: number;
  evadeTimer: number;
  evadeDir: -1 | 0 | 1;
  evadeCooldown: number;
  stopRecoveryTimer: number;
  prevSpeedNorm: number;
  comboStep: number;
  hitFlashTimer: number;
  invulnTimer: number;
  walkDistance: number;
  strafeDistance: number;
  attackBufferTimer: number;
  heavyBuffered: boolean;
  bufferedDirection: AttackDirection;
  bufferedPattern?: AttackPattern;
  dashCooldown: number;
}

export interface MatchStats {
  elapsedTime: number;
  damageDealt: number;
  damageTaken: number;
  perfectParries: number;
  hitsLanded: number;
  maxCombo: number;
  currentCombo: number;
  comboResetTimer: number;
  p2PerfectParries: number;
  p2MaxCombo: number;
  p2CurrentCombo: number;
  p2ComboResetTimer: number;
}

export interface BotAiState {
  policy: BotPolicy;
  decisionTimer: number;
  lungeActive: boolean;
}

export type DifficultyId = 'normal' | 'hard' | 'brutal';

export interface DifficultySpec {
  id: DifficultyId;
  label: string;
  tag: string;
  summary: string;
  botMaxHp: number;
  botDamage: number;
  botWindupMult: number;
  botRecoveryMult: number;
  botDecisionMult: number;
  botMoveSpeed: number;
  botStaminaRegen: number;
  botGuardChance: number;
  botParryChance: number;
  botDashChance: number;
  botFollowUpChance: number;
  playerParryWindowMult: number;
}

export const DIFFICULTY_SPECS: Record<DifficultyId, DifficultySpec> = {
  normal: {
    id: 'normal',
    label: 'Normal',
    tag: 'NORMAL',
    summary: 'Lawan standar · Celah serangan jelas',
    botMaxHp: 100,
    botDamage: 15,
    botWindupMult: 0.92,
    botRecoveryMult: 0.92,
    botDecisionMult: 0.85,
    botMoveSpeed: 4.8,
    botStaminaRegen: 24,
    botGuardChance: 0.42,
    botParryChance: 0,
    botDashChance: 0.14,
    botFollowUpChance: 0.22,
    playerParryWindowMult: 1.0,
  },
  hard: {
    id: 'hard',
    label: 'Keras',
    tag: 'KERAS',
    summary: 'Lawan agresif · Sering menangkis & dash',
    botMaxHp: 135,
    botDamage: 20,
    botWindupMult: 0.68,
    botRecoveryMult: 0.72,
    botDecisionMult: 0.52,
    botMoveSpeed: 5.9,
    botStaminaRegen: 32,
    botGuardChance: 0.64,
    botParryChance: 0.24,
    botDashChance: 0.44,
    botFollowUpChance: 0.58,
    playerParryWindowMult: 0.82,
  },
  brutal: {
    id: 'brutal',
    label: 'Ganas',
    tag: 'GANAS',
    summary: 'Ahli duel · Refleks kilat & kombo beruntun',
    botMaxHp: 165,
    botDamage: 25,
    botWindupMult: 0.55,
    botRecoveryMult: 0.56,
    botDecisionMult: 0.36,
    botMoveSpeed: 6.7,
    botStaminaRegen: 40,
    botGuardChance: 0.78,
    botParryChance: 0.38,
    botDashChance: 0.64,
    botFollowUpChance: 0.8,
    playerParryWindowMult: 0.68,
  },
};

export const DIFFICULTY_LIST: DifficultySpec[] = [
  DIFFICULTY_SPECS.normal,
  DIFFICULTY_SPECS.hard,
  DIFFICULTY_SPECS.brutal,
];

export function getDifficultySpec(id: DifficultyId): DifficultySpec {
  return DIFFICULTY_SPECS[id];
}

export interface DuelState {
  screen: GameScreenState;
  mode: DuelMode;
  location: LocationId;
  difficulty: DifficultyId;
  waitingForCamera: boolean;
  cameraWaitElapsed: number;
  countdownTimer: number;
  lastCountdownTick: number;
  player: FighterState;
  bot: FighterState;
  botAi: BotAiState;
  stats: MatchStats;
  hitstopTimer: number;
  cameraTrauma: number;
  koFinishDelay: number;
  winner: 'player' | 'bot' | null;
  events: CombatEvent[];
}

export interface PlayerActionInputs {
  moveDir: number; // -1 (back/left) .. 0 .. +1 (forward/right)
  strafeDir?: number; // -1 (sidestep left) .. 0 .. +1 (sidestep right)
  attackJustPressed: boolean;
  guardHeld: boolean;
  dashJustPressed: boolean;
  evadeJustPressed?: boolean;
  attackDirection?: AttackDirection;
  attackPattern?: AttackPattern;
  heavyAttackJustPressed?: boolean;
  feintJustPressed?: boolean;
}

export interface StepInputs extends PlayerActionInputs {
  p2Inputs?: PlayerActionInputs;
  realDt?: number;
  cameraReady?: boolean;
  cameraErrored?: boolean;
}

export const ARENA_HALF_WIDTH = 6.2;
export const ARENA_HALF_DEPTH = 2.2;
export const MIN_FIGHTER_SEPARATION = 1.32;
export const STRIKE_RANGE = 2.48;

export const PLAYER_WINDUP_DURATION = 0.085;
export const PLAYER_ACTIVE_DURATION = 0.1;
export const PLAYER_RECOVERY_DURATION = 0.175;

export const BOT_WINDUP_DURATION = 0.44;
export const BOT_ACTIVE_DURATION = 0.11;
export const BOT_RECOVERY_DURATION = 0.24;

export const PERFECT_PARRY_WINDOW = 0.26;
export const ATTACK_BUFFER_WINDOW = 0.13;
export const FEINT_STAMINA_COST = 9;
export const EVADE_STAMINA_COST = 14;

export function resolveAttackPattern(
  requested: AttackPattern | undefined,
  direction: AttackDirection,
  weapon: WeaponId,
  comboStep: number
): AttackPattern {
  if (requested) return requested;
  const spec = getWeaponSpec(weapon);
  if (spec.style === 'thrust') return 'thrust';
  if (direction === 'high') return 'vertical';
  if (direction === 'low') return 'diagonal';
  return comboStep === 1 ? 'diagonal' : 'horizontal';
}

export function classifyFighterMovementState(
  fighter: FighterState,
  facingSign: 1 | -1 = 1
): MovementStateId {
  if (fighter.phase === 'KO') return 'KO';
  if (fighter.phase === 'STUNNED') return 'STUNNED';
  if ((fighter.evadeTimer ?? 0) > 0.02) return 'EVADE_SLIP';
  if ((fighter.deflectTimer ?? 0) > 0.02) return 'DEFLECT_PARRY';
  if ((fighter.feintVisualTimer ?? 0) > 0.02 && fighter.phase === 'IDLE') return 'FEINT_CANCEL';

  if (fighter.phase === 'WINDUP' || fighter.phase === 'ACTIVE') {
    const pattern = fighter.attackPattern ?? 'horizontal';
    if (pattern === 'thrust') return 'ATK_THRUST';
    if (pattern === 'vertical') return 'ATK_VERTICAL';
    if (pattern === 'diagonal') return 'ATK_DIAGONAL';
    return 'ATK_HORIZONTAL';
  }
  if (fighter.phase === 'RECOVERY') return 'RECOVER_STANCE';

  if (fighter.isGuarding) {
    if (fighter.guardDirection === 'high') return 'GUARD_HIGH';
    if (fighter.guardDirection === 'low') return 'GUARD_LOW';
    return 'GUARD_MID';
  }

  const fwd = fighter.vx * facingSign;
  const lat = fighter.vz ?? 0;
  const speed = Math.hypot(fighter.vx, lat);

  if (fighter.invulnTimer > 0.04 && speed > 6.5) return 'REPOSITION_DASH';
  if ((fighter.stopRecoveryTimer ?? 0) > 0.03 && speed < 1.8) return 'STOP_RECOVER';

  if (Math.abs(fwd) > 0.7 && Math.abs(lat) > 0.7) return 'DIAGONAL_MOVE';
  if (Math.abs(lat) > Math.abs(fwd) && Math.abs(lat) > 0.55) {
    return lat * facingSign < 0 ? 'STRAFE_LEFT' : 'STRAFE_RIGHT';
  }
  if (fwd > 3.6) return 'ADVANCE';
  if (fwd > 0.45) return 'WALK_FORWARD';
  if (fwd < -0.45) return 'RETREAT';
  return 'IDLE_STANCE';
}

function createFighter(
  id: 'player' | 'bot',
  x: number,
  weapon: WeaponId = 'gladius',
  character: CharacterId = 'murmillo',
  botMaxHp = 100,
  isHuman = id === 'player'
): FighterState {
  const maxHp = isHuman ? getCharacterSpec(character).maxHp : botMaxHp;
  const defaultPattern: AttackPattern =
    getWeaponSpec(weapon).style === 'thrust' ? 'thrust' : 'horizontal';
  return {
    id,
    isHuman,
    character,
    weapon,
    x,
    z: 0,
    vx: 0,
    vz: 0,
    hp: maxHp,
    maxHp,
    ghostHp: maxHp,
    stamina: 100,
    maxStamina: 100,
    phase: 'IDLE',
    phaseTimer: 0,
    phaseDuration: 0,
    hasRegisteredHit: false,
    isGuarding: false,
    guardTimer: 0,
    guardDirection: 'mid',
    parryCooldown: 0,
    attackDirection: 'mid',
    attackKind: 'light',
    attackPattern: defaultPattern,
    feintCooldown: 0,
    feintVisualTimer: 0,
    deflectTimer: 0,
    evadeTimer: 0,
    evadeDir: 0,
    evadeCooldown: 0,
    stopRecoveryTimer: 0,
    prevSpeedNorm: 0,
    comboStep: 0,
    hitFlashTimer: 0,
    invulnTimer: 0,
    walkDistance: 0,
    strafeDistance: 0,
    attackBufferTimer: 0,
    heavyBuffered: false,
    bufferedDirection: 'mid',
    dashCooldown: 0,
  };
}

export function createInitialDuelState(
  screen: GameScreenState = 'title',
  playerWeapon: WeaponId = 'gladius',
  botWeapon: WeaponId = 'gladius',
  playerCharacter: CharacterId = 'murmillo',
  location: LocationId = 'colosseum',
  difficulty: DifficultyId = 'normal',
  countdownSeconds = 0,
  waitForCamera = false,
  mode: DuelMode = 'solo',
  p2Character?: CharacterId
): DuelState {
  const majapahit = isMajapahitLocation(location);
  const sengoku = isSengokuLocation(location);
  const resolvedBotChar: CharacterId =
    mode === 'multiplayer' && p2Character
      ? p2Character
      : sengoku
      ? playerCharacter === 'samurai_guardian'
        ? 'samurai_ronin'
        : 'samurai_guardian'
      : majapahit
      ? 'jawa_prajurit'
      : 'murmillo';
  const resolvedBotWeapon: WeaponId =
    mode === 'multiplayer'
      ? botWeapon
      : sengoku
      ? resolvedBotChar === 'samurai_ronin'
        ? 'katana'
        : 'yari'
      : majapahit &&
        (botWeapon === 'gladius' ||
          botWeapon === 'sica' ||
          botWeapon === 'trident' ||
          botWeapon === 'hasta' ||
          botWeapon === 'katana' ||
          botWeapon === 'yari')
      ? location === 'majapahit_desa'
        ? 'golok'
        : 'pedang'
      : botWeapon;
  const diffSpec = getDifficultySpec(difficulty);

  const startHalfDist = mode === 'reference' ? 1.05 : 2.3;
  return {
    screen,
    mode,
    location,
    difficulty,
    waitingForCamera: waitForCamera,
    cameraWaitElapsed: 0,
    countdownTimer: waitForCamera ? 0 : Math.max(0, countdownSeconds),
    lastCountdownTick: waitForCamera ? 0 : Math.ceil(Math.max(0, countdownSeconds)),
    player: createFighter('player', -startHalfDist, playerWeapon, playerCharacter, diffSpec.botMaxHp, true),
    bot: createFighter(
      'bot',
      startHalfDist,
      resolvedBotWeapon,
      resolvedBotChar,
      diffSpec.botMaxHp,
      mode === 'multiplayer'
    ),
    botAi: {
      policy: 'RUSHER',
      decisionTimer: 0.45 * diffSpec.botDecisionMult,
      lungeActive: false,
    },
    stats: {
      elapsedTime: 0,
      damageDealt: 0,
      damageTaken: 0,
      perfectParries: 0,
      hitsLanded: 0,
      maxCombo: 0,
      currentCombo: 0,
      comboResetTimer: 0,
      p2PerfectParries: 0,
      p2MaxCombo: 0,
      p2CurrentCombo: 0,
      p2ComboResetTimer: 0,
    },
    hitstopTimer: 0,
    cameraTrauma: 0,
    koFinishDelay: 0,
    winner: null,
    events: [],
  };
}

export function setPlayerWeapon(state: DuelState, weapon: WeaponId): boolean {
  if (state.screen !== 'title' && state.player.phase !== 'IDLE') {
    return false;
  }
  state.player.weapon = weapon;
  return true;
}

export function setPlayerCharacter(
  state: DuelState,
  character: CharacterId,
  equipDefaultWeapon = true
): boolean {
  if (state.screen !== 'title' && state.player.phase !== 'IDLE') {
    return false;
  }
  const spec = getCharacterSpec(character);
  state.player.character = character;
  state.player.maxHp = spec.maxHp;
  if (state.screen === 'title') {
    state.player.hp = spec.maxHp;
    state.player.ghostHp = spec.maxHp;
  } else {
    state.player.hp = Math.min(state.player.hp, spec.maxHp);
    state.player.ghostHp = Math.min(state.player.ghostHp, spec.maxHp);
  }
  if (equipDefaultWeapon) {
    state.player.weapon = spec.defaultWeapon;
  }
  if (state.screen === 'title' && isSengokuLocation(state.location) && state.mode === 'solo') {
    const rivalChar: CharacterId = character === 'samurai_guardian' ? 'samurai_ronin' : 'samurai_guardian';
    state.bot.character = rivalChar;
    state.bot.weapon = rivalChar === 'samurai_ronin' ? 'katana' : 'yari';
  }
  return true;
}

export function setPlayerLocation(
  state: DuelState,
  nextLocation: LocationId
): { changedEra: boolean; character: CharacterId; weapon: WeaponId } {
  const prevEra = isSengokuLocation(state.location)
    ? 'sengoku'
    : isMajapahitLocation(state.location)
    ? 'majapahit'
    : 'rome';
  const nextEra = isSengokuLocation(nextLocation)
    ? 'sengoku'
    : isMajapahitLocation(nextLocation)
    ? 'majapahit'
    : 'rome';
  const changedEra = prevEra !== nextEra;
  state.location = nextLocation;

  if (changedEra) {
    const defaultChar: CharacterId =
      nextEra === 'sengoku'
        ? 'samurai_ronin'
        : nextEra === 'majapahit'
        ? 'jawa_pengembara'
        : 'murmillo';
    const spec = getCharacterSpec(defaultChar);
    state.player.character = defaultChar;
    state.player.maxHp = spec.maxHp;
    state.player.weapon = spec.defaultWeapon;
    if (state.screen === 'title') {
      state.player.hp = spec.maxHp;
      state.player.ghostHp = spec.maxHp;
    } else {
      state.player.hp = Math.min(state.player.hp, spec.maxHp);
      state.player.ghostHp = Math.min(state.player.ghostHp, spec.maxHp);
    }
    state.bot.character =
      nextEra === 'sengoku'
        ? 'samurai_guardian'
        : nextEra === 'majapahit'
        ? 'jawa_prajurit'
        : 'murmillo';
    state.bot.weapon =
      nextEra === 'sengoku'
        ? 'yari'
        : nextEra === 'majapahit'
        ? nextLocation === 'majapahit_desa'
          ? 'golok'
          : 'pedang'
        : 'gladius';
  } else if (nextEra === 'majapahit') {
    state.bot.weapon = nextLocation === 'majapahit_desa' ? 'golok' : 'pedang';
  }

  return {
    changedEra,
    character: state.player.character,
    weapon: state.player.weapon,
  };
}

export function setDuelDifficulty(state: DuelState, difficulty: DifficultyId): DifficultySpec {
  const spec = getDifficultySpec(difficulty);
  const prevMax = Math.max(1, state.bot.maxHp);
  const ratio = state.bot.hp / prevMax;
  state.difficulty = difficulty;
  state.bot.maxHp = spec.botMaxHp;
  if (state.screen === 'title') {
    state.bot.hp = spec.botMaxHp;
    state.bot.ghostHp = spec.botMaxHp;
  } else {
    state.bot.hp = Math.max(1, Math.min(spec.botMaxHp, Math.round(spec.botMaxHp * ratio)));
    state.bot.ghostHp = state.bot.hp;
  }
  state.botAi.decisionTimer = Math.min(state.botAi.decisionTimer, 0.25 * spec.botDecisionMult);
  return spec;
}

export function clampDeltaTime(rawDt: number): number {
  if (!Number.isFinite(rawDt) || rawDt <= 0) return 0;
  return Math.min(rawDt, 0.05);
}

export function getPhaseProgress(fighter: FighterState): number {
  if (fighter.phaseDuration <= 0) return 0;
  return Math.max(0, Math.min(1, fighter.phaseTimer / fighter.phaseDuration));
}

function startAttack(
  fighter: FighterState,
  windupDuration: number,
  isCounterBonus = false,
  staminaCost = 14,
  direction: AttackDirection = 'mid',
  kind: AttackKind = 'light',
  requestedPattern?: AttackPattern
): boolean {
  if (fighter.phase !== 'IDLE' && fighter.phase !== 'RECOVERY') return false;
  if (fighter.stamina < staminaCost) return false;

  const pattern = resolveAttackPattern(requestedPattern, direction, fighter.weapon, fighter.comboStep);
  fighter.stamina = Math.max(0, fighter.stamina - staminaCost);
  fighter.phase = 'WINDUP';
  fighter.phaseTimer = 0;
  fighter.phaseDuration = isCounterBonus ? windupDuration * 0.78 : windupDuration;
  fighter.hasRegisteredHit = false;
  fighter.isGuarding = false;
  fighter.evadeTimer = 0;
  fighter.attackDirection = direction;
  fighter.attackKind = kind;
  fighter.attackPattern = pattern;
  fighter.comboStep = kind === 'heavy' ? 2 : (fighter.comboStep + 1) % 3;
  return true;
}

function tryFeintCancel(state: DuelState, fighter: FighterState, opponent: FighterState): boolean {
  if (fighter.phase !== 'WINDUP' || fighter.feintCooldown > 0) return false;
  const progress = getPhaseProgress(fighter);
  if (progress < 0.08 || progress > 0.92) return false;
  if (fighter.stamina < FEINT_STAMINA_COST) return false;

  fighter.stamina = Math.max(0, fighter.stamina - FEINT_STAMINA_COST);
  fighter.phase = 'IDLE';
  fighter.phaseTimer = 0;
  fighter.phaseDuration = 0;
  fighter.hasRegisteredHit = false;
  fighter.feintCooldown = 0.28;
  fighter.feintVisualTimer = 0.28;
  fighter.vx *= 0.35;
  fighter.vz *= 0.4;

  state.events.push({
    type: 'FEINT',
    label: 'TIPUAN!',
    x: fighter.x,
    y: 1.55,
    direction: fighter.attackDirection,
    pattern: fighter.attackPattern,
  });

  // In solo mode, feinting close to an observant AI can bait out a defensive reaction
  if (state.mode === 'solo' && fighter.id === 'player' && opponent.phase === 'IDLE') {
    const dist = Math.hypot(fighter.x - opponent.x, (fighter.z ?? 0) - (opponent.z ?? 0));
    if (dist <= 3.1 && state.botAi.decisionTimer > 0.04) {
      state.botAi.decisionTimer = 0.04;
    }
  }
  return true;
}

function advanceFighterPhase(
  fighter: FighterState,
  dt: number,
  activeDuration: number,
  recoveryDuration: number,
  onEnterActive?: () => void
) {
  fighter.phaseTimer += dt;
  if (fighter.phaseTimer < fighter.phaseDuration) return;

  if (fighter.phase === 'WINDUP') {
    fighter.phase = 'ACTIVE';
    fighter.phaseTimer = 0;
    fighter.phaseDuration = activeDuration;
    onEnterActive?.();
  } else if (fighter.phase === 'ACTIVE') {
    fighter.phase = 'RECOVERY';
    fighter.phaseTimer = 0;
    fighter.phaseDuration = recoveryDuration;
  } else if (fighter.phase === 'RECOVERY' || fighter.phase === 'STUNNED') {
    fighter.phase = 'IDLE';
    fighter.phaseTimer = 0;
    fighter.phaseDuration = 0;
  }
}

export function getEffectiveStrikeReach(
  attacker: FighterState,
  defender: FighterState,
  baseRange: number
): number {
  const weaponSpec = getWeaponSpec(attacker.weapon);
  let reach = baseRange;
  if (attacker.attackDirection === 'high') {
    reach += weaponSpec.moveset.highReachBonus;
  } else if (attacker.attackDirection === 'low') {
    reach += weaponSpec.moveset.lowReachBonus;
  }
  if (attacker.attackPattern === 'thrust' && weaponSpec.style !== 'thrust') {
    // Explicit forward sword lunge/thrust extends linear reach slightly vs sweeping cuts
    reach += 0.16;
  }
  if (attacker.attackKind === 'heavy') {
    reach += 0.14;
  }
  // Extended hurtbox when defender commits forward into a strike
  if (defender.phase === 'WINDUP' || defender.phase === 'ACTIVE') {
    reach += 0.18;
  }
  return reach;
}

function resolveStrikeImpact(
  state: DuelState,
  attacker: FighterState,
  defender: FighterState,
  baseDamage: number,
  strikeRange: number = STRIKE_RANGE
) {
  if (attacker.hasRegisteredHit) return;
  if (attacker.phase !== 'ACTIVE') return;
  if (getPhaseProgress(attacker) < 0.25) return;

  attacker.hasRegisteredHit = true;

  const weaponSpec = getWeaponSpec(attacker.weapon);
  const effectiveRange = getEffectiveStrikeReach(attacker, defender, strikeRange);
  const dx = attacker.x - defender.x;
  const dz = (attacker.z ?? 0) - (defender.z ?? 0);
  const dist = Math.hypot(dx, dz);
  const lateralOffset = Math.abs(dz);
  const maxLateralHitWindow =
    attacker.attackPattern === 'thrust'
      ? 0.72
      : attacker.attackPattern === 'vertical'
      ? 0.86
      : 1.24;
  const contactX = (attacker.x + defender.x) * 0.5;
  const contactY =
    attacker.attackDirection === 'high'
      ? 1.75
      : attacker.attackDirection === 'low'
      ? 0.95
      : 1.45;

  if (dist > effectiveRange || lateralOffset > maxLateralHitWindow || defender.invulnTimer > 0) {
    state.events.push({
      type: 'WHIFF',
      x: attacker.x + (attacker.id === 'player' ? 1.1 : -1.1),
      y: contactY,
      direction: attacker.attackDirection,
      pattern: attacker.attackPattern,
    });
    return;
  }

  // Defender is guarding: check Directional Perfect Parry vs Standard Block / Guard Break
  const diffSpec = getDifficultySpec(state.difficulty);
  const isPvp = state.mode === 'multiplayer';
  const defenderChar = defender.isHuman ? getCharacterSpec(defender.character) : null;
  const matchedDirection = defender.guardDirection === attacker.attackDirection;
  const oppositeDirection =
    (defender.guardDirection === 'high' && attacker.attackDirection === 'low') ||
    (defender.guardDirection === 'low' && attacker.attackDirection === 'high');

  const dirParryScale = matchedDirection ? 1.1 : oppositeDirection ? 0.78 : 1.0;
  const parryWindow =
    (defender.isHuman
      ? (PERFECT_PARRY_WINDOW + (defenderChar?.parryWindowBonus ?? 0)) *
        (isPvp ? 1.0 : diffSpec.playerParryWindowMult)
      : PERFECT_PARRY_WINDOW * 0.72) * dirParryScale;

  if (defender.isGuarding && defender.phase !== 'STUNNED' && defender.phase !== 'KO') {
    if (defender.guardTimer <= parryWindow) {
      // Perfect Parry!
      attacker.phase = 'STUNNED';
      attacker.phaseTimer = 0;
      attacker.phaseDuration = attacker.attackKind === 'heavy' ? 0.88 : 0.75;
      attacker.vx = attacker.id === 'player' ? -5.8 : 5.8;

      defender.stamina = Math.min(defender.maxStamina, defender.stamina + 28);
      defender.hitFlashTimer = 0.08;
      defender.deflectTimer = 0.28;
      state.hitstopTimer = 0.068;
      state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.58);

      if (defender.id === 'player') {
        state.stats.perfectParries += 1;
        state.stats.currentCombo += 1;
        state.stats.maxCombo = Math.max(state.stats.maxCombo, state.stats.currentCombo);
        state.stats.comboResetTimer = 3.2;
      } else if (isPvp) {
        state.stats.p2PerfectParries += 1;
        state.stats.p2CurrentCombo += 1;
        state.stats.p2MaxCombo = Math.max(state.stats.p2MaxCombo, state.stats.p2CurrentCombo);
        state.stats.p2ComboResetTimer = 3.2;
      } else if (state.mode === 'solo') {
        // Bot punishes immediately after parrying the player
        state.botAi.decisionTimer = 0.08;
      }

      state.events.push({
        type: 'PERFECT_PARRY',
        label: matchedDirection && attacker.attackDirection !== 'mid' ? 'PARRY SEMPURNA!' : 'PERFECT PARRY!',
        x: contactX,
        y: contactY,
        heavy: true,
        direction: attacker.attackDirection,
        pattern: attacker.attackPattern,
      });
      return;
    }

    // Standard Block (Heavy & misdirected swings drain heavy stamina and can shatter guard!)
    const attackerChar = attacker.isHuman ? getCharacterSpec(attacker.character) : null;
    const extraGuardDrain = attackerChar?.heavyGuardDrainBonus ?? 0;
    const isHeavy = attacker.attackKind === 'heavy';
    const mismatchMult = oppositeDirection ? 1.85 : matchedDirection ? 0.9 : 1.0;
    const chipDamage = Math.max(
      1,
      Math.round((isHeavy ? 6 : 3) * mismatchMult * (defenderChar?.blockDamageScale ?? 1))
    );
    const baseBlockDrain = isMajapahitLocation(state.location) ? 20 : isSengokuLocation(state.location) ? 21 : 16;
    const blockStaminaCost = isHeavy
      ? Math.round((weaponSpec.moveset.guardBreakDrain + extraGuardDrain) * (oppositeDirection ? 1.25 : 1.0))
      : Math.round((baseBlockDrain + Math.round(extraGuardDrain * 0.4)) * (oppositeDirection ? 1.35 : 1.0));

    defender.hp = Math.max(0, defender.hp - chipDamage);
    defender.stamina = Math.max(0, defender.stamina - blockStaminaCost);
    defender.hitFlashTimer = 0.05;
    defender.deflectTimer = 0.24;
    defender.vx = defender.id === 'player' ? (isHeavy ? -4.8 : -3.0) : isHeavy ? 4.8 : 3.0;
    attacker.vx = attacker.id === 'player' ? -1.6 : 1.6;

    if (attacker.id === 'player') {
      state.stats.damageDealt += chipDamage;
    } else {
      state.stats.damageTaken += chipDamage;
    }

    if (defender.stamina <= 0 && (isHeavy || oppositeDirection)) {
      defender.isGuarding = false;
      defender.guardTimer = 0;
      defender.phase = 'STUNNED';
      defender.phaseTimer = 0;
      defender.phaseDuration = 0.65;
      state.hitstopTimer = 0.072;
      state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.64);
      state.events.push({
        type: 'GUARD_BREAK',
        label: isSengokuLocation(state.location) ? 'PERTAHANAN JEBOL!' : 'PERISAI PECAH!',
        damage: chipDamage,
        x: contactX,
        y: contactY,
        heavy: true,
        direction: attacker.attackDirection,
        pattern: attacker.attackPattern,
      });
      return;
    }

    state.hitstopTimer = isHeavy ? 0.048 : 0.036;
    state.cameraTrauma = Math.min(1, state.cameraTrauma + (isHeavy ? 0.42 : 0.3));
    state.events.push({
      type: 'CLASH_BLOCK',
      label: oppositeDirection ? 'TEMBUS BLOK!' : 'BLOCKED',
      damage: chipDamage,
      x: contactX,
      y: contactY,
      heavy: isHeavy,
      direction: attacker.attackDirection,
      pattern: attacker.attackPattern,
    });
    return;
  }

  // Clean Hit!
  const attackerChar = attacker.isHuman ? getCharacterSpec(attacker.character) : null;
  const stunnedBonus =
    defender.phase === 'STUNNED' ? (attackerChar?.counterDamageMult ?? 1.5) : 1.0;
  const isHeavy = attacker.attackKind === 'heavy';
  const comboBonus =
    attacker.comboStep === 2 && !isHeavy ? weaponSpec.moveset.comboFinisherMult : 1.0;
  const heavyMult = isHeavy ? weaponSpec.moveset.heavyDamageMult : 1.0;
  const finalDamage = Math.round(baseDamage * stunnedBonus * comboBonus * heavyMult);

  defender.hp = Math.max(0, defender.hp - finalDamage);
  defender.hitFlashTimer = isHeavy ? 0.13 : 0.09;
  defender.vx = defender.id === 'player' ? (isHeavy ? -7.4 : -5.8) : isHeavy ? 7.4 : 5.8;

  if (defender.phase === 'WINDUP' || isHeavy) {
    // Counter-hit or heavy strike interrupts / staggers defender
    defender.phase = 'STUNNED';
    defender.phaseTimer = 0;
    defender.phaseDuration = isHeavy ? 0.36 : 0.28;
  }

  state.hitstopTimer = stunnedBonus > 1 || isHeavy ? 0.072 : 0.048;
  state.cameraTrauma = Math.min(
    1,
    state.cameraTrauma + (stunnedBonus > 1 || isHeavy ? 0.68 : 0.42)
  );

  const dirTag =
    attacker.attackDirection === 'high'
      ? 'ATAS '
      : attacker.attackDirection === 'low'
      ? 'BAWAH '
      : '';

  if (attacker.id === 'player') {
    state.stats.damageDealt += finalDamage;
    state.stats.hitsLanded += 1;
    state.stats.currentCombo += 1;
    state.stats.maxCombo = Math.max(state.stats.maxCombo, state.stats.currentCombo);
    state.stats.comboResetTimer = 3.0;
    state.stats.p2CurrentCombo = 0;
    state.events.push({
      type: 'HIT_BOT',
      label:
        stunnedBonus > 1
          ? `COUNTER -${finalDamage}`
          : isHeavy
          ? `BERAT ${dirTag}-${finalDamage}`
          : `-${finalDamage} HP`,
      damage: finalDamage,
      x: contactX,
      y: contactY,
      heavy: stunnedBonus > 1 || isHeavy || attacker.comboStep === 2,
      direction: attacker.attackDirection,
    });
  } else {
    state.stats.damageTaken += finalDamage;
    state.stats.currentCombo = 0;
    if (isPvp) {
      state.stats.p2CurrentCombo += 1;
      state.stats.p2MaxCombo = Math.max(state.stats.p2MaxCombo, state.stats.p2CurrentCombo);
      state.stats.p2ComboResetTimer = 3.0;
    }
    state.events.push({
      type: 'HIT_PLAYER',
      label:
        stunnedBonus > 1 && isPvp
          ? `COUNTER -${finalDamage}`
          : isHeavy
          ? `BERAT -${finalDamage}`
          : `-${finalDamage} HP`,
      damage: finalDamage,
      x: contactX,
      y: contactY,
      heavy: true,
      direction: attacker.attackDirection,
    });
  }
}

function updateBotAi(state: DuelState, dt: number) {
  const { bot, player, botAi } = state;
  if (bot.phase === 'KO' || bot.phase === 'STUNNED') return;

  const diff = getDifficultySpec(state.difficulty);
  const botWeapon = getWeaponSpec(bot.weapon);
  const botStrikeRange = Math.max(STRIKE_RANGE, botWeapon.strikeRange);
  const isRoninBot = bot.character === 'samurai_ronin';
  const isGuardianBot = bot.character === 'samurai_guardian';
  const playerReach =
    getWeaponSpec(player.weapon).strikeRange + getCharacterSpec(player.character).rangeBonus;
  const dist = Math.abs(bot.x - player.x);

  if (bot.isGuarding) {
    bot.guardTimer += dt;
  }

  const pickBotDir = (): AttackDirection => {
    if (diff.id === 'normal') return 'mid';
    const r = Math.random();
    if (r < 0.28) return 'high';
    if (r < 0.54) return 'low';
    return 'mid';
  };

  // Aggressive combo follow-up right inside late RECOVERY on harder difficulties
  if (
    bot.phase === 'RECOVERY' &&
    getPhaseProgress(bot) >= 0.56 &&
    dist <= botStrikeRange + 0.25 &&
    bot.stamina >= 24 &&
    botAi.decisionTimer <= 0.14 &&
    Math.random() < diff.botFollowUpChance
  ) {
    const useHeavy = diff.id === 'brutal' && bot.stamina >= 36 && Math.random() < 0.35;
    const windup =
      BOT_WINDUP_DURATION *
      diff.botWindupMult *
      (useHeavy ? 1.25 : 0.88);
    if (
      startAttack(
        bot,
        windup,
        player.phase === 'STUNNED',
        useHeavy ? 24 : 12,
        pickBotDir(),
        useHeavy ? 'heavy' : 'light'
      )
    ) {
      bot.vx = -3.8;
      state.events.push({
        type: 'BOT_TELEGRAPH',
        x: bot.x,
        y: 1.65,
        heavy: useHeavy,
        direction: bot.attackDirection,
      });
      botAi.decisionTimer = 0.62 * diff.botDecisionMult;
      return;
    }
  }

  // Fast punish when player whiffs / enters vulnerable recovery or stun
  const playerVulnerable =
    (player.phase === 'RECOVERY' || player.phase === 'STUNNED') && dist <= botStrikeRange + 0.45;
  if (
    bot.phase === 'IDLE' &&
    playerVulnerable &&
    botAi.decisionTimer > 0.08 &&
    diff.id !== 'normal'
  ) {
    botAi.decisionTimer = Math.min(botAi.decisionTimer, 0.06);
  }

  // Fast reactive defense if player winds up inside striking range
  if (
    bot.phase === 'IDLE' &&
    !bot.isGuarding &&
    state.stats.elapsedTime > 0.7 &&
    (player.phase === 'WINDUP' || player.phase === 'ACTIVE') &&
    dist <= playerReach + 0.35 &&
    botAi.decisionTimer > 0.08
  ) {
    botAi.decisionTimer = Math.min(botAi.decisionTimer, 0.05 * diff.botDecisionMult);
  }

  botAi.decisionTimer -= dt;

  // Dynamic tactical policy shifts
  if (botAi.decisionTimer <= 0) {
    bot.isGuarding = false;
    botAi.lungeActive = false;

    if (
      state.stats.elapsedTime > 0.7 &&
      (player.phase === 'WINDUP' || player.phase === 'ACTIVE') &&
      dist <= playerReach + 0.35
    ) {
      // Tactical defense: timed parry (Ronin prioritizes parry), block, or evasive back-dash
      const defenseRoll = Math.random();
      const effectiveGuardChance = isRoninBot ? Math.min(0.92, diff.botGuardChance + 0.16) : diff.botGuardChance;
      const effectiveParryChance = isRoninBot ? Math.max(0.45, diff.botParryChance + 0.24) : diff.botParryChance;
      if (bot.stamina >= 18 && defenseRoll < effectiveGuardChance) {
        botAi.policy = 'COUNTER';
        bot.isGuarding = true;
        bot.guardDirection =
          diff.id === 'brutal' || isRoninBot || Math.random() < 0.6 ? player.attackDirection : 'mid';
        bot.guardTimer =
          Math.random() < effectiveParryChance ? 0 : PERFECT_PARRY_WINDOW * 0.72 + 0.03;
        botAi.decisionTimer = 0.46 * diff.botDecisionMult;
      } else if (
        bot.dashCooldown <= 0 &&
        bot.stamina >= 22 &&
        Math.random() < diff.botDashChance
      ) {
        botAi.policy = 'FEINT';
        bot.stamina -= 22;
        bot.dashCooldown = 0.65;
        bot.invulnTimer = 0.14;
        bot.vx = 11.2;
        botAi.decisionTimer = 0.32 * diff.botDecisionMult;
        state.events.push({ type: 'DASH', x: bot.x, y: 0.9 });
      } else {
        botAi.policy = 'FEINT';
        bot.vx = 4.9;
        botAi.decisionTimer = 0.34 * diff.botDecisionMult;
      }
    } else if (dist > botStrikeRange + 0.85) {
      // Gap-closing dash or sprint rush
      botAi.policy = 'RUSHER';
      if (
        bot.dashCooldown <= 0 &&
        bot.stamina >= 28 &&
        Math.random() < diff.botDashChance
      ) {
        bot.stamina -= 22;
        bot.dashCooldown = 0.7;
        bot.invulnTimer = 0.12;
        bot.vx = -11.4;
        state.events.push({ type: 'DASH', x: bot.x, y: 0.9 });
        botAi.decisionTimer = 0.28 * diff.botDecisionMult;
      } else {
        botAi.decisionTimer = 0.45 * diff.botDecisionMult;
      }
    } else if (dist <= botStrikeRange - 0.1) {
      const roll = Math.random();
      const punishBias = playerVulnerable ? 0.86 : isGuardianBot ? 0.74 : isRoninBot ? 0.5 : 0.62;
      if (roll < punishBias) {
        botAi.policy = 'RUSHER';
        const useHeavy =
          (diff.id !== 'normal' || isGuardianBot) &&
          bot.stamina >= 30 &&
          (player.isGuarding || isGuardianBot) &&
          Math.random() < (isGuardianBot ? 0.55 : 0.45);
        const windup = BOT_WINDUP_DURATION * diff.botWindupMult * (useHeavy ? 1.28 : 1.0);
        if (
          startAttack(
            bot,
            windup,
            player.phase === 'STUNNED',
            useHeavy ? 24 : 13,
            pickBotDir(),
            useHeavy ? 'heavy' : 'light'
          )
        ) {
          if (dist > 1.7) bot.vx = -3.4;
          state.events.push({
            type: 'BOT_TELEGRAPH',
            x: bot.x,
            y: 1.65,
            heavy: useHeavy,
            direction: bot.attackDirection,
          });
        }
        botAi.decisionTimer = 0.72 * diff.botDecisionMult;
      } else if (roll < punishBias + (isRoninBot ? 0.34 : 0.22)) {
        botAi.policy = 'COUNTER';
        bot.isGuarding = true;
        bot.guardDirection = 'mid';
        bot.guardTimer = 0;
        botAi.decisionTimer = 0.52 * diff.botDecisionMult;
      } else {
        botAi.policy = 'FEINT';
        bot.vx = 4.6;
        botAi.decisionTimer = 0.36 * diff.botDecisionMult;
      }
    } else {
      // Mid-range lunge strike
      botAi.policy = 'FEINT';
      botAi.lungeActive = true;
      const windup = BOT_WINDUP_DURATION * diff.botWindupMult * 1.02;
      if (startAttack(bot, windup, false, 14, pickBotDir(), 'light')) {
        bot.vx = -5.4;
        state.events.push({
          type: 'BOT_TELEGRAPH',
          x: bot.x,
          y: 1.65,
          direction: bot.attackDirection,
        });
      }
      botAi.decisionTimer = 0.74 * diff.botDecisionMult;
    }
  }

  // Policy locomotion when idle
  if (bot.phase === 'IDLE' && !bot.isGuarding) {
    if (botAi.policy === 'RUSHER' && dist > (isGuardianBot ? 2.15 : 1.75)) {
      bot.vx += (-diff.botMoveSpeed - bot.vx) * (1 - Math.exp(-11 * dt));
    } else if (botAi.policy === 'FEINT' && dist < 2.85 && !botAi.lungeActive) {
      bot.vx += (2.8 - bot.vx) * (1 - Math.exp(-8 * dt));
    }
  }
}

function applyHumanFighterInputs(
  state: DuelState,
  fighter: FighterState,
  opponent: FighterState,
  inputs: PlayerActionInputs,
  dt: number,
  facingSign: 1 | -1,
  staminaEraMult: number
) {
  const charSpec = getCharacterSpec(fighter.character);
  const weaponSpec = getWeaponSpec(fighter.weapon);
  const requestedDir: AttackDirection = inputs.attackDirection ?? 'mid';
  const strafeInput = Math.max(-1, Math.min(1, inputs.strafeDir ?? 0));

  if (fighter.phase === 'IDLE' && !fighter.isGuarding) {
    fighter.stamina = Math.min(
      fighter.maxStamina,
      fighter.stamina + 26 * charSpec.staminaRegenMult * staminaEraMult * dt
    );
  }

  // Feint cancel inside WINDUP
  if (inputs.feintJustPressed && tryFeintCancel(state, fighter, opponent)) {
    return;
  }

  if (inputs.heavyAttackJustPressed) {
    fighter.attackBufferTimer = ATTACK_BUFFER_WINDOW;
    fighter.heavyBuffered = true;
    fighter.bufferedDirection = requestedDir;
    fighter.bufferedPattern = inputs.attackPattern;
  } else if (inputs.attackJustPressed) {
    fighter.attackBufferTimer = ATTACK_BUFFER_WINDOW;
    fighter.heavyBuffered = false;
    fighter.bufferedDirection = requestedDir;
    fighter.bufferedPattern = inputs.attackPattern;
  }

  if (fighter.phase === 'IDLE' || fighter.phase === 'RECOVERY') {
    if (inputs.guardHeld && fighter.stamina > 6) {
      fighter.guardDirection = requestedDir;
      if (!fighter.isGuarding) {
        fighter.isGuarding = true;
        // Re-guarding within 0.14s spam window starts guardTimer late to prevent parry-flicker macro exploits
        fighter.guardTimer = fighter.parryCooldown > 0 ? 0.19 : 0;
      } else {
        fighter.guardTimer += dt;
      }
    } else {
      if (fighter.isGuarding) {
        fighter.parryCooldown = 0.14;
      }
      fighter.isGuarding = false;
      fighter.guardTimer = 0;
      fighter.guardDirection = 'mid';
    }
  } else {
    fighter.isGuarding = false;
  }

  // Torso Evade / Slip (lateral waist lean + off-axis step)
  if (
    inputs.evadeJustPressed &&
    fighter.evadeCooldown <= 0 &&
    fighter.stamina >= EVADE_STAMINA_COST &&
    fighter.phase !== 'STUNNED' &&
    fighter.phase !== 'KO'
  ) {
    const slipDir: -1 | 1 =
      Math.abs(strafeInput) > 0.1
        ? (Math.sign(strafeInput) as -1 | 1)
        : fighter.comboStep % 2 === 0
        ? -1
        : 1;
    fighter.stamina -= EVADE_STAMINA_COST;
    fighter.evadeCooldown = 0.48;
    fighter.evadeTimer = 0.24;
    fighter.evadeDir = slipDir;
    fighter.invulnTimer = Math.max(fighter.invulnTimer, 0.22);
    fighter.isGuarding = false;
    fighter.vz += slipDir * facingSign * 4.8;
    state.events.push({
      type: 'EVADE',
      label: 'ELAKAN!',
      x: fighter.x,
      y: 1.45,
    });
  }

  if (
    inputs.dashJustPressed &&
    fighter.dashCooldown <= 0 &&
    fighter.stamina >= 22 &&
    fighter.phase !== 'STUNNED' &&
    fighter.phase !== 'KO'
  ) {
    const dashDir = inputs.moveDir !== 0 ? Math.sign(inputs.moveDir) : facingSign;
    fighter.stamina -= 22;
    fighter.dashCooldown = 0.45 * charSpec.dashCooldownMult;
    fighter.invulnTimer = 0.16;
    fighter.vx = dashDir * 12.5 * Math.min(1.15, charSpec.moveSpeedMult);
    if (Math.abs(strafeInput) > 0.1) {
      fighter.vz = strafeInput * facingSign * 6.5;
    }
    fighter.phase = 'IDLE';
    fighter.phaseTimer = 0;
    fighter.isGuarding = false;
    state.events.push({
      type: 'DASH',
      x: fighter.x,
      y: 0.9,
    });
  }

  if (
    fighter.attackBufferTimer > 0 &&
    (fighter.phase === 'IDLE' ||
      (fighter.phase === 'RECOVERY' && getPhaseProgress(fighter) >= 0.65))
  ) {
    const counterBonus = opponent.phase === 'STUNNED';
    const kind: AttackKind = fighter.heavyBuffered ? 'heavy' : 'light';
    const windup =
      kind === 'heavy'
        ? weaponSpec.windupDuration * weaponSpec.moveset.heavyWindupMult
        : weaponSpec.windupDuration;
    const staminaCost =
      kind === 'heavy' ? weaponSpec.moveset.heavyStaminaCost : weaponSpec.staminaCost;

    if (
      startAttack(
        fighter,
        windup,
        counterBonus,
        staminaCost,
        fighter.bufferedDirection,
        kind,
        fighter.bufferedPattern
      )
    ) {
      fighter.attackBufferTimer = 0;
      fighter.heavyBuffered = false;
      fighter.bufferedPattern = undefined;
      if (Math.abs(opponent.x - fighter.x) > 1.75) {
        fighter.vx += facingSign * (kind === 'heavy' ? 4.1 : 3.2);
      }
    }
  }

  const maxMoveSpeed =
    (fighter.isGuarding ? 2.6 : fighter.phase === 'IDLE' ? 5.6 : 2.1) *
    charSpec.moveSpeedMult;
  const maxStrafeSpeed = (fighter.isGuarding ? 2.2 : 4.2) * charSpec.moveSpeedMult;

  const hasFwdCmd = Math.abs(inputs.moveDir) > 0.05 && fighter.phase !== 'STUNNED';
  const hasStrafeCmd = Math.abs(strafeInput) > 0.05 && fighter.phase !== 'STUNNED';

  if (hasFwdCmd) {
    const clampedDir = Math.max(-1, Math.min(1, inputs.moveDir));
    const targetVx = clampedDir * maxMoveSpeed;
    fighter.vx += (targetVx - fighter.vx) * (1 - Math.exp(-16 * dt));
  } else {
    fighter.vx *= Math.exp(-13 * dt);
  }

  if (hasStrafeCmd) {
    const targetVz = strafeInput * facingSign * maxStrafeSpeed;
    fighter.vz += (targetVz - fighter.vz) * (1 - Math.exp(-16 * dt));
  } else {
    fighter.vz *= Math.exp(-13 * dt);
  }

  const speedNorm = Math.min(1, Math.hypot(fighter.vx, fighter.vz) / 5.2);
  if (!hasFwdCmd && !hasStrafeCmd && fighter.prevSpeedNorm >= 0.42 && speedNorm < fighter.prevSpeedNorm - 0.08) {
    fighter.stopRecoveryTimer = Math.max(fighter.stopRecoveryTimer, 0.26);
  }
  fighter.prevSpeedNorm = speedNorm;
}

export function stepDuelSimulation(
  state: DuelState,
  rawDt: number,
  inputs: StepInputs
): void {
  state.events.length = 0;
  const dt = clampDeltaTime(rawDt);
  if (dt <= 0 || state.screen !== 'playing') return;

  // Decay visual feedback timers even during hitstop
  state.cameraTrauma = Math.max(0, state.cameraTrauma - dt * 1.9);
  state.player.hitFlashTimer = Math.max(0, state.player.hitFlashTimer - dt);
  state.bot.hitFlashTimer = Math.max(0, state.bot.hitFlashTimer - dt);
  state.player.ghostHp += (state.player.hp - state.player.ghostHp) * (1 - Math.exp(-5 * dt));
  state.bot.ghostHp += (state.bot.hp - state.bot.ghostHp) * (1 - Math.exp(-5 * dt));

  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return;
  }

  // Handle KO beat before transitioning to gameover modal
  if (state.winner !== null) {
    state.koFinishDelay -= dt;
    if (state.koFinishDelay <= 0) {
      state.screen = 'gameover';
      state.events.push({
        type: state.winner === 'player' ? 'VICTORY' : 'DEFEAT',
        x: 0,
        y: 1.5,
      });
    }
    return;
  }

  // Handle Camera Warmup & Pre-Duel Countdown (uses bounded real-time dt so 3-2-1 matches wall clock)
  const rawElapsed = inputs.realDt ?? rawDt;
  const countdownDt = Number.isFinite(rawElapsed) && rawElapsed > 0 ? Math.min(rawElapsed, 0.5) : 0;
  if (state.waitingForCamera) {
    state.cameraWaitElapsed += countdownDt;
    const ready =
      Boolean(inputs.cameraReady) ||
      Boolean(inputs.cameraErrored) ||
      state.cameraWaitElapsed >= 12.0;
    if (ready) {
      state.waitingForCamera = false;
      state.countdownTimer = 3.0;
      state.lastCountdownTick = 3;
      state.events.push({
        type: 'COUNTDOWN_TICK',
        label: '3',
        x: 0,
        y: 1.8,
      });
    }
    return;
  }

  if (state.countdownTimer > 0) {
    state.countdownTimer = Math.max(0, state.countdownTimer - countdownDt);
    const ceilSec = Math.ceil(state.countdownTimer);
    if (ceilSec > 0 && ceilSec < state.lastCountdownTick) {
      state.lastCountdownTick = ceilSec;
      state.events.push({
        type: 'COUNTDOWN_TICK',
        label: String(ceilSec),
        x: 0,
        y: 1.8,
      });
    } else if (state.countdownTimer <= 0) {
      state.lastCountdownTick = 0;
      state.events.push({
        type: 'COUNTDOWN_GO',
        label: 'MULAI!',
        x: 0,
        y: 1.8,
        heavy: true,
      });
    }
    return;
  }

  state.stats.elapsedTime += dt;

  if (state.stats.comboResetTimer > 0) {
    state.stats.comboResetTimer -= dt;
    if (state.stats.comboResetTimer <= 0) {
      state.stats.currentCombo = 0;
    }
  }
  if (state.stats.p2ComboResetTimer > 0) {
    state.stats.p2ComboResetTimer -= dt;
    if (state.stats.p2ComboResetTimer <= 0) {
      state.stats.p2CurrentCombo = 0;
    }
  }

  const { player, bot } = state;
  const isPvp = state.mode === 'multiplayer';
  const playerChar = getCharacterSpec(player.character);
  const diffSpec = getDifficultySpec(state.difficulty);

  // Cooldowns, biomechanical recovery & input buffer timers
  player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  bot.invulnTimer = Math.max(0, bot.invulnTimer - dt);
  player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  bot.dashCooldown = Math.max(0, bot.dashCooldown - dt);
  player.attackBufferTimer = Math.max(0, player.attackBufferTimer - dt);
  bot.attackBufferTimer = Math.max(0, bot.attackBufferTimer - dt);
  player.parryCooldown = Math.max(0, player.parryCooldown - dt);
  bot.parryCooldown = Math.max(0, bot.parryCooldown - dt);
  player.feintCooldown = Math.max(0, player.feintCooldown - dt);
  bot.feintCooldown = Math.max(0, bot.feintCooldown - dt);
  player.feintVisualTimer = Math.max(0, (player.feintVisualTimer ?? 0) - dt);
  bot.feintVisualTimer = Math.max(0, (bot.feintVisualTimer ?? 0) - dt);
  player.deflectTimer = Math.max(0, (player.deflectTimer ?? 0) - dt);
  bot.deflectTimer = Math.max(0, (bot.deflectTimer ?? 0) - dt);
  player.evadeCooldown = Math.max(0, (player.evadeCooldown ?? 0) - dt);
  bot.evadeCooldown = Math.max(0, (bot.evadeCooldown ?? 0) - dt);
  player.evadeTimer = Math.max(0, (player.evadeTimer ?? 0) - dt);
  bot.evadeTimer = Math.max(0, (bot.evadeTimer ?? 0) - dt);
  if (player.evadeTimer <= 0) player.evadeDir = 0;
  if (bot.evadeTimer <= 0) bot.evadeDir = 0;
  player.stopRecoveryTimer = Math.max(0, (player.stopRecoveryTimer ?? 0) - dt);
  bot.stopRecoveryTimer = Math.max(0, (bot.stopRecoveryTimer ?? 0) - dt);

  const staminaEraMult = isMajapahitLocation(state.location)
    ? 0.88
    : isSengokuLocation(state.location)
    ? 0.92
    : 1.0;

  // Player 1 (Left Side, facing +1)
  applyHumanFighterInputs(state, player, bot, inputs, dt, 1, staminaEraMult);

  const playerWeapon = getWeaponSpec(player.weapon);

  // Slot 2: Human Player 2 (PvP), Sparring Partner (Reference), or Tactical Bot AI (Solo)
  if (isPvp || state.mode === 'reference') {
    const p2In: PlayerActionInputs = inputs.p2Inputs ?? {
      moveDir: 0,
      strafeDir: 0,
      attackJustPressed: false,
      guardHeld: false,
      dashJustPressed: false,
    };
    applyHumanFighterInputs(state, bot, player, p2In, dt, -1, staminaEraMult);
  } else {
    if (bot.phase === 'IDLE' && !bot.isGuarding) {
      bot.stamina = Math.min(
        bot.maxStamina,
        bot.stamina + diffSpec.botStaminaRegen * staminaEraMult * dt
      );
    }
    updateBotAi(state, dt);
    if (bot.phase !== 'IDLE' || bot.isGuarding) {
      bot.vx *= Math.exp(-10 * dt);
      bot.vz *= Math.exp(-10 * dt);
    }
  }

  // Advance Combat Phases & Fire Swing Audio on ACTIVE entry
  const playerRecovery =
    player.attackKind === 'heavy'
      ? playerWeapon.recoveryDuration * playerWeapon.moveset.heavyRecoveryMult
      : playerWeapon.recoveryDuration;
  advanceFighterPhase(
    player,
    dt,
    playerWeapon.activeDuration,
    playerRecovery,
    () => {
      state.events.push({
        type: 'PLAYER_SWING',
        x: player.x + 0.8,
        y: 1.4,
        heavy: player.attackKind === 'heavy',
        direction: player.attackDirection,
        pattern: player.attackPattern,
      });
    }
  );
  const p2Weapon = getWeaponSpec(bot.weapon);
  const p2Recovery =
    isPvp || state.mode === 'reference'
      ? bot.attackKind === 'heavy'
        ? p2Weapon.recoveryDuration * p2Weapon.moveset.heavyRecoveryMult
        : p2Weapon.recoveryDuration
      : BOT_RECOVERY_DURATION *
        diffSpec.botRecoveryMult *
        (bot.attackKind === 'heavy' ? 1.25 : 1.0);
  advanceFighterPhase(
    bot,
    dt,
    isPvp || state.mode === 'reference' ? p2Weapon.activeDuration : BOT_ACTIVE_DURATION,
    p2Recovery,
    () => {
      state.events.push({
        type: 'BOT_SWING',
        x: bot.x - 0.8,
        y: 1.4,
        heavy: bot.attackKind === 'heavy',
        direction: bot.attackDirection,
        pattern: bot.attackPattern,
      });
    }
  );

  // Resolve Simultaneous Sword-to-Sword Clash (Adu Pedang) before single-sided hit resolution!
  const p1StrikeRange = playerWeapon.strikeRange + playerChar.rangeBonus;
  const p2StrikeRange =
    isPvp || state.mode === 'reference'
      ? p2Weapon.strikeRange + getCharacterSpec(bot.character).rangeBonus
      : Math.max(STRIKE_RANGE, p2Weapon.strikeRange);
  const fighterDist = Math.hypot(player.x - bot.x, (player.z ?? 0) - (bot.z ?? 0));
  if (
    player.phase === 'ACTIVE' &&
    bot.phase === 'ACTIVE' &&
    !player.hasRegisteredHit &&
    !bot.hasRegisteredHit &&
    getPhaseProgress(player) >= 0.14 &&
    getPhaseProgress(bot) >= 0.14 &&
    fighterDist <= Math.max(p1StrikeRange, p2StrikeRange) + 0.12 &&
    Math.abs((player.z ?? 0) - (bot.z ?? 0)) <= 1.15
  ) {
    player.hasRegisteredHit = true;
    bot.hasRegisteredHit = true;
    player.phase = 'RECOVERY';
    player.phaseTimer = 0;
    player.phaseDuration = 0.22;
    bot.phase = 'RECOVERY';
    bot.phaseTimer = 0;
    bot.phaseDuration = 0.22;
    player.deflectTimer = 0.28;
    bot.deflectTimer = 0.28;
    player.stamina = Math.max(0, player.stamina - 6);
    bot.stamina = Math.max(0, bot.stamina - 6);
    player.vx = -6.2;
    bot.vx = 6.2;
    player.hitFlashTimer = 0.07;
    bot.hitFlashTimer = 0.07;
    state.hitstopTimer = 0.078;
    state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.64);
    state.events.push({
      type: 'SWORD_CLASH',
      label: 'ADU PEDANG!',
      x: (player.x + bot.x) * 0.5,
      y:
        player.attackDirection === 'high' || bot.attackDirection === 'high'
          ? 1.72
          : player.attackDirection === 'low' || bot.attackDirection === 'low'
          ? 1.04
          : 1.44,
      heavy: true,
      direction: player.attackDirection,
      pattern: player.attackPattern,
    });
  }

  // Resolve Hitboxes strictly inside ACTIVE phase peak!
  resolveStrikeImpact(
    state,
    player,
    bot,
    Math.round(playerWeapon.damage * playerChar.damageMult),
    p1StrikeRange
  );

  if (isPvp || state.mode === 'reference') {
    const p2Char = getCharacterSpec(bot.character);
    resolveStrikeImpact(
      state,
      bot,
      player,
      Math.round(p2Weapon.damage * p2Char.damageMult),
      p2StrikeRange
    );
  } else {
    resolveStrikeImpact(state, bot, player, diffSpec.botDamage, p2StrikeRange);
  }

  // Integrate 2D Planar Positions & Enforce Arena Bounds + Minimum Duelist Spacing
  const prevPx = player.x;
  const prevPz = player.z ?? 0;
  const prevBx = bot.x;
  const prevBz = bot.z ?? 0;
  player.x += player.vx * dt;
  player.z = Math.max(-ARENA_HALF_DEPTH, Math.min(ARENA_HALF_DEPTH, prevPz + (player.vz ?? 0) * dt));
  bot.x += bot.vx * dt;
  bot.z = Math.max(-ARENA_HALF_DEPTH, Math.min(ARENA_HALF_DEPTH, prevBz + (bot.vz ?? 0) * dt));

  player.x = Math.max(-ARENA_HALF_WIDTH, Math.min(ARENA_HALF_WIDTH, player.x));
  bot.x = Math.max(-ARENA_HALF_WIDTH, Math.min(ARENA_HALF_WIDTH, bot.x));

  const separationX = bot.x - player.x;
  const separationZ = Math.abs(bot.z - player.z);
  if (separationX < MIN_FIGHTER_SEPARATION && separationZ < 0.88) {
    const overlap = (MIN_FIGHTER_SEPARATION - separationX) * 0.5;
    player.x = Math.max(-ARENA_HALF_WIDTH, player.x - overlap);
    bot.x = Math.min(ARENA_HALF_WIDTH, bot.x + overlap);
    if (bot.x - player.x < MIN_FIGHTER_SEPARATION) {
      if (player.x <= -ARENA_HALF_WIDTH) bot.x = player.x + MIN_FIGHTER_SEPARATION;
      else player.x = bot.x - MIN_FIGHTER_SEPARATION;
    }
  }

  // Distance-synced planar walk & lateral strafe accumulation (zero skating)
  const stepP = Math.hypot(player.x - prevPx, player.z - prevPz);
  const stepB = Math.hypot(bot.x - prevBx, bot.z - prevBz);
  player.walkDistance += stepP;
  player.strafeDistance += player.z - prevPz;
  bot.walkDistance += stepB;
  bot.strafeDistance += bot.z - prevBz;

  // In Movement Reference mode, keep training sparring partners alive seamlessly
  if (state.mode === 'reference') {
    if (bot.hp < Math.round(bot.maxHp * 0.35)) {
      bot.hp = bot.maxHp;
      bot.ghostHp = bot.maxHp;
    }
    if (player.hp < Math.round(player.maxHp * 0.35)) {
      player.hp = player.maxHp;
      player.ghostHp = player.maxHp;
    }
    return;
  }

  // Check Victory / Defeat
  if (bot.hp <= 0) {
    bot.hp = 0;
    bot.phase = 'KO';
    bot.phaseTimer = 0;
    bot.phaseDuration = 0.6;
    state.winner = 'player';
    state.koFinishDelay = 0.55;
    state.cameraTrauma = 0.85;
  } else if (player.hp <= 0) {
    player.hp = 0;
    player.phase = 'KO';
    player.phaseTimer = 0;
    player.phaseDuration = 0.6;
    state.winner = 'bot';
    state.koFinishDelay = 0.55;
    state.cameraTrauma = 0.85;
  }
}
