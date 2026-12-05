import { getCharacterSpec, type CharacterId } from './characters.ts';
import { isMajapahitLocation, type LocationId } from './locations.ts';
import { getWeaponSpec, type WeaponId } from './weapons.ts';

export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';
export type DuelMode = 'solo' | 'multiplayer';

export type CombatPhase =
  | 'IDLE'
  | 'WINDUP'
  | 'ACTIVE'
  | 'RECOVERY'
  | 'STUNNED'
  | 'KO';

export type BotPolicy = 'RUSHER' | 'COUNTER' | 'FEINT';

export type CombatEventType =
  | 'COUNTDOWN_TICK'
  | 'COUNTDOWN_GO'
  | 'PLAYER_SWING'
  | 'BOT_SWING'
  | 'BOT_TELEGRAPH'
  | 'HIT_BOT'
  | 'HIT_PLAYER'
  | 'CLASH_BLOCK'
  | 'PERFECT_PARRY'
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
}

export interface FighterState {
  id: 'player' | 'bot';
  isHuman: boolean;
  character: CharacterId;
  weapon: WeaponId;
  x: number;
  vx: number;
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
  comboStep: number;
  hitFlashTimer: number;
  invulnTimer: number;
  walkDistance: number;
  attackBufferTimer: number;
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
  moveDir: number; // -1 (left) .. 0 .. +1 (right)
  attackJustPressed: boolean;
  guardHeld: boolean;
  dashJustPressed: boolean;
}

export interface StepInputs extends PlayerActionInputs {
  p2Inputs?: PlayerActionInputs;
  realDt?: number;
  cameraReady?: boolean;
  cameraErrored?: boolean;
}

export const ARENA_HALF_WIDTH = 6.2;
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

