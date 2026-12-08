import * as THREE from 'three';
import {
  classifyFighterMovementState,
  getPhaseProgress,
  type FighterState,
} from './combatEngine';
import { getCharacterSpec, type CharacterId } from './characters';
import { getWeaponSpec, type WeaponId } from './weapons';
import { type ArmTrackingTarget } from './visionMath';

export interface FighterRig {
  root: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  neck: THREE.Group;
  rShoulder: THREE.Group;
  rElbow: THREE.Group;
  rWrist: THREE.Group;
  lShoulder: THREE.Group;
  lElbow: THREE.Group;
  lWrist: THREE.Group;
  lThigh: THREE.Group;
  lKnee: THREE.Group;
  lAnkle: THREE.Group;
  rThigh: THREE.Group;
  rKnee: THREE.Group;
  rAnkle: THREE.Group;
  shieldMesh: THREE.Mesh;
  shieldMat: THREE.MeshPhysicalMaterial;
  swordEdgeMat: THREE.MeshStandardMaterial;
  slashArcMesh: THREE.Mesh;
  slashArcMat: THREE.MeshBasicMaterial;
  armorMat: THREE.MeshStandardMaterial;
  coreMat: THREE.MeshStandardMaterial;
  updatePose: (
    fighter: FighterState,
    dt: number,
    elapsed: number,
    facingSign: number,
    armOverride?: ArmTrackingTarget,
    opponentX?: number,
    opponentZ?: number
  ) => void;
  setFirstPersonHidden: (hidden: boolean) => void;
  setShadowsEnabled: (enabled: boolean) => void;
  dispose: () => void;
}

export interface SunShadowDirection {
  x: number;
  z: number;
}

