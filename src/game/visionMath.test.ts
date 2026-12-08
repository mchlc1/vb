import test from 'node:test';
import assert from 'node:assert/strict';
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
  type Landmark2D,
} from './visionMath';

function makeHandLandmarks(tipMultiplier: number): Landmark2D[] {
  const lm: Landmark2D[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
  lm[0] = { x: 0.5, y: 0.8 };
  lm[9] = { x: 0.5, y: 0.65 }; // palmScale = 0.15

  const fingerX = [0.42, 0.48, 0.53, 0.58];
  const pipIndices = [6, 10, 14, 18];
  const tipIndices = [8, 12, 16, 20];
  for (let i = 0; i < 4; i++) {
    const pipDist = 0.15 * 1.4;
    const tipDist = 0.15 * tipMultiplier;
    lm[pipIndices[i]] = { x: fingerX[i], y: 0.8 - pipDist };
    lm[tipIndices[i]] = { x: fingerX[i], y: 0.8 - tipDist };
  }
  return lm;
}

test('computeBodyMoveDir moves backward (left/-1) when body leans left and forward (right/+1) when body leans right', () => {
  // Centered within deadzone -> 0
  assert.equal(computeBodyMoveDir(0.5), 0);
  assert.equal(computeBodyMoveDir(0.53), 0);

  // Mirrored webcam: leaning LEFT in self-view means rawX > 0.5 -> negative (MUNDUR)
  const leftDir = computeBodyMoveDir(0.72);
  assert.ok(leftDir < 0, `Expected negative moveDir when body leans left, got ${leftDir}`);

  // Mirrored webcam: leaning RIGHT in self-view means rawX < 0.5 -> positive (MAJU)
  const rightDir = computeBodyMoveDir(0.28);
  assert.ok(rightDir > 0, `Expected positive moveDir when body leans right, got ${rightDir}`);

  // Custom calibrated neutralCenterX (e.g. user sits slightly left at rawX=0.62)
  assert.equal(computeBodyMoveDir(0.62, 0.05, 0.62), 0);
  assert.ok(computeBodyMoveDir(0.45, 0.05, 0.62) > 0);
});

test('computeSkeletonForwardDir detects skeleton stepping/leaning forward toward camera as +1 (Maju) and back as -1 (Mundur)', () => {
  const baselineWidth = 0.25;

  // Neutral distance -> 0
  const neutral = computeSkeletonForwardDir({
    leftShoulder: { x: 0.62, y: 0.4, z: 0 },
    rightShoulder: { x: 0.37, y: 0.4, z: 0 },
    baselineShoulderWidth: baselineWidth,
  });
  assert.equal(neutral, 0);

  // Stepping closer to camera (shoulder width expands from 0.25 -> 0.33) -> positive Maju
  const stepForward = computeSkeletonForwardDir({
    leftShoulder: { x: 0.665, y: 0.4, z: 0 },
    rightShoulder: { x: 0.335, y: 0.4, z: 0 },
    baselineShoulderWidth: baselineWidth,
  });
  assert.ok(stepForward > 0.5, `Expected positive forward moveDir when skeleton steps closer, got ${stepForward}`);

  // Stepping back away from camera (shoulder width shrinks from 0.25 -> 0.18) -> negative Mundur
  const stepBack = computeSkeletonForwardDir({
    leftShoulder: { x: 0.59, y: 0.4, z: 0 },
    rightShoulder: { x: 0.41, y: 0.4, z: 0 },
    baselineShoulderWidth: baselineWidth,
  });
  assert.ok(stepBack < -0.5, `Expected negative moveDir when skeleton steps back, got ${stepBack}`);

  // Leaning torso forward toward camera (shoulders significantly closer in Z than hips) -> positive Maju
  const leanForward = computeSkeletonForwardDir({
    leftShoulder: { x: 0.625, y: 0.4, z: -0.32, visibility: 0.9 },
    rightShoulder: { x: 0.375, y: 0.4, z: -0.32, visibility: 0.9 },
    leftHip: { x: 0.6, y: 0.78, z: 0.02, visibility: 0.9 },
    rightHip: { x: 0.4, y: 0.78, z: 0.02, visibility: 0.9 },
    baselineShoulderWidth: baselineWidth,
  });
  assert.ok(leanForward > 0.5, `Expected positive forward moveDir when torso leans toward camera, got ${leanForward}`);

  // Combined movement stays clamped to [-1, 1]
  assert.equal(computeCombinedBodyMoveDir(0.7, 0.8), 1);
  assert.equal(computeCombinedBodyMoveDir(-0.7, -0.8), -1);
});

test('computeArmTrackingAngles raises sword arm when wrist is high and lowers when wrist is low', () => {
  const shoulder = { x: 0.6, y: 0.45 };
  const elbow = { x: 0.5, y: 0.42 };

  // High raised wrist (y = 0.20)
  const raised = computeArmTrackingAngles(shoulder, elbow, { x: 0.42, y: 0.2 });
  // Lowered wrist (y = 0.72)
  const lowered = computeArmTrackingAngles(shoulder, elbow, { x: 0.42, y: 0.72 });

  assert.equal(raised.hasArm, true);
  assert.ok(
    raised.shoulderPitch < lowered.shoulderPitch,
    `Raised arm (${raised.shoulderPitch}) should pitch higher (more negative) than lowered arm (${lowered.shoulderPitch})`
  );
});

test('computeArmTrackingAngles measures wrist velocity and forward Z-thrust velocity', () => {
  const shoulder = { x: 0.6, y: 0.45 };
  const elbow = { x: 0.5, y: 0.45 };
  const res = computeArmTrackingAngles(
    shoulder,
    elbow,
    { x: 0.35, y: 0.55 },
    undefined,
    undefined,
    { x: 0.55, y: 0.35 },
    0.033
  );
  assert.ok(res.armSpeed > 5, `Expected brisk armSpeed > 5, got ${res.armSpeed}`);

  // Forward thrust toward camera (Z drops from -0.05 to -0.22 cleanly)
  const thrustRes = computeArmTrackingAngles(
    shoulder,
    elbow,
    { x: 0.45, y: 0.45, z: -0.22 },
    undefined,
    undefined,
    { x: 0.45, y: 0.45, z: -0.05 },
    0.033
  );
  assert.ok(thrustRes.armSpeed > 3.5, `Expected forward Z thrust armSpeed > 3.5, got ${thrustRes.armSpeed}`);
});

test('evaluateArmGestures raises shield when hand/arm or off-hand palm is held and swings sword on brisk arm swing', () => {
  // 1. Hand raised steady above shoulder -> shield raised, no sword swing
  const raisedShield = evaluateArmGestures({
    swordShoulder: { x: 0.6, y: 0.5 },
    swordWrist: { x: 0.55, y: 0.3 },
    armSpeed: 0.2,
    isOpenPalm: false,
    isFist: false,
    justClosedFist: false,
  });
  assert.equal(raisedShield.isShieldRaised, true);
  assert.equal(raisedShield.shouldSwing, false);

  // 2. Brisk arm swing (even without closed fist!) -> sword swings, single-arm shield drops
  const swingingArm = evaluateArmGestures({
    swordShoulder: { x: 0.6, y: 0.5 },
    swordWrist: { x: 0.38, y: 0.48 },
    armSpeed: 2.3,
    isOpenPalm: false,
    isFist: false,
    justClosedFist: false,
  });
  assert.equal(swingingArm.shouldSwing, true);
  assert.equal(swingingArm.isShieldRaised, false);

  // 3. Off-arm raised while sword arm rests low -> shield raised
  const offArmGuard = evaluateArmGestures({
    swordShoulder: { x: 0.6, y: 0.5 },
    swordWrist: { x: 0.5, y: 0.72 },
    offShoulder: { x: 0.4, y: 0.5 },
    offWrist: { x: 0.35, y: 0.28, visibility: 0.9 },
    armSpeed: 0.3,
    isOpenPalm: false,
    isFist: false,
    justClosedFist: false,
  });
  assert.equal(offArmGuard.isShieldRaised, true);
  assert.equal(offArmGuard.shouldSwing, false);

  // 4. Dual-hand off-hand open palm raises shield immediately
  const dualHandGuard = evaluateArmGestures({
    swordShoulder: { x: 0.6, y: 0.5 },
    swordWrist: { x: 0.5, y: 0.7 },
    armSpeed: 0.4,
    isOpenPalm: false,
    offHandOpenPalm: true,
    isFist: true,
    justClosedFist: false,
  });
  assert.equal(dualHandGuard.isShieldRaised, true);

  // 5. Low tracking confidence suppresses false-positive gestures
  const lowConf = evaluateArmGestures({
    swordShoulder: { x: 0.6, y: 0.5 },
    swordWrist: { x: 0.38, y: 0.48 },
    armSpeed: 3.5,
    isOpenPalm: true,
    isFist: true,
    justClosedFist: true,
    confidence: 0.2,
    minConfidence: 0.42,
  });
  assert.equal(lowConf.isShieldRaised, false);
  assert.equal(lowConf.shouldSwing, false);
});

test('TemporalLandmarkFilter attenuates micro-jitter while preserving fast swings', () => {
  const filter = new TemporalLandmarkFilter();
  filter.update({ x: 0.5, y: 0.5 }, 0.033);

  // Small 0.015 jitter spike should be damped heavily
  const damped = filter.update({ x: 0.515, y: 0.515 }, 0.033)!;
  assert.ok(damped.x < 0.51, `Expected micro-jitter damped below 0.51, got ${damped.x}`);

  // Large rapid swing displacement should track closely without heavy lag
  const fastSwing = filter.update({ x: 0.85, y: 0.5 }, 0.033)!;
  assert.ok(fastSwing.x > 0.72, `Expected fast swing to respond past 0.72, got ${fastSwing.x}`);
});

test('classifyHandPose distinguishes fist vs open palm with confidence gating', () => {
  const fistLm = makeHandLandmarks(1.0); // tips curled below PIP (1.4)
  const openLm = makeHandLandmarks(2.1); // tips extended well past PIP (1.4)

  const fistRes = classifyHandPose(fistLm, 0.88);
  assert.equal(fistRes.valid, true);
  assert.equal(fistRes.isFist, true);
  assert.equal(fistRes.isOpenPalm, false);

  const palmRes = classifyHandPose(openLm, 0.88);
  assert.equal(palmRes.valid, true);
  assert.equal(palmRes.isOpenPalm, true);
  assert.equal(palmRes.isFist, false);

  // Low confidence rejects classification safely
  const rejected = classifyHandPose(openLm, 0.3, { isFist: false, isOpenPalm: false }, 0.52);
  assert.equal(rejected.valid, false);
  assert.equal(rejected.isOpenPalm, false);
  assert.equal(rejected.isFist, false);
});

test('AdaptiveCalibrationTracker calibrates neutral pose & baseline width and preserves sensitivity on reset', () => {
  const tracker = new AdaptiveCalibrationTracker(6);
  tracker.setSwingSensitivity(1.3);

  for (let i = 0; i < 6; i++) {
    tracker.update({ x: 0.7, y: 0.42, visibility: 0.9 }, { x: 0.46, y: 0.42, visibility: 0.9 }, 0.9);
  }

  const cal = tracker.getState();
  assert.equal(cal.calibrated, true);
  assert.equal(cal.progress, 1);
  assert.ok(Math.abs(cal.neutralCenterX - 0.58) < 0.01);
  assert.ok(Math.abs(cal.baselineShoulderWidth - 0.24) < 0.01);
  assert.equal(cal.swingSensitivity, 1.3);

  tracker.reset(true);
  const resetCal = tracker.getState();
  assert.equal(resetCal.calibrated, false);
  assert.equal(resetCal.progress, 0);
  assert.equal(resetCal.swingSensitivity, 1.3);
});

test('GestureStateMachine enforces guard hysteresis, strike cooldown, and low-confidence safety', () => {
  const fsm = new GestureStateMachine(0.45, 310);

  // 1st guard frame builds consistency; 2nd raises GUARD
  const g1 = fsm.step({ nowMs: 100, confidence: 0.85, isShieldCandidate: true, isStrikeCandidate: false });
  assert.equal(g1.state, 'IDLE');
  assert.equal(g1.isShieldRaised, false);

  const g2 = fsm.step({ nowMs: 133, confidence: 0.85, isShieldCandidate: true, isStrikeCandidate: false });
  assert.equal(g2.state, 'GUARD');
  assert.equal(g2.isShieldRaised, true);

  // Strike triggers once and blocks repeat swings during 310ms cooldown
  const s1 = fsm.step({ nowMs: 200, confidence: 0.85, isShieldCandidate: false, isStrikeCandidate: true });
  assert.equal(s1.state, 'STRIKE');
  assert.equal(s1.shouldTriggerStrike, true);

  const blockedCooldown = fsm.step({
    nowMs: 350,
    confidence: 0.85,
    isShieldCandidate: false,
    isStrikeCandidate: true,
  });
  assert.equal(blockedCooldown.state, 'COOLDOWN');
  assert.equal(blockedCooldown.shouldTriggerStrike, false);

  // After cooldown elapses (> 310ms), strike can fire again
  const s2 = fsm.step({ nowMs: 560, confidence: 0.85, isShieldCandidate: false, isStrikeCandidate: true });
  assert.equal(s2.state, 'STRIKE');
  assert.equal(s2.shouldTriggerStrike, true);

  // Compute pose confidence helper sanity
  assert.ok(computePoseConfidence([{ x: 0.5, y: 0.5, visibility: 0.9 }, { x: 0.4, y: 0.5, visibility: 0.7 }]) > 0.75);
});

test('classifyCvStrike & classifyCvGuardDirection resolve directional attack patterns and guard heights', () => {
  const horizMid = classifyCvStrike({ vx: 2.2, vy: 0.15, wristY: 0.47, shoulderY: 0.48 });
  assert.equal(horizMid.pattern, 'horizontal');
  assert.equal(horizMid.direction, 'mid');

  const vertHigh = classifyCvStrike({ vx: 0.2, vy: 2.3, wristY: 0.25, shoulderY: 0.48 });
  assert.equal(vertHigh.pattern, 'vertical');
  assert.equal(vertHigh.direction, 'high');

  const diagLow = classifyCvStrike({ vx: 1.5, vy: 1.3, wristY: 0.65, shoulderY: 0.48 });
  assert.equal(diagLow.pattern, 'diagonal');
  assert.equal(diagLow.direction, 'low');

  const forwardThrust = classifyCvStrike({ vx: 0.2, vy: 0.1, vz: -2.4, wristY: 0.48, shoulderY: 0.48 });
  assert.equal(forwardThrust.pattern, 'thrust');

  assert.equal(classifyCvGuardDirection(0.28, 0.48, 0.26), 'high');
  assert.equal(classifyCvGuardDirection(0.47, 0.48, 0.26), 'mid');
  assert.equal(classifyCvGuardDirection(0.62, 0.48, 0.26), 'low');
});

test('computeCvEvadeAndStrafe detects controlled sidestep and crisp torso slip evade', () => {
  const neutral = computeCvEvadeAndStrafe({
    leftShoulder: { x: 0.62, y: 0.42 },
    rightShoulder: { x: 0.38, y: 0.42 },
    prevCenterX: 0.5,
    dtSec: 0.033,
  });
  assert.equal(neutral.strafeDir, 0);
  assert.equal(neutral.shouldEvade, false);

  const gentleTilt = computeCvEvadeAndStrafe({
    leftShoulder: { x: 0.62, y: 0.46 },
    rightShoulder: { x: 0.38, y: 0.415 },
    prevCenterX: 0.5,
    dtSec: 0.033,
  });
  assert.ok(gentleTilt.strafeDir > 0.2, `Expected sidestep strafeDir > 0.2, got ${gentleTilt.strafeDir}`);
  assert.equal(gentleTilt.shouldEvade, false);

  const crispSlip = computeCvEvadeAndStrafe({
    leftShoulder: { x: 0.62, y: 0.5 },
    rightShoulder: { x: 0.38, y: 0.4 },
    prevCenterX: 0.5,
    dtSec: 0.033,
  });
  assert.equal(crispSlip.shouldEvade, true);
});


