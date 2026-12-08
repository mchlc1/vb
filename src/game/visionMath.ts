import type { AttackDirection, AttackPattern } from './weapons';

export interface Landmark2D {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

export interface ArmTrackingTarget {
  hasArm: boolean;
  shoulderPitch: number; // radians for rShoulder.rotation.x
  shoulderRoll: number;  // radians for rShoulder.rotation.z
  elbowBend: number;     // radians for rElbow.rotation.x
  wristTwist: number;    // radians for rWrist.rotation.z
  armSpeed: number;      // normalized speed for swing detection
}

export interface CvStrikeIntent {
  direction: AttackDirection;
  pattern: AttackPattern;
  speed: number;
}

export interface CvEvadeStrafeInput {
  leftShoulder: Landmark2D;
  rightShoulder: Landmark2D;
  prevCenterX?: number | null;
  dtSec?: number;
  sensitivity?: number;
}

export interface CvEvadeStrafeResult {
  strafeDir: number; // -1..1
  shouldEvade: boolean;
  tiltRatio: number;
}

export interface ArmGestureInput {
  swordShoulder?: Landmark2D;
  swordWrist?: Landmark2D;
  offShoulder?: Landmark2D;
  offWrist?: Landmark2D;
  handWrist?: Landmark2D;
  armSpeed: number;
  isOpenPalm: boolean;
  offHandOpenPalm?: boolean;
  isFist: boolean;
  justClosedFist: boolean;
  confidence?: number;
  minConfidence?: number;
  swingSpeedThreshold?: number;
}

export interface ArmGestureResult {
  isShieldRaised: boolean;
  shouldSwing: boolean;
}

export interface SkeletonDepthInput {
  leftShoulder: Landmark2D;
  rightShoulder: Landmark2D;
  baselineShoulderWidth: number;
  leftHip?: Landmark2D;
  rightHip?: Landmark2D;
}

export type GestureMachineState = 'IDLE' | 'GUARD' | 'STRIKE' | 'COOLDOWN';

export interface HandPoseClassification {
  isFist: boolean;
  isOpenPalm: boolean;
  curlRatio: number;
  confidence: number;
  valid: boolean;
}

export interface VisionCalibrationState {
  calibrated: boolean;
  progress: number; // 0..1
  neutralCenterX: number;
  baselineShoulderWidth: number;
  swingSensitivity: number; // 0.7 (ketat) .. 1.0 (normal) .. 1.35 (sensitif)
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Velocity-adaptive exponential smoothing filter (lightweight One-Euro inspired):
 * - Smooths strongly at low speeds to eliminate micro-jitter & false swings.
 * - Opens cutoff at high velocities so rapid strikes suffer near-zero latency.
 */
export class TemporalLandmarkFilter {
  private prev: Landmark2D | null = null;

  reset(): void {
    this.prev = null;
  }

