import type { AttackDirection, AttackPattern } from './weapons';
import {
  AdaptiveCalibrationTracker,
  GestureStateMachine,
  TemporalLandmarkFilter,
  classifyCvGuardDirection,
  classifyCvStrike,
  classifyHandPose,
  computeArmTrackingAngles,
  computeBodyMoveDir,
  computeCombinedBodyMoveDir,
  computeCvEvadeAndStrafe,
  computePoseConfidence,
  computeSkeletonForwardDir,
  evaluateArmGestures,
  type ArmTrackingTarget,
  type GestureMachineState,
  type Landmark2D,
  type VisionCalibrationState,
} from './visionMath';

export interface VisionStateSnapshot {
  active: boolean;
  modelsReady: boolean;
  statusText: string;
  moveLabel: string;
  statusTone: 'neutral' | 'ready' | 'attack' | 'guard' | 'error';
  tiltMoveDir: number;
  strafeDir: number;
  isFist: boolean;
  isOpenPalm: boolean;
  isShieldRaised: boolean;
  detectedDirection: AttackDirection;
  detectedPattern: AttackPattern;
  guardDirection: AttackDirection;
  trackingConfidence: number;
  handConfidence: number;
  poseConfidence: number;
  visionFps: number;
  gestureState: GestureMachineState;
  shoulderCenterX: number;
  calibration: VisionCalibrationState;
  armTarget: ArmTrackingTarget;
}

export interface VisionAttackIntent {
  triggered: boolean;
  direction: AttackDirection;
  pattern: AttackPattern;
}

type VisionCallback = (snapshot: VisionStateSnapshot) => void;

interface MediaPipeLandmark extends Landmark2D {
  z?: number;
}

interface MediaPipeHandedness {
  score?: number;
  label?: string;
}

interface MediaPipeHandsResult {
  multiHandLandmarks?: MediaPipeLandmark[][];
  multiHandedness?: MediaPipeHandedness[];
}

interface MediaPipePoseResult {
  poseLandmarks?: MediaPipeLandmark[];
}

interface MediaPipeRunner<T> {
  setOptions: (opts: Record<string, unknown>) => void;
  onResults: (cb: (res: T) => void) => void;
  send: (input: { image: HTMLVideoElement }) => Promise<void>;
  close?: () => Promise<void>;
}

declare global {
  interface Window {
    Hands?: new (cfg: { locateFile: (file: string) => string }) => MediaPipeRunner<MediaPipeHandsResult>;
    Pose?: new (cfg: { locateFile: (file: string) => string }) => MediaPipeRunner<MediaPipePoseResult>;
  }
}

const DEFAULT_ARM_TARGET: ArmTrackingTarget = {
  hasArm: false,
  shoulderPitch: -0.45,
  shoulderRoll: -0.22,
  elbowBend: -0.95,
  wristTwist: 0,
  armSpeed: 0,
};

export function createDefaultVisionSnapshot(): VisionStateSnapshot {
  return {
    active: false,
    modelsReady: false,
    statusText: 'Camera standby',
    moveLabel: 'Diam',
    statusTone: 'neutral',
    tiltMoveDir: 0,
    strafeDir: 0,
    isFist: false,
    isOpenPalm: false,
    isShieldRaised: false,
    detectedDirection: 'mid',
    detectedPattern: 'horizontal',
    guardDirection: 'mid',
    trackingConfidence: 0,
    handConfidence: 0,
    poseConfidence: 0,
    visionFps: 0,
    gestureState: 'IDLE',
    shoulderCenterX: 0.5,
    calibration: {
      calibrated: false,
      progress: 0,
      neutralCenterX: 0.5,
      baselineShoulderWidth: 0,
      swingSensitivity: 1.0,
    },
    armTarget: { ...DEFAULT_ARM_TARGET },
  };
}

function loadScriptOnce(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.crossOrigin = 'anonymous';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  });
}

export class VisionController {
  private stream: MediaStream | null = null;
  private videoEl: HTMLVideoElement | null = null;
  private canvasEl: HTMLCanvasElement | null = null;
  private rafId = 0;
  private busy = false;
  private stopped = false;
  private hands: MediaPipeRunner<MediaPipeHandsResult> | null = null;
  private pose: MediaPipeRunner<MediaPipePoseResult> | null = null;
  private onUpdateCb: VisionCallback | null = null;

  private prevFist = false;
  private prevOpenPalm = false;
  private offHandOpenPalm = false;
  private pendingAttackEdge = false;
  private pendingAttackDirection: AttackDirection = 'mid';
  private pendingAttackPattern: AttackPattern = 'horizontal';
  private pendingEvadeEdge = false;
  private lastEvadeAtMs = -10_000;

