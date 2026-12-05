import {
  AdaptiveCalibrationTracker,
  GestureStateMachine,
  TemporalLandmarkFilter,
  classifyHandPose,
  computeArmTrackingAngles,
  computeBodyMoveDir,
  computeCombinedBodyMoveDir,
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
  isFist: boolean;
  isOpenPalm: boolean;
  isShieldRaised: boolean;
  trackingConfidence: number;
  handConfidence: number;
  poseConfidence: number;
  gestureState: GestureMachineState;
  shoulderCenterX: number;
  calibration: VisionCalibrationState;
  armTarget: ArmTrackingTarget;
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
    isFist: false,
    isOpenPalm: false,
    isShieldRaised: false,
    trackingConfidence: 0,
    handConfidence: 0,
    poseConfidence: 0,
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
  private pendingAttackEdge = false;
  private lastPoseMs = performance.now();
  private prevArmWrist: Landmark2D | null = null;
  private prevHandWrist: Landmark2D | null = null;
  private lastHandMs = performance.now();
  private latestHandLandmarks: MediaPipeLandmark[] | null = null;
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

  // CV V2 Filters, Calibration & State Machine
  private leftShoulderFilter = new TemporalLandmarkFilter();
  private rightShoulderFilter = new TemporalLandmarkFilter();
  private swordShoulderFilter = new TemporalLandmarkFilter();
  private swordElbowFilter = new TemporalLandmarkFilter();
  private swordWristFilter = new TemporalLandmarkFilter();
  private offShoulderFilter = new TemporalLandmarkFilter();
  private offWristFilter = new TemporalLandmarkFilter();
  private handWristFilter = new TemporalLandmarkFilter();
  private calibrationTracker = new AdaptiveCalibrationTracker(14);
  private gestureFsm = new GestureStateMachine(0.45, 310);

  private state: VisionStateSnapshot = createDefaultVisionSnapshot();

  public recalibrate(): void {
    this.calibrationTracker.reset(true);
    this.gestureFsm.reset();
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
    return 1.6 / Math.max(0.65, sens);
  }

  private updateOverallConfidence(handConf: number, poseConf: number): number {
    if (handConf > 0.05 && poseConf > 0.05) {
      return Math.min(1, handConf * 0.45 + poseConf * 0.55);
    }
    return Math.min(1, Math.max(handConf, poseConf));
  }

  private drawPipOverlay() {
    const canvas = this.canvasEl;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Draw calibrated neutral guide line vertically
    const cal = this.state.calibration;
    ctx.strokeStyle = cal.calibrated ? 'rgba(56, 189, 248, 0.35)' : 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(cal.neutralCenterX * w, 8);
    ctx.lineTo(cal.neutralCenterX * w, h - 20);
    ctx.stroke();
    ctx.setLineDash([]);

    // 0. Draw Upper-Body Torso Skeleton (Shoulders, Spine & Hips)
    if (this.latestTorsoSkeleton) {
      const { leftShoulder, rightShoulder, leftHip, rightHip, nose } = this.latestTorsoSkeleton;
      const torsoColor =
        this.state.tiltMoveDir > 0.15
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
      const sMidY = (leftShoulder.y + rightShoulder.y) * 0.5;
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

    // 2. Draw Sword Arm Skeleton (Shoulder -> Elbow -> Wrist in Amber)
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
        ctx.arc(pt.x * w, pt.y * h, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Draw Hand Landmarks
    if (this.latestHandLandmarks) {
      ctx.fillStyle = this.state.isShieldRaised
        ? '#38bdf8'
        : this.state.isFist
        ? '#f43f5e'
        : '#fbbf24';
      for (const pt of this.latestHandLandmarks) {
        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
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
        maxNumHands: 1,
        modelComplexity: 0,
        minDetectionConfidence: 0.62,
        minTrackingConfidence: 0.62,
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
        const landmarks = res.multiHandLandmarks?.[0] ?? null;
        const rawHandConf = res.multiHandedness?.[0]?.score ?? (landmarks ? 0.72 : 0);
        this.latestHandLandmarks = landmarks;
        const nowMs = performance.now();
        const handDt = Math.max(0.016, (nowMs - this.lastHandMs) / 1000);
        this.lastHandMs = nowMs;

        const handPose = classifyHandPose(
          landmarks,
          rawHandConf,
          { isFist: this.prevFist, isOpenPalm: this.prevOpenPalm },
          0.52
        );

        const smoothedHandWrist = handPose.valid
          ? this.handWristFilter.update(landmarks?.[0], handDt)
          : undefined;
        if (!handPose.valid) {
          this.handWristFilter.reset();
        }

        const totalConf = this.updateOverallConfidence(
          handPose.valid ? handPose.confidence : 0,
          this.state.poseConfidence
        );

        if (!landmarks || !handPose.valid) {
          this.prevFist = false;
          this.prevOpenPalm = false;
          this.prevHandWrist = null;
          this.state = {
            ...this.state,
            active: true,
            modelsReady: true,
            isFist: false,
            isOpenPalm: false,
            handConfidence: handPose.valid ? handPose.confidence : 0,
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

        const justClosedFist = handPose.isFist && !this.prevFist;
        this.prevFist = handPose.isFist;
        this.prevOpenPalm = handPose.isOpenPalm;

        // Measure hand wrist speed using smoothed wrist landmarks
        let handSpeed = this.state.armTarget.armSpeed;
        if (smoothedHandWrist && this.prevHandWrist) {
          const hs =
            Math.hypot(
              smoothedHandWrist.x - this.prevHandWrist.x,
              smoothedHandWrist.y - this.prevHandWrist.y
            ) / handDt;
          handSpeed = Math.max(handSpeed, hs);
        }
        if (smoothedHandWrist) {
          this.prevHandWrist = { x: smoothedHandWrist.x, y: smoothedHandWrist.y };
        }

        const gesture = evaluateArmGestures({
          swordShoulder: this.latestArmPoints?.shoulder,
          swordWrist: this.latestArmPoints?.wrist,
          offShoulder: this.latestOffArmPoints?.shoulder,
          offWrist: this.latestOffArmPoints?.wrist,
          handWrist: smoothedHandWrist,
          armSpeed: handSpeed,
          isOpenPalm: handPose.isOpenPalm,
          isFist: handPose.isFist,
          justClosedFist,
          confidence: totalConf,
          minConfidence: 0.42,
          swingSpeedThreshold: this.computeSwingSpeedThreshold(),
        });

        const fsmOut = this.gestureFsm.step({
          nowMs,
          confidence: totalConf,
          isShieldCandidate: gesture.isShieldRaised,
          isStrikeCandidate: gesture.shouldSwing,
        });

        if (fsmOut.shouldTriggerStrike) {
          this.pendingAttackEdge = true;
        }

        this.state = {
          ...this.state,
          active: true,
          modelsReady: true,
          isFist: handPose.isFist,
          isOpenPalm: handPose.isOpenPalm,
          handConfidence: handPose.confidence,
          trackingConfidence: totalConf,
          isShieldRaised: fsmOut.isShieldRaised,
          gestureState: fsmOut.state,
          statusText: fsmOut.shouldTriggerStrike || fsmOut.state === 'STRIKE'
            ? 'Ayun Lengan · Tebas!'
            : fsmOut.isShieldRaised
            ? 'Angkat Tangan · Perisai!'
            : !this.state.calibration.calibrated
            ? 'Kalibrasi Pose Netral...'
            : 'Siap Bertarung',
          statusTone: fsmOut.shouldTriggerStrike || fsmOut.state === 'STRIKE'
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

        const moveDir = poseConf >= 0.4 ? computeCombinedBodyMoveDir(lateralDir, depthDir) : 0;
        this.state.tiltMoveDir = moveDir;
        this.state.poseConfidence = poseConf;
        this.state.trackingConfidence = totalConf;
        this.state.shoulderCenterX = shoulderCenterX;
        this.state.calibration = calState;

        if (depthDir > 0.15) {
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
          const armTarget = computeArmTrackingAngles(
            shoulder,
            elbow,
            wrist,
            handWrist,
            handIndex,
            this.prevArmWrist,
            poseDt
          );
          this.prevArmWrist = { x: wrist.x, y: wrist.y };
          this.state.armTarget = armTarget;

          const gesture = evaluateArmGestures({
            swordShoulder: shoulder,
            swordWrist: wrist,
            offShoulder: this.latestOffArmPoints?.shoulder,
            offWrist: this.latestOffArmPoints?.wrist,
            handWrist,
            armSpeed: armTarget.armSpeed,
            isOpenPalm: this.state.isOpenPalm,
            isFist: this.state.isFist,
            justClosedFist: false,
            confidence: totalConf,
            minConfidence: 0.42,
            swingSpeedThreshold: this.computeSwingSpeedThreshold(),
          });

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
            this.state.statusText = 'Ayun Lengan · Tebas!';
            this.state.statusTone = 'attack';
          } else if (fsmOut.state === 'STRIKE') {
            this.state.statusText = 'Ayun Lengan · Tebas!';
            this.state.statusTone = 'attack';
          } else if (fsmOut.isShieldRaised) {
            this.state.statusText = 'Angkat Tangan · Perisai!';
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
          this.state.isShieldRaised = this.state.isOpenPalm && totalConf >= 0.45;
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
    this.pendingAttackEdge = false;
    this.prevArmWrist = null;
    this.prevHandWrist = null;
    this.latestArmPoints = null;
    this.latestOffArmPoints = null;
    this.latestTorsoSkeleton = null;
    this.latestHandLandmarks = null;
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