  update(sample: Landmark2D | undefined, dtSec: number): Landmark2D | undefined {
    if (!sample) {
      this.prev = null;
      return undefined;
    }
    if (!this.prev) {
      this.prev = { ...sample };
      return { ...sample };
    }

    const safeDt = clamp(dtSec, 0.005, 0.15);
    const speed = Math.hypot(sample.x - this.prev.x, sample.y - this.prev.y) / safeDt;
    // Cutoff ramps smoothly from 4.5Hz (idle) up to 24Hz (fast arm strike)
    const cutoffHz = clamp(4.5 + speed * 8.0, 4.5, 24.0);
    const rc = 1 / (2 * Math.PI * cutoffHz);
    const alpha = clamp(safeDt / (rc + safeDt), 0.18, 0.92);

    const next: Landmark2D = {
      x: this.prev.x + (sample.x - this.prev.x) * alpha,
      y: this.prev.y + (sample.y - this.prev.y) * alpha,
      z:
        sample.z !== undefined && this.prev.z !== undefined
          ? this.prev.z + (sample.z - this.prev.z) * alpha
          : sample.z,
      visibility:
        sample.visibility !== undefined && this.prev.visibility !== undefined
          ? this.prev.visibility + (sample.visibility - this.prev.visibility) * 0.45
          : sample.visibility,
    };
    this.prev = next;
    return { ...next };
  }
}

/**
 * Computes average visibility confidence across critical upper-body landmarks.
 */
export function computePoseConfidence(landmarks: Array<Landmark2D | undefined>): number {
  let sum = 0;
  let count = 0;
  for (const lm of landmarks) {
    if (!lm) continue;
    sum += clamp(lm.visibility ?? 0.5, 0, 1);
    count += 1;
  }
  return count > 0 ? sum / count : 0;
}

/**
 * Classifies Hand landmarks into Fist vs Open Palm with confidence gating and hysteresis.
 * Uses finger-tip vs PIP joint radial ratios relative to wrist -> MCP9 palm scale.
 */
export function classifyHandPose(
  landmarks: Landmark2D[] | null | undefined,
  handConfidence = 1.0,
  prev: { isFist: boolean; isOpenPalm: boolean } = { isFist: false, isOpenPalm: false },
  minConfidence = 0.52
): HandPoseClassification {
  if (!landmarks || landmarks.length < 21 || handConfidence < minConfidence) {
    return {
      isFist: false,
      isOpenPalm: false,
      curlRatio: 0,
      confidence: clamp(handConfidence, 0, 1),
      valid: false,
    };
  }

  const wrist = landmarks[0];
  const mcp9 = landmarks[9];
  const palmScale = Math.max(0.05, Math.hypot(mcp9.x - wrist.x, mcp9.y - wrist.y));

  // Finger pairs: [PIP, TIP] for index, middle, ring, pinky
  const fingerPairs: Array<[number, number]> = [
    [6, 8],
    [10, 12],
    [14, 16],
    [18, 20],
  ];

  let closedCount = 0;
  let extendedCount = 0;
  let normalizedTipSum = 0;

  for (const [pipIdx, tipIdx] of fingerPairs) {
    const pipDist = Math.hypot(landmarks[pipIdx].x - wrist.x, landmarks[pipIdx].y - wrist.y) / palmScale;
    const tipDist = Math.hypot(landmarks[tipIdx].x - wrist.x, landmarks[tipIdx].y - wrist.y) / palmScale;
    normalizedTipSum += tipDist;

    // Closed finger: tip folds close to wrist or closer than/barely past PIP
    const enterFistThresh = prev.isFist ? 1.44 : 1.28;
    if (tipDist < enterFistThresh || tipDist <= pipDist * 1.04) {
      closedCount += 1;
    }

    // Extended finger: tip reaches well beyond PIP and palm
    const enterPalmThresh = prev.isOpenPalm ? 1.56 : 1.72;
    if (tipDist > enterPalmThresh && tipDist > pipDist * 1.16) {
      extendedCount += 1;
    }
  }

  const avgTipRatio = normalizedTipSum / 4;
  // Map average tip distance into a 0 (open) .. 1 (tight fist) curl score
  const curlRatio = clamp((2.05 - avgTipRatio) / 0.95, 0, 1);

  const isFist = closedCount >= 3 && curlRatio >= (prev.isFist ? 0.48 : 0.62);
  const isOpenPalm = !isFist && extendedCount >= 4 && curlRatio <= (prev.isOpenPalm ? 0.36 : 0.24);

  return {
    isFist,
    isOpenPalm,
    curlRatio,
    confidence: clamp(handConfidence, 0, 1),
    valid: true,
  };
}

/**
 * Maintains neutral posture calibration (neutral shoulder center X and baseline shoulder width)
 * with adaptive stationary drift compensation and explicit recalibration support.
 */
export class AdaptiveCalibrationTracker {
  private centerSamples: number[] = [];
  private widthSamples: number[] = [];
  private neutralCenterX = 0.5;
  private baselineShoulderWidth = 0;
  private swingSensitivity = 1.0;
  private readonly requiredSamples: number;

  constructor(requiredSamples = 14) {
    this.requiredSamples = Math.max(4, requiredSamples);
  }