export function createGladiatorRig(
  tunicColor: number,
  crestColor: number,
  armorBump: THREE.Texture,
  scutumMap: THREE.Texture,
  jarikMap: THREE.Texture,
  tamengMap: THREE.Texture,
  contactShadowMap: THREE.Texture,
  castShadowOvalMap: THREE.Texture,
  sunShadowDir: SunShadowDirection,
  enableShadows: boolean
): FighterRig {
  const root = new THREE.Group();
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
    new THREE.MeshStandardMaterial({
      color: 0xc58f68,
      roughness: 0.78,
      metalness: 0.02,
    })
  );

  const leatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b2b16,
      roughness: 0.74,
      metalness: 0.06,
      bumpMap: armorBump,
      bumpScale: 0.012,
    })
  );

  const blackHairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161210,
      roughness: 0.78,
      metalness: 0.04,
    })
  );

  const clothMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: tunicColor,
      roughness: 0.88,
      metalness: 0.02,
    })
  );

  const jarikMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: tunicColor,
      map: jarikMap,
      roughness: 0.88,
      metalness: 0.02,
    })
  );

  const shirtClothMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x57432f,
      roughness: 0.9,
      metalness: 0.02,
    })
  );

  const armorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb68a46,
      roughness: 0.26,
      metalness: 0.88,
      bumpMap: armorBump,
      bumpScale: 0.014,
    })
  );

  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c3a21,
      roughness: 0.78,
      metalness: 0.04,
    })
  );

  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2c7ce,
      roughness: 0.2,
      metalness: 0.94,
    })
  );

  const coreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: crestColor,
      roughness: 0.82,
      metalness: 0.05,
    })
  );

  const swordEdgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      emissive: 0x3b2a14,
      emissiveIntensity: 0.15,
      roughness: 0.14,
      metalness: 0.96,
    })
  );

  // Ground contact shadow disc + elongated directional sun-cast shadow
  const shadowGeo = trackGeo(new THREE.CircleGeometry(1.06, 24));
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowMap,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.032;
  root.add(contactShadow);

  const castShadowGeo = trackGeo(new THREE.PlaneGeometry(2.75, 1.32));
  const castShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: castShadowOvalMap,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  const directionalCastShadow = new THREE.Mesh(castShadowGeo, castShadowMat);
  directionalCastShadow.rotation.order = 'YXZ';
  directionalCastShadow.rotation.x = -Math.PI / 2;
  directionalCastShadow.position.y = 0.014;
  root.add(directionalCastShadow);
  const worldShadowAngle = Math.atan2(-sunShadowDir.z, sunShadowDir.x);

  // 1. Hips, Roman Subligaculum OR Javanese Kain Jarik + Ikat Pinggang Kain
  const hips = new THREE.Group();
  hips.position.y = 0.98;
  root.add(hips);

  const subligaculum = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.23, 0.27, 0.28, 12)),
    clothMat
  );
  hips.add(subligaculum);

  const jarikSkirt = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.265, 0.32, 0.56, 14)),
    jarikMat
  );
  jarikSkirt.scale.set(1.04, 1, 1.24);
  jarikSkirt.position.y = -0.15;
  jarikSkirt.visible = false;
  hips.add(jarikSkirt);

  const clothBeltSash = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.278, 0.28, 0.14, 14)),
    coreMat
  );
  clothBeltSash.scale.set(1.04, 1, 1.24);
  clothBeltSash.position.y = 0.09;
  clothBeltSash.visible = false;
  hips.add(clothBeltSash);

  const clothBeltDrape = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.11, 0.34, 0.04)),
    coreMat
  );
  clothBeltDrape.position.set(0.08, -0.1, 0.335);
  clothBeltDrape.visible = false;
  hips.add(clothBeltDrape);

  // Sengoku Hakama Pleated Skirt + Black Katana Saya Scabbard + Yoroi Kusazuri Tassets
  const hakamaSkirt = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.25, 0.34, 0.64, 14)),
    clothMat
  );
  hakamaSkirt.scale.set(1.06, 1, 1.24);
  hakamaSkirt.position.y = -0.22;
  hakamaSkirt.visible = false;
  hips.add(hakamaSkirt);

  const kusazuriGroup = new THREE.Group();
  kusazuriGroup.visible = false;
  for (const side of [-1, 1]) {
    const tasset = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.22, 0.32, 0.38)),
      armorMat
    );
    tasset.position.set(side * 0.19, -0.1, 0);
    tasset.rotation.z = side * 0.14;
    kusazuriGroup.add(tasset);
  }
  const frontTasset = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.3, 0.06)), armorMat);
  frontTasset.position.set(0, -0.1, 0.23);
  frontTasset.rotation.x = -0.14;
  kusazuriGroup.add(frontTasset);
  hips.add(kusazuriGroup);

  const katanaSayaGroup = new THREE.Group();
  katanaSayaGroup.visible = false;
  const sayaBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.036, 0.048, 1.02)),
    blackHairMat
  );
  sayaBody.position.set(-0.27, 0.04, -0.08);
  sayaBody.rotation.set(0.28, -0.06, 0);
  katanaSayaGroup.add(sayaBody);
  const sayaKojiri = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.022, 0.024, 0.06, 8)),
    armorMat
  );
  sayaKojiri.rotation.x = Math.PI / 2 + 0.28;
  sayaKojiri.position.set(-0.27, -0.1, -0.57);
  katanaSayaGroup.add(sayaKojiri);
  hips.add(katanaSayaGroup);

  const beltMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.245, 0.245, 0.11, 12)),
    leatherMat
  );
  beltMesh.position.y = 0.09;
  hips.add(beltMesh);

  const beltBuckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.08, 0.06)), armorMat);
  beltBuckle.position.set(0, 0.09, 0.23);
  hips.add(beltBuckle);

  // 2. Articulated Legs + Roman Bronze Ocrea vs Javanese Bare Shins
  const ocreaMeshes: THREE.Mesh[] = [];
  const sandalMeshes: THREE.Mesh[] = [];

  const buildLeg = (sideX: number, hasBronzeGreave: boolean) => {
    const thigh = new THREE.Group();
    thigh.position.set(sideX, -0.06, 0);
    hips.add(thigh);

    const thighMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.11, 0.09, 0.44, 10)),
      skinMat
    );
    thighMesh.position.y = -0.22;
    thigh.add(thighMesh);

    const knee = new THREE.Group();
    knee.position.y = -0.45;
    thigh.add(knee);

    const kneeCap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.088, 10, 10)),
      hasBronzeGreave ? armorMat : skinMat
    );
    knee.add(kneeCap);

    const shinMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.088, 0.068, 0.42, 10)),
      skinMat
    );
    shinMesh.position.y = -0.21;
    knee.add(shinMesh);

    if (hasBronzeGreave) {
      const ocrea = new THREE.Mesh(
        trackGeo(
          new THREE.CylinderGeometry(0.094, 0.076, 0.36, 10, 1, false, -Math.PI * 0.45, Math.PI * 0.9)
        ),
        armorMat
      );
      ocrea.position.y = -0.2;
      knee.add(ocrea);
      ocreaMeshes.push(ocrea);
    } else {
      const shinWrap = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.09, 0.074, 0.26, 10)),
        leatherMat
      );
      shinWrap.position.y = -0.25;
      knee.add(shinWrap);
      ocreaMeshes.push(shinWrap);
    }

    const ankle = new THREE.Group();
    ankle.position.y = -0.43;
    knee.add(ankle);

    const sandalFoot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.13, 0.085, 0.27)), leatherMat);
    sandalFoot.position.set(0, -0.015, 0.045);
    ankle.add(sandalFoot);
    sandalMeshes.push(sandalFoot);

    return { thigh, knee, ankle };
  };

  const leftLeg = buildLeg(-0.16, true);
  const rightLeg = buildLeg(0.16, false);

  // 3. Torso, Sculpted Chest, Roman Harness OR Simple Traditional Javanese Shirt
  const spine = new THREE.Group();
  spine.position.y = 0.14;
  hips.add(spine);

  const abdomen = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.21, 0.19, 0.3, 10)),
    skinMat
  );
  abdomen.position.y = 0.15;
  spine.add(abdomen);

  const chestShape = new THREE.Shape();
  chestShape.moveTo(-0.31, 0);
  chestShape.lineTo(0.31, 0);
  chestShape.lineTo(0.36, 0.36);
  chestShape.lineTo(0.2, 0.49);
  chestShape.lineTo(-0.2, 0.49);
  chestShape.lineTo(-0.36, 0.36);
  chestShape.closePath();

  const chestGeo = trackGeo(
    new THREE.ExtrudeGeometry(chestShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.035,
      bevelSegments: 2,
    })
  );
  chestGeo.center();
  const chestTorso = new THREE.Mesh(chestGeo, skinMat);
  chestTorso.position.y = 0.48;
  spine.add(chestTorso);

  // Simple Javanese traditional shirt collar trim (torso itself swaps material to avoid z-fighting)
  const jawaShirt = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.15, 0.18, 0.1, 10)),
    shirtClothMat
  );
  jawaShirt.position.set(0, 0.72, 0.02);
  jawaShirt.visible = false;
  spine.add(jawaShirt);

  const balteusStrap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.68, 0.38)), leatherMat);
  balteusStrap.position.set(0, 0.48, 0);
  balteusStrap.rotation.z = 0.56;
  spine.add(balteusStrap);

  const pectoralPlate = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 16)),
    armorMat
  );
  pectoralPlate.rotation.x = Math.PI / 2;
  pectoralPlate.position.set(0, 0.52, 0.185);
  spine.add(pectoralPlate);

  const shoulderSash = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24, 0.32, 0.22, 10, 1, true, Math.PI * 0.65, Math.PI * 0.7)),
    coreMat
  );
  shoulderSash.position.set(0, 0.6, -0.05);
  spine.add(shoulderSash);

  // Sengoku Ronin Haori Open Lapels & Iron Sode / Clan Guardian Yoroi Breastplate
  const haoriCoatGroup = new THREE.Group();
  haoriCoatGroup.visible = false;
  for (const side of [-1, 1]) {
    const lapel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.54, 0.4)), coreMat);
    lapel.position.set(side * 0.22, 0.46, 0.01);
    haoriCoatGroup.add(lapel);
  }
  const haoriBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 0.54, 0.11)), coreMat);
  haoriBack.position.set(0, 0.46, -0.155);
  haoriCoatGroup.add(haoriBack);
  spine.add(haoriCoatGroup);

  const yoroiDoGroup = new THREE.Group();
  yoroiDoGroup.visible = false;
  const doChest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.66, 0.52, 0.42)), armorMat);
  doChest.position.set(0, 0.48, 0.01);
  yoroiDoGroup.add(doChest);
  const doCordBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.09, 0.44)), coreMat);
  doCordBand.position.set(0, 0.32, 0.01);
  yoroiDoGroup.add(doCordBand);
  spine.add(yoroiDoGroup);

  const sodeLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 0.22, 0.22)), armorMat);
  sodeLeft.position.set(-0.075, -0.05, 0);
  sodeLeft.rotation.z = 0.16;
  sodeLeft.visible = false;

  const sodeRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 0.22, 0.22)), armorMat);
  sodeRight.position.set(0.075, -0.05, 0);
  sodeRight.rotation.z = -0.16;
  sodeRight.visible = false;

  // 4. Neck, Roman Helmet OR Serious Javanese Head with Black Tied-Back Hair / Udeng Headband
  const neck = new THREE.Group();
  neck.position.y = 0.78;
  spine.add(neck);

  const neckCol = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.095, 0.115, 0.13, 10)), skinMat);
  neckCol.position.y = 0.05;
  neck.add(neckCol);

  const helmetBowl = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.185, 16, 12)), armorMat);
  helmetBowl.position.y = 0.25;
  neck.add(helmetBowl);

  const bareHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.155, 14, 10)), skinMat);
  bareHead.position.y = 0.24;
  bareHead.visible = false;
  neck.add(bareHead);

  // Serious watchful brow ridge + nose bridge for Javanese face
  const browRidge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.17, 0.028, 0.05)), skinMat);
  browRidge.position.set(0, 0.27, 0.14);
  browRidge.visible = false;
  neck.add(browRidge);

  const bareHair = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.162, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)),
    blackHairMat
  );
  bareHair.position.y = 0.255;
  bareHair.visible = false;
  neck.add(bareHair);

  // Black somewhat long hair tied back (gelung / ikatan belakang)
  const tiedHairBun = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.075, 10, 8)), blackHairMat);
  tiedHairBun.position.set(0, 0.23, -0.155);
  tiedHairBun.visible = false;
  neck.add(tiedHairBun);

  const tiedHairTail = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.044, 0.022, 0.24, 8)),
    blackHairMat
  );
  tiedHairTail.position.set(0, 0.12, -0.195);
  tiedHairTail.rotation.x = 0.32;
  tiedHairTail.visible = false;
  neck.add(tiedHairTail);

  // Traditional Javanese Udeng headband (sits cleanly on forehead above brow)
  const udengBand = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.165, 0.168, 0.055, 14)),
    coreMat
  );
  udengBand.position.set(0, 0.322, -0.012);
  udengBand.rotation.x = -0.14;
  udengBand.visible = false;
  neck.add(udengBand);

  const helmetBrim = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24, 0.25, 0.03, 16)),
    armorMat
  );
  helmetBrim.position.set(0, 0.17, -0.02);
  helmetBrim.rotation.x = -0.15;
  neck.add(helmetBrim);

  const facePlate = new THREE.Mesh(
    trackGeo(
      new THREE.CylinderGeometry(0.17, 0.155, 0.16, 12, 1, false, -Math.PI * 0.42, Math.PI * 0.84)
    ),
    steelMat
  );
  facePlate.position.set(0, 0.2, 0.02);
  neck.add(facePlate);

  const eyeSlit = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.032, 0.05)), leatherMat);
  eyeSlit.position.set(0, 0.245, 0.165);
  neck.add(eyeSlit);

  const crestHolder = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.06, 0.3)), armorMat);
  crestHolder.position.set(0, 0.42, -0.01);
  neck.add(crestHolder);

  const horsehairCrest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.065, 0.15, 0.38)), coreMat);
  horsehairCrest.position.set(0, 0.49, -0.03);
  neck.add(horsehairCrest);

  // Sengoku Kabuto Shikoro Neck Guard & Simple Kuwagata Crest + Chonmage Topknot
  const kabutoShikoro = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.19, 0.28, 0.16, 14, 1, false, Math.PI * 0.45, Math.PI * 1.1)),
    armorMat
  );
  kabutoShikoro.position.set(0, 0.15, -0.03);
  kabutoShikoro.visible = false;
  neck.add(kabutoShikoro);

  const kabutoCrest = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.11, 0.016, 6, 12, Math.PI)), steelMat);
  kabutoCrest.position.set(0, 0.38, 0.16);
  kabutoCrest.rotation.z = Math.PI;
  kabutoCrest.visible = false;
  neck.add(kabutoCrest);

  const chonmageKnot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.036, 0.13, 8)), blackHairMat);
  chonmageKnot.position.set(0, 0.26, -0.17);
  chonmageKnot.rotation.x = 0.72;
  chonmageKnot.visible = false;
  neck.add(chonmageKnot);

  // 5. Right Sword Arm (Bronze Galerus hidden in Majapahit)
  const rShoulder = new THREE.Group();
  rShoulder.position.set(0.43, 0.65, 0);
  spine.add(rShoulder);
  rShoulder.add(sodeRight);

  const rGalerus = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.14, 0.17, 0.22, 10, 1, false, -Math.PI * 0.3, Math.PI * 0.8)),
    armorMat
  );
  rGalerus.rotation.z = -0.3;
  rShoulder.add(rGalerus);

  const rUpperArm = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.085, 0.075, 0.33, 10)),
    skinMat
  );
  rUpperArm.position.y = -0.17;
  rShoulder.add(rUpperArm);

  const rElbow = new THREE.Group();
  rElbow.position.y = -0.34;
  rShoulder.add(rElbow);

  const rManica = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.082, 0.068, 0.31, 10)),
    leatherMat
  );
  rManica.position.y = -0.15;
  rElbow.add(rManica);

  const manicaBand = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.076, 0.015, 6, 12)), armorMat);
  manicaBand.rotation.x = Math.PI / 2;
  manicaBand.position.y = -0.14;
  rElbow.add(manicaBand);

  const rWrist = new THREE.Group();
  rWrist.position.y = -0.32;
  rElbow.add(rWrist);

  // Weapon Mount (4 Roman + 4 Historical Javanese Weapons)
  const weaponMount = new THREE.Group();
  weaponMount.rotation.x = Math.PI / 2.2;
  rWrist.add(weaponMount);

  const grip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.22, 10)), woodMat);
  grip.position.y = 0.02;
  weaponMount.add(grip);

  // --- ROMAN WEAPONS ---
  const gladiusGroup = new THREE.Group();
  weaponMount.add(gladiusGroup);
  const pommel = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.048, 10, 10)), armorMat);
  pommel.position.y = -0.11;
  gladiusGroup.add(pommel);
  const handGuard = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.068, 12, 8)), armorMat);
  handGuard.scale.set(1.2, 0.65, 1.0);
  handGuard.position.y = 0.14;
  gladiusGroup.add(handGuard);
  const bladeBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.022, 0.94, 0.085)), swordEdgeMat);
  bladeBody.position.set(0, 0.62, 0);
  gladiusGroup.add(bladeBody);
  const bladePoint = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.045, 0.2, 4)), swordEdgeMat);
  bladePoint.rotation.y = Math.PI / 4;
  bladePoint.position.set(0, 1.18, 0);
  gladiusGroup.add(bladePoint);

  const sicaGroup = new THREE.Group();
  sicaGroup.visible = false;
  weaponMount.add(sicaGroup);
  const sicaPommel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.042, 0.07, 10)), armorMat);
  sicaPommel.position.y = -0.12;
  sicaGroup.add(sicaPommel);
  const sicaGuard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.04, 0.17)), armorMat);
  sicaGuard.position.y = 0.14;
  sicaGroup.add(sicaGuard);
  const sicaBaseBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.44, 0.075)), swordEdgeMat);
  sicaBaseBlade.position.set(0, 0.36, 0);
  sicaGroup.add(sicaBaseBlade);
  const sicaCurveBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.48, 0.07)), swordEdgeMat);
  sicaCurveBlade.position.set(0, 0.75, -0.095);
  sicaCurveBlade.rotation.x = 0.42;
  sicaGroup.add(sicaCurveBlade);
  const sicaHookTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.04, 0.2, 4)), swordEdgeMat);
  sicaHookTip.position.set(0, 1.03, -0.22);
  sicaHookTip.rotation.set(0.56, Math.PI / 4, 0);
  sicaGroup.add(sicaHookTip);

  const tridentGroup = new THREE.Group();
  tridentGroup.visible = false;
  weaponMount.add(tridentGroup);
  const tridentShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.028, 2.08, 8)), woodMat);
  tridentShaft.position.y = 0.48;
  tridentGroup.add(tridentShaft);
  const tridentButt = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.038, 8, 8)), armorMat);
  tridentButt.position.y = -0.57;
  tridentGroup.add(tridentButt);
  const tridentCollar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.035, 0.12, 8)), armorMat);
  tridentCollar.position.y = 1.48;
  tridentGroup.add(tridentCollar);
  const tridentCrossbar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.048, 0.05, 0.44)), armorMat);
  tridentCrossbar.position.y = 1.54;
  tridentGroup.add(tridentCrossbar);
  const centerTineStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.02, 0.36, 6)), swordEdgeMat);
  centerTineStem.position.set(0, 1.74, 0);
  tridentGroup.add(centerTineStem);
  const centerTineTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.034, 0.15, 4)), swordEdgeMat);
  centerTineTip.rotation.y = Math.PI / 4;
  centerTineTip.position.set(0, 1.98, 0);
  tridentGroup.add(centerTineTip);
  for (const tz of [-0.18, 0.18]) {
    const sideTineStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.013, 0.017, 0.28, 6)), swordEdgeMat);
    sideTineStem.position.set(0, 1.7, tz);
    sideTineStem.rotation.x = tz > 0 ? -0.08 : 0.08;
    tridentGroup.add(sideTineStem);
    const sideTineTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.03, 0.13, 4)), swordEdgeMat);
    sideTineTip.rotation.y = Math.PI / 4;
    sideTineTip.position.set(0, 1.89, tz * 1.07);
    tridentGroup.add(sideTineTip);
  }

  const hastaGroup = new THREE.Group();
  hastaGroup.visible = false;
  weaponMount.add(hastaGroup);
  const hastaShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.032, 1.98, 8)), woodMat);
  hastaShaft.position.y = 0.44;
  hastaGroup.add(hastaShaft);
  const hastaButtSpike = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.032, 0.16, 6)), armorMat);
  hastaButtSpike.rotation.x = Math.PI;
  hastaButtSpike.position.y = -0.61;
  hastaGroup.add(hastaButtSpike);
  const hastaSocket = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.044, 0.036, 0.14, 8)), armorMat);
  hastaSocket.position.y = 1.44;
  hastaGroup.add(hastaSocket);
  const hastaHeadFlange = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.028, 0.16, 0.11)), swordEdgeMat);
  hastaHeadFlange.position.y = 1.54;
  hastaGroup.add(hastaHeadFlange);
  const hastaSpearHead = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.08, 0.42, 4)), swordEdgeMat);
  hastaSpearHead.scale.set(0.45, 1, 1.25);
  hastaSpearHead.position.y = 1.78;
  hastaGroup.add(hastaSpearHead);

  // --- JAVANESE MAJAPAHIT WEAPONS ---
  // 1) Keris (Asymmetric Gandik Base + Serpentine Luk Segments + Carved Hulu Hilt)
  const kerisGroup = new THREE.Group();
  kerisGroup.visible = false;
  weaponMount.add(kerisGroup);
  const kerisHulu = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.044, 10, 8)), woodMat);
  kerisHulu.scale.set(0.85, 1.35, 1.15);
  kerisHulu.position.set(0, -0.08, 0.025);
  kerisHulu.rotation.x = 0.35;
  kerisGroup.add(kerisHulu);
  const kerisMendak = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.038, 0.034, 0.035, 10)), armorMat);
  kerisMendak.position.y = 0.13;
  kerisGroup.add(kerisMendak);
  const kerisGanja = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.026, 0.045, 0.14)), swordEdgeMat);
  kerisGanja.position.set(0, 0.17, 0.015);
  kerisGroup.add(kerisGanja);
  const lukOffsets = [0.024, -0.024, 0.02, -0.018, 0.012];
  lukOffsets.forEach((lz, i) => {
    const seg = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.018, 0.145, 0.056 - i * 0.006)),
      swordEdgeMat
    );
    seg.position.set(0, 0.255 + i * 0.12, lz);
    seg.rotation.x = lz > 0 ? -0.22 : 0.22;
    kerisGroup.add(seg);
  });
  const kerisTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.026, 0.16, 4)), swordEdgeMat);
  kerisTip.rotation.y = Math.PI / 4;
  kerisTip.position.set(0, 0.91, 0);
  kerisGroup.add(kerisTip);

  // 2) Golok (Short Broad Heavy Javanese Chopping Blade)
  const golokGroup = new THREE.Group();
  golokGroup.visible = false;
  weaponMount.add(golokGroup);
  const golokPommel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.07, 0.06)), woodMat);
  golokPommel.position.set(0, -0.1, -0.01);
  golokGroup.add(golokPommel);
  const golokCollar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 8)), armorMat);
  golokCollar.position.y = 0.13;
  golokGroup.add(golokCollar);
  const golokLower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.022, 0.38, 0.115)), swordEdgeMat);
  golokLower.position.set(0, 0.35, -0.01);
  golokGroup.add(golokLower);
  const golokUpper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.42, 0.135)), swordEdgeMat);
  golokUpper.position.set(0, 0.72, -0.03);
  golokUpper.rotation.x = 0.12;
  golokGroup.add(golokUpper);
  const golokTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.068, 0.18, 4)), swordEdgeMat);
  golokTip.scale.set(0.32, 1, 1);
  golokTip.position.set(0, 0.99, -0.05);
  golokTip.rotation.x = 0.25;
  golokGroup.add(golokTip);

  // 3) Pedang Jawa (Long Forged Iron Blade + Brass Guard)
  const pedangGroup = new THREE.Group();
  pedangGroup.visible = false;
  weaponMount.add(pedangGroup);
  const pedangPommel = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.042, 8, 8)), armorMat);
  pedangPommel.position.y = -0.11;
  pedangGroup.add(pedangPommel);
  const pedangGuard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.035, 0.19)), armorMat);
  pedangGuard.position.y = 0.14;
  pedangGroup.add(pedangGuard);
  const pedangBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 1.02, 0.082)), swordEdgeMat);
  pedangBlade.position.set(0, 0.66, -0.015);
  pedangBlade.rotation.x = 0.05;
  pedangGroup.add(pedangBlade);
  const pedangTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.044, 0.22, 4)), swordEdgeMat);
  pedangTip.rotation.set(0.08, Math.PI / 4, 0);
  pedangTip.position.set(0, 1.25, -0.045);
  pedangGroup.add(pedangTip);

  // 4) Tombak Jawa (Long Teak Wood Shaft + Leaf-Shaped Forged Iron Spearhead)
  const tombakGroup = new THREE.Group();
  tombakGroup.visible = false;
  weaponMount.add(tombakGroup);
  const tombakShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.027, 0.03, 2.05, 8)), woodMat);
  tombakShaft.position.y = 0.45;
  tombakGroup.add(tombakShaft);
  const tombakFerrule = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.034, 0.15, 8)), armorMat);
  tombakFerrule.position.y = 1.48;
  tombakGroup.add(tombakFerrule);
  const tombakHead = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.078, 0.44, 4)), swordEdgeMat);
  tombakHead.scale.set(0.42, 1, 1.32);
  tombakHead.position.y = 1.76;
  tombakGroup.add(tombakHead);

  // --- SENGOKU JAPANESE WEAPONS ---
  // 1) Katana (~100cm curved single-edged blade, tsuba handguard, wrapped tsuka hilt)
  const katanaGroup = new THREE.Group();
  katanaGroup.visible = false;
  weaponMount.add(katanaGroup);
  const katanaKashira = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.027, 0.05, 8)), armorMat);
  katanaKashira.position.y = -0.15;
  katanaGroup.add(katanaKashira);
  const katanaTsuka = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.026, 0.28, 8)), blackHairMat);
  katanaTsuka.position.y = 0.0;
  katanaGroup.add(katanaTsuka);
  const katanaTsuba = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.018, 14)), armorMat);
  katanaTsuba.position.y = 0.15;
  katanaGroup.add(katanaTsuba);
  // Continuous curved katana blade (~100cm overall length)
  const rigKatanaShape = new THREE.Shape();
  rigKatanaShape.moveTo(0.0, 0.155);
  rigKatanaShape.quadraticCurveTo(0.036, 0.65, 0.088, 1.14);
  rigKatanaShape.lineTo(0.112, 1.24);
  rigKatanaShape.lineTo(0.054, 1.14);
  rigKatanaShape.quadraticCurveTo(0.002, 0.65, -0.032, 0.155);
  rigKatanaShape.closePath();
  const rigKatanaBladeGeo = trackGeo(
    new THREE.ExtrudeGeometry(rigKatanaShape, {
      depth: 0.01,
      bevelEnabled: true,
      bevelThickness: 0.0025,
      bevelSize: 0.002,
      bevelSegments: 2,
      curveSegments: 16,
    })
  );
  rigKatanaBladeGeo.translate(0, 0, -0.005);
  const rigKatanaBlade = new THREE.Mesh(rigKatanaBladeGeo, swordEdgeMat);
  rigKatanaBlade.rotation.y = Math.PI / 2;
  katanaGroup.add(rigKatanaBlade);

  // 2) Yari (Long Traditional Japanese Spear + Straight Su-Yari Steel Blade)
  const yariGroup = new THREE.Group();
  yariGroup.visible = false;
  weaponMount.add(yariGroup);
  const yariShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.029, 2.28, 8)), woodMat);
  yariShaft.position.y = 0.42;
  yariGroup.add(yariShaft);
  const yariButt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.02, 0.12, 8)), armorMat);
  yariButt.position.y = -0.74;
  yariGroup.add(yariButt);
  const yariCollar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.038, 0.032, 0.16, 8)), armorMat);
  yariCollar.position.y = 1.56;
  yariGroup.add(yariCollar);
  const yariCrossPin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.035, 0.16)), armorMat);
  yariCrossPin.position.y = 1.62;
  yariGroup.add(yariCrossPin);
  const yariBlade = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.052, 0.48, 4)), swordEdgeMat);
  yariBlade.scale.set(0.38, 1, 1.15);
  yariBlade.position.y = 1.88;
  yariGroup.add(yariBlade);

  const weaponMeshes: Record<WeaponId, THREE.Group> = {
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
  let activeWeaponId: WeaponId = 'gladius';

  const slashGeo = trackGeo(
    new THREE.RingGeometry(0.95, 1.24, 28, 1, -Math.PI * 0.36, Math.PI * 0.72)
  );
  const slashArcMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const slashArcMesh = new THREE.Mesh(slashGeo, slashArcMat);
  slashArcMesh.position.set(0.36, 0.56, 0.28);
  slashArcMesh.rotation.y = Math.PI / 2;
  spine.add(slashArcMesh);

  // 6. Left Shield Arm + Scutum / Javanese Tameng Shield
  const lShoulder = new THREE.Group();
  lShoulder.position.set(-0.43, 0.65, 0);
  spine.add(lShoulder);
  lShoulder.add(sodeLeft);

  const lUpperArm = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.085, 0.075, 0.33, 10)),
    skinMat
  );
  lUpperArm.position.y = -0.17;
  lShoulder.add(lUpperArm);

  const lElbow = new THREE.Group();
  lElbow.position.y = -0.34;
  lShoulder.add(lElbow);

  const lForearm = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.075, 0.064, 0.31, 10)),
    leatherMat
  );
  lForearm.position.y = -0.15;
  lElbow.add(lForearm);

  const lWrist = new THREE.Group();
  lWrist.position.y = -0.32;
  lElbow.add(lWrist);

  const lHandMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.072, 0.076, 0.084)), skinMat);
  lHandMesh.position.y = -0.02;
  lWrist.add(lHandMesh);

  const shieldMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: scutumMap,
      transparent: true,
      opacity: 0.96,
      roughness: 0.58,
      metalness: 0.14,
      side: THREE.DoubleSide,
    })
  );
  const shieldMesh = new THREE.Mesh(
    trackGeo(
      new THREE.CylinderGeometry(0.42, 0.42, 0.78, 14, 1, true, -Math.PI * 0.28, Math.PI * 0.56)
    ),
    shieldMat
  );
  shieldMesh.position.set(-0.08, -0.14, 0.16);
  shieldMesh.rotation.set(0.78, -0.22, 0.12);
  lElbow.add(shieldMesh);

  const umboBoss = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.085, 12, 10)), armorMat);
  umboBoss.scale.set(1, 1, 0.55);
  umboBoss.position.set(0, 0, 0.42);
  shieldMesh.add(umboBoss);

  const shadowMeshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh &&
      obj !== contactShadow &&
      obj !== directionalCastShadow &&
      obj !== slashArcMesh
    ) {
      shadowMeshes.push(obj);
      obj.castShadow = enableShadows;
      obj.receiveShadow = enableShadows;
    }
  });

  let activeCharacterId: CharacterId | null = null;
  let activeIsHuman: boolean | null = null;
  let activeEra: 'rome' | 'majapahit' | 'sengoku' = 'rome';
  let characterShieldScale = 1.0;
  let firstPersonHidden = false;

  // Frame-rate independent C1-continuous second-order smoothDamp (zero-GC scalar state)
  const jVel = {
    hipsY: 0,
    hipsZ: 0,
    hipsYaw: 0,
    spinePitch: 0,
    spineYaw: 0,
    spineRoll: 0,
    rShoulderX: 0,
    rShoulderZ: 0,
    rElbowX: 0,
    rWristX: 0,
    rWristZ: 0,
    lShoulderX: 0,
    lShoulderZ: 0,
    lElbowX: 0,
    lWristX: 0,
  };
  const smoothDamp = (
    cur: number,
    target: number,
    velKey: keyof typeof jVel,
    smoothTime: number,
    dt: number
  ): number => {
    const safeDt = Math.max(0.0001, Math.min(0.05, dt));
    const st = Math.max(0.008, smoothTime);
    const omega = 2 / st;
    const x = omega * safeDt;
    const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const change = cur - target;
    const temp = (jVel[velKey] + omega * change) * safeDt;
    jVel[velKey] = (jVel[velKey] - omega * temp) * exp;
    return target + (change + temp) * exp;
  };
  const smootherstep = (t: number): number => {
    const c = Math.max(0, Math.min(1, t));
    return c * c * c * (c * (c * 6 - 15) + 10);
  };

  const updatePose = (
    fighter: FighterState,
    dt: number,
    elapsed: number,
    facingSign: number,
    armOverride?: ArmTrackingTarget,
    opponentX?: number,
    opponentZ?: number
  ) => {
    if (fighter.character !== activeCharacterId || fighter.isHuman !== activeIsHuman) {
      const charSpec = getCharacterSpec(fighter.character);
      const isBotVisual = fighter.id === 'bot' && !fighter.isHuman;
      const isPvpRightSlot = fighter.id === 'bot' && fighter.isHuman;
      const isBotJawa = isBotVisual && charSpec.era === 'majapahit';
      activeCharacterId = fighter.character;
      activeIsHuman = fighter.isHuman;
      activeEra = charSpec.era;

      const effectiveSkin = charSpec.skinColor;
      const effectiveTunic = isBotJawa ? 0x451a12 : charSpec.tunicColor;
      const effectiveBelt = isBotJawa ? 0x991b1b : isPvpRightSlot ? 0xb91c1c : charSpec.crestColor;
      const effectiveArmor = isBotJawa ? 0x5c4732 : charSpec.armorColor;

      skinMat.color.setHex(effectiveSkin);
      clothMat.color.setHex(effectiveTunic);
      jarikMat.color.setHex(isBotJawa ? 0x7c4330 : 0xffffff);
      coreMat.color.setHex(effectiveBelt);
      armorMat.color.setHex(effectiveArmor);
      shirtClothMat.color.setHex(isBotJawa ? 0x2f1e15 : 0x57432f);

      const bodyScale = charSpec.bodyScale ?? [1, 1, 1];
      root.scale.set(bodyScale[0], bodyScale[1], bodyScale[2]);

      if (charSpec.era === 'sengoku') {
        const isGuardian = charSpec.id === 'samurai_guardian';
        subligaculum.visible = false;
        beltMesh.visible = false;
        beltBuckle.visible = false;
        balteusStrap.visible = false;
        pectoralPlate.visible = false;
        shoulderSash.visible = false;
        rGalerus.visible = false;
        rManica.visible = true;
        manicaBand.visible = isGuardian;
        ocreaMeshes.forEach((m) => (m.visible = true));
        sandalMeshes.forEach((m) => (m.visible = true));

        jarikSkirt.visible = false;
        clothBeltDrape.visible = false;
        jawaShirt.visible = false;
        udengBand.visible = false;

        hakamaSkirt.visible = true;
        clothBeltSash.visible = true;
        kusazuriGroup.visible = isGuardian;
        katanaSayaGroup.visible = !isGuardian;
        haoriCoatGroup.visible = !isGuardian;
        yoroiDoGroup.visible = isGuardian;
        sodeLeft.visible = true;
        sodeRight.visible = true;

        shirtClothMat.color.setHex(charSpec.tunicColor);
        abdomen.material = shirtClothMat;
        chestTorso.material = shirtClothMat;
        chestTorso.visible = !isGuardian;

        helmetBowl.visible = isGuardian;
        helmetBrim.visible = isGuardian;
        facePlate.visible = isGuardian;
        eyeSlit.visible = isGuardian;
        crestHolder.visible = false;
        horsehairCrest.visible = false;
        kabutoShikoro.visible = isGuardian;
        kabutoCrest.visible = isGuardian;
        chonmageKnot.visible = isGuardian;

        bareHead.visible = !isGuardian;
        browRidge.visible = !isGuardian;
        bareHair.visible = !isGuardian;
        bareHair.material = blackHairMat;
        tiedHairBun.visible = !isGuardian;
        tiedHairTail.visible = !isGuardian;
      } else if (charSpec.era === 'majapahit') {
        subligaculum.visible = false;
        beltMesh.visible = false;
        beltBuckle.visible = false;
        balteusStrap.visible = false;
        pectoralPlate.visible = false;
        shoulderSash.visible = false;
        rGalerus.visible = false;
        rManica.visible = false;
        manicaBand.visible = false;
        ocreaMeshes.forEach((m) => (m.visible = false));
        sandalMeshes.forEach((m) => (m.visible = false));
        hakamaSkirt.visible = false;
        kusazuriGroup.visible = false;
        katanaSayaGroup.visible = false;
        haoriCoatGroup.visible = false;
        yoroiDoGroup.visible = false;
        sodeLeft.visible = false;
        sodeRight.visible = false;
        kabutoShikoro.visible = false;
        kabutoCrest.visible = false;
        chonmageKnot.visible = false;

        jarikSkirt.visible = true;
        clothBeltSash.visible = true;
        clothBeltDrape.visible = true;
        const torsoMat = charSpec.hasShirt ? shirtClothMat : skinMat;
        abdomen.material = torsoMat;
        chestTorso.material = torsoMat;
        chestTorso.visible = true;
        jawaShirt.visible = charSpec.hasShirt;

        helmetBowl.visible = false;
        helmetBrim.visible = false;
        facePlate.visible = false;
        eyeSlit.visible = false;
        crestHolder.visible = false;
        horsehairCrest.visible = false;

        bareHead.visible = true;
        browRidge.visible = true;
        bareHair.visible = true;
        bareHair.material = blackHairMat;
        tiedHairBun.visible = true;
        tiedHairTail.visible = true;
        udengBand.visible = isBotJawa || charSpec.hasHeadband;

        shieldMat.map = tamengMap;
        shieldMat.needsUpdate = true;
      } else {
        const botTunic = isBotVisual ? 0x7f1d1d : charSpec.tunicColor;
        const botCrest = isBotVisual ? 0xdc2626 : isPvpRightSlot ? 0xdc2626 : charSpec.crestColor;
        const botArmor = isBotVisual ? 0xb68a46 : charSpec.armorColor;
        clothMat.color.setHex(botTunic);
        coreMat.color.setHex(botCrest);
        armorMat.color.setHex(botArmor);

        subligaculum.visible = true;
        beltMesh.visible = true;
        beltBuckle.visible = true;
        balteusStrap.visible = true;
        pectoralPlate.visible = true;
        shoulderSash.visible = true;
        rGalerus.visible = true;
        rManica.visible = true;
        manicaBand.visible = true;
        ocreaMeshes.forEach((m) => (m.visible = true));
        sandalMeshes.forEach((m) => (m.visible = true));

        jarikSkirt.visible = false;
        clothBeltSash.visible = false;
        clothBeltDrape.visible = false;
        hakamaSkirt.visible = false;
        kusazuriGroup.visible = false;
        katanaSayaGroup.visible = false;
        haoriCoatGroup.visible = false;
        yoroiDoGroup.visible = false;
        sodeLeft.visible = false;
        sodeRight.visible = false;
        kabutoShikoro.visible = false;
        kabutoCrest.visible = false;
        chonmageKnot.visible = false;
        abdomen.material = skinMat;
        chestTorso.material = skinMat;
        chestTorso.visible = true;
        jawaShirt.visible = false;
        browRidge.visible = false;
        tiedHairBun.visible = false;
        tiedHairTail.visible = false;
        udengBand.visible = false;
        bareHair.material = leatherMat;

        const isHelmeted = isBotVisual || charSpec.hasCrest || charSpec.hasFaceGuard;
        helmetBowl.visible = isHelmeted;
        helmetBrim.visible = isHelmeted;
        bareHead.visible = !isHelmeted;
        bareHair.visible = !isHelmeted;
        facePlate.visible = isBotVisual || charSpec.hasFaceGuard;
        eyeSlit.visible = isBotVisual || charSpec.hasFaceGuard;
        crestHolder.visible = isBotVisual || charSpec.hasCrest;
        horsehairCrest.visible = isBotVisual || charSpec.hasCrest;
        if (charSpec.hasCrest && !isBotVisual) {
          horsehairCrest.scale.y = charSpec.crestHeightScale;
        } else {
          horsehairCrest.scale.y = 1.0;
        }

        shieldMat.map = scutumMap;
        shieldMat.needsUpdate = true;
      }

      characterShieldScale = charSpec.era === 'sengoku' ? 0 : isBotVisual ? 1.0 : charSpec.shieldScale;
      shieldMesh.visible = characterShieldScale > 0.01;
    }

    const weaponSpec = getWeaponSpec(fighter.weapon);
    if (fighter.weapon !== activeWeaponId) {
      weaponMeshes[activeWeaponId].visible = false;
      activeWeaponId = fighter.weapon;
      weaponMeshes[activeWeaponId].visible = true;
      slashArcMat.color.setHex(weaponSpec.slashColorHex);
      const isSpear =
        weaponSpec.style === 'thrust' &&
        (activeWeaponId === 'tombak' ||
          activeWeaponId === 'hasta' ||
          activeWeaponId === 'trident' ||
          activeWeaponId === 'yari');
      weaponMount.rotation.x = isSpear ? Math.PI / 2.02 : Math.PI / 2.2;
      slashArcMesh.scale.setScalar(isSpear ? 1.24 : 1.0);
    }

    const moveState = classifyFighterMovementState(fighter, facingSign === 1 ? 1 : -1);
    const isThrustWeapon = weaponSpec.style === 'thrust';
    const isShortKeris = activeWeaponId === 'keris';
    const pattern = fighter.attackPattern ?? (isThrustWeapon ? 'thrust' : 'horizontal');
    const isThrustPattern = pattern === 'thrust';
    const isVerticalPattern = pattern === 'vertical';
    const isDiagonalPattern = pattern === 'diagonal';
    const p = getPhaseProgress(fighter);

    const fz = fighter.vz ?? 0;
    const planarSpeed = Math.hypot(fighter.vx, fz);
    const speedNorm = Math.min(1, planarSpeed / 5.5);
    const localFwdSpeed = fighter.vx * facingSign;
    const localLatSpeed = fz * facingSign; // -1 left, +1 right relative to facing
    const latNorm = THREE.MathUtils.clamp(localLatSpeed / 4.2, -1, 1);

    const stride = Math.sin(fighter.walkDistance * 3.5) * (0.14 + speedNorm * 0.34);
    const hipBob = Math.abs(Math.cos(fighter.walkDistance * 3.5)) * 0.036 * speedNorm;
    const idleBreath = Math.sin(elapsed * 2.2 + (facingSign > 0 ? 0 : 1.5)) * 0.018;
    const balanceShift = Math.sin(elapsed * 1.15) * 0.025;
    const momentumLean = THREE.MathUtils.clamp(localFwdSpeed * 0.022, -0.15, 0.16);
    const stopTimer = fighter.stopRecoveryTimer ?? 0;
    const stopDip = stopTimer > 0.01 ? Math.sin((stopTimer / 0.26) * Math.PI) : 0;
    const dashDip = moveState === 'REPOSITION_DASH' ? 0.12 : 0;

    const isLongSpear =
      activeWeaponId === 'yari' ||
      activeWeaponId === 'hasta' ||
      activeWeaponId === 'trident' ||
      activeWeaponId === 'tombak';
    const idleRShoulderX =
      isLongSpear
        ? -0.24
        : activeEra === 'sengoku'
        ? -0.52
        : isThrustWeapon
        ? -0.4
        : -0.42;
    const idleRShoulderZ = isLongSpear ? -0.1 : -0.2;
    const idleRElbowX =
      isLongSpear
        ? -0.78
        : activeEra === 'sengoku'
        ? -0.78
        : isThrustWeapon
        ? -0.95
        : -0.88;
    const idleRWristX =
      isLongSpear
        ? 0.56
        : activeEra === 'sengoku'
        ? 0.54
        : isThrustWeapon
        ? 0.42
        : 0.36;
    const idleSpineYaw = activeEra === 'sengoku' ? (activeWeaponId === 'katana' ? -0.16 : -0.12) : -0.26;

    let targetHipsY = 0.96 + hipBob + idleBreath - speedNorm * 0.025 - stopDip * 0.09 - dashDip;
    let targetHipsZ = balanceShift * (1 - speedNorm * 0.7);
    let targetHipsYaw = idleSpineYaw * 0.45 + latNorm * 0.18;
    let targetSpinePitch = 0.08 + momentumLean + stopDip * 0.14 + Math.sin(elapsed * 2.2) * 0.015;
    let targetSpineYaw = idleSpineYaw * 0.55 + Math.sin(fighter.walkDistance * 3.5) * 0.045 * speedNorm;
    let targetSpineRoll = -latNorm * 0.14;
    let targetRShoulderX = idleRShoulderX + Math.sin(elapsed * 2.2) * 0.022 + stopDip * 0.08;
    let targetRShoulderZ = idleRShoulderZ;
    let targetRElbowX = idleRElbowX;
    let targetRWristX = idleRWristX + stopDip * 0.1;
    let targetRWristZ = 0;
    let targetLShoulderX =
      activeEra === 'sengoku' ? (isLongSpear ? -0.78 : -0.62) : -0.5;
    let targetLShoulderZ = activeEra === 'sengoku' ? 0.32 : 0.06;
    let targetLElbowX =
      activeEra === 'sengoku' ? (isLongSpear ? -0.58 : -0.9) : -0.85;
    let targetLWristX = activeEra === 'sengoku' ? 0.12 : 0;
    let targetShieldScale = 0.84 * characterShieldScale;
    let targetSlashOpacity = 0;

    if (fighter.phase === 'IDLE' && !fighter.isGuarding && armOverride?.hasArm) {
      targetRShoulderX = armOverride.shoulderPitch;
      targetRShoulderZ = armOverride.shoulderRoll;
      targetRElbowX = armOverride.elbowBend;
      targetRWristZ = armOverride.wristTwist;
      targetSpinePitch = 0.08 + Math.max(0, -armOverride.shoulderPitch - 0.5) * 0.08;
    }

    const isHeavy = fighter.attackKind === 'heavy';
    const isBackhand = !isThrustPattern && !isVerticalPattern && !isDiagonalPattern && !isHeavy && fighter.comboStep === 1;
    const atkDir = fighter.attackDirection ?? 'mid';
    const guardDir = fighter.guardDirection ?? 'mid';
    const heavyWindupBoost = isHeavy ? 1.18 : 1.0;

    if ((fighter.evadeTimer ?? 0) > 0.01) {
      const slipPulse = Math.sin(Math.min(1, (fighter.evadeTimer ?? 0) / 0.24) * Math.PI);
      const slipSign = fighter.evadeDir || -1;
      targetHipsY -= 0.11 * slipPulse;
      targetHipsZ += slipSign * 0.15 * slipPulse;
      targetHipsYaw += slipSign * 0.34 * slipPulse;
      targetSpineRoll += -slipSign * 0.44 * slipPulse;
      targetSpinePitch += 0.12 * slipPulse;
      targetRShoulderZ -= slipSign * 0.22 * slipPulse;
    } else if ((fighter.deflectTimer ?? 0) > 0.01) {
      const defPulse = Math.sin(Math.min(1, (fighter.deflectTimer ?? 0) / 0.28) * Math.PI);
      targetSpineYaw = THREE.MathUtils.lerp(idleSpineYaw, -0.36, defPulse);
      targetSpinePitch = 0.06 - 0.08 * defPulse;
      targetRShoulderX = -1.18 - 0.24 * defPulse;
      targetRShoulderZ = 0.42 * defPulse;
      targetRElbowX = -0.82;
      targetRWristZ = 0.78 * defPulse;
      targetLShoulderX = -1.15;
      targetLShoulderZ = activeEra === 'sengoku' ? 0.45 : -0.18;
      targetLElbowX = -0.68;
      swordEdgeMat.emissiveIntensity = 0.48 + defPulse * 0.65;
    } else if ((fighter.feintVisualTimer ?? 0) > 0.01 && fighter.phase === 'IDLE') {
      const checkPulse = Math.sin(Math.min(1, (fighter.feintVisualTimer ?? 0) / 0.28) * Math.PI);
      targetHipsY -= 0.06 * checkPulse;
      targetSpineYaw = THREE.MathUtils.lerp(idleSpineYaw, -0.42, checkPulse);
      targetSpinePitch = 0.12 * checkPulse;
      targetRShoulderX = THREE.MathUtils.lerp(idleRShoulderX, -1.32, checkPulse);
      targetRShoulderZ = THREE.MathUtils.lerp(idleRShoulderZ, -0.28, checkPulse);
      targetRElbowX = THREE.MathUtils.lerp(idleRElbowX, -1.42, checkPulse);
      targetRWristX = -0.28 * checkPulse;
    }

    if (fighter.phase === 'WINDUP') {
      const w = smootherstep(p);
      const dirShoulderShift = atkDir === 'high' ? -0.34 : atkDir === 'low' ? 0.36 : 0;
      const dirPitchShift = atkDir === 'high' ? -0.12 : atkDir === 'low' ? 0.16 : 0;
      targetHipsY = THREE.MathUtils.lerp(0.96, atkDir === 'low' ? 0.83 : 0.91, w);
      if (isThrustPattern) {
        targetSpinePitch = THREE.MathUtils.lerp(0.08, -0.04 + dirPitchShift, w);
        targetSpineYaw = THREE.MathUtils.lerp(idleSpineYaw, -0.58 * heavyWindupBoost, w);
        targetRShoulderX = THREE.MathUtils.lerp(idleRShoulderX, 0.54 + dirShoulderShift * 0.5, w);
        targetRShoulderZ = THREE.MathUtils.lerp(idleRShoulderZ, -0.24, w);
        targetRElbowX = THREE.MathUtils.lerp(idleRElbowX, -1.62, w);
        targetRWristX = THREE.MathUtils.lerp(0.05, -0.16, w);
      } else if (isVerticalPattern) {
        targetSpinePitch = THREE.MathUtils.lerp(0.08, -0.15, w);
        targetSpineYaw = THREE.MathUtils.lerp(idleSpineYaw, -0.18, w);
        targetRShoulderX = THREE.MathUtils.lerp(idleRShoulderX, -2.52, w);
        targetRShoulderZ = THREE.MathUtils.lerp(idleRShoulderZ, -0.06, w);
        targetRElbowX = THREE.MathUtils.lerp(idleRElbowX, -0.92, w);
        targetRWristX = THREE.MathUtils.lerp(0.15, -0.35, w);
      } else if (isDiagonalPattern) {
        targetSpinePitch = THREE.MathUtils.lerp(0.08, -0.09 + dirPitchShift, w);
        targetSpineYaw = THREE.MathUtils.lerp(idleSpineYaw, -0.62 * heavyWindupBoost, w);
        targetRShoulderX = THREE.MathUtils.lerp(idleRShoulderX, -2.18 + dirShoulderShift, w);
        targetRShoulderZ = THREE.MathUtils.lerp(idleRShoulderZ, -0.46, w);
        targetRElbowX = THREE.MathUtils.lerp(idleRElbowX, -1.08, w);
        targetRWristX = -0.22;
      } else if (isBackhand) {
        targetSpinePitch = THREE.MathUtils.lerp(0.08, -0.04 + dirPitchShift, w);
        targetSpineYaw = THREE.MathUtils.lerp(idleSpineYaw, 0.54, w);
        targetRShoulderX = THREE.MathUtils.lerp(idleRShoulderX, -1.42 + dirShoulderShift, w);
        targetRShoulderZ = THREE.MathUtils.lerp(idleRShoulderZ, 0.48, w);
        targetRElbowX = THREE.MathUtils.lerp(idleRElbowX, -1.18, w);
        targetRWristX = -0.2;
      } else {
        targetSpinePitch = THREE.MathUtils.lerp(0.08, -0.08 + dirPitchShift, w);
        targetSpineYaw = THREE.MathUtils.lerp(idleSpineYaw, -0.74 * heavyWindupBoost, w);
        targetRShoulderX = THREE.MathUtils.lerp(idleRShoulderX, -1.48 + dirShoulderShift * 0.6, w);
        targetRShoulderZ = THREE.MathUtils.lerp(idleRShoulderZ, -0.82 * heavyWindupBoost, w);
        targetRElbowX = THREE.MathUtils.lerp(idleRElbowX, -0.96, w);
        targetRWristX = -0.22;
      }
      swordEdgeMat.emissiveIntensity =
        (activeEra === 'majapahit' ? 0.2 + w * 0.34 : 0.28 + w * 0.92) * (isHeavy ? 1.45 : 1.0);
    } else if (fighter.phase === 'ACTIVE') {
      const swingCurve = smootherstep(p);
      const dirActivePitch = atkDir === 'high' ? -0.34 : atkDir === 'low' ? 0.42 : 0;
      targetHipsY = isVerticalPattern || atkDir === 'low' ? 0.82 : 0.89;
      slashArcMesh.position.y = atkDir === 'high' ? 0.82 : atkDir === 'low' ? 0.24 : 0.56;
      if (isThrustPattern) {
        targetSpinePitch = 0.28 + (atkDir === 'low' ? 0.16 : atkDir === 'high' ? -0.14 : 0);
        targetSpineYaw = THREE.MathUtils.lerp(-0.56, 0.44, swingCurve);
        targetRShoulderX = THREE.MathUtils.lerp(0.54, -1.42 + dirActivePitch, swingCurve);
        targetRShoulderZ = THREE.MathUtils.lerp(-0.24, 0.04, swingCurve);
        targetRElbowX = THREE.MathUtils.lerp(-1.62, -0.05, swingCurve);
        targetRWristX = THREE.MathUtils.lerp(-0.16, 0.18, swingCurve);
        slashArcMesh.rotation.z = THREE.MathUtils.lerp(0.24, -0.08, swingCurve);
      } else if (isVerticalPattern) {
        targetSpinePitch = THREE.MathUtils.lerp(-0.15, 0.34, swingCurve);
        targetSpineYaw = THREE.MathUtils.lerp(-0.18, 0.18, swingCurve);
        targetRShoulderX = THREE.MathUtils.lerp(-2.52, 0.52, swingCurve);
        targetRShoulderZ = THREE.MathUtils.lerp(-0.06, 0.06, swingCurve);
        targetRElbowX = THREE.MathUtils.lerp(-0.92, -0.16, swingCurve);
        targetRWristX = THREE.MathUtils.lerp(-0.35, 0.48, swingCurve);
        slashArcMesh.rotation.z = THREE.MathUtils.lerp(Math.PI * 0.65, Math.PI * 0.35, swingCurve);
      } else if (isDiagonalPattern) {
        targetSpinePitch = 0.26 + (atkDir === 'low' ? 0.18 : atkDir === 'high' ? -0.12 : 0);
        targetSpineYaw = THREE.MathUtils.lerp(-0.62, 0.66, swingCurve);
        targetRShoulderX = THREE.MathUtils.lerp(-2.18 + dirActivePitch, 0.58 + dirActivePitch * 0.45, swingCurve);
        targetRShoulderZ = THREE.MathUtils.lerp(-0.46, 0.42, swingCurve);
        targetRElbowX = THREE.MathUtils.lerp(-1.08, -0.16, swingCurve);
        targetRWristX = THREE.MathUtils.lerp(-0.22, 0.44, swingCurve);
        slashArcMesh.rotation.z = THREE.MathUtils.lerp(0.72, -0.58, swingCurve);
      } else if (isBackhand) {
        targetSpinePitch = 0.22 + (atkDir === 'low' ? 0.16 : atkDir === 'high' ? -0.12 : 0);
        targetSpineYaw = THREE.MathUtils.lerp(0.54, -0.62, swingCurve);
        targetRShoulderX = THREE.MathUtils.lerp(-1.42 + dirActivePitch, 0.52 + dirActivePitch * 0.5, swingCurve);
        targetRShoulderZ = THREE.MathUtils.lerp(0.48, -0.42, swingCurve);
        targetRElbowX = THREE.MathUtils.lerp(-1.18, -0.22, swingCurve);
        targetRWristX = THREE.MathUtils.lerp(-0.2, 0.36, swingCurve);
        slashArcMesh.rotation.z = THREE.MathUtils.lerp(-0.45, 0.65, swingCurve);
      } else {
        targetSpinePitch = 0.22 + (atkDir === 'low' ? 0.18 : atkDir === 'high' ? -0.12 : 0);
        targetSpineYaw = THREE.MathUtils.lerp(-0.74, 0.82, swingCurve);
        targetRShoulderX = THREE.MathUtils.lerp(-1.48 + dirActivePitch, -1.1 + dirActivePitch * 0.5, swingCurve);
        targetRShoulderZ = THREE.MathUtils.lerp(-0.82, 0.44, swingCurve);
        targetRElbowX = THREE.MathUtils.lerp(-0.96, -0.22, swingCurve);
        targetRWristX = THREE.MathUtils.lerp(-0.22, 0.34, swingCurve);
        targetRWristZ = THREE.MathUtils.lerp(-0.35, 0.42, swingCurve);
        slashArcMesh.rotation.z = THREE.MathUtils.lerp(0.28, -0.35, swingCurve);
      }
      targetSlashOpacity =
        Math.sin(p * Math.PI) *
        (activeEra === 'majapahit' ? 0.44 : 0.78) *
        (isHeavy ? 1.25 : 1.0);
      swordEdgeMat.emissiveIntensity = (activeEra === 'majapahit' ? 0.38 : 0.98) * (isHeavy ? 1.35 : 1.0);
    } else if (fighter.phase === 'RECOVERY') {
      const rec = smootherstep(p);
      targetHipsY = THREE.MathUtils.lerp(0.88, 0.96, rec);
      targetSpinePitch = THREE.MathUtils.lerp(0.26, 0.08 + momentumLean, rec);
      targetSpineYaw = THREE.MathUtils.lerp(isBackhand ? -0.55 : isVerticalPattern ? 0.18 : 0.62, idleSpineYaw * 0.55, rec);
      if (isThrustPattern) {
        targetRShoulderX = THREE.MathUtils.lerp(-1.38, idleRShoulderX, rec);
        targetRShoulderZ = THREE.MathUtils.lerp(0.04, idleRShoulderZ, rec);
        targetRElbowX = THREE.MathUtils.lerp(-0.08, idleRElbowX, rec);
        targetRWristX = THREE.MathUtils.lerp(0.18, idleRWristX, rec);
      } else if (isVerticalPattern) {
        targetRShoulderX = THREE.MathUtils.lerp(0.45, idleRShoulderX, rec);
        targetRShoulderZ = THREE.MathUtils.lerp(0.05, idleRShoulderZ, rec);
        targetRElbowX = THREE.MathUtils.lerp(-0.2, idleRElbowX, rec);
        targetRWristX = THREE.MathUtils.lerp(0.42, idleRWristX, rec);
      } else {
        targetRShoulderX = THREE.MathUtils.lerp(isDiagonalPattern ? 0.52 : -0.95, idleRShoulderX, rec);
        targetRShoulderZ = THREE.MathUtils.lerp(isBackhand ? -0.38 : 0.36, idleRShoulderZ, rec);
        targetRElbowX = THREE.MathUtils.lerp(-0.22, idleRElbowX, rec);
        targetRWristX = THREE.MathUtils.lerp(0.36, idleRWristX, rec);
      }
      targetSlashOpacity = (1 - rec) * 0.2;
      swordEdgeMat.emissiveIntensity = 0.14;
    } else if (fighter.phase === 'STUNNED') {
      const recoil = Math.sin(p * Math.PI);
      targetHipsY = 0.92;
      targetSpinePitch = -0.35 * recoil - 0.1;
      targetSpineYaw = -0.4;
      targetRShoulderX = 0.25;
      targetRShoulderZ = -0.75;
      targetRElbowX = -0.35;
      swordEdgeMat.emissiveIntensity = 0.05;
    } else if (fighter.phase === 'KO') {
      targetHipsY = 0.45;
      targetSpinePitch = -1.1;
      targetRShoulderX = 0.5;
      targetRShoulderZ = -0.9;
      swordEdgeMat.emissiveIntensity = 0;
    } else if (fighter.isGuarding) {
      targetHipsY = guardDir === 'low' ? 0.82 : guardDir === 'high' ? 0.96 : 0.91;
      targetSpinePitch = guardDir === 'low' ? 0.26 : guardDir === 'high' ? -0.02 : 0.12;
      targetSpineYaw = activeEra === 'sengoku' ? -0.18 : 0.42;
      if (activeEra === 'sengoku') {
        targetLShoulderX = guardDir === 'high' ? -1.28 : -0.92;
        targetLShoulderZ = 0.42;
        targetLElbowX = -0.88;
        targetRShoulderX = guardDir === 'high' ? -1.35 : guardDir === 'low' ? -0.48 : -0.95;
        targetRShoulderZ = 0.36;
        targetRElbowX = -1.1;
        targetRWristZ = 0.65;
      } else {
        targetLShoulderX = guardDir === 'high' ? -1.48 : guardDir === 'low' ? -0.78 : -1.1;
        targetLShoulderZ = 0.1;
        targetLElbowX = guardDir === 'high' ? -0.42 : guardDir === 'low' ? -0.82 : -0.58;
        targetRShoulderX = -0.78;
        targetRElbowX = -1.25;
      }
      targetShieldScale = 1.05 * characterShieldScale;
      shieldMesh.rotation.x = THREE.MathUtils.damp(shieldMesh.rotation.x, 1.48, 18, dt);
      shieldMesh.rotation.y = THREE.MathUtils.damp(shieldMesh.rotation.y, 0.05, 18, dt);
      swordEdgeMat.emissiveIntensity = activeEra === 'sengoku' ? 0.28 : 0.14;
    } else if ((fighter.deflectTimer ?? 0) <= 0.01) {
      slashArcMesh.position.y = 0.56;
      shieldMesh.rotation.x = THREE.MathUtils.damp(shieldMesh.rotation.x, 0.78, 16, dt);
      shieldMesh.rotation.y = THREE.MathUtils.damp(shieldMesh.rotation.y, -0.22, 16, dt);
      swordEdgeMat.emissiveIntensity = 0.1;
    }

    // Two-handed Sengoku non-clipping hilt tracking for left arm/wrist
    if (
      activeEra === 'sengoku' &&
      !fighter.isGuarding &&
      (fighter.deflectTimer ?? 0) <= 0.01 &&
      fighter.phase !== 'KO' &&
      fighter.phase !== 'STUNNED'
    ) {
      targetLShoulderX = THREE.MathUtils.clamp(targetRShoulderX - 0.14, -2.35, 0.45);
      targetLShoulderZ = THREE.MathUtils.clamp(0.32 + targetRShoulderZ * 0.25, 0.14, 0.52);
      targetLElbowX = THREE.MathUtils.clamp(targetRElbowX - 0.08, -1.45, -0.15);
      targetLWristX = 0.22;
    }

    // Clamp joint envelopes so limbs and blades never clip back through torso
    targetRShoulderX = THREE.MathUtils.clamp(targetRShoulderX, -2.6, 0.72);
    targetRShoulderZ = THREE.MathUtils.clamp(targetRShoulderZ, -1.0, 0.55);
    targetRElbowX = THREE.MathUtils.clamp(targetRElbowX, -1.7, -0.05);
    targetRWristX = THREE.MathUtils.clamp(targetRWristX, -0.45, 0.85);
    targetLShoulderX = THREE.MathUtils.clamp(targetLShoulderX, -2.4, 0.6);
    targetLShoulderZ = THREE.MathUtils.clamp(targetLShoulderZ, -0.35, 0.6);
    targetLElbowX = THREE.MathUtils.clamp(targetLElbowX, -1.65, -0.05);

    const bodySmooth = fighter.phase === 'ACTIVE' ? 0.042 : fighter.phase === 'WINDUP' ? 0.065 : 0.1;
    const armSmooth = fighter.phase === 'ACTIVE' ? 0.032 : fighter.phase === 'WINDUP' ? 0.055 : 0.095;

    hips.position.y = smoothDamp(hips.position.y, targetHipsY, 'hipsY', bodySmooth, dt);
    hips.position.z = smoothDamp(hips.position.z, targetHipsZ, 'hipsZ', bodySmooth, dt);
    hips.rotation.y = smoothDamp(hips.rotation.y, targetHipsYaw, 'hipsYaw', bodySmooth, dt);
    spine.rotation.x = smoothDamp(spine.rotation.x, targetSpinePitch, 'spinePitch', bodySmooth, dt);
    spine.rotation.y = smoothDamp(spine.rotation.y, targetSpineYaw, 'spineYaw', bodySmooth, dt);
    spine.rotation.z = smoothDamp(spine.rotation.z, targetSpineRoll, 'spineRoll', bodySmooth, dt);
    const targetNeckYaw =
      fighter.phase === 'KO' || fighter.phase === 'STUNNED' ? 0 : -(spine.rotation.y + hips.rotation.y) * 0.85;
    neck.rotation.y = THREE.MathUtils.damp(neck.rotation.y, targetNeckYaw, 20, dt);

    rShoulder.rotation.x = smoothDamp(rShoulder.rotation.x, targetRShoulderX, 'rShoulderX', armSmooth, dt);
    rShoulder.rotation.z = smoothDamp(rShoulder.rotation.z, targetRShoulderZ, 'rShoulderZ', armSmooth, dt);
    rElbow.rotation.x = smoothDamp(rElbow.rotation.x, targetRElbowX, 'rElbowX', armSmooth, dt);
    rWrist.rotation.x = smoothDamp(rWrist.rotation.x, targetRWristX, 'rWristX', armSmooth, dt);
    rWrist.rotation.z = smoothDamp(rWrist.rotation.z, targetRWristZ, 'rWristZ', armSmooth, dt);

    lShoulder.rotation.x = smoothDamp(lShoulder.rotation.x, targetLShoulderX, 'lShoulderX', 0.075, dt);
    lShoulder.rotation.z = smoothDamp(lShoulder.rotation.z, targetLShoulderZ, 'lShoulderZ', 0.075, dt);
    lElbow.rotation.x = smoothDamp(lElbow.rotation.x, targetLElbowX, 'lElbowX', 0.075, dt);
    lWrist.rotation.x = smoothDamp(lWrist.rotation.x, targetLWristX, 'lWristX', 0.075, dt);

    // Lower body: lead-foot combat stance + forward/back gait + lateral sidestep abduction + ankle ground-flatness
    const stanceSpread = fighter.phase === 'ACTIVE' ? (isThrustPattern ? 0.44 : 0.34) : fighter.phase === 'WINDUP' ? 0.24 : 0.17;
    const kneeFlexBase = 0.28 + stopDip * 0.28 + dashDip * 1.4;
    const latSwing = Math.sin(fighter.walkDistance * 3.5) * Math.abs(latNorm);
    const lThighX = -stanceSpread + stride;
    const rThighX = stanceSpread - stride;
    const lKneeX = kneeFlexBase + Math.max(0, -stride) * 0.55;
    const rKneeX = kneeFlexBase - 0.03 + Math.max(0, stride) * 0.55;
    const lThighZ = -0.05 + latNorm * 0.14 - Math.abs(latSwing) * 0.14;
    const rThighZ = 0.05 + latNorm * 0.14 + Math.abs(latSwing) * 0.14;

    leftLeg.thigh.rotation.x = THREE.MathUtils.damp(leftLeg.thigh.rotation.x, lThighX, 18, dt);
    rightLeg.thigh.rotation.x = THREE.MathUtils.damp(rightLeg.thigh.rotation.x, rThighX, 18, dt);
    leftLeg.thigh.rotation.z = THREE.MathUtils.damp(leftLeg.thigh.rotation.z, lThighZ, 18, dt);
    rightLeg.thigh.rotation.z = THREE.MathUtils.damp(rightLeg.thigh.rotation.z, rThighZ, 18, dt);
    leftLeg.knee.rotation.x = THREE.MathUtils.damp(leftLeg.knee.rotation.x, lKneeX, 18, dt);
    rightLeg.knee.rotation.x = THREE.MathUtils.damp(rightLeg.knee.rotation.x, rKneeX, 18, dt);

    // Heel-toe ground contact compensation at ankle
    const heelPitchL = -(leftLeg.thigh.rotation.x + leftLeg.knee.rotation.x) * 0.82 - stopDip * 0.08;
    const heelPitchR = -(rightLeg.thigh.rotation.x + rightLeg.knee.rotation.x) * 0.82 - stopDip * 0.08;
    leftLeg.ankle.rotation.x = THREE.MathUtils.damp(leftLeg.ankle.rotation.x, heelPitchL, 20, dt);
    rightLeg.ankle.rotation.x = THREE.MathUtils.damp(rightLeg.ankle.rotation.x, heelPitchR, 20, dt);
    leftLeg.ankle.rotation.z = THREE.MathUtils.damp(leftLeg.ankle.rotation.z, -leftLeg.thigh.rotation.z * 0.75, 18, dt);
    rightLeg.ankle.rotation.z = THREE.MathUtils.damp(rightLeg.ankle.rotation.z, -rightLeg.thigh.rotation.z * 0.75, 18, dt);

    const sScale = THREE.MathUtils.damp(shieldMesh.scale.x, targetShieldScale, 20, dt);
    shieldMesh.scale.set(sScale, sScale, sScale);
    slashArcMat.opacity = targetSlashOpacity;

    if (fighter.hitFlashTimer > 0) {
      armorMat.emissive.setHex(0xffe0a0);
      armorMat.emissiveIntensity = 1.15;
      skinMat.emissive.setHex(0xffffff);
      skinMat.emissiveIntensity = 0.7;
      swordEdgeMat.emissive.setHex(0xffd27d);
      swordEdgeMat.emissiveIntensity = 1.3;
    } else {
      armorMat.emissive.setHex(0x000000);
      armorMat.emissiveIntensity = 0;
      skinMat.emissive.setHex(0x000000);
      skinMat.emissiveIntensity = 0;
      swordEdgeMat.emissive.setHex(0x3b2a14);
    }

    root.position.x = fighter.x;
    root.position.z = fighter.z ?? 0;
    let targetRootYaw = facingSign > 0 ? Math.PI / 2 : -Math.PI / 2;
    if (typeof opponentX === 'number' && typeof opponentZ === 'number') {
      const dx = opponentX - fighter.x;
      const dz = opponentZ - (fighter.z ?? 0);
      if (dx * dx + dz * dz > 0.04) {
        targetRootYaw = Math.atan2(dx, dz);
      }
    }
    root.rotation.y = THREE.MathUtils.damp(root.rotation.y, targetRootYaw, 18, dt);
    const rootYaw = root.rotation.y;

    const shadowStretch =
      fighter.phase === 'KO' ? 0.68 : fighter.phase === 'ACTIVE' ? 1.14 : fighter.isGuarding ? 1.06 : 1.0;
    const offsetDist = 0.96 * shadowStretch;
    const wx = sunShadowDir.x * offsetDist;
    const wz = sunShadowDir.z * offsetDist;
    const cosYaw = Math.cos(rootYaw);
    const sinYaw = Math.sin(rootYaw);
    directionalCastShadow.position.x = wx * cosYaw - wz * sinYaw;
    directionalCastShadow.position.z = wx * sinYaw + wz * cosYaw;
    directionalCastShadow.rotation.y = worldShadowAngle - rootYaw;
    directionalCastShadow.scale.set(
      shadowStretch,
      fighter.phase === 'KO' ? 1.35 : 1.0,
      1
    );
    castShadowMat.opacity = fighter.phase === 'KO' ? 0.88 : 0.78;
  };

  return {
    root,
    hips,
    spine,
    neck,
    rShoulder,
    rElbow,
    rWrist,
    lShoulder,
    lElbow,
    lWrist,
    lThigh: leftLeg.thigh,
    lKnee: leftLeg.knee,
    lAnkle: leftLeg.ankle,
    rThigh: rightLeg.thigh,
    rKnee: rightLeg.knee,
    rAnkle: rightLeg.ankle,
    shieldMesh,
    shieldMat,
    swordEdgeMat,
    slashArcMesh,
    slashArcMat,
    armorMat,
    coreMat,
    updatePose,
    setFirstPersonHidden: (hidden: boolean) => {
      if (firstPersonHidden === hidden) return;
      firstPersonHidden = hidden;
      hips.visible = !hidden;
    },
    setShadowsEnabled: (enabled: boolean) => {
      for (let i = 0; i < shadowMeshes.length; i++) {
        shadowMeshes[i].castShadow = enabled;
        shadowMeshes[i].receiveShadow = enabled;
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