function createFighter(
  id: 'player' | 'bot',
  x: number,
  weapon: WeaponId = 'gladius',
  character: CharacterId = 'murmillo',
  botMaxHp = 100,
  isHuman = id === 'player'
): FighterState {
  const maxHp = isHuman ? getCharacterSpec(character).maxHp : botMaxHp;
  return {
    id,
    isHuman,
    character,
    weapon,
    x,
    vx: 0,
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
    comboStep: 0,
    hitFlashTimer: 0,
    invulnTimer: 0,
    walkDistance: 0,
    attackBufferTimer: 0,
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
  const resolvedBotWeapon: WeaponId =
    mode === 'multiplayer'
      ? botWeapon
      : majapahit && (botWeapon === 'gladius' || botWeapon === 'sica' || botWeapon === 'trident' || botWeapon === 'hasta')
      ? location === 'majapahit_desa'
        ? 'golok'
        : 'pedang'
      : botWeapon;
  const resolvedBotChar: CharacterId =
    mode === 'multiplayer' && p2Character
      ? p2Character
      : majapahit
      ? 'jawa_prajurit'
      : 'murmillo';
  const diffSpec = getDifficultySpec(difficulty);

  return {
    screen,
    mode,
    location,
    difficulty,
    waitingForCamera: waitForCamera,
    cameraWaitElapsed: 0,
    countdownTimer: waitForCamera ? 0 : Math.max(0, countdownSeconds),
    lastCountdownTick: waitForCamera ? 0 : Math.ceil(Math.max(0, countdownSeconds)),
    player: createFighter('player', -2.3, playerWeapon, playerCharacter, diffSpec.botMaxHp, true),
    bot: createFighter(
      'bot',
      2.3,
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
  return true;
}

export function setPlayerLocation(
  state: DuelState,
  nextLocation: LocationId
): { changedEra: boolean; character: CharacterId; weapon: WeaponId } {
  const prevMajapahit = isMajapahitLocation(state.location);
  const nextMajapahit = isMajapahitLocation(nextLocation);
  const changedEra = prevMajapahit !== nextMajapahit;
  state.location = nextLocation;

  if (changedEra) {
    const defaultChar: CharacterId = nextMajapahit ? 'jawa_pengembara' : 'murmillo';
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
    state.bot.character = nextMajapahit ? 'jawa_prajurit' : 'murmillo';
    state.bot.weapon = nextMajapahit
      ? nextLocation === 'majapahit_desa'
        ? 'golok'
        : 'pedang'
      : 'gladius';
  } else if (nextMajapahit) {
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
  staminaCost = 14
): boolean {
  if (fighter.phase !== 'IDLE' && fighter.phase !== 'RECOVERY') return false;
  if (fighter.stamina < staminaCost) return false;

  fighter.stamina = Math.max(0, fighter.stamina - staminaCost);
  fighter.phase = 'WINDUP';
  fighter.phaseTimer = 0;
  fighter.phaseDuration = isCounterBonus ? windupDuration * 0.78 : windupDuration;
  fighter.hasRegisteredHit = false;
  fighter.isGuarding = false;
  fighter.comboStep = (fighter.comboStep + 1) % 3;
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

  const dist = Math.abs(attacker.x - defender.x);
  const contactX = (attacker.x + defender.x) * 0.5;

  if (dist > strikeRange || defender.invulnTimer > 0) {
    state.events.push({
      type: 'WHIFF',
      x: attacker.x + (attacker.id === 'player' ? 1.1 : -1.1),
      y: 1.45,
    });
    return;
  }

  // Defender is guarding: check Perfect Parry vs Standard Block
  const diffSpec = getDifficultySpec(state.difficulty);
  const isPvp = state.mode === 'multiplayer';
  const defenderChar = defender.isHuman ? getCharacterSpec(defender.character) : null;
  const parryWindow = defender.isHuman
    ? (PERFECT_PARRY_WINDOW + (defenderChar?.parryWindowBonus ?? 0)) *
      (isPvp ? 1.0 : diffSpec.playerParryWindowMult)
    : PERFECT_PARRY_WINDOW * 0.72;

  if (defender.isGuarding && defender.phase !== 'STUNNED' && defender.phase !== 'KO') {
    if (defender.guardTimer <= parryWindow) {
      // Perfect Parry!
      attacker.phase = 'STUNNED';
      attacker.phaseTimer = 0;
      attacker.phaseDuration = 0.75;
      attacker.vx = attacker.id === 'player' ? -5.5 : 5.5;

      defender.stamina = Math.min(defender.maxStamina, defender.stamina + 28);
      defender.hitFlashTimer = 0.08;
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
      } else {
        // Bot punishes immediately after parrying the player
        state.botAi.decisionTimer = 0.08;
      }

      state.events.push({
        type: 'PERFECT_PARRY',
        label: 'PERFECT PARRY!',
        x: contactX,
        y: 1.5,
        heavy: true,
      });
      return;
    }

    // Standard Block (more physically taxing in gritty Majapahit combat)
    const chipDamage = Math.max(1, Math.round(3 * (defenderChar?.blockDamageScale ?? 1)));
    const blockStaminaCost = isMajapahitLocation(state.location) ? 20 : 16;
    defender.hp = Math.max(0, defender.hp - chipDamage);
    defender.stamina = Math.max(0, defender.stamina - blockStaminaCost);
    defender.hitFlashTimer = 0.04;
    defender.vx = defender.id === 'player' ? -3.0 : 3.0;
    attacker.vx = attacker.id === 'player' ? -1.8 : 1.8;

    state.hitstopTimer = 0.036;
    state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.3);

    if (attacker.id === 'player') {
      state.stats.damageDealt += chipDamage;
    } else {
      state.stats.damageTaken += chipDamage;
    }

    state.events.push({
      type: 'CLASH_BLOCK',
      label: 'BLOCKED',
      damage: chipDamage,
      x: contactX,
      y: 1.45,
      heavy: false,
    });
    return;
  }

  // Clean Hit!
  const stunnedBonus = defender.phase === 'STUNNED' ? 1.5 : 1.0;
  const comboBonus = attacker.comboStep === 2 ? 1.2 : 1.0;
  const finalDamage = Math.round(baseDamage * stunnedBonus * comboBonus);

  defender.hp = Math.max(0, defender.hp - finalDamage);
  defender.hitFlashTimer = 0.09;
  defender.vx = defender.id === 'player' ? -5.8 : 5.8;

  if (defender.phase === 'WINDUP') {
    // Counter-hit interrupts enemy windup
    defender.phase = 'STUNNED';
    defender.phaseTimer = 0;
    defender.phaseDuration = 0.28;
  }

  state.hitstopTimer = stunnedBonus > 1 ? 0.07 : 0.048;
  state.cameraTrauma = Math.min(1, state.cameraTrauma + (stunnedBonus > 1 ? 0.65 : 0.42));

  if (attacker.id === 'player') {
    state.stats.damageDealt += finalDamage;
    state.stats.hitsLanded += 1;
    state.stats.currentCombo += 1;
    state.stats.maxCombo = Math.max(state.stats.maxCombo, state.stats.currentCombo);
    state.stats.comboResetTimer = 3.0;
    state.stats.p2CurrentCombo = 0;
    state.events.push({
      type: 'HIT_BOT',
      label: stunnedBonus > 1 ? `COUNTER -${finalDamage}` : `-${finalDamage} HP`,
      damage: finalDamage,
      x: contactX,
      y: 1.5,
      heavy: stunnedBonus > 1 || attacker.comboStep === 2,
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
      label: stunnedBonus > 1 && isPvp ? `COUNTER -${finalDamage}` : `-${finalDamage} HP`,
      damage: finalDamage,
      x: contactX,
      y: 1.5,
      heavy: true,
    });
  }
}

function updateBotAi(state: DuelState, dt: number) {
  const { bot, player, botAi } = state;
  if (bot.phase === 'KO' || bot.phase === 'STUNNED') return;

  const diff = getDifficultySpec(state.difficulty);
  const botWeapon = getWeaponSpec(bot.weapon);
  const botStrikeRange = Math.max(STRIKE_RANGE, botWeapon.strikeRange);
  const playerReach =
    getWeaponSpec(player.weapon).strikeRange + getCharacterSpec(player.character).rangeBonus;
  const dist = Math.abs(bot.x - player.x);

  if (bot.isGuarding) {
    bot.guardTimer += dt;
  }

  // Aggressive combo follow-up right inside late RECOVERY on harder difficulties
  if (
    bot.phase === 'RECOVERY' &&
    getPhaseProgress(bot) >= 0.56 &&
    dist <= botStrikeRange + 0.25 &&
    bot.stamina >= 24 &&
    botAi.decisionTimer <= 0.14 &&
    Math.random() < diff.botFollowUpChance
  ) {
    const windup = BOT_WINDUP_DURATION * diff.botWindupMult * 0.88;
    if (startAttack(bot, windup, player.phase === 'STUNNED', 12)) {
      bot.vx = -3.8;
      state.events.push({
        type: 'BOT_TELEGRAPH',
        x: bot.x,
        y: 1.65,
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
      // Tactical defense: timed parry, block, or evasive back-dash
      const defenseRoll = Math.random();
      if (bot.stamina >= 18 && defenseRoll < diff.botGuardChance) {
        botAi.policy = 'COUNTER';
        bot.isGuarding = true;
        // Harder difficulties can time a fresh shield parry instead of late block
        bot.guardTimer =
          Math.random() < diff.botParryChance ? 0 : PERFECT_PARRY_WINDOW * 0.72 + 0.03;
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
      const punishBias = playerVulnerable ? 0.84 : 0.62;
      if (roll < punishBias) {
        botAi.policy = 'RUSHER';
        const windup = BOT_WINDUP_DURATION * diff.botWindupMult;
        if (startAttack(bot, windup, player.phase === 'STUNNED', 13)) {
          if (dist > 1.7) bot.vx = -3.4;
          state.events.push({
            type: 'BOT_TELEGRAPH',
            x: bot.x,
            y: 1.65,
          });
        }
        botAi.decisionTimer = 0.72 * diff.botDecisionMult;
      } else if (roll < punishBias + 0.22) {
        botAi.policy = 'COUNTER';
        bot.isGuarding = true;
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
      if (startAttack(bot, windup, false, 14)) {
        bot.vx = -5.4;
        state.events.push({
          type: 'BOT_TELEGRAPH',
          x: bot.x,
          y: 1.65,
        });
      }
      botAi.decisionTimer = 0.74 * diff.botDecisionMult;
    }
  }

  // Policy locomotion when idle
  if (bot.phase === 'IDLE' && !bot.isGuarding) {
    if (botAi.policy === 'RUSHER' && dist > 1.75) {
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

  if (fighter.phase === 'IDLE' && !fighter.isGuarding) {
    fighter.stamina = Math.min(
      fighter.maxStamina,
      fighter.stamina + 26 * charSpec.staminaRegenMult * staminaEraMult * dt
    );
  }

  if (inputs.attackJustPressed) {
    fighter.attackBufferTimer = ATTACK_BUFFER_WINDOW;
  }

  if (fighter.phase === 'IDLE' || fighter.phase === 'RECOVERY') {
    if (inputs.guardHeld && fighter.stamina > 6) {
      if (!fighter.isGuarding) {
        fighter.isGuarding = true;
        fighter.guardTimer = 0;
      } else {
        fighter.guardTimer += dt;
      }
    } else {
      fighter.isGuarding = false;
      fighter.guardTimer = 0;
    }
  } else {
    fighter.isGuarding = false;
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
    if (
      startAttack(
        fighter,
        weaponSpec.windupDuration,
        counterBonus,
        weaponSpec.staminaCost
      )
    ) {
      fighter.attackBufferTimer = 0;
      if (Math.abs(opponent.x - fighter.x) > 1.75) {
        fighter.vx += facingSign * 3.2;
      }
    }
  }

  const maxMoveSpeed =
    (fighter.isGuarding ? 2.6 : fighter.phase === 'IDLE' ? 5.6 : 2.1) *
    charSpec.moveSpeedMult;
  if (Math.abs(inputs.moveDir) > 0.05 && fighter.phase !== 'STUNNED') {
    const clampedDir = Math.max(-1, Math.min(1, inputs.moveDir));
    const targetVx = clampedDir * maxMoveSpeed;
    fighter.vx += (targetVx - fighter.vx) * (1 - Math.exp(-16 * dt));
  } else {
    fighter.vx *= Math.exp(-13 * dt);
  }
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

  // Cooldowns & Input Buffer Timers
  player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  bot.invulnTimer = Math.max(0, bot.invulnTimer - dt);
  player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  bot.dashCooldown = Math.max(0, bot.dashCooldown - dt);
  player.attackBufferTimer = Math.max(0, player.attackBufferTimer - dt);
  bot.attackBufferTimer = Math.max(0, bot.attackBufferTimer - dt);

  const staminaEraMult = isMajapahitLocation(state.location) ? 0.88 : 1.0;

  // Player 1 (Left Side, facing +1)
  applyHumanFighterInputs(state, player, bot, inputs, dt, 1, staminaEraMult);

  const playerWeapon = getWeaponSpec(player.weapon);

  // Slot 2: Either Human Player 2 (PvP) or Tactical Bot AI (Solo)
  if (isPvp) {
    const p2In: PlayerActionInputs = inputs.p2Inputs ?? {
      moveDir: 0,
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
    }
  }

  // Advance Combat Phases & Fire Swing Audio on ACTIVE entry
  advanceFighterPhase(
    player,
    dt,
    playerWeapon.activeDuration,
    playerWeapon.recoveryDuration,
    () => {
      state.events.push({ type: 'PLAYER_SWING', x: player.x + 0.8, y: 1.4 });
    }
  );
  const p2Weapon = getWeaponSpec(bot.weapon);
  advanceFighterPhase(
    bot,
    dt,
    isPvp ? p2Weapon.activeDuration : BOT_ACTIVE_DURATION,
    isPvp ? p2Weapon.recoveryDuration : BOT_RECOVERY_DURATION * diffSpec.botRecoveryMult,
    () => {
      state.events.push({ type: 'BOT_SWING', x: bot.x - 0.8, y: 1.4 });
    }
  );

  // Resolve Hitboxes strictly inside ACTIVE phase peak!
  resolveStrikeImpact(
    state,
    player,
    bot,
    Math.round(playerWeapon.damage * playerChar.damageMult),
    playerWeapon.strikeRange + playerChar.rangeBonus
  );

  if (isPvp) {
    const p2Char = getCharacterSpec(bot.character);
    resolveStrikeImpact(
      state,
      bot,
      player,
      Math.round(p2Weapon.damage * p2Char.damageMult),
      p2Weapon.strikeRange + p2Char.rangeBonus
    );
  } else {
    const botStrikeRange = Math.max(STRIKE_RANGE, p2Weapon.strikeRange);
    resolveStrikeImpact(state, bot, player, diffSpec.botDamage, botStrikeRange);
  }

  // Integrate Positions & Enforce Arena Bounds + Minimum Duelist Spacing
  const prevPx = player.x;
  const prevBx = bot.x;
  player.x += player.vx * dt;
  bot.x += bot.vx * dt;

  player.x = Math.max(-ARENA_HALF_WIDTH, Math.min(ARENA_HALF_WIDTH, player.x));
  bot.x = Math.max(-ARENA_HALF_WIDTH, Math.min(ARENA_HALF_WIDTH, bot.x));

  const separation = bot.x - player.x;
  if (separation < MIN_FIGHTER_SEPARATION) {
    const overlap = (MIN_FIGHTER_SEPARATION - separation) * 0.5;
    player.x = Math.max(-ARENA_HALF_WIDTH, player.x - overlap);
    bot.x = Math.min(ARENA_HALF_WIDTH, bot.x + overlap);
    if (bot.x - player.x < MIN_FIGHTER_SEPARATION) {
      if (player.x <= -ARENA_HALF_WIDTH) bot.x = player.x + MIN_FIGHTER_SEPARATION;
      else player.x = bot.x - MIN_FIGHTER_SEPARATION;
    }
  }

  // Distance-synced walk accumulation (zero skating)
  player.walkDistance += Math.abs(player.x - prevPx);
  bot.walkDistance += Math.abs(bot.x - prevBx);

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