  reset(keepSensitivity = true): void {
    this.centerSamples = [];
    this.widthSamples = [];
    this.neutralCenterX = 0.5;
    this.baselineShoulderWidth = 0;
    if (!keepSensitivity) {
      this.swingSensitivity = 1.0;
    }
  }

  setSwingSensitivity(sensitivity: number): void {
    if (Number.isFinite(sensitivity)) {
      this.swingSensitivity = clamp(sensitivity, 0.65, 1.45);
    }
  }

  update(
    leftShoulder: Landmark2D | undefined,
    rightShoulder: Landmark2D | undefined,
    poseConfidence: number
  ): VisionCalibrationState {
    if (leftShoulder && rightShoulder && poseConfidence >= 0.45) {
      const centerX = (leftShoulder.x + rightShoulder.x) * 0.5;
      const shoulderWidth = Math.hypot(
        leftShoulder.x - rightShoulder.x,
        leftShoulder.y - rightShoulder.y
      );

      if (shoulderWidth > 0.05 && centerX > 0.12 && centerX < 0.88) {
        if (this.widthSamples.length < this.requiredSamples) {
          this.centerSamples.push(centerX);
          this.widthSamples.push(shoulderWidth);
          this.neutralCenterX =
            this.centerSamples.reduce((a, b) => a + b, 0) / this.centerSamples.length;
          this.baselineShoulderWidth =
            this.widthSamples.reduce((a, b) => a + b, 0) / this.widthSamples.length;
        } else if (
          this.baselineShoulderWidth > 0 &&
          Math.abs(shoulderWidth / this.baselineShoulderWidth - 1) < 0.05 &&
          Math.abs(centerX - this.neutralCenterX) < 0.045
        ) {
          // Gentle adaptive tracking only when user stands calmly near calibrated neutral
          this.baselineShoulderWidth =
            this.baselineShoulderWidth * 0.992 + shoulderWidth * 0.008;
          this.neutralCenterX = this.neutralCenterX * 0.994 + centerX * 0.006;
        }
      }
    }

    return this.getState();
  }

  getState(): VisionCalibrationState {
    const progress = clamp(this.widthSamples.length / this.requiredSamples, 0, 1);
    return {
      calibrated: this.widthSamples.length >= this.requiredSamples,
      progress,
      neutralCenterX: this.neutralCenterX,
      baselineShoulderWidth: this.baselineShoulderWidth,
      swingSensitivity: this.swingSensitivity,
    };
  }
}

export interface GestureFsmInput {
  nowMs: number;
  confidence: number;
  isShieldCandidate: boolean;
  isStrikeCandidate: boolean;
}

export interface GestureFsmOutput {
  state: GestureMachineState;
  isShieldRaised: boolean;
  shouldTriggerStrike: boolean;
}

/**
 * Deterministic finite-state machine for gesture transitions with confidence gating,
 * guard hysteresis, and post-strike cooldown to eliminate false positives.
 */
export class GestureStateMachine {
  private machineState: GestureMachineState = 'IDLE';
  private lastStrikeAtMs = -10_000;
  private guardConsistentFrames = 0;
  private guardDropFrames = 0;
  private strikeConsistentFrames = 0;

  private readonly minConfidence: number;
  private readonly cooldownMs: number;

  constructor(minConfidence = 0.45, cooldownMs = 310) {
    this.minConfidence = minConfidence;
    this.cooldownMs = cooldownMs;
  }

  reset(): void {
    this.machineState = 'IDLE';
    this.lastStrikeAtMs = -10_000;
    this.guardConsistentFrames = 0;
    this.guardDropFrames = 0;
    this.strikeConsistentFrames = 0;
  }

  getState(): GestureMachineState {
    return this.machineState;
  }