  private lastPoseMs = performance.now();
  private prevArmWrist: Landmark2D | null = null;
  private prevHandWrist: Landmark2D | null = null;
  private prevShoulderCenterX: number | null = null;
  private lastHandMs = performance.now();
  private fpsSamples: number[] = [];
  private lastVisionTickMs = performance.now();
  private lastStrikeVector: { x0: number; y0: number; vx: number; vy: number; atMs: number } | null = null;

  private latestHandLandmarks: MediaPipeLandmark[] | null = null;
  private latestSecondaryHandLandmarks: MediaPipeLandmark[] | null = null;
  private latestArmPoints: {
    shoulder: Landmark2D;
    elbow: Landmark2D;
    wrist: Landmark2D;
  } | null = null;
  private latestOffArmPoints: {
    shoulder: Landmark2D;
    elbow: Landmark2D;
    wrist: Landmark2D;
  } | null = null;
  private latestTorsoSkeleton: {
    leftShoulder: Landmark2D;
    rightShoulder: Landmark2D;
    leftHip?: Landmark2D;
    rightHip?: Landmark2D;
    nose?: Landmark2D;
  } | null = null;

  // CV V3 Filters, Calibration & State Machine
  private leftShoulderFilter = new TemporalLandmarkFilter();
  private rightShoulderFilter = new TemporalLandmarkFilter();
  private swordShoulderFilter = new TemporalLandmarkFilter();
  private swordElbowFilter = new TemporalLandmarkFilter();
  private swordWristFilter = new TemporalLandmarkFilter();
  private offShoulderFilter = new TemporalLandmarkFilter();
  private offWristFilter = new TemporalLandmarkFilter();
  private handWristFilter = new TemporalLandmarkFilter();
  private calibrationTracker = new AdaptiveCalibrationTracker(14);
  private gestureFsm = new GestureStateMachine(0.45, 290);

  private state: VisionStateSnapshot = createDefaultVisionSnapshot();

  public recalibrate(): void {
    this.calibrationTracker.reset(true);
    this.gestureFsm.reset();
    this.prevShoulderCenterX = null;
    this.state = {
      ...this.state,
      calibration: this.calibrationTracker.getState(),
      statusText: 'Mengkalibrasi pose netral...',
      statusTone: 'neutral',
    };
    this.onUpdateCb?.(this.state);
  }

  public setSwingSensitivity(sensitivity: number): void {
    this.calibrationTracker.setSwingSensitivity(sensitivity);
    this.state = {
      ...this.state,
      calibration: this.calibrationTracker.getState(),
    };
    this.onUpdateCb?.(this.state);
  }

  private computeSwingSpeedThreshold(): number {
    // Higher sensitivity lowers required swing velocity cleanly without triggering noise
    const sens = this.calibrationTracker.getState().swingSensitivity;
    return 1.55 / Math.max(0.65, sens);
  }

  private updateOverallConfidence(handConf: number, poseConf: number): number {
    if (handConf > 0.05 && poseConf > 0.05) {
      return Math.min(1, handConf * 0.45 + poseConf * 0.55);
    }
    return Math.min(1, Math.max(handConf, poseConf));
  }

  private recordVisionFrameFps(nowMs: number): void {
    const dt = nowMs - this.lastVisionTickMs;
    this.lastVisionTickMs = nowMs;
    if (dt > 4 && dt < 500) {
      const fps = 1000 / dt;
      this.fpsSamples.push(fps);
      if (this.fpsSamples.length > 10) this.fpsSamples.shift();
      const avg = this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length;
      this.state.visionFps = Math.round(avg);
    }
  }

