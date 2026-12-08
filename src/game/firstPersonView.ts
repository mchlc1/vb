import * as THREE from 'three';
import { getPhaseProgress, type FighterState } from './combatEngine';
import { getCharacterSpec, type CharacterId } from './characters';
import { getWeaponSpec, type WeaponId } from './weapons';
import { type ArmTrackingTarget } from './visionMath';

export interface FirstPersonViewmodel {
  root: THREE.Group;
  update: (
    fighter: FighterState,
    dt: number,
    elapsed: number,
    visible: boolean,
    armOverride?: ArmTrackingTarget
  ) => void;
  dispose: () => void;
}

export function createFirstPersonViewmodel(
  armorBump: THREE.Texture,
  scutumMap: THREE.Texture,
  tamengMap: THREE.Texture
): FirstPersonViewmodel {
  const root = new THREE.Group();
  root.visible = false;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc58f68, roughness: 0.78, metalness: 0.02 })
  );
  const sleeveMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.86, metalness: 0.03 })
  );
  const bracerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b2b16,
      roughness: 0.65,
      metalness: 0.14,
      bumpMap: armorBump,
      bumpScale: 0.014,
    })
  );
  const trimArmorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb68a46,
      roughness: 0.24,
      metalness: 0.86,
      bumpMap: armorBump,
      bumpScale: 0.012,
    })
  );
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.78, metalness: 0.04 })
  );
  const darkWrapMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x161414, roughness: 0.85, metalness: 0.04 })
  );
  const bladeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      emissive: 0x3b2a14,
      emissiveIntensity: 0.14,
      roughness: 0.14,
      metalness: 0.96,
    })
  );

  // Right Hand & Forearm Assembly
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.28, -0.26, -0.44);
  root.add(rightArmPivot);

  const rShoulderSilhouette = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.068, 10, 8)),
    sleeveMat
  );
  rShoulderSilhouette.position.set(0.06, -0.065, 0.39);
  rightArmPivot.add(rShoulderSilhouette);

  const rSleeve = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.062, 0.3, 10)), sleeveMat);
  rSleeve.rotation.x = Math.PI / 2;
  rSleeve.position.set(0.035, -0.045, 0.25);
  rightArmPivot.add(rSleeve);

  const rBracer = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.052, 0.22, 10)), bracerMat);
  rBracer.rotation.x = Math.PI / 2;
  rBracer.position.set(0.01, -0.02, 0.06);
  rightArmPivot.add(rBracer);

  const rHand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.08, 0.095)), skinMat);
  rHand.position.set(0, 0, -0.04);
  rightArmPivot.add(rHand);

  // Weapon Mount pointing forward-up in local -Z camera space
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, 0.02, -0.06);
  // Orient weapon +Y axis forward-up along -Z
  weaponPivot.rotation.set(-Math.PI * 0.34, 0.08, 0.16);
  rightArmPivot.add(weaponPivot);

  const grip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.024, 0.22, 10)), darkWrapMat);
  weaponPivot.add(grip);

  // --- 10 First-Person Weapon Meshes ---
  const katanaGroup = new THREE.Group();
  katanaGroup.visible = false;
  weaponPivot.add(katanaGroup);
  const kKashira = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.026, 0.04, 8)), trimArmorMat);
  kKashira.position.y = -0.14;
  katanaGroup.add(kKashira);
  const kTsuka = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.024, 0.24, 8)), darkWrapMat);
  katanaGroup.add(kTsuka);
  const kTsuba = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.056, 0.056, 0.015, 14)), trimArmorMat);
  kTsuba.position.y = 0.13;
  katanaGroup.add(kTsuba);
  // Single seamless curved katana blade (sori curve + kissaki point)
  const kBladeShape = new THREE.Shape();
  kBladeShape.moveTo(0.0, 0.135);
  kBladeShape.quadraticCurveTo(0.032, 0.56, 0.074, 0.99);
  kBladeShape.lineTo(0.095, 1.07);
  kBladeShape.lineTo(0.044, 0.99);
  kBladeShape.quadraticCurveTo(0.002, 0.56, -0.028, 0.135);
  kBladeShape.closePath();
  const kBladeGeo = trackGeo(
    new THREE.ExtrudeGeometry(kBladeShape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.0025,
      bevelSize: 0.002,
      bevelSegments: 2,
      curveSegments: 16,
    })
  );
  kBladeGeo.translate(0, 0, -0.004);
  const kBladeMesh = new THREE.Mesh(kBladeGeo, bladeMat);
  kBladeMesh.rotation.y = Math.PI / 2;
  katanaGroup.add(kBladeMesh);

  const yariGroup = new THREE.Group();
  yariGroup.visible = false;
  weaponPivot.add(yariGroup);
  const yShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.022, 1.55, 8)), woodMat);
  yShaft.position.y = 0.36;
  yariGroup.add(yShaft);
  const yCollar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.025, 0.12, 8)), trimArmorMat);
  yCollar.position.y = 1.12;
  yariGroup.add(yCollar);
  const yCross = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.024, 0.028, 0.12)), trimArmorMat);
  yCross.position.y = 1.17;
  yariGroup.add(yCross);
  const yBlade = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.04, 0.36, 4)), bladeMat);
  yBlade.scale.set(0.38, 1, 1.15);
  yBlade.position.y = 1.38;
  yariGroup.add(yBlade);

  const gladiusGroup = new THREE.Group();
  weaponPivot.add(gladiusGroup);
  const gPommel = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.038, 8, 8)), trimArmorMat);
  gPommel.position.y = -0.11;
  gladiusGroup.add(gPommel);
  const gGuard = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.056, 10, 8)), trimArmorMat);
  gGuard.scale.set(1.2, 0.6, 1.0);
  gGuard.position.y = 0.12;
  gladiusGroup.add(gGuard);
  const gBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.72, 0.068)), bladeMat);
  gBlade.position.y = 0.49;
  gladiusGroup.add(gBlade);
  const gTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.036, 0.16, 4)), bladeMat);
  gTip.rotation.y = Math.PI / 4;
  gTip.position.y = 0.92;
  gladiusGroup.add(gTip);

  const sicaGroup = new THREE.Group();
  sicaGroup.visible = false;
  weaponPivot.add(sicaGroup);
  const sGuard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.03, 0.14)), trimArmorMat);
  sGuard.position.y = 0.12;
  sicaGroup.add(sGuard);
  const sLow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.016, 0.36, 0.06)), bladeMat);
  sLow.position.y = 0.3;
  sicaGroup.add(sLow);
  const sHigh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.016, 0.38, 0.054)), bladeMat);
  sHigh.position.set(0, 0.61, -0.075);
  sHigh.rotation.x = -0.38;
  sicaGroup.add(sHigh);

  const tridentGroup = new THREE.Group();
  tridentGroup.visible = false;
  weaponPivot.add(tridentGroup);
  const tShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.022, 1.45, 8)), woodMat);
  tShaft.position.y = 0.34;
  tridentGroup.add(tShaft);
  const tBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.04, 0.32)), trimArmorMat);
  tBar.position.y = 1.08;
  tridentGroup.add(tBar);
  for (const tz of [-0.13, 0, 0.13]) {
    const tine = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.022, 0.3, 4)), bladeMat);
    tine.position.set(0, tz === 0 ? 1.26 : 1.22, tz);
    tridentGroup.add(tine);
  }

  const hastaGroup = new THREE.Group();
  hastaGroup.visible = false;
  weaponPivot.add(hastaGroup);
  const hShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.024, 1.42, 8)), woodMat);
  hShaft.position.y = 0.34;
  hastaGroup.add(hShaft);
  const hHead = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.058, 0.34, 4)), bladeMat);
  hHead.scale.set(0.42, 1, 1.2);
  hHead.position.y = 1.22;
  hastaGroup.add(hHead);

  const kerisGroup = new THREE.Group();
  kerisGroup.visible = false;
  weaponPivot.add(kerisGroup);
  const krGanja = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.022, 0.035, 0.11)), bladeMat);
  krGanja.position.y = 0.13;
  kerisGroup.add(krGanja);
  [-0.018, 0.018, -0.014, 0.012].forEach((lz, i) => {
    const seg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.014, 0.125, 0.044)), bladeMat);
    seg.position.set(0, 0.21 + i * 0.1, lz);
    seg.rotation.x = lz > 0 ? -0.2 : 0.2;
    kerisGroup.add(seg);
  });
  const krTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.022, 0.14, 4)), bladeMat);
  krTip.position.y = 0.68;
  kerisGroup.add(krTip);

  const golokGroup = new THREE.Group();
  golokGroup.visible = false;
  weaponPivot.add(golokGroup);
  const goBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.62, 0.095)), bladeMat);
  goBlade.position.set(0, 0.44, -0.015);
  goBlade.rotation.x = 0.06;
  golokGroup.add(goBlade);
  const goTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.052, 0.15, 4)), bladeMat);
  goTip.scale.set(0.32, 1, 1);
  goTip.position.set(0, 0.8, -0.035);
  goTip.rotation.x = 0.22;
  golokGroup.add(goTip);

  const pedangGroup = new THREE.Group();
  pedangGroup.visible = false;
  weaponPivot.add(pedangGroup);
  const peGuard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.038, 0.028, 0.15)), trimArmorMat);
  peGuard.position.y = 0.12;
  pedangGroup.add(peGuard);
  const peBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.016, 0.82, 0.065)), bladeMat);
  peBlade.position.set(0, 0.54, -0.012);
  pedangGroup.add(peBlade);
  const peTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.036, 0.18, 4)), bladeMat);
  peTip.position.set(0, 1.02, -0.02);
  pedangGroup.add(peTip);

  const tombakGroup = new THREE.Group();
  tombakGroup.visible = false;
  weaponPivot.add(tombakGroup);
  const tbShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.024, 1.48, 8)), woodMat);
  tbShaft.position.y = 0.36;
  tombakGroup.add(tbShaft);
  const tbHead = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.056, 0.36, 4)), bladeMat);
  tbHead.scale.set(0.42, 1, 1.25);
  tbHead.position.y = 1.25;
  tombakGroup.add(tbHead);

  const weaponGroups: Record<WeaponId, THREE.Group> = {
    gladius: gladiusGroup,
    sica: sicaGroup,
    trident: tridentGroup,
    hasta: hastaGroup,
    keris: kerisGroup,
    golok: golokGroup,
    pedang: pedangGroup,
    tombak: tombakGroup,
    katana: katanaGroup,
    yari: yariGroup,
  };

  // Left Support Hand / Shield Arm (Rome & Majapahit carry shield; Sengoku holds second grip / deflect stance)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.32, -0.34, -0.48);
  root.add(leftArmPivot);

  const lShoulderSilhouette = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.07, 10, 8)),
    sleeveMat
  );
  lShoulderSilhouette.position.set(-0.065, -0.065, 0.36);
  leftArmPivot.add(lShoulderSilhouette);

  const lSleeve = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.064, 0.076, 0.32, 10)), sleeveMat);
  lSleeve.rotation.x = Math.PI / 2;
  lSleeve.position.set(-0.04, -0.04, 0.22);
  leftArmPivot.add(lSleeve);

  const lBracer = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.048, 0.058, 0.22, 10)), bracerMat);
  lBracer.rotation.x = Math.PI / 2;
  lBracer.position.set(-0.02, -0.02, 0.06);
  leftArmPivot.add(lBracer);

  const lHand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.08, 0.095)), skinMat);
  lHand.position.set(0, 0, -0.04);
  leftArmPivot.add(lHand);

  const shieldMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: scutumMap,
      transparent: true,
      opacity: 0.94,
      roughness: 0.56,
      metalness: 0.12,
      side: THREE.DoubleSide,
    })
  );
  const shieldMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.56, 14, 1, true, -Math.PI * 0.26, Math.PI * 0.52)),
    shieldMat
  );
  shieldMesh.position.set(0.02, 0.06, -0.1);
  shieldMesh.rotation.set(0.18, Math.PI * 0.92, 0.08);
  leftArmPivot.add(shieldMesh);

  // 3D First-Person Weapon Slash Trail Arc
  const fpSlashGeo = trackGeo(
    new THREE.RingGeometry(0.46, 0.62, 26, 1, -Math.PI * 0.42, Math.PI * 0.84)
  );
  const fpSlashMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const fpSlashMesh = new THREE.Mesh(fpSlashGeo, fpSlashMat);
  fpSlashMesh.position.set(0, -0.08, -0.78);
  root.add(fpSlashMesh);

  let activeCharId: CharacterId | null = null;
  let activeWeaponId: WeaponId = 'gladius';
  let activeEra: 'rome' | 'majapahit' | 'sengoku' = 'rome';
  let hasShield = true;

  const fpVel = {
    rx: 0,
    ry: 0,
    rz: 0,
    rrx: 0,
    rry: 0,
    rrz: 0,
    lx: 0,
    ly: 0,
    lz: 0,
    lrx: 0,
    lry: 0,
    lrz: 0,
    lagX: 0,
    lagZ: 0,
  };
  let prevRRotX = 0;
  let prevRRotZ = 0;
  let curLagX = 0;
  let curLagZ = 0;

  const smoothDampFp = (
    cur: number,
    target: number,
    key: keyof typeof fpVel,
    smoothTime: number,
    dt: number
  ): number => {
    const safeDt = Math.max(0.0001, Math.min(0.05, dt));
    const st = Math.max(0.008, smoothTime);
    const omega = 2 / st;
    const x = omega * safeDt;
    const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const change = cur - target;
    const temp = (fpVel[key] + omega * change) * safeDt;
    fpVel[key] = (fpVel[key] - omega * temp) * exp;
    return target + (change + temp) * exp;
  };
  const smootherstep = (t: number): number => {
    const c = Math.max(0, Math.min(1, t));
    return c * c * c * (c * (c * 6 - 15) + 10);
  };

  const update = (
    fighter: FighterState,
    dt: number,
    elapsed: number,
    visible: boolean,
    armOverride?: ArmTrackingTarget
  ) => {
    root.visible = visible;
    if (!visible) return;

    if (fighter.character !== activeCharId) {
      activeCharId = fighter.character;
      const spec = getCharacterSpec(fighter.character);
      activeEra = spec.era;
      hasShield = spec.era !== 'sengoku' && spec.shieldScale > 0.01;
      skinMat.color.setHex(spec.skinColor);
      sleeveMat.color.setHex(spec.tunicColor);
      bracerMat.color.setHex(spec.era === 'sengoku' ? spec.crestColor : spec.armorColor);
      trimArmorMat.color.setHex(spec.armorColor);
      shieldMesh.visible = hasShield;
      if (hasShield) {
        shieldMat.map = spec.era === 'majapahit' ? tamengMap : scutumMap;
        shieldMat.needsUpdate = true;
      }
    }

    if (fighter.weapon !== activeWeaponId) {
      weaponGroups[activeWeaponId].visible = false;
      activeWeaponId = fighter.weapon;
      weaponGroups[activeWeaponId].visible = true;
    }

    const weaponSpec = getWeaponSpec(fighter.weapon);
    const isThrustWeapon = weaponSpec.style === 'thrust';
    const pattern = fighter.attackPattern ?? (isThrustWeapon ? 'thrust' : 'horizontal');
    const isThrust = pattern === 'thrust';
    const isVertical = pattern === 'vertical';
    const isDiagonal = pattern === 'diagonal';
    const isHeavy = fighter.attackKind === 'heavy';
    const isBackhand = !isThrust && !isVertical && !isDiagonal && !isHeavy && fighter.comboStep === 1;
    const atkDir = fighter.attackDirection ?? 'mid';
    const guardDir = fighter.guardDirection ?? 'mid';
    const p = getPhaseProgress(fighter);

    const fz = fighter.vz ?? 0;
    const planarSpeed = Math.hypot(fighter.vx, fz);
    const speedNorm = Math.min(1, planarSpeed / 5.5);
    const walkSwayX = Math.cos(fighter.walkDistance * 3.5) * 0.016 * speedNorm;
    const walkSwayY = Math.abs(Math.sin(fighter.walkDistance * 3.5)) * 0.02 * speedNorm;
    const idleBreathY = Math.sin(elapsed * 2.2) * 0.006;
    const idleBreathRot = Math.cos(elapsed * 2.2) * 0.014;
    const strafeTilt = THREE.MathUtils.clamp(-(fighter.vx * 0.01 + fz * 0.018), -0.09, 0.09);
    const stopTimer = fighter.stopRecoveryTimer ?? 0;
    const stopDip = stopTimer > 0.01 ? Math.sin((stopTimer / 0.26) * Math.PI) : 0;

    // Default Right Weapon Pose
    const idleRPosX = isThrustWeapon ? 0.28 : 0.32;
    const idleRPosY = -0.27;
    const idleRPosZ = isThrustWeapon ? -0.48 : -0.44;
    const idleRRotX = isThrustWeapon ? 0.06 : 0.02;
    const idleRRotY = isThrustWeapon ? 0.04 : 0.06;
    const idleRRotZ = isThrustWeapon ? 0.02 : -0.08;

    let rPosX = idleRPosX;
    let rPosY = idleRPosY + idleBreathY - walkSwayY - stopDip * 0.028;
    let rPosZ = idleRPosZ - stopDip * 0.032;
    let rRotX = idleRRotX + idleBreathRot - stopDip * 0.08;
    let rRotY = idleRRotY;
    let rRotZ = idleRRotZ + strafeTilt;

    // Default Left Shield / Support Arm Pose
    let lPosX = activeEra === 'sengoku' ? -0.14 : -0.34;
    let lPosY = (activeEra === 'sengoku' ? -0.28 + idleBreathY : -0.36 + idleBreathY) - walkSwayY - stopDip * 0.02;
    let lPosZ = activeEra === 'sengoku' ? -0.42 : -0.5;
    let lRotX = activeEra === 'sengoku' ? 0.16 : stopDip * 0.04;
    let lRotY = activeEra === 'sengoku' ? 0.28 : 0;
    let lRotZ = strafeTilt * 0.6;
    let slashOpacity = 0;
    let slashRotZ = 0;

    if (fighter.phase === 'IDLE' && !fighter.isGuarding && armOverride?.hasArm) {
      rPosY += Math.max(-0.08, Math.min(0.1, (-armOverride.shoulderPitch - 0.5) * 0.12));
      rRotZ += armOverride.wristTwist * 0.35;
    }

    fpSlashMat.color.setHex(weaponSpec.slashColorHex);

    if ((fighter.evadeTimer ?? 0) > 0.01) {
      const slipPulse = Math.sin(Math.min(1, (fighter.evadeTimer ?? 0) / 0.24) * Math.PI);
      const slipSign = fighter.evadeDir || -1;
      rPosX += -slipSign * 0.14 * slipPulse;
      rPosY -= 0.05 * slipPulse;
      rRotZ += -slipSign * 0.26 * slipPulse;
      lPosX += -slipSign * 0.1 * slipPulse;
      lRotZ += -slipSign * 0.18 * slipPulse;
    } else if ((fighter.deflectTimer ?? 0) > 0.01) {
      const defPulse = Math.sin(Math.min(1, (fighter.deflectTimer ?? 0) / 0.28) * Math.PI);
      rPosX = 0.08 - 0.14 * defPulse;
      rPosY = -0.14 + 0.08 * defPulse;
      rPosZ = -0.52;
      rRotX = 0.28 * defPulse;
      rRotY = 0.42 * defPulse;
      rRotZ = 1.15 * defPulse;
      lPosX = -0.14;
      lPosY = -0.22;
      bladeMat.emissiveIntensity = 0.72 * defPulse + 0.25;
    } else if ((fighter.feintVisualTimer ?? 0) > 0.01 && fighter.phase === 'IDLE') {
      const checkPulse = Math.sin(Math.min(1, (fighter.feintVisualTimer ?? 0) / 0.28) * Math.PI);
      rPosX = THREE.MathUtils.lerp(idleRPosX, 0.36, checkPulse);
      rPosY = THREE.MathUtils.lerp(idleRPosY, -0.16, checkPulse);
      rPosZ = THREE.MathUtils.lerp(idleRPosZ, -0.34, checkPulse);
      rRotX = THREE.MathUtils.lerp(idleRRotX, 0.32, checkPulse);
      rRotZ = THREE.MathUtils.lerp(idleRRotZ, -0.42, checkPulse);
    }

    if (fighter.phase === 'WINDUP') {
      const w = smootherstep(p);
      const heavyScale = isHeavy ? 1.2 : 1.0;
      if (isThrust) {
        rPosX = THREE.MathUtils.lerp(idleRPosX, 0.34, w);
        rPosY = THREE.MathUtils.lerp(idleRPosY, atkDir === 'high' ? -0.15 : atkDir === 'low' ? -0.33 : -0.24, w);
        rPosZ = THREE.MathUtils.lerp(idleRPosZ, -0.22, w * heavyScale);
        rRotX = THREE.MathUtils.lerp(idleRRotX, atkDir === 'high' ? 0.16 : atkDir === 'low' ? -0.16 : 0.03, w);
        rRotY = THREE.MathUtils.lerp(idleRRotY, 0.08, w);
        rRotZ = THREE.MathUtils.lerp(idleRRotZ, 0.04, w);
      } else if (isVertical) {
        rPosX = THREE.MathUtils.lerp(idleRPosX, 0.06, w);
        rPosY = THREE.MathUtils.lerp(idleRPosY, 0.14, w);
        rPosZ = THREE.MathUtils.lerp(idleRPosZ, -0.34, w);
        rRotX = THREE.MathUtils.lerp(idleRRotX, 0.72 * heavyScale, w);
        rRotY = THREE.MathUtils.lerp(idleRRotY, 0.02, w);
        rRotZ = THREE.MathUtils.lerp(idleRRotZ, 0.04, w);
      } else if (isDiagonal) {
        rPosX = THREE.MathUtils.lerp(idleRPosX, 0.42, w);
        rPosY = THREE.MathUtils.lerp(idleRPosY, 0.06, w);
        rPosZ = THREE.MathUtils.lerp(idleRPosZ, -0.36, w);
        rRotX = THREE.MathUtils.lerp(idleRRotX, 0.52 * heavyScale, w);
        rRotY = THREE.MathUtils.lerp(idleRRotY, -0.32, w);
        rRotZ = THREE.MathUtils.lerp(idleRRotZ, -0.66 * heavyScale, w);
      } else if (isBackhand) {
        rPosX = THREE.MathUtils.lerp(idleRPosX, -0.24, w);
        rPosY = THREE.MathUtils.lerp(idleRPosY, atkDir === 'high' ? -0.05 : -0.22, w);
        rPosZ = THREE.MathUtils.lerp(idleRPosZ, -0.44, w);
        rRotX = THREE.MathUtils.lerp(idleRRotX, 0.36, w);
        rRotY = THREE.MathUtils.lerp(idleRRotY, 0.55, w);
        rRotZ = THREE.MathUtils.lerp(idleRRotZ, 0.88, w);
      } else {
        rPosX = THREE.MathUtils.lerp(idleRPosX, 0.46, w);
        rPosY = THREE.MathUtils.lerp(idleRPosY, atkDir === 'high' ? -0.05 : atkDir === 'low' ? -0.33 : -0.18, w);
        rPosZ = THREE.MathUtils.lerp(idleRPosZ, -0.38, w);
        rRotX = THREE.MathUtils.lerp(idleRRotX, 0.24 * heavyScale, w);
        rRotY = THREE.MathUtils.lerp(idleRRotY, -0.68, w);
        rRotZ = THREE.MathUtils.lerp(idleRRotZ, -1.12 * heavyScale, w);
      }
      bladeMat.emissiveIntensity = 0.24 + w * 0.45;
    } else if (fighter.phase === 'ACTIVE') {
      const swing = smootherstep(p);
      if (isThrust) {
        rPosX = THREE.MathUtils.lerp(0.34, 0.05, swing);
        rPosY = THREE.MathUtils.lerp(-0.24, atkDir === 'high' ? -0.07 : atkDir === 'low' ? -0.3 : -0.16, swing);
        rPosZ = THREE.MathUtils.lerp(-0.22, -0.84, swing);
        rRotX = THREE.MathUtils.lerp(0.03, -0.08, swing);
        rRotY = THREE.MathUtils.lerp(0.08, 0.1, swing);
        rRotZ = THREE.MathUtils.lerp(0.04, -0.04, swing);
        slashOpacity = Math.sin(p * Math.PI) * 0.28;
        fpSlashMesh.position.set(0.02, -0.12, -0.95);
        fpSlashMesh.rotation.set(Math.PI * 0.42, 0.1, 0);
        fpSlashMesh.scale.set(0.65, 1.35, 1);
      } else if (isVertical) {
        rPosX = THREE.MathUtils.lerp(0.06, 0.02, swing);
        rPosY = THREE.MathUtils.lerp(0.14, -0.36, swing);
        rPosZ = THREE.MathUtils.lerp(-0.34, -0.62, swing);
        rRotX = THREE.MathUtils.lerp(0.72, -0.78, swing);
        rRotY = THREE.MathUtils.lerp(0.02, 0.04, swing);
        rRotZ = THREE.MathUtils.lerp(0.04, -0.06, swing);
        slashOpacity = Math.sin(p * Math.PI) * (isHeavy ? 0.8 : 0.64);
        fpSlashMesh.position.set(0.02, -0.08, -0.82);
        fpSlashMesh.rotation.set(0.12, Math.PI * 0.46, Math.PI * 0.5);
        fpSlashMesh.scale.set(1.08, 1.08, 1);
      } else if (isDiagonal) {
        rPosX = THREE.MathUtils.lerp(0.42, -0.22, swing);
        rPosY = THREE.MathUtils.lerp(0.06, -0.3, swing);
        rPosZ = THREE.MathUtils.lerp(-0.36, -0.58, swing);
        rRotX = THREE.MathUtils.lerp(0.52, -0.52, swing);
        rRotY = THREE.MathUtils.lerp(-0.32, 0.68, swing);
        rRotZ = THREE.MathUtils.lerp(-0.66, 0.82, swing);
        slashOpacity = Math.sin(p * Math.PI) * (isHeavy ? 0.78 : 0.62);
        slashRotZ = THREE.MathUtils.lerp(0.55, -0.45, swing);
        fpSlashMesh.position.set(0.0, -0.08, -0.82);
        fpSlashMesh.rotation.set(0.24, -0.05, slashRotZ);
        fpSlashMesh.scale.setScalar(isHeavy ? 1.18 : 1.0);
      } else if (isBackhand) {
        rPosX = THREE.MathUtils.lerp(-0.24, 0.36, swing);
        rPosY = THREE.MathUtils.lerp(-0.18, atkDir === 'high' ? -0.24 : -0.16, swing);
        rPosZ = THREE.MathUtils.lerp(-0.44, -0.58, swing);
        rRotX = THREE.MathUtils.lerp(0.36, -0.46, swing);
        rRotY = THREE.MathUtils.lerp(0.55, -0.62, swing);
        rRotZ = THREE.MathUtils.lerp(0.88, -0.74, swing);
        slashOpacity = Math.sin(p * Math.PI) * 0.56;
        slashRotZ = THREE.MathUtils.lerp(Math.PI * 0.75, Math.PI * 1.35, swing);
        fpSlashMesh.position.set(0.02, -0.06, -0.82);
        fpSlashMesh.rotation.set(0.28, 0.08, slashRotZ);
        fpSlashMesh.scale.set(1.0, 0.82, 1);
      } else {
        rPosX = THREE.MathUtils.lerp(0.46, -0.3, swing);
        rPosY = THREE.MathUtils.lerp(
          atkDir === 'high' ? -0.05 : atkDir === 'low' ? -0.32 : -0.18,
          atkDir === 'high' ? -0.1 : atkDir === 'low' ? -0.32 : -0.2,
          swing
        );
        rPosZ = THREE.MathUtils.lerp(-0.38, -0.58, swing);
        rRotX = THREE.MathUtils.lerp(0.24, -0.18, swing);
        rRotY = THREE.MathUtils.lerp(-0.68, 0.86, swing);
        rRotZ = THREE.MathUtils.lerp(-1.12, 1.18, swing);
        slashOpacity = Math.sin(p * Math.PI) * (isHeavy ? 0.78 : 0.62);
        slashRotZ = THREE.MathUtils.lerp(-0.25, -0.85, swing);
        fpSlashMesh.position.set(0.0, atkDir === 'high' ? 0.04 : atkDir === 'low' ? -0.22 : -0.08, -0.82);
        fpSlashMesh.rotation.set(0.38, -0.04, slashRotZ);
        fpSlashMesh.scale.set(1.16, 0.82, 1);
      }
      bladeMat.emissiveIntensity = isHeavy ? 0.95 : 0.68;
    } else if (fighter.phase === 'RECOVERY') {
      const rec = smootherstep(p);
      rPosX = THREE.MathUtils.lerp(isBackhand ? 0.34 : isVertical ? 0.04 : -0.16, idleRPosX, rec);
      rPosY = THREE.MathUtils.lerp(isVertical ? -0.34 : -0.29, idleRPosY, rec);
      rPosZ = THREE.MathUtils.lerp(-0.56, idleRPosZ, rec);
      rRotX = THREE.MathUtils.lerp(isVertical ? -0.62 : -0.28, idleRRotX, rec);
      rRotY = THREE.MathUtils.lerp(isBackhand ? -0.3 : isVertical ? 0.04 : 0.42, idleRRotY, rec);
      rRotZ = THREE.MathUtils.lerp(isBackhand ? -0.4 : isVertical ? -0.05 : 0.44, idleRRotZ, rec);
      slashOpacity = (1 - rec) * 0.14;
      bladeMat.emissiveIntensity = 0.16;
    } else if (fighter.phase === 'STUNNED') {
      const recoil = Math.sin(p * Math.PI);
      rPosX = 0.38;
      rPosY = -0.36;
      rRotZ = -0.75 * recoil - 0.25;
      rRotX = 0.35 * recoil;
      bladeMat.emissiveIntensity = 0.06;
    } else if (fighter.phase === 'KO') {
      rPosY = -0.78;
      lPosY = -0.82;
      rRotX = -0.9;
      bladeMat.emissiveIntensity = 0;
    } else if (fighter.isGuarding) {
      if (activeEra === 'sengoku') {
        rPosX = 0.06;
        rPosY = guardDir === 'high' ? -0.05 : guardDir === 'low' ? -0.28 : -0.15;
        rPosZ = -0.46;
        rRotX = 0.24;
        rRotY = 0.32;
        rRotZ = 1.02;
        lPosX = -0.12;
        lPosY = rPosY - 0.06;
        lPosZ = -0.44;
        lRotZ = -0.35;
        bladeMat.emissiveIntensity = 0.34;
      } else {
        lPosX = -0.13;
        lPosY = guardDir === 'high' ? -0.08 : guardDir === 'low' ? -0.26 : -0.16;
        lPosZ = -0.44;
        lRotY = -0.18;
        lRotX = 0.1;
        rPosX = 0.32;
        rPosY = -0.22;
        rPosZ = -0.38;
        rRotX = 0.22;
      }
    } else if ((fighter.deflectTimer ?? 0) <= 0.01) {
      bladeMat.emissiveIntensity = 0.12;
    }

    // Two-handed Sengoku left support arm subtly mirrors hilt track during non-shield stances
    if (
      activeEra === 'sengoku' &&
      !fighter.isGuarding &&
      (fighter.deflectTimer ?? 0) <= 0.01 &&
      fighter.phase !== 'KO' &&
      fighter.phase !== 'STUNNED'
    ) {
      lPosX = THREE.MathUtils.clamp(rPosX - 0.44, -0.44, -0.04);
      lPosY = THREE.MathUtils.clamp(rPosY - 0.07, -0.44, -0.02);
      lPosZ = THREE.MathUtils.clamp(rPosZ - 0.02, -0.68, -0.34);
      lRotX = rRotX * 0.45;
      lRotY = 0.24 + rRotY * 0.22;
      lRotZ = -0.16 + rRotZ * 0.25;
    }

    // Weapon mass & tip-inertia follow-through calibrated to blade weight
    const massFactor = isThrustWeapon || isHeavy ? 0.085 : 0.055;
    const targetLagX = THREE.MathUtils.clamp((prevRRotX - rRotX) * 0.18, -0.16, 0.16);
    const targetLagZ = THREE.MathUtils.clamp((prevRRotZ - rRotZ) * 0.18, -0.18, 0.18);
    prevRRotX = rRotX;
    prevRRotZ = rRotZ;
    curLagX = smoothDampFp(curLagX, targetLagX, 'lagX', massFactor, dt);
    curLagZ = smoothDampFp(curLagZ, targetLagZ, 'lagZ', massFactor, dt);
    weaponPivot.rotation.set(-Math.PI * 0.34 + curLagX, 0.08, 0.16 + curLagZ);

    const rSmooth = fighter.phase === 'ACTIVE' ? 0.032 : fighter.phase === 'WINDUP' ? 0.055 : 0.095;
    rightArmPivot.position.x = smoothDampFp(rightArmPivot.position.x, rPosX + walkSwayX, 'rx', rSmooth, dt);
    rightArmPivot.position.y = smoothDampFp(rightArmPivot.position.y, rPosY, 'ry', rSmooth, dt);
    rightArmPivot.position.z = smoothDampFp(rightArmPivot.position.z, rPosZ, 'rz', rSmooth, dt);
    rightArmPivot.rotation.x = smoothDampFp(rightArmPivot.rotation.x, rRotX, 'rrx', rSmooth, dt);
    rightArmPivot.rotation.y = smoothDampFp(rightArmPivot.rotation.y, rRotY, 'rry', rSmooth, dt);
    rightArmPivot.rotation.z = smoothDampFp(rightArmPivot.rotation.z, rRotZ, 'rrz', rSmooth, dt);

    leftArmPivot.position.x = smoothDampFp(leftArmPivot.position.x, lPosX - walkSwayX * 0.7, 'lx', 0.085, dt);
    leftArmPivot.position.y = smoothDampFp(leftArmPivot.position.y, lPosY, 'ly', 0.085, dt);
    leftArmPivot.position.z = smoothDampFp(leftArmPivot.position.z, lPosZ, 'lz', 0.085, dt);
    leftArmPivot.rotation.x = smoothDampFp(leftArmPivot.rotation.x, lRotX, 'lrx', 0.085, dt);
    leftArmPivot.rotation.y = smoothDampFp(leftArmPivot.rotation.y, lRotY, 'lry', 0.085, dt);
    leftArmPivot.rotation.z = smoothDampFp(leftArmPivot.rotation.z, lRotZ, 'lrz', 0.085, dt);

    fpSlashMat.opacity = slashOpacity;
    fpSlashMesh.visible = slashOpacity > 0.01;

    if (fighter.hitFlashTimer > 0) {
      bracerMat.emissive.setHex(0xffe0a0);
      bracerMat.emissiveIntensity = 0.85;
      bladeMat.emissive.setHex(0xffd27d);
      bladeMat.emissiveIntensity = 1.2;
    } else {
      bracerMat.emissive.setHex(0x000000);
      bracerMat.emissiveIntensity = 0;
      bladeMat.emissive.setHex(0x3b2a14);
    }
  };

  return {
    root,
    update,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
