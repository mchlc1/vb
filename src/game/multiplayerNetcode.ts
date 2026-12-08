import { getCharacterSpec } from './characters.ts';
import {
  ARENA_HALF_DEPTH,
  ARENA_HALF_WIDTH,
  EVADE_STAMINA_COST,
  MIN_FIGHTER_SEPARATION,
  clampDeltaTime,
  resolveAttackPattern,
  type CombatPhase,
  type DuelState,
  type FighterState,
} from './combatEngine.ts';
import { isMajapahitLocation } from './locations.ts';
import {
  type PlayerSlotNumber,
  type SerializedDuelSnapshot,
} from './multiplayerProtocol.ts';
import {
  getWeaponSpec,
  type AttackDirection,
  type AttackKind,
  type AttackPattern,
} from './weapons.ts';

export interface PredictedFrameRecord {
  seq: number;
  dt: number;
  moveDir: number;
  strafeDir?: number;
  guardHeld: boolean;
  attackEdge: boolean;
  dashEdge: boolean;
  evadeEdge?: boolean;
  attackDir: AttackDirection;
  attackPattern?: AttackPattern;
  heavyEdge: boolean;
  feintEdge: boolean;
}

export interface RemoteBufferedSample {
  seq: number;
  serverTime: number;
  recvTimeMs: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  phase: CombatPhase;
  phaseTimer: number;
  phaseDuration: number;
  isGuarding: boolean;
  guardTimer: number;
  walkDistance: number;
  attackPattern: AttackPattern;
  evadeTimer: number;
  evadeDir: -1 | 0 | 1;
  deflectTimer: number;
  feintVisualTimer: number;
  stopRecoveryTimer: number;
}

export interface NetcodeMetrics {
  lastServerSeq: number;
  lastAckSeq: number;
  pendingInputCount: number;
  jitterMs: number;
  interpDelayMs: number;
  droppedStaleSnapshots: number;
  lastReconciliationError: number;
}

const MAX_PENDING_FRAMES = 90;
const MAX_REMOTE_SAMPLES = 10;
const MAX_EXTRAPOLATION_SEC = 0.14;

export function applyAuthoritativeFighterFields(
  target: FighterState,
  incoming: FighterState
): void {
  target.x = incoming.x;
  target.z = incoming.z ?? 0;
  target.vx = incoming.vx;
  target.vz = incoming.vz ?? 0;
  target.hp = incoming.hp;
  target.maxHp = incoming.maxHp;
  target.ghostHp = incoming.ghostHp;
  target.stamina = incoming.stamina;
  target.maxStamina = incoming.maxStamina;
  target.character = incoming.character;
  target.weapon = incoming.weapon;
  target.isHuman = incoming.isHuman;
  target.phase = incoming.phase;
  target.phaseTimer = incoming.phaseTimer;
  target.phaseDuration = incoming.phaseDuration;
  target.hasRegisteredHit = incoming.hasRegisteredHit;
  target.isGuarding = incoming.isGuarding;
  target.guardTimer = incoming.guardTimer;
  target.guardDirection = incoming.guardDirection ?? 'mid';
  target.parryCooldown = incoming.parryCooldown ?? 0;
  target.attackDirection = incoming.attackDirection ?? 'mid';
  target.attackKind = incoming.attackKind ?? 'light';
  target.attackPattern = incoming.attackPattern ?? target.attackPattern ?? 'horizontal';
  target.feintCooldown = incoming.feintCooldown ?? 0;
  target.feintVisualTimer = incoming.feintVisualTimer ?? 0;
  target.deflectTimer = incoming.deflectTimer ?? 0;
  target.evadeTimer = incoming.evadeTimer ?? 0;
  target.evadeDir = incoming.evadeDir ?? 0;
  target.evadeCooldown = incoming.evadeCooldown ?? 0;
  target.stopRecoveryTimer = incoming.stopRecoveryTimer ?? 0;
  target.prevSpeedNorm = incoming.prevSpeedNorm ?? 0;
  target.comboStep = incoming.comboStep;
  target.hitFlashTimer = Math.max(target.hitFlashTimer, incoming.hitFlashTimer);
  target.invulnTimer = incoming.invulnTimer;
  target.walkDistance = incoming.walkDistance;
  target.strafeDistance = incoming.strafeDistance ?? 0;
  target.attackBufferTimer = incoming.attackBufferTimer;
  target.heavyBuffered = incoming.heavyBuffered ?? false;
  target.bufferedDirection = incoming.bufferedDirection ?? 'mid';
  target.bufferedPattern = incoming.bufferedPattern;
  target.dashCooldown = incoming.dashCooldown;
}