  private drawPipOverlay() {
    const canvas = this.canvasEl;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Draw calibrated neutral vertical guide line
    const cal = this.state.calibration;
    ctx.strokeStyle = cal.calibrated ? 'rgba(56, 189, 248, 0.35)' : 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(cal.neutralCenterX * w, 8);
    ctx.lineTo(cal.neutralCenterX * w, h - 20);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw High / Mid / Low directional zone bands when shoulders are tracked
    if (this.latestTorsoSkeleton) {
      const { leftShoulder, rightShoulder, leftHip, rightHip, nose } = this.latestTorsoSkeleton;
      const shoulderY = (leftShoulder.y + rightShoulder.y) * 0.5;
      const highLineY = Math.max(10, (shoulderY - 0.1) * h);
      const lowLineY = Math.min(h - 22, (shoulderY + 0.06) * h);

      ctx.strokeStyle = 'rgba(251, 191, 36, 0.2)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.moveTo(8, highLineY);
      ctx.lineTo(w - 8, highLineY);
      ctx.moveTo(8, lowLineY);
      ctx.lineTo(w - 8, lowLineY);
      ctx.stroke();
      ctx.setLineDash([]);

      const torsoColor =
        Math.abs(this.state.strafeDir) > 0.25
          ? '#38bdf8'
          : this.state.tiltMoveDir > 0.15
          ? '#34d399'
          : this.state.tiltMoveDir < -0.15
          ? '#fb7185'
          : 'rgba(148, 163, 184, 0.78)';

      ctx.strokeStyle = torsoColor;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(leftShoulder.x * w, leftShoulder.y * h);
      ctx.lineTo(rightShoulder.x * w, rightShoulder.y * h);

      const sMidX = (leftShoulder.x + rightShoulder.x) * 0.5;
      const sMidY = shoulderY;
      if (nose && (nose.visibility ?? 0) > 0.35) {
        ctx.moveTo(sMidX * w, sMidY * h);
        ctx.lineTo(nose.x * w, nose.y * h);
      }
      if (leftHip && rightHip && (leftHip.visibility ?? 0) > 0.3 && (rightHip.visibility ?? 0) > 0.3) {
        const hMidX = (leftHip.x + rightHip.x) * 0.5;
        const hMidY = (leftHip.y + rightHip.y) * 0.5;
        ctx.moveTo(sMidX * w, sMidY * h);
        ctx.lineTo(hMidX * w, hMidY * h);
        ctx.moveTo(leftHip.x * w, leftHip.y * h);
        ctx.lineTo(rightHip.x * w, rightHip.y * h);
      }
      ctx.stroke();
    }

    // 1. Draw Off-Arm Skeleton (Shield Arm in Cyan/Blue)
    if (this.latestOffArmPoints) {
      const { shoulder, elbow, wrist } = this.latestOffArmPoints;
      ctx.strokeStyle = this.state.isShieldRaised ? '#38bdf8' : 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(shoulder.x * w, shoulder.y * h);
      ctx.lineTo(elbow.x * w, elbow.y * h);
      ctx.lineTo(wrist.x * w, wrist.y * h);
      ctx.stroke();
    }

    // 2. Draw Sword Arm Skeleton (Shoulder -> Elbow -> Wrist in Amber/Crimson)
    if (this.latestArmPoints) {
      const { shoulder, elbow, wrist } = this.latestArmPoints;
      ctx.strokeStyle = this.state.gestureState === 'STRIKE' ? '#f43f5e' : '#f59e0b';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(shoulder.x * w, shoulder.y * h);
      ctx.lineTo(elbow.x * w, elbow.y * h);
      ctx.lineTo(wrist.x * w, wrist.y * h);
      ctx.stroke();

      for (const pt of [shoulder, elbow, wrist]) {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Draw Primary & Secondary Hand Landmarks
    if (this.latestHandLandmarks) {
      ctx.fillStyle = this.state.isShieldRaised
        ? '#38bdf8'
        : this.state.isFist
        ? '#f43f5e'
        : '#fbbf24';
      for (const pt of this.latestHandLandmarks) {
        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (this.latestSecondaryHandLandmarks) {
      ctx.fillStyle = '#22d3ee';
      for (const pt of this.latestSecondaryHandLandmarks) {
        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4. Draw Strike Vector Flash Arrow (last ~320ms)
    const sv = this.lastStrikeVector;
    if (sv && performance.now() - sv.atMs < 320) {
      const x1 = sv.x0 * w;
      const y1 = sv.y0 * h;
      const mag = Math.max(0.01, Math.hypot(sv.vx, sv.vy));
      const nx = sv.vx / mag;
      const ny = sv.vy / mag;
      const x2 = Math.max(6, Math.min(w - 6, x1 - nx * 24));
      const y2 = Math.max(6, Math.min(h - 6, y1 + ny * 24));

      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(x2, y2, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  public async start(
    video: HTMLVideoElement,
    overlayCanvas: HTMLCanvasElement,
    onUpdate: VisionCallback
  ): Promise<void> {
    this.stopped = false;
    this.videoEl = video;
    this.canvasEl = overlayCanvas;
    this.onUpdateCb = onUpdate;

    this.state = {
      ...createDefaultVisionSnapshot(),
      active: false,
      modelsReady: false,
      statusText: 'Memuat kamera & model pose...',
      statusTone: 'neutral',
      calibration: this.calibrationTracker.getState(),
    };
    onUpdate(this.state);

    try {
      await Promise.all([
        loadScriptOnce('https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js'),
        loadScriptOnce('https://cdn.jsdelivr.net/npm/@mediapipe/pose/pose.js'),
      ]);

      if (this.stopped) return;

      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240, facingMode: 'user', frameRate: { ideal: 30 } },
        audio: false,
      });

      if (this.stopped) {
        this.stop();
        return;
      }

      video.srcObject = this.stream;
      await video.play();

      if (!window.Hands || !window.Pose) {
        throw new Error('MediaPipe constructors unavailable');
      }

      this.hands = new window.Hands({
        locateFile: (f) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${f}`,
      });
      this.hands.setOptions({
        maxNumHands: 2,
        modelComplexity: 0,
        minDetectionConfidence: 0.6,
        minTrackingConfidence: 0.6,
      });

      this.pose = new window.Pose({
        locateFile: (f) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${f}`,
      });
      this.pose.setOptions({
        modelComplexity: 0,
        smoothLandmarks: true,
        minDetectionConfidence: 0.58,
        minTrackingConfidence: 0.58,
      });

      this.hands.onResults((res) => {
        const allHands = res.multiHandLandmarks ?? [];
        const primaryHand = allHands[0] ?? null;
        const secondaryHand = allHands[1] ?? null;
        const primaryConf = res.multiHandedness?.[0]?.score ?? (primaryHand ? 0.72 : 0);
        const secondaryConf = res.multiHandedness?.[1]?.score ?? (secondaryHand ? 0.7 : 0);

        this.latestHandLandmarks = primaryHand;
        this.latestSecondaryHandLandmarks = secondaryHand;
        const nowMs = performance.now();
        const handDt = Math.max(0.016, (nowMs - this.lastHandMs) / 1000);
        this.lastHandMs = nowMs;

        const primaryPose = classifyHandPose(
          primaryHand,
          primaryConf,
          { isFist: this.prevFist, isOpenPalm: this.prevOpenPalm },
          0.52
        );
        const secondaryPose = secondaryHand
          ? classifyHandPose(secondaryHand, secondaryConf, { isFist: false, isOpenPalm: this.offHandOpenPalm }, 0.52)
          : { isFist: false, isOpenPalm: false, curlRatio: 0, confidence: 0, valid: false };

        // Dual-hand support: if two hands are visible, prefer fist/faster hand as sword hand and open-palm as guard hand
        let swordHand = primaryHand;
        let swordPose = primaryPose;
        let offHandOpenPalm = secondaryPose.valid && secondaryPose.isOpenPalm;
        let guardHandWristY: number | undefined = secondaryPose.valid ? secondaryHand?.[0]?.y : undefined;

        if (secondaryHand && secondaryPose.valid && primaryPose.valid) {
          if (primaryPose.isOpenPalm && !secondaryPose.isOpenPalm) {
            swordHand = secondaryHand;
            swordPose = secondaryPose;
            offHandOpenPalm = true;
            guardHandWristY = primaryHand?.[0]?.y;
          }
        }
        this.offHandOpenPalm = offHandOpenPalm;

        const smoothedHandWrist = swordPose.valid
          ? this.handWristFilter.update(swordHand?.[0], handDt)
          : undefined;
        if (!swordPose.valid) {
          this.handWristFilter.reset();
        }

        const totalConf = this.updateOverallConfidence(
          swordPose.valid ? swordPose.confidence : secondaryPose.valid ? secondaryPose.confidence : 0,
          this.state.poseConfidence
        );

        if (!swordHand || !swordPose.valid) {
          this.prevFist = false;
          this.prevOpenPalm = false;
          this.prevHandWrist = null;
          this.state = {
            ...this.state,
            active: true,
            modelsReady: true,
            isFist: false,
            isOpenPalm: offHandOpenPalm,
            handConfidence: 0,
            trackingConfidence: totalConf,
            statusText: this.state.isShieldRaised
              ? 'Angkat Tangan · Perisai!'
              : 'Arahkan tangan & lengan',
            statusTone: this.state.isShieldRaised ? 'guard' : 'neutral',
          };
          this.drawPipOverlay();
          onUpdate(this.state);
          return;
        }

        const justClosedFist = swordPose.isFist && !this.prevFist;
        this.prevFist = swordPose.isFist;
        this.prevOpenPalm = swordPose.isOpenPalm;

        let vx = 0;
        let vy = 0;
        let vz = 0;
        let handSpeed = this.state.armTarget.armSpeed;
        if (smoothedHandWrist && this.prevHandWrist) {
          // Mirrored +X velocity toward right of self-view
          vx = (1 - smoothedHandWrist.x - (1 - this.prevHandWrist.x)) / handDt;
          vy = (smoothedHandWrist.y - this.prevHandWrist.y) / handDt;
          if (smoothedHandWrist.z !== undefined && this.prevHandWrist.z !== undefined) {
            vz = (smoothedHandWrist.z - this.prevHandWrist.z) / handDt;
          }
          const hs = Math.max(Math.hypot(vx, vy), -vz * 0.85);
          handSpeed = Math.max(handSpeed, hs);
        }
        if (smoothedHandWrist) {
          this.prevHandWrist = { ...smoothedHandWrist };
        }

        const swingThresh = this.computeSwingSpeedThreshold();
        const gesture = evaluateArmGestures({
          swordShoulder: this.latestArmPoints?.shoulder,
          swordWrist: this.latestArmPoints?.wrist,
          offShoulder: this.latestOffArmPoints?.shoulder,
          offWrist: this.latestOffArmPoints?.wrist,
          handWrist: smoothedHandWrist,
          armSpeed: handSpeed,
          isOpenPalm: swordPose.isOpenPalm,
          offHandOpenPalm,
          isFist: swordPose.isFist,
          justClosedFist,
          confidence: totalConf,
          minConfidence: 0.42,
          swingSpeedThreshold: swingThresh,
        });

        const strikeIntent = classifyCvStrike({
          vx,
          vy,
          vz,
          wristY: this.latestArmPoints?.wrist?.y ?? smoothedHandWrist?.y ?? 0.48,
          shoulderY: this.latestArmPoints?.shoulder?.y ?? 0.48,
          swingThreshold: swingThresh,
        });

        const guardDir = classifyCvGuardDirection(
          guardHandWristY ?? this.latestOffArmPoints?.wrist?.y ?? this.latestArmPoints?.wrist?.y ?? smoothedHandWrist?.y,
          this.latestTorsoSkeleton
            ? (this.latestTorsoSkeleton.leftShoulder.y + this.latestTorsoSkeleton.rightShoulder.y) * 0.5
            : this.latestArmPoints?.shoulder?.y,
          this.latestTorsoSkeleton?.nose?.y
        );

        const fsmOut = this.gestureFsm.step({
          nowMs,
          confidence: totalConf,
          isShieldCandidate: gesture.isShieldRaised,
          isStrikeCandidate: gesture.shouldSwing,
        });

        if (fsmOut.shouldTriggerStrike) {
          this.pendingAttackEdge = true;
          this.pendingAttackDirection = strikeIntent.direction;
          this.pendingAttackPattern = strikeIntent.pattern;
          if (smoothedHandWrist) {
            this.lastStrikeVector = {
              x0: smoothedHandWrist.x,
              y0: smoothedHandWrist.y,
              vx,
              vy,
              atMs: nowMs,
            };
          }
        }

        const patternText =
          strikeIntent.pattern === 'thrust'
            ? 'Tusuk'
            : strikeIntent.pattern === 'vertical'
            ? 'Vertikal'
            : strikeIntent.pattern === 'diagonal'
            ? 'Diagonal'
            : 'Tebas';
        const dirText =
          strikeIntent.direction === 'high'
            ? 'Atas'
            : strikeIntent.direction === 'low'
            ? 'Bawah'
            : 'Tengah';

        this.state = {
          ...this.state,
          active: true,
          modelsReady: true,
          isFist: swordPose.isFist,
          isOpenPalm: swordPose.isOpenPalm || offHandOpenPalm,
          handConfidence: swordPose.confidence,
          trackingConfidence: totalConf,
          isShieldRaised: fsmOut.isShieldRaised,
          detectedDirection: strikeIntent.direction,
          detectedPattern: strikeIntent.pattern,
          guardDirection: guardDir,
          gestureState: fsmOut.state,
          statusText:
            fsmOut.shouldTriggerStrike || fsmOut.state === 'STRIKE'
              ? `${patternText} ${dirText}!`
              : fsmOut.isShieldRaised
              ? `Guard ${guardDir === 'high' ? 'Atas' : guardDir === 'low' ? 'Bawah' : 'Tengah'}`
              : !this.state.calibration.calibrated
              ? 'Kalibrasi Pose Netral...'
              : 'Siap Bertarung',
          statusTone:
            fsmOut.shouldTriggerStrike || fsmOut.state === 'STRIKE'
              ? 'attack'
              : fsmOut.isShieldRaised
              ? 'guard'
              : 'ready',
        };
        this.drawPipOverlay();
        onUpdate(this.state);
      });

      this.pose.onResults((res) => {
        if (!this.state.modelsReady) {
          this.state = {
            ...this.state,
            active: true,
            modelsReady: true,
          };
          onUpdate(this.state);
        }
        const lm = res.poseLandmarks;
        if (!lm || !lm[11] || !lm[12]) return;

        const nowMs = performance.now();
        this.recordVisionFrameFps(nowMs);
        const poseDt = Math.max(0.016, (nowMs - this.lastPoseMs) / 1000);
        this.lastPoseMs = nowMs;

        // Smooth upper torso shoulders temporally
        const smoothLeftShoulder = this.leftShoulderFilter.update(lm[11], poseDt) ?? lm[11];
        const smoothRightShoulder = this.rightShoulderFilter.update(lm[12], poseDt) ?? lm[12];
        const poseConf = computePoseConfidence([
          smoothLeftShoulder,
          smoothRightShoulder,
          lm[13],
          lm[14],
          lm[15],
          lm[16],
        ]);
        const totalConf = this.updateOverallConfidence(this.state.handConfidence, poseConf);

        // Update adaptive calibration profile
        const calState = this.calibrationTracker.update(
          smoothLeftShoulder,
          smoothRightShoulder,
          poseConf
        );

        this.latestTorsoSkeleton = {
          leftShoulder: smoothLeftShoulder,
          rightShoulder: smoothRightShoulder,
          leftHip: lm[23],
          rightHip: lm[24],
          nose: lm[0],
        };

        const shoulderCenterX = (smoothLeftShoulder.x + smoothRightShoulder.x) * 0.5;
        const lateralDir = computeBodyMoveDir(shoulderCenterX, 0.05, calState.neutralCenterX);
        const depthDir = computeSkeletonForwardDir({
          leftShoulder: smoothLeftShoulder,
          rightShoulder: smoothRightShoulder,
          baselineShoulderWidth: calState.baselineShoulderWidth,
          leftHip: lm[23],
          rightHip: lm[24],
        });

        // Lateral 2D sidestep & torso slip evade detection
        const evadeStrafe =
          poseConf >= 0.45
            ? computeCvEvadeAndStrafe({
                leftShoulder: smoothLeftShoulder,
                rightShoulder: smoothRightShoulder,
                prevCenterX: this.prevShoulderCenterX,
                dtSec: poseDt,
                sensitivity: calState.swingSensitivity,
              })
            : { strafeDir: 0, shouldEvade: false, tiltRatio: 0 };
        this.prevShoulderCenterX = shoulderCenterX;

        if (evadeStrafe.shouldEvade && nowMs - this.lastEvadeAtMs >= 520) {
          this.lastEvadeAtMs = nowMs;
          this.pendingEvadeEdge = true;
        }

        const moveDir = poseConf >= 0.4 ? computeCombinedBodyMoveDir(lateralDir, depthDir) : 0;
        this.state.tiltMoveDir = moveDir;
        this.state.strafeDir = evadeStrafe.strafeDir;
        this.state.poseConfidence = poseConf;
        this.state.trackingConfidence = totalConf;
        this.state.shoulderCenterX = shoulderCenterX;
        this.state.calibration = calState;

        if (evadeStrafe.shouldEvade) {
          this.state.moveLabel = 'Elak Tubuh!';
        } else if (Math.abs(evadeStrafe.strafeDir) > 0.25) {
          this.state.moveLabel = evadeStrafe.strafeDir < 0 ? 'Geser Kiri' : 'Geser Kanan';
        } else if (depthDir > 0.15) {
          this.state.moveLabel = 'Maju ↑';
        } else if (depthDir < -0.15) {
          this.state.moveLabel = 'Mundur ↓';
        } else if (lateralDir > 0.15) {
          this.state.moveLabel = 'Maju →';
        } else if (lateralDir < -0.15) {
          this.state.moveLabel = '← Mundur';
        } else {
          this.state.moveLabel = 'Diam';
        }

        // Sword Arm + Off-Arm Detection with adaptive landmark smoothing
        const rVis = (lm[12]?.visibility ?? 0) + (lm[14]?.visibility ?? 0) + (lm[16]?.visibility ?? 0);
        const lVis = (lm[11]?.visibility ?? 0) + (lm[13]?.visibility ?? 0) + (lm[15]?.visibility ?? 0);

        const useRight = rVis >= lVis - 0.15;
        const rawShoulder = useRight ? lm[12] : lm[11];
        const rawElbow = useRight ? lm[14] : lm[13];
        const rawWrist = useRight ? lm[16] : lm[15];

        const rawOffShoulder = useRight ? lm[11] : lm[12];
        const rawOffElbow = useRight ? lm[13] : lm[14];
        const rawOffWrist = useRight ? lm[15] : lm[16];

        if (rawOffShoulder && rawOffElbow && rawOffWrist && (rawOffWrist.visibility ?? 0) > 0.42) {
          const sOffShoulder = this.offShoulderFilter.update(rawOffShoulder, poseDt) ?? rawOffShoulder;
          const sOffWrist = this.offWristFilter.update(rawOffWrist, poseDt) ?? rawOffWrist;
          this.latestOffArmPoints = {
            shoulder: sOffShoulder,
            elbow: rawOffElbow,
            wrist: sOffWrist,
          };
        } else {
          this.offShoulderFilter.reset();
          this.offWristFilter.reset();
          this.latestOffArmPoints = null;
        }

        if (rawShoulder && rawElbow && rawWrist && (rawWrist.visibility ?? 1) > 0.38) {
          const shoulder = this.swordShoulderFilter.update(rawShoulder, poseDt) ?? rawShoulder;
          const elbow = this.swordElbowFilter.update(rawElbow, poseDt) ?? rawElbow;
          const wrist = this.swordWristFilter.update(rawWrist, poseDt) ?? rawWrist;

          this.latestArmPoints = { shoulder, elbow, wrist };
          const handWrist = this.latestHandLandmarks?.[0];
          const handIndex = this.latestHandLandmarks?.[5];

          let vx = 0;
          let vy = 0;
          let vz = 0;
          if (this.prevArmWrist) {
            vx = (1 - wrist.x - (1 - this.prevArmWrist.x)) / poseDt;
            vy = (wrist.y - this.prevArmWrist.y) / poseDt;
            if (wrist.z !== undefined && this.prevArmWrist.z !== undefined) {
              vz = (wrist.z - this.prevArmWrist.z) / poseDt;
            }
          }

          const armTarget = computeArmTrackingAngles(
            shoulder,
            elbow,
            wrist,
            handWrist,
            handIndex,
            this.prevArmWrist,
            poseDt
          );
          this.prevArmWrist = { ...wrist };
          this.state.armTarget = armTarget;

          const swingThresh = this.computeSwingSpeedThreshold();
          const gesture = evaluateArmGestures({
            swordShoulder: shoulder,
            swordWrist: wrist,
            offShoulder: this.latestOffArmPoints?.shoulder,
            offWrist: this.latestOffArmPoints?.wrist,
            handWrist,
            armSpeed: armTarget.armSpeed,
            isOpenPalm: this.state.isOpenPalm,
            offHandOpenPalm: this.offHandOpenPalm,
            isFist: this.state.isFist,
            justClosedFist: false,
            confidence: totalConf,
            minConfidence: 0.42,
            swingSpeedThreshold: swingThresh,
          });

          const strikeIntent = classifyCvStrike({
            vx,
            vy,
            vz,
            wristY: wrist.y,
            shoulderY: shoulder.y,
            armSpan: Math.max(0.16, Math.hypot(shoulder.x - wrist.x, shoulder.y - wrist.y) * 1.35),
            swingThreshold: swingThresh,
          });

          const guardDir = classifyCvGuardDirection(
            this.latestOffArmPoints?.wrist?.y ?? wrist.y,
            (smoothLeftShoulder.y + smoothRightShoulder.y) * 0.5,
            lm[0]?.y
          );
          this.state.guardDirection = guardDir;

          const fsmOut = this.gestureFsm.step({
            nowMs,
            confidence: totalConf,
            isShieldCandidate: gesture.isShieldRaised,
            isStrikeCandidate: gesture.shouldSwing,
          });

          this.state.isShieldRaised = fsmOut.isShieldRaised;
          this.state.gestureState = fsmOut.state;

          if (fsmOut.shouldTriggerStrike) {
            this.pendingAttackEdge = true;
            this.pendingAttackDirection = strikeIntent.direction;
            this.pendingAttackPattern = strikeIntent.pattern;
            this.state.detectedDirection = strikeIntent.direction;
            this.state.detectedPattern = strikeIntent.pattern;
            this.lastStrikeVector = {
              x0: wrist.x,
              y0: wrist.y,
              vx,
              vy,
              atMs: nowMs,
            };
            this.state.statusText = `${strikeIntent.pattern === 'thrust' ? 'Tusuk' : 'Ayun'} ${
              strikeIntent.direction === 'high'
                ? 'Atas'
                : strikeIntent.direction === 'low'
                ? 'Bawah'
                : 'Tengah'
            }!`;
            this.state.statusTone = 'attack';
          } else if (fsmOut.state === 'STRIKE') {
            this.state.statusText = 'Ayun Lengan · Tebas!';
            this.state.statusTone = 'attack';
          } else if (fsmOut.isShieldRaised) {
            this.state.statusText = `Guard ${
              guardDir === 'high' ? 'Atas' : guardDir === 'low' ? 'Bawah' : 'Tengah'
            }`;
            this.state.statusTone = 'guard';
          } else if (!calState.calibrated) {
            this.state.statusText = `Kalibrasi (${Math.round(calState.progress * 100)}%)`;
            this.state.statusTone = 'neutral';
          } else {
            this.state.statusText = 'Siap Bertarung';
            this.state.statusTone = 'ready';
          }
        } else {
          this.swordShoulderFilter.reset();
          this.swordElbowFilter.reset();
          this.swordWristFilter.reset();
          this.latestArmPoints = null;
          this.prevArmWrist = null;
          this.state.armTarget = { ...DEFAULT_ARM_TARGET };
          this.state.isShieldRaised = (this.state.isOpenPalm || this.offHandOpenPalm) && totalConf >= 0.45;
        }

        this.drawPipOverlay();
        onUpdate(this.state);
      });

      let frameCounter = 0;
      const pump = () => {
        if (this.stopped) return;
        this.rafId = requestAnimationFrame(pump);
        if (this.busy || !this.videoEl || this.videoEl.readyState < 2) return;
        this.busy = true;
        frameCounter++;

        const jobs: Promise<void>[] = [];
        if (this.hands) jobs.push(this.hands.send({ image: this.videoEl }));
        if (this.pose && frameCounter % 2 === 0) jobs.push(this.pose.send({ image: this.videoEl }));

        Promise.all(jobs)
          .catch(() => {})
          .finally(() => {
            this.busy = false;
          });
      };
      this.rafId = requestAnimationFrame(pump);
    } catch {
      this.state = {
        ...createDefaultVisionSnapshot(),
        active: false,
        modelsReady: false,
        statusText: 'Webcam unavailable · Use Keyboard',
        moveLabel: 'Diam',
        statusTone: 'error',
        calibration: this.calibrationTracker.getState(),
      };
      onUpdate(this.state);
    }
  }

  public consumeAttackEdge(): boolean {
    if (!this.pendingAttackEdge) return false;
    this.pendingAttackEdge = false;
    return true;
  }

  public consumeAttackIntent(): VisionAttackIntent {
    if (!this.pendingAttackEdge) {
      return {
        triggered: false,
        direction: this.state.detectedDirection,
        pattern: this.state.detectedPattern,
      };
    }
    this.pendingAttackEdge = false;
    return {
      triggered: true,
      direction: this.pendingAttackDirection,
      pattern: this.pendingAttackPattern,
    };
  }

  public consumeEvadeEdge(): boolean {
    if (!this.pendingEvadeEdge) return false;
    this.pendingEvadeEdge = false;
    return true;
  }

  public getSnapshot(): VisionStateSnapshot {
    return this.state;
  }

  public stop(): void {
    this.stopped = true;
    this.onUpdateCb = null;
    cancelAnimationFrame(this.rafId);
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.videoEl) {
      this.videoEl.srcObject = null;
    }
    void this.hands?.close?.();
    void this.pose?.close?.();
    this.hands = null;
    this.pose = null;
    this.prevFist = false;
    this.prevOpenPalm = false;
    this.offHandOpenPalm = false;
    this.pendingAttackEdge = false;
    this.pendingEvadeEdge = false;
    this.lastStrikeVector = null;
    this.prevArmWrist = null;
    this.prevHandWrist = null;
    this.prevShoulderCenterX = null;
    this.fpsSamples = [];
    this.latestArmPoints = null;
    this.latestOffArmPoints = null;
    this.latestTorsoSkeleton = null;
    this.latestHandLandmarks = null;
    this.latestSecondaryHandLandmarks = null;
    this.leftShoulderFilter.reset();
    this.rightShoulderFilter.reset();
    this.swordShoulderFilter.reset();
    this.swordElbowFilter.reset();
    this.swordWristFilter.reset();
    this.offShoulderFilter.reset();
    this.offWristFilter.reset();
    this.handWristFilter.reset();
    this.calibrationTracker.reset(true);
    this.gestureFsm.reset();
    this.state = createDefaultVisionSnapshot();
  }
}