  step(input: GestureFsmInput): GestureFsmOutput {
    if (input.confidence < this.minConfidence) {
      this.guardConsistentFrames = 0;
      this.strikeConsistentFrames = 0;
      this.guardDropFrames += 1;
      if (this.guardDropFrames >= 3) {
        this.machineState = 'IDLE';
      }
      return {
        state: this.machineState,
        isShieldRaised: this.machineState === 'GUARD',
        shouldTriggerStrike: false,
      };
    }

    const cooldownElapsed = input.nowMs - this.lastStrikeAtMs;
    if (this.machineState === 'COOLDOWN' || this.machineState === 'STRIKE') {
      if (cooldownElapsed < this.cooldownMs) {
        this.machineState = cooldownElapsed < 95 ? 'STRIKE' : 'COOLDOWN';
        return {
          state: this.machineState,
          isShieldRaised: false,
          shouldTriggerStrike: false,
        };
      }
      this.machineState = 'IDLE';
    }

    if (input.isStrikeCandidate) {
      this.strikeConsistentFrames += 1;
    } else {
      this.strikeConsistentFrames = 0;
    }

    // Immediate swing if cooldown elapsed and clear fast strike detected
    if (input.isStrikeCandidate && cooldownElapsed >= this.cooldownMs) {
      this.lastStrikeAtMs = input.nowMs;
      this.machineState = 'STRIKE';
      this.guardConsistentFrames = 0;
      this.guardDropFrames = 0;
      return {
        state: 'STRIKE',
        isShieldRaised: false,
        shouldTriggerStrike: true,
      };
    }

    // Guard hysteresis: require 2 steady frames to raise guard, 2 dropped frames to lower
    if (input.isShieldCandidate) {
      this.guardConsistentFrames += 1;
      this.guardDropFrames = 0;
      if (this.guardConsistentFrames >= 2 || this.machineState === 'GUARD') {
        this.machineState = 'GUARD';
      }
    } else {
      this.guardConsistentFrames = 0;
      this.guardDropFrames += 1;
      if (this.guardDropFrames >= 2) {
        this.machineState = 'IDLE';
      }
    }

    return {
      state: this.machineState,
      isShieldRaised: this.machineState === 'GUARD',
      shouldTriggerStrike: false,
    };
  }
}

/**
 * Computes lateral movement direction from raw (unmirrored) Pose shoulder center X.
 * Supports optional calibrated neutralCenterX (defaults to 0.5 for backward compatibility).
 * In mirrored self-view (mirroredOffset = neutralCenterX - rawShoulderCenterX):
 * - Body leans/moves LEFT  (rawX > neutralCenterX) => negative (-1, Mundur)
 * - Body leans/moves RIGHT (rawX < neutralCenterX) => positive (+1, Maju)
 */
export function computeBodyMoveDir(
  rawShoulderCenterX: number,
  deadzone = 0.05,
  neutralCenterX = 0.5
): number {
  const offset = neutralCenterX - rawShoulderCenterX;
  if (Math.abs(offset) <= deadzone) return 0;
  const active = offset - Math.sign(offset) * deadzone;
  return clamp(active * 6.5, -1, 1);
}

/**
 * Computes forward/backward movement from skeleton proximity & torso lean toward the camera:
 * - Skeleton steps/leans FORWARD toward camera (wider shoulders vs baseline or shoulders closer in Z than hips) => positive (+1, Maju)
 * - Skeleton steps/leans BACKWARD away from camera (narrower shoulders vs baseline or shoulders farther in Z than hips) => negative (-1, Mundur)
 */
export function computeSkeletonForwardDir(input: SkeletonDepthInput): number {
  const shoulderWidth = Math.hypot(
    input.leftShoulder.x - input.rightShoulder.x,
    input.leftShoulder.y - input.rightShoulder.y
  );

  let widthDir = 0;
  if (input.baselineShoulderWidth > 0.04) {
    const ratio = shoulderWidth / input.baselineShoulderWidth;
    if (ratio > 1.1) {
      widthDir = clamp((ratio - 1.1) * 4.2, 0, 1);
    } else if (ratio < 0.9) {
      widthDir = clamp((ratio - 0.9) * 5.0, -1, 0);
    }
  }

  let zLeanDir = 0;
  const hasVisibleHips =
    input.leftHip !== undefined &&
    input.rightHip !== undefined &&
    (input.leftHip.visibility ?? 0) > 0.35 &&
    (input.rightHip.visibility ?? 0) > 0.35;

  if (
    hasVisibleHips &&
    input.leftShoulder.z !== undefined &&
    input.rightShoulder.z !== undefined &&
    input.leftHip!.z !== undefined &&
    input.rightHip!.z !== undefined
  ) {
    const avgShoulderZ = (input.leftShoulder.z + input.rightShoulder.z) * 0.5;
    const avgHipZ = (input.leftHip!.z + input.rightHip!.z) * 0.5;
    const relShoulderZ = avgShoulderZ - avgHipZ; // negative = shoulders closer to camera than hips
    if (relShoulderZ < -0.15) {
      zLeanDir = clamp((-relShoulderZ - 0.15) * 4.5, 0, 1);
    } else if (relShoulderZ > 0.15) {
      zLeanDir = -clamp((relShoulderZ - 0.15) * 4.5, 0, 1);
    }
  }

  return clamp(widthDir + zLeanDir, -1, 1);
}

export function computeCombinedBodyMoveDir(lateralDir: number, forwardDepthDir: number): number {
  return clamp(lateralDir + forwardDepthDir, -1, 1);
}

/**
 * Detects deliberate 2D sidestep (torso roll / shoulder tilt) and crisp torso evade slip impulse:
 * - Shoulder tilt ratio > 0.11 produces sidestep strafeDir (-1..1).
 * - Steep shoulder slip (> 0.25) or rapid lateral torso snap (> 1.1/s) triggers shouldEvade.
 */
export function computeCvEvadeAndStrafe(input: CvEvadeStrafeInput): CvEvadeStrafeResult {
  const shoulderSpan = Math.max(
    0.06,
    Math.hypot(
      input.leftShoulder.x - input.rightShoulder.x,
      input.leftShoulder.y - input.rightShoulder.y
    )
  );
  // Positive tiltRatio = left shoulder dips lower than right shoulder (lean left in mirrored view)
  const tiltRatio = clamp((input.leftShoulder.y - input.rightShoulder.y) / shoulderSpan, -1, 1);
  const sens = clamp(input.sensitivity ?? 1.0, 0.65, 1.45);
  const absTilt = Math.abs(tiltRatio);

  let strafeDir = 0;
  if (absTilt > 0.11) {
    strafeDir = clamp(
      Math.sign(tiltRatio) * (absTilt - 0.11) * 3.8,
      -1,
      1
    );
  }

  let lateralSnapSpeed = 0;
  if (input.prevCenterX !== undefined && input.prevCenterX !== null) {
    const centerX = (input.leftShoulder.x + input.rightShoulder.x) * 0.5;
    const dt = clamp(input.dtSec ?? 0.033, 0.012, 0.15);
    lateralSnapSpeed = Math.abs(centerX - input.prevCenterX) / dt;
  }

  const tiltEvadeThreshold = 0.27 / Math.sqrt(sens);
  const snapEvadeThreshold = 1.2 / Math.sqrt(sens);
  const shouldEvade = absTilt >= tiltEvadeThreshold || lateralSnapSpeed >= snapEvadeThreshold;

  return {
    strafeDir,
    shouldEvade,
    tiltRatio,
  };
}

/**
 * Classifies directional strike height ('high' | 'mid' | 'low') and attack pattern
 * ('horizontal' | 'vertical' | 'diagonal' | 'thrust') from mirrored arm velocity & wrist height.
 */
export function classifyCvStrike(params: {
  vx: number;
  vy: number;
  vz?: number;
  wristY: number;
  shoulderY?: number;
  armSpan?: number;
  swingThreshold?: number;
}): CvStrikeIntent {
  const {
    vx,
    vy,
    vz = 0,
    wristY,
    shoulderY = 0.48,
    armSpan = 0.28,
    swingThreshold = 1.55,
  } = params;

  const planarSpeed = Math.hypot(vx, vy);
  const forwardThrustSpeed = -vz; // MediaPipe Z becomes more negative as hand lunges toward camera
  const speed = Math.max(planarSpeed, forwardThrustSpeed);

  let pattern: AttackPattern = 'diagonal';
  if (
    forwardThrustSpeed >= swingThreshold * 0.72 &&
    forwardThrustSpeed >= planarSpeed * 0.78
  ) {
    pattern = 'thrust';
  } else {
    const ax = Math.abs(vx);
    const ay = Math.abs(vy);
    if (ax >= ay * 1.48) {
      pattern = 'horizontal';
    } else if (ay >= ax * 1.48) {
      pattern = 'vertical';
    } else {
      pattern = 'diagonal';
    }
  }

  const normRelY = (wristY - shoulderY) / Math.max(0.12, armSpan);
  let direction: AttackDirection = 'mid';
  if (pattern === 'vertical' || pattern === 'diagonal') {
    if (normRelY < -0.18 || (vy > 0.35 && normRelY < 0.22)) {
      direction = 'high';
    } else if (normRelY > 0.38 || (vy < -0.35 && normRelY > 0.05)) {
      direction = 'low';
    } else {
      direction = 'mid';
    }
  } else {
    if (normRelY < -0.22) {
      direction = 'high';
    } else if (normRelY > 0.32) {
      direction = 'low';
    } else {
      direction = 'mid';
    }
  }

  return { direction, pattern, speed };
}

/**
 * Classifies active guard height ('high' | 'mid' | 'low') from guard wrist Y relative to shoulders/nose.
 */
export function classifyCvGuardDirection(
  guardWristY: number | undefined,
  shoulderY: number | undefined,
  noseY?: number
): AttackDirection {
  if (guardWristY === undefined) return 'mid';
  if (noseY !== undefined && guardWristY <= noseY + 0.04) {
    return 'high';
  }
  if (shoulderY !== undefined) {
    if (guardWristY <= shoulderY - 0.1) return 'high';
    if (guardWristY >= shoulderY + 0.06) return 'low';
    return 'mid';
  }
  if (guardWristY < 0.34) return 'high';
  if (guardWristY > 0.56) return 'low';
  return 'mid';
}

/**
 * Computes articulated sword-arm joint targets from MediaPipe Pose + Hand landmarks.
 * Supports mirrored webcam coordinates so raising/extending/tilting your real arm & fist
 * maps intuitively to the 3D Gladiator's sword arm.
 */
export function computeArmTrackingAngles(
  shoulder: Landmark2D | undefined,
  elbow: Landmark2D | undefined,
  wrist: Landmark2D | undefined,
  handWrist?: Landmark2D,
  handIndexMcp?: Landmark2D,
  prevWrist?: Landmark2D | null,
  dt = 0.033
): ArmTrackingTarget {
  if (!shoulder || !elbow || !wrist) {
    return {
      hasArm: false,
      shoulderPitch: -0.45,
      shoulderRoll: -0.22,
      elbowBend: -0.95,
      wristTwist: 0,
      armSpeed: 0,
    };
  }

  // Convert to mirrored self-view coordinates where +X is right (toward opponent) and +Y is down
  const sx = 1 - shoulder.x;
  const sy = shoulder.y;
  const ex = 1 - elbow.x;
  const ey = elbow.y;
  const wx = 1 - wrist.x;
  const wy = wrist.y;

  // Upper arm vector (shoulder -> elbow)
  const ux = ex - sx;
  const uy = ey - sy;
  const upperLen = Math.max(0.02, Math.hypot(ux, uy));

  // Forearm vector (elbow -> wrist)
  const fx = wx - ex;
  const fy = wy - ey;
  const foreLen = Math.max(0.02, Math.hypot(fx, fy));

  // Elevation of wrist relative to shoulder (-1 = high overhead, +1 = low hip)
  const relWristY = clamp((wy - sy) / (upperLen + foreLen), -1, 1);
  // Forward extension of wrist relative to shoulder
  const relWristX = clamp((wx - sx) / (upperLen + foreLen), -0.8, 1);

  // Map elevation & reach to gladiator shoulder pitch (negative X rotates arm forward/up)
  const shoulderPitch = clamp(-0.95 + relWristY * 1.15 - relWristX * 0.45, -2.2, 0.55);

  // Lateral abduction (shoulder roll)
  const shoulderRoll = clamp(-0.22 - relWristX * 0.35, -0.85, 0.35);

  // Elbow bend angle between upper arm and forearm using dot product
  const dot = clamp((ux * fx + uy * fy) / (upperLen * foreLen), -1, 1);
  const angleBetween = Math.acos(dot); // 0 = straight, PI = folded
  const elbowBend = clamp(-0.25 - angleBetween * 0.72, -1.65, -0.15);

  // Wrist roll / sword tilt from hand orientation if available
  let wristTwist = 0;
  if (handWrist && handIndexMcp) {
    const hdx = (1 - handIndexMcp.x) - (1 - handWrist.x);
    const hdy = handIndexMcp.y - handWrist.y;
    const tilt = Math.atan2(hdx, -hdy);
    wristTwist = clamp(tilt * 0.65, -0.85, 0.85);
  }

  // Wrist velocity in mirrored screen units per second (includes Z-depth thrust speed when available)
  let armSpeed = 0;
  if (prevWrist && dt > 0) {
    const pwx = 1 - prevWrist.x;
    const pwy = prevWrist.y;
    const planar = Math.hypot(wx - pwx, wy - pwy);
    const zPush =
      wrist.z !== undefined && prevWrist.z !== undefined
        ? Math.max(0, prevWrist.z - wrist.z) * 0.85
        : 0;
    armSpeed = Math.max(planar, zPush) / Math.max(0.01, dt);
  }

  return {
    hasArm: true,
    shoulderPitch,
    shoulderRoll,
    elbowBend,
    wristTwist,
    armSpeed,
  };
}

/**
 * Classifies raised-hand shield guard vs arm-swing sword strike:
 * - Raising either hand/arm up (near or above shoulder height) while held steady raises the shield!
 * - Off-hand open palm can hold guard independently even while sword hand moves!
 * - Swinging the arm briskly triggers a sword strike (and releases single-arm guard).
 * - Respects optional confidence gate & configurable swing threshold.
 */
export function evaluateArmGestures(input: ArmGestureInput): ArmGestureResult {
  const minConf = input.minConfidence ?? 0.35;
  if (input.confidence !== undefined && input.confidence < minConf) {
    return {
      isShieldRaised: false,
      shouldSwing: false,
    };
  }

  const SWING_SPEED_THRESHOLD = input.swingSpeedThreshold ?? 1.6;
  const STEADY_GUARD_MAX_SPEED = Math.min(1.45, SWING_SPEED_THRESHOLD * 0.9);

  const isSwingingArm = input.armSpeed >= SWING_SPEED_THRESHOLD;

  const swordHandY = input.swordWrist?.y ?? input.handWrist?.y;
  const swordArmRaised =
    input.swordShoulder !== undefined &&
    swordHandY !== undefined &&
    swordHandY <= input.swordShoulder.y + 0.04;

  const offArmVisible =
    input.offShoulder !== undefined &&
    input.offWrist !== undefined &&
    (input.offWrist.visibility ?? 1) > 0.35;
  const offArmRaised =
    offArmVisible && input.offWrist!.y <= input.offShoulder!.y + 0.06;

  // Fallback when Pose isn't detecting shoulders yet: raising hand high in top half of frame
  const handHighWithoutPose =
    input.swordShoulder === undefined &&
    input.handWrist !== undefined &&
    input.handWrist.y < 0.42;

  const isShieldRaised =
    offArmRaised ||
    Boolean(input.offHandOpenPalm) ||
    ((swordArmRaised || handHighWithoutPose || input.isOpenPalm) &&
      input.armSpeed < STEADY_GUARD_MAX_SPEED);

  const shouldSwing =
    isSwingingArm || (input.justClosedFist && !swordArmRaised && !offArmRaised);

  return {
    isShieldRaised,
    shouldSwing,
  };
}