export function stepPredictedFighterMotion(
  fighter: FighterState,
  opponentX: number,
  facingSign: 1 | -1,
  dt: number,
  moveDir: number,
  guardHeld: boolean,
  dashEdge: boolean,
  attackEdge: boolean,
  isMajapahit: boolean,
  attackDir: AttackDirection = 'mid',
  heavyEdge = false,
  feintEdge = false,
  opponentZ = 0,
  strafeDir = 0,
  attackPattern?: AttackPattern,
  evadeEdge = false
): void {
  const safeDt = clampDeltaTime(dt);
  if (safeDt <= 0) return;

  const charSpec = getCharacterSpec(fighter.character);
  const weaponSpec = getWeaponSpec(fighter.weapon);
  const staminaEraMult = isMajapahit ? 0.88 : 1.0;
  const strafeInput = Number.isFinite(strafeDir) ? Math.max(-1, Math.min(1, strafeDir)) : 0;

  fighter.invulnTimer = Math.max(0, fighter.invulnTimer - safeDt);
  fighter.dashCooldown = Math.max(0, fighter.dashCooldown - safeDt);
  fighter.parryCooldown = Math.max(0, fighter.parryCooldown - safeDt);
  fighter.feintCooldown = Math.max(0, fighter.feintCooldown - safeDt);
  fighter.feintVisualTimer = Math.max(0, (fighter.feintVisualTimer ?? 0) - safeDt);
  fighter.deflectTimer = Math.max(0, (fighter.deflectTimer ?? 0) - safeDt);
  fighter.evadeCooldown = Math.max(0, (fighter.evadeCooldown ?? 0) - safeDt);
  fighter.evadeTimer = Math.max(0, (fighter.evadeTimer ?? 0) - safeDt);
  if (fighter.evadeTimer <= 0) fighter.evadeDir = 0;
  fighter.stopRecoveryTimer = Math.max(0, (fighter.stopRecoveryTimer ?? 0) - safeDt);

  if (fighter.phase === 'IDLE' && !fighter.isGuarding) {
    fighter.stamina = Math.min(
      fighter.maxStamina,
      fighter.stamina + 26 * charSpec.staminaRegenMult * staminaEraMult * safeDt
    );
  }

  if (
    feintEdge &&
    fighter.phase === 'WINDUP' &&
    fighter.feintCooldown <= 0 &&
    fighter.phaseDuration > 0 &&
    fighter.phaseTimer / fighter.phaseDuration >= 0.08 &&
    fighter.stamina >= 9
  ) {
    fighter.stamina = Math.max(0, fighter.stamina - 9);
    fighter.phase = 'IDLE';
    fighter.phaseTimer = 0;
    fighter.phaseDuration = 0;
    fighter.feintCooldown = 0.28;
    fighter.feintVisualTimer = 0.28;
    fighter.vx *= 0.35;
    fighter.vz = (fighter.vz ?? 0) * 0.35;
    return;
  }

  if (fighter.phase === 'IDLE' || fighter.phase === 'RECOVERY') {
    if (guardHeld && fighter.stamina > 6) {
      fighter.guardDirection = attackDir;
      if (!fighter.isGuarding) {
        fighter.isGuarding = true;
        fighter.guardTimer = fighter.parryCooldown > 0 ? 0.19 : 0;
      } else {
        fighter.guardTimer += safeDt;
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

  if (
    evadeEdge &&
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
    fighter.vz = (fighter.vz ?? 0) + slipDir * facingSign * 4.8;
  }

  if (
    dashEdge &&
    fighter.dashCooldown <= 0 &&
    fighter.stamina >= 22 &&
    fighter.phase !== 'STUNNED' &&
    fighter.phase !== 'KO'
  ) {
    const dashDir = Math.abs(moveDir) > 0.05 ? Math.sign(moveDir) : facingSign;
    fighter.stamina -= 22;
    fighter.dashCooldown = 0.45 * charSpec.dashCooldownMult;
    fighter.invulnTimer = 0.16;
    fighter.vx = dashDir * 12.5 * Math.min(1.15, charSpec.moveSpeedMult);
    if (Math.abs(strafeInput) > 0.1) {
      fighter.vz = strafeInput * facingSign * 6.5;
    }
    fighter.phase = 'IDLE';
    fighter.phaseTimer = 0;
    fighter.phaseDuration = 0;
    fighter.isGuarding = false;
  }

  const wantsAttack = attackEdge || heavyEdge;
  const kind: AttackKind = heavyEdge ? 'heavy' : 'light';
  const reqStamina = heavyEdge ? weaponSpec.moveset.heavyStaminaCost : weaponSpec.staminaCost;
  const reqWindup = heavyEdge
    ? weaponSpec.windupDuration * weaponSpec.moveset.heavyWindupMult
    : weaponSpec.windupDuration;

  if (
    wantsAttack &&
    (fighter.phase === 'IDLE' ||
      (fighter.phase === 'RECOVERY' &&
        fighter.phaseDuration > 0 &&
        fighter.phaseTimer / fighter.phaseDuration >= 0.65)) &&
    fighter.stamina >= reqStamina
  ) {
    fighter.stamina = Math.max(0, fighter.stamina - reqStamina);
    fighter.phase = 'WINDUP';
    fighter.phaseTimer = 0;
    fighter.phaseDuration = reqWindup;
    fighter.isGuarding = false;
    fighter.attackDirection = attackDir;
    fighter.attackKind = kind;
    fighter.attackPattern = resolveAttackPattern(attackPattern, attackDir, fighter.weapon, fighter.comboStep);
    if (Math.abs(opponentX - fighter.x) > 1.75) {
      fighter.vx += facingSign * (heavyEdge ? 4.1 : 3.2);
    }
  }

  const maxMoveSpeed =
    (fighter.isGuarding ? 2.6 : fighter.phase === 'IDLE' ? 5.6 : 2.1) *
    charSpec.moveSpeedMult;
  const maxStrafeSpeed = (fighter.isGuarding ? 2.2 : 4.2) * charSpec.moveSpeedMult;
  const hasFwdCmd = Math.abs(moveDir) > 0.05 && fighter.phase !== 'STUNNED' && fighter.phase !== 'KO';
  const hasStrafeCmd = Math.abs(strafeInput) > 0.05 && fighter.phase !== 'STUNNED' && fighter.phase !== 'KO';

  if (hasFwdCmd) {
    const clampedDir = Math.max(-1, Math.min(1, moveDir));
    const targetVx = clampedDir * maxMoveSpeed;
    fighter.vx += (targetVx - fighter.vx) * (1 - Math.exp(-16 * safeDt));
  } else {
    fighter.vx *= Math.exp(-13 * safeDt);
  }

  if (hasStrafeCmd) {
    const targetVz = strafeInput * facingSign * maxStrafeSpeed;
    fighter.vz = (fighter.vz ?? 0) + (targetVz - (fighter.vz ?? 0)) * (1 - Math.exp(-16 * safeDt));
  } else {
    fighter.vz = (fighter.vz ?? 0) * Math.exp(-13 * safeDt);
  }

  const speedNorm = Math.min(1, Math.hypot(fighter.vx, fighter.vz ?? 0) / 5.2);
  if (
    !hasFwdCmd &&
    !hasStrafeCmd &&
    (fighter.prevSpeedNorm ?? 0) >= 0.42 &&
    speedNorm < (fighter.prevSpeedNorm ?? 0) - 0.08
  ) {
    fighter.stopRecoveryTimer = Math.max(fighter.stopRecoveryTimer ?? 0, 0.26);
  }
  fighter.prevSpeedNorm = speedNorm;

  const recoveryDur =
    fighter.attackKind === 'heavy'
      ? weaponSpec.recoveryDuration * weaponSpec.moveset.heavyRecoveryMult
      : weaponSpec.recoveryDuration;

  if (fighter.phaseDuration > 0 && fighter.phase !== 'KO') {
    fighter.phaseTimer += safeDt;
    if (fighter.phaseTimer >= fighter.phaseDuration) {
      if (fighter.phase === 'WINDUP') {
        fighter.phase = 'ACTIVE';
        fighter.phaseTimer = 0;
        fighter.phaseDuration = weaponSpec.activeDuration;
      } else if (fighter.phase === 'ACTIVE') {
        fighter.phase = 'RECOVERY';
        fighter.phaseTimer = 0;
        fighter.phaseDuration = recoveryDur;
      } else if (fighter.phase === 'RECOVERY' || fighter.phase === 'STUNNED') {
        fighter.phase = 'IDLE';
        fighter.phaseTimer = 0;
        fighter.phaseDuration = 0;
      }
    }
  }

  const prevX = fighter.x;
  const prevZ = fighter.z ?? 0;
  fighter.x = Math.max(-ARENA_HALF_WIDTH, Math.min(ARENA_HALF_WIDTH, fighter.x + fighter.vx * safeDt));
  fighter.z = Math.max(-ARENA_HALF_DEPTH, Math.min(ARENA_HALF_DEPTH, prevZ + (fighter.vz ?? 0) * safeDt));
  const sepZ = Math.abs(opponentZ - fighter.z);
  if (sepZ < 0.88) {
    if (facingSign === 1) {
      fighter.x = Math.min(fighter.x, opponentX - MIN_FIGHTER_SEPARATION);
    } else {
      fighter.x = Math.max(fighter.x, opponentX + MIN_FIGHTER_SEPARATION);
    }
  }
  fighter.x = Math.max(-ARENA_HALF_WIDTH, Math.min(ARENA_HALF_WIDTH, fighter.x));
  fighter.walkDistance += Math.hypot(fighter.x - prevX, fighter.z - prevZ);
  fighter.strafeDistance = (fighter.strafeDistance ?? 0) + (fighter.z - prevZ);
}

export class ClientNetcodeController {
  private localSlot: PlayerSlotNumber = 1;
  private lastServerSeq = 0;
  private lastAckSeq = 0;
  private latestSeqSent = 0;
  private pendingFrames: PredictedFrameRecord[] = [];
  private remoteSamples: RemoteBufferedSample[] = [];
  private jitterMs = 6;
  private lastArrivalMs = 0;
  private lastServerTimeMs = 0;
  private droppedStaleSnapshots = 0;
  private localVisualCorrectionX = 0;
  private localVisualCorrectionZ = 0;
  private lastReconciliationError = 0;
  private pingMs = 20;

  reset(localSlot: PlayerSlotNumber = 1): void {
    this.localSlot = localSlot;
    this.lastServerSeq = 0;
    this.lastAckSeq = 0;
    this.latestSeqSent = 0;
    this.pendingFrames = [];
    this.remoteSamples = [];
    this.jitterMs = 6;
    this.lastArrivalMs = 0;
    this.lastServerTimeMs = 0;
    this.droppedStaleSnapshots = 0;
    this.localVisualCorrectionX = 0;
    this.localVisualCorrectionZ = 0;
    this.lastReconciliationError = 0;
  }

  setPingMs(pingMs: number): void {
    if (Number.isFinite(pingMs) && pingMs >= 0) {
      this.pingMs = pingMs;
    }
  }

  getMetrics(): NetcodeMetrics {
    return {
      lastServerSeq: this.lastServerSeq,
      lastAckSeq: this.lastAckSeq,
      pendingInputCount: this.pendingFrames.length,
      jitterMs: Math.round(this.jitterMs * 10) / 10,
      interpDelayMs: Math.round(this.computeInterpDelayMs()),
      droppedStaleSnapshots: this.droppedStaleSnapshots,
      lastReconciliationError: Math.round(this.lastReconciliationError * 1000) / 1000,
    };
  }

  computeInterpDelayMs(): number {
    // Near-zero latency (e.g. P2P Host self-loop) needs minimal buffering; networked sockets get jitter cushion
    if (this.pingMs <= 4 && this.jitterMs <= 5) {
      return 16;
    }
    return Math.max(32, Math.min(115, 38 + this.jitterMs * 1.6));
  }

  recordLocalFrame(
    seq: number,
    dt: number,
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
  ): void {
    if (seq > this.latestSeqSent) {
      this.latestSeqSent = seq;
    }
    const effectiveSeq = seq > 0 ? seq : this.latestSeqSent + 1;
    this.pendingFrames.push({
      seq: effectiveSeq,
      dt: clampDeltaTime(dt),
      moveDir,
      strafeDir,
      guardHeld,
      attackEdge,
      dashEdge,
      evadeEdge,
      attackDir,
      attackPattern,
      heavyEdge,
      feintEdge,
    });
    if (this.pendingFrames.length > MAX_PENDING_FRAMES) {
      this.pendingFrames.splice(0, this.pendingFrames.length - MAX_PENDING_FRAMES);
    }
  }

  ingestSnapshot(
    state: DuelState,
    snap: SerializedDuelSnapshot,
    isStart: boolean,
    localSlot: PlayerSlotNumber,
    nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
  ): boolean {
    this.localSlot = localSlot;

    if (!isStart && snap.seq <= this.lastServerSeq) {
      this.droppedStaleSnapshots += 1;
      return false;
    }

    if (isStart) {
      this.lastServerSeq = snap.seq;
      this.lastAckSeq = snap.ackSeq?.[localSlot] ?? 0;
      this.pendingFrames = this.pendingFrames.filter((f) => f.seq > this.lastAckSeq);
      this.remoteSamples = [];
      this.localVisualCorrectionX = 0;
      this.localVisualCorrectionZ = 0;
      this.lastArrivalMs = nowMs;
      this.lastServerTimeMs = snap.serverTime ?? nowMs;
    } else {
      if (this.lastArrivalMs > 0 && typeof snap.serverTime === 'number' && snap.serverTime > 0) {
        const arrivalDelta = nowMs - this.lastArrivalMs;
        const serverDelta = Math.max(1, snap.serverTime - this.lastServerTimeMs);
        const transitDiff = Math.abs(arrivalDelta - serverDelta);
        this.jitterMs += (transitDiff - this.jitterMs) * 0.2;
      }
      this.lastArrivalMs = nowMs;
      this.lastServerTimeMs = snap.serverTime ?? nowMs;
      this.lastServerSeq = snap.seq;
    }

    const localKey: 'player' | 'bot' = localSlot === 2 ? 'bot' : 'player';
    const remoteKey: 'player' | 'bot' = localSlot === 2 ? 'player' : 'bot';
    const preSnapshotLocalX = state[localKey].x;
    const preSnapshotLocalZ = state[localKey].z ?? 0;

    // 1. Always apply authoritative state unconditionally (HP, stats, winner, KO, stun, parry)
    state.mode = 'multiplayer';
    state.location = snap.location;
    state.countdownTimer = snap.countdownTimer;
    state.lastCountdownTick = Math.ceil(snap.countdownTimer);
    state.hitstopTimer = snap.hitstopTimer;
    state.cameraTrauma = Math.max(state.cameraTrauma, snap.cameraTrauma);
    state.winner = snap.winner;
    state.screen = snap.screen;
    state.stats = { ...snap.stats };

    const authLocal = localSlot === 2 ? snap.bot : snap.player;
    const authRemote = localSlot === 2 ? snap.player : snap.bot;

    // Preserve previous interpolated remote X/Z while buffering snapshot for smooth interpolation
    const prevRemoteX = state[remoteKey].x;
    const prevRemoteZ = state[remoteKey].z ?? 0;
    applyAuthoritativeFighterFields(state[remoteKey], authRemote);
    if (!isStart && this.remoteSamples.length > 0) {
      state[remoteKey].x = prevRemoteX;
      state[remoteKey].z = prevRemoteZ;
    }

    this.pushRemoteSample({
      seq: snap.seq,
      serverTime: snap.serverTime ?? nowMs,
      recvTimeMs: nowMs,
      x: authRemote.x,
      z: authRemote.z ?? 0,
      vx: authRemote.vx,
      vz: authRemote.vz ?? 0,
      phase: authRemote.phase,
      phaseTimer: authRemote.phaseTimer,
      phaseDuration: authRemote.phaseDuration,
      isGuarding: authRemote.isGuarding,
      guardTimer: authRemote.guardTimer,
      walkDistance: authRemote.walkDistance,
      attackPattern: authRemote.attackPattern ?? 'horizontal',
      evadeTimer: authRemote.evadeTimer ?? 0,
      evadeDir: authRemote.evadeDir ?? 0,
      deflectTimer: authRemote.deflectTimer ?? 0,
      feintVisualTimer: authRemote.feintVisualTimer ?? 0,
      stopRecoveryTimer: authRemote.stopRecoveryTimer ?? 0,
    });

    // 2. Reconcile local fighter with server state + replay unacknowledged inputs
    applyAuthoritativeFighterFields(state[localKey], authLocal);
    const ackSeq = snap.ackSeq?.[localSlot] ?? 0;
    this.lastAckSeq = Math.max(this.lastAckSeq, ackSeq);
    this.pendingFrames = this.pendingFrames.filter((f) => f.seq > this.lastAckSeq);

    if (
      !isStart &&
      snap.countdownTimer <= 0 &&
      snap.hitstopTimer <= 0 &&
      snap.winner === null &&
      state[localKey].phase !== 'STUNNED' &&
      state[localKey].phase !== 'KO'
    ) {
      const facingSign: 1 | -1 = localSlot === 2 ? -1 : 1;
      const isMaj = isMajapahitLocation(state.location);
      for (const frame of this.pendingFrames) {
        stepPredictedFighterMotion(
          state[localKey],
          authRemote.x,
          facingSign,
          frame.dt,
          frame.moveDir,
          frame.guardHeld,
          frame.dashEdge,
          frame.attackEdge,
          isMaj,
          frame.attackDir,
          frame.heavyEdge,
          frame.feintEdge,
          authRemote.z ?? 0,
          frame.strafeDir ?? 0,
          frame.attackPattern,
          frame.evadeEdge ?? false
        );
      }
      const errX = preSnapshotLocalX - state[localKey].x;
      const errZ = preSnapshotLocalZ - (state[localKey].z ?? 0);
      this.lastReconciliationError = Math.hypot(errX, errZ);
      if (Math.abs(errX) > 0.015 && Math.abs(errX) < 0.9) {
        this.localVisualCorrectionX = errX;
        state[localKey].x += this.localVisualCorrectionX;
      } else {
        this.localVisualCorrectionX = 0;
      }
      if (Math.abs(errZ) > 0.015 && Math.abs(errZ) < 0.9) {
        this.localVisualCorrectionZ = errZ;
        state[localKey].z = (state[localKey].z ?? 0) + this.localVisualCorrectionZ;
      } else {
        this.localVisualCorrectionZ = 0;
      }
    }

    return true;
  }

  stepRenderFrame(
    state: DuelState,
    rawDt: number,
    localSlot: PlayerSlotNumber,
    currentSeq: number,
    moveDir: number,
    guardHeld: boolean,
    attackEdge: boolean,
    dashEdge: boolean,
    nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now(),
    attackDir: AttackDirection = 'mid',
    heavyEdge = false,
    feintEdge = false,
    strafeDir = 0,
    attackPattern?: AttackPattern,
    evadeEdge = false
  ): void {
    const dt = clampDeltaTime(rawDt);
    if (dt <= 0) return;

    state.cameraTrauma = Math.max(0, state.cameraTrauma - dt * 1.9);
    state.player.hitFlashTimer = Math.max(0, state.player.hitFlashTimer - dt);
    state.bot.hitFlashTimer = Math.max(0, state.bot.hitFlashTimer - dt);
    state.player.ghostHp += (state.player.hp - state.player.ghostHp) * (1 - Math.exp(-5 * dt));
    state.bot.ghostHp += (state.bot.hp - state.bot.ghostHp) * (1 - Math.exp(-5 * dt));

    if (state.hitstopTimer > 0 || state.countdownTimer > 0 || state.winner !== null) {
      return;
    }

    const localKey: 'player' | 'bot' = localSlot === 2 ? 'bot' : 'player';
    const remoteKey: 'player' | 'bot' = localSlot === 2 ? 'player' : 'bot';
    const localFighter = state[localKey];
    const remoteFighter = state[remoteKey];
    const facingSign: 1 | -1 = localSlot === 2 ? -1 : 1;

    // 1. Interpolate (or briefly extrapolate on packet loss) remote fighter smoothly
    this.updateRemoteInterpolation(remoteFighter, nowMs, dt);

    // 2. Predict local fighter responsiveness + decay residual reconciliation offset
    if (this.localVisualCorrectionX !== 0) {
      const undo = this.localVisualCorrectionX;
      localFighter.x -= undo;
      this.localVisualCorrectionX = undo * Math.exp(-18 * dt);
      if (Math.abs(this.localVisualCorrectionX) < 0.004) {
        this.localVisualCorrectionX = 0;
      }
    }
    if (this.localVisualCorrectionZ !== 0) {
      const undoZ = this.localVisualCorrectionZ;
      localFighter.z = (localFighter.z ?? 0) - undoZ;
      this.localVisualCorrectionZ = undoZ * Math.exp(-18 * dt);
      if (Math.abs(this.localVisualCorrectionZ) < 0.004) {
        this.localVisualCorrectionZ = 0;
      }
    }

    this.recordLocalFrame(
      currentSeq,
      dt,
      moveDir,
      guardHeld,
      attackEdge,
      dashEdge,
      attackDir,
      heavyEdge,
      feintEdge,
      strafeDir,
      attackPattern,
      evadeEdge
    );
    stepPredictedFighterMotion(
      localFighter,
      remoteFighter.x,
      facingSign,
      dt,
      moveDir,
      guardHeld,
      dashEdge,
      attackEdge,
      isMajapahitLocation(state.location),
      attackDir,
      heavyEdge,
      feintEdge,
      remoteFighter.z ?? 0,
      strafeDir,
      attackPattern,
      evadeEdge
    );

    if (this.localVisualCorrectionX !== 0) {
      localFighter.x = Math.max(
        -ARENA_HALF_WIDTH,
        Math.min(ARENA_HALF_WIDTH, localFighter.x + this.localVisualCorrectionX)
      );
    }
    if (this.localVisualCorrectionZ !== 0) {
      localFighter.z = Math.max(
        -ARENA_HALF_DEPTH,
        Math.min(ARENA_HALF_DEPTH, (localFighter.z ?? 0) + this.localVisualCorrectionZ)
      );
    }

    // Enforce 2D separation guarantee between player & bot
    if (
      state.bot.x - state.player.x < MIN_FIGHTER_SEPARATION &&
      Math.abs((state.bot.z ?? 0) - (state.player.z ?? 0)) < 0.88
    ) {
      const mid = (state.player.x + state.bot.x) * 0.5;
      state.player.x = Math.max(-ARENA_HALF_WIDTH, mid - MIN_FIGHTER_SEPARATION * 0.5);
      state.bot.x = Math.min(ARENA_HALF_WIDTH, mid + MIN_FIGHTER_SEPARATION * 0.5);
    }
  }

  private pushRemoteSample(sample: RemoteBufferedSample): void {
    this.remoteSamples.push(sample);
    if (this.remoteSamples.length > MAX_REMOTE_SAMPLES) {
      this.remoteSamples.splice(0, this.remoteSamples.length - MAX_REMOTE_SAMPLES);
    }
  }

  private updateRemoteInterpolation(
    remote: FighterState,
    nowMs: number,
    dt: number
  ): void {
    if (this.remoteSamples.length === 0) return;

    const interpDelayMs = this.computeInterpDelayMs();
    const renderTimeMs = nowMs - interpDelayMs;
    const prevX = remote.x;
    const prevZ = remote.z ?? 0;

    // Drop samples older than two before renderTimeMs
    while (this.remoteSamples.length >= 3 && this.remoteSamples[1].recvTimeMs <= renderTimeMs) {
      this.remoteSamples.shift();
    }

    const first = this.remoteSamples[0];
    const last = this.remoteSamples[this.remoteSamples.length - 1];

    if (this.remoteSamples.length === 1 || renderTimeMs <= first.recvTimeMs) {
      remote.x = first.x;
      remote.z = first.z;
      remote.vx = first.vx;
      remote.vz = first.vz;
      remote.attackPattern = first.attackPattern;
      remote.evadeTimer = first.evadeTimer;
      remote.evadeDir = first.evadeDir;
      remote.deflectTimer = first.deflectTimer;
      remote.feintVisualTimer = first.feintVisualTimer;
      remote.stopRecoveryTimer = first.stopRecoveryTimer;
    } else if (renderTimeMs >= last.recvTimeMs) {
      // Packet loss / delayed packet: bounded velocity extrapolation
      const extrapSec = Math.min(MAX_EXTRAPOLATION_SEC, Math.max(0, (renderTimeMs - last.recvTimeMs) / 1000));
      const targetX = Math.max(
        -ARENA_HALF_WIDTH,
        Math.min(ARENA_HALF_WIDTH, last.x + last.vx * extrapSec)
      );
      const targetZ = Math.max(
        -ARENA_HALF_DEPTH,
        Math.min(ARENA_HALF_DEPTH, last.z + last.vz * extrapSec)
      );
      remote.x += (targetX - remote.x) * (1 - Math.exp(-24 * dt));
      remote.z = (remote.z ?? 0) + (targetZ - (remote.z ?? 0)) * (1 - Math.exp(-24 * dt));
      remote.vx = last.vx;
      remote.vz = last.vz;
      remote.attackPattern = last.attackPattern;
      remote.evadeTimer = Math.max(0, last.evadeTimer - extrapSec);
      remote.evadeDir = remote.evadeTimer > 0 ? last.evadeDir : 0;
      remote.deflectTimer = Math.max(0, last.deflectTimer - extrapSec);
      remote.feintVisualTimer = Math.max(0, last.feintVisualTimer - extrapSec);
      remote.stopRecoveryTimer = Math.max(0, last.stopRecoveryTimer - extrapSec);
      if (remote.phaseDuration > 0) {
        remote.phaseTimer = Math.min(remote.phaseDuration, remote.phaseTimer + dt);
      }
    } else {
      // Standard linear interpolation between bracketing snapshots A and B
      let sampleA = first;
      let sampleB = last;
      for (let i = 0; i < this.remoteSamples.length - 1; i++) {
        if (
          this.remoteSamples[i].recvTimeMs <= renderTimeMs &&
          this.remoteSamples[i + 1].recvTimeMs >= renderTimeMs
        ) {
          sampleA = this.remoteSamples[i];
          sampleB = this.remoteSamples[i + 1];
          break;
        }
      }
      const span = Math.max(1, sampleB.recvTimeMs - sampleA.recvTimeMs);
      const alpha = Math.max(0, Math.min(1, (renderTimeMs - sampleA.recvTimeMs) / span));
      remote.x = sampleA.x + (sampleB.x - sampleA.x) * alpha;
      remote.z = sampleA.z + (sampleB.z - sampleA.z) * alpha;
      remote.vx = sampleA.vx + (sampleB.vx - sampleA.vx) * alpha;
      remote.vz = sampleA.vz + (sampleB.vz - sampleA.vz) * alpha;
      remote.attackPattern = sampleB.attackPattern;
      remote.evadeTimer = sampleA.evadeTimer + (sampleB.evadeTimer - sampleA.evadeTimer) * alpha;
      remote.evadeDir = remote.evadeTimer > 0.02 ? sampleB.evadeDir || sampleA.evadeDir : 0;
      remote.deflectTimer = sampleA.deflectTimer + (sampleB.deflectTimer - sampleA.deflectTimer) * alpha;
      remote.feintVisualTimer =
        sampleA.feintVisualTimer + (sampleB.feintVisualTimer - sampleA.feintVisualTimer) * alpha;
      remote.stopRecoveryTimer =
        sampleA.stopRecoveryTimer + (sampleB.stopRecoveryTimer - sampleA.stopRecoveryTimer) * alpha;
      if (sampleB.phase === sampleA.phase && remote.phaseDuration > 0) {
        remote.phaseTimer = Math.min(
          remote.phaseDuration,
          sampleA.phaseTimer + (sampleB.phaseTimer - sampleA.phaseTimer) * alpha
        );
      }
    }

    const dz = (remote.z ?? 0) - prevZ;
    remote.walkDistance += Math.hypot(remote.x - prevX, dz);
    remote.strafeDistance = (remote.strafeDistance ?? 0) + dz;
  }
}
