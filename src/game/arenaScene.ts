import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createGladiatorRig, type FighterRig } from './fighterRig';
import { getLocationSpec, type LocationId } from './locations';
import { buildMajapahitWorlds } from './majapahitWorld';
import { createProceduralTextures } from './materials';
import { buildRomanColosseumPopulation } from './romanProps';
import { type DuelState } from './combatEngine';
import { type ArmTrackingTarget } from './visionMath';
import {
  FixedRingPool,
  FpsMonitor,
  getGraphicsQualitySpec,
  type GraphicsQualityId,
  type RenderMetricsSnapshot,
} from './renderConfig';

interface SparkParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

interface ShockwaveSlot {
  active: boolean;
  x: number;
  y: number;
  life: number;
  duration: number;
  color: THREE.Color;
}

interface DustMote {
  x: number;
  y: number;
  z: number;
  speed: number;
  drift: number;
  phase: number;
  scale: number;
}

export interface ArenaSceneHandle {
  spawnSparkBurst: (x: number, y: number, colorHex: number, count: number, speed?: number) => void;
  spawnShockwave: (x: number, y: number, colorHex: number) => void;
  setQuality: (quality: GraphicsQualityId) => void;
  getRenderMetrics: () => RenderMetricsSnapshot;
  dispose: () => void;
}

const _dummyObj = new THREE.Object3D();
const _camTarget = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _portalParentMat = new THREE.Matrix4();
const _portalLocalMat = new THREE.Matrix4();
const _portalWorldMat = new THREE.Matrix4();
const _portalPos = new THREE.Vector3();
const _portalQuat = new THREE.Quaternion();
const _portalScale = new THREE.Vector3(1, 1, 1);

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export function mountArenaScene(
  container: HTMLElement,
  getState: () => DuelState,
  onStep: (dt: number, rawDt: number) => void,
  getArmOverride?: () => ArmTrackingTarget | undefined,
  initialQuality: GraphicsQualityId = 'high'
): ArenaSceneHandle {
  const isSoftwareGl = detectSoftwareGl();
  let activeQuality: GraphicsQualityId = initialQuality;
  let activeQualitySpec = getGraphicsQualitySpec(initialQuality);
  let effectiveShadows = !isSoftwareGl && activeQualitySpec.shadowsEnabled;

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, activeQualitySpec.maxPixelRatio)
  );
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.shadowMap.enabled = effectiveShadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.setAttribute('data-testid', 'arena-webgl-canvas');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  // Golden Roman afternoon atmospheric sky + matched horizon haze
  const SKY_COLOR = 0xd6b07c;
  scene.background = new THREE.Color(SKY_COLOR);
  scene.fog = new THREE.FogExp2(SKY_COLOR, 0.0115);

  const camera = new THREE.PerspectiveCamera(
    48,
    (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
    0.1,
    180
  );
  camera.position.set(-1.5, 4.1, 11.2);

  // Studio IBL Environment (kept low so shadow sides stay deep and dramatic)
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = activeQualitySpec.envMapIntensity;
  roomEnv.dispose();
  pmremGenerator.dispose();

  // High-Contrast Late-Afternoon Golden Sun & Deep Umber Shadow Fill
  const SUN_POSITION = new THREE.Vector3(16, 11.5, 9.5);
  const sunGroundLen = Math.hypot(SUN_POSITION.x, SUN_POSITION.z);
  const sunShadowDir = {
    x: -SUN_POSITION.x / sunGroundLen,
    z: -SUN_POSITION.z / sunGroundLen,
  };

  const hemiLight = new THREE.HemisphereLight(0x88b4e6, 0x1c1209, 0.32);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffcb78, 3.25);
  sunLight.position.copy(SUN_POSITION);
  sunLight.castShadow = effectiveShadows;
  sunLight.shadow.mapSize.set(activeQualitySpec.shadowMapSize, activeQualitySpec.shadowMapSize);
  sunLight.shadow.radius = 1.5;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 48;
  sunLight.shadow.camera.left = -18;
  sunLight.shadow.camera.right = 18;
  sunLight.shadow.camera.top = 18;
  sunLight.shadow.camera.bottom = -18;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);

  const warmRimLight = new THREE.DirectionalLight(0xff9f48, 0.34);
  warmRimLight.position.set(-12, 7, -10);
  scene.add(warmRimLight);

  // Subtle recessed torch glow deep inside the shadowed vaulted portals
  const portalGlowLeft = new THREE.PointLight(0xff8c32, 3.0, 8, 1.8);
  portalGlowLeft.position.set(-6.5, 1.9, -9.5);
  scene.add(portalGlowLeft);

  const portalGlowRight = new THREE.PointLight(0xff8c32, 3.0, 8, 1.8);
  portalGlowRight.position.set(6.5, 1.9, -9.5);
  scene.add(portalGlowRight);

  // Procedural Historical Roman Textures
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const textures = createProceduralTextures(Math.min(maxAniso, activeQualitySpec.anisotropyCap));

  const trackedGeos: THREE.BufferGeometry[] = [];
  const trackedMats: THREE.Material[] = [];
  const trackedInstanced: THREE.InstancedMesh[] = [];
  const shadowCasters: THREE.Object3D[] = [];
  const shadowReceivers: THREE.Object3D[] = [];

  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    trackedGeos.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    trackedMats.push(m);
    return m;
  };
  const trackI = <T extends THREE.InstancedMesh>(inst: T): T => {
    trackedInstanced.push(inst);
    return inst;
  };
  const markCastReceive = (obj: THREE.Object3D, cast: boolean, receive: boolean) => {
    if (cast) {
      obj.castShadow = effectiveShadows;
      shadowCasters.push(obj);
    }
    if (receive) {
      obj.receiveShadow = effectiveShadows;
      shadowReceivers.push(obj);
    }
  };

  // Authentic Roman Stone, Sand, Timber & Bronze Materials
  const travertineMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.travertineMap,
      bumpMap: textures.travertineBump,
      bumpScale: 0.035,
      roughness: 0.84,
      metalness: 0.04,
    })
  );

  const warmStoneMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xb69c78,
      bumpMap: textures.travertineBump,
      bumpScale: 0.028,
      roughness: 0.88,
      metalness: 0.03,
    })
  );

  const darkStoneMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x140d08,
      roughness: 0.96,
      metalness: 0.02,
    })
  );

  const bronzeMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xb3833e,
      roughness: 0.3,
      metalness: 0.86,
    })
  );

  const timberMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x624024,
      roughness: 0.85,
      metalness: 0.04,
    })
  );

  const romanGroup = new THREE.Group();
  scene.add(romanGroup);

  // 1. Extended Ancient Rome Earth Ground Plane (prevents floating void)
  const outerEarth = new THREE.Mesh(
    trackG(new THREE.CircleGeometry(85, 48)),
    trackM(
      new THREE.MeshStandardMaterial({
        color: 0x8f734a,
        roughness: 0.94,
        metalness: 0.02,
      })
    )
  );
  outerEarth.rotation.x = -Math.PI / 2;
  outerEarth.position.y = -0.18;
  markCastReceive(outerEarth, false, true);
  romanGroup.add(outerEarth);

  // 2. Compacted Gladiator Harena Sand Floor (top surface y = 0)
  const sandFloorMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.arenaFloorMap,
      bumpMap: textures.arenaFloorBump,
      bumpScale: 0.022,
      roughness: 0.9,
      metalness: 0.03,
    })
  );
  const sandFloor = new THREE.Mesh(trackG(new THREE.CylinderGeometry(11.6, 11.7, 0.24, 56)), sandFloorMat);
  sandFloor.position.y = -0.12;
  markCastReceive(sandFloor, false, true);
  romanGroup.add(sandFloor);

  // Carved Stone Arena Curb Ring around the sand pit
  const curbRing = new THREE.Mesh(trackG(new THREE.TorusGeometry(11.55, 0.22, 10, 56)), warmStoneMat);
  curbRing.rotation.x = Math.PI / 2;
  curbRing.position.y = 0.04;
  markCastReceive(curbRing, true, true);
  romanGroup.add(curbRing);

  // 3. Podium Wall & Three Vaulted Underground / Vomitoria Entrances
  const ARC_START = Math.PI * 0.3;
  const ARC_END = Math.PI * 1.7;
  const ARC_SPAN = ARC_END - ARC_START;

  const PODIUM_SEGMENTS = 30;
  const portalAngles = [Math.PI * 0.62, Math.PI, Math.PI * 1.38];
  const podiumWallGeo = trackG(new THREE.BoxGeometry(1.92, 1.55, 0.95));
  const podiumInst = trackI(new THREE.InstancedMesh(podiumWallGeo, travertineMat, PODIUM_SEGMENTS));
  markCastReceive(podiumInst, true, true);

  // Grounded podium perimeter cast & ambient-occlusion shadow strip on the sand
  const archOcclMat = trackM(
    new THREE.MeshBasicMaterial({
      map: textures.archOcclShadowMap,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  const podiumShadowGeo = trackG(new THREE.PlaneGeometry(2.5, 2.85));
  const podiumShadowInst = trackI(new THREE.InstancedMesh(podiumShadowGeo, archOcclMat, PODIUM_SEGMENTS));

  let podiumCount = 0;
  for (let i = 0; i < PODIUM_SEGMENTS; i++) {
    const t = i / (PODIUM_SEGMENTS - 1);
    const angle = ARC_START + t * ARC_SPAN;
    // Leave clean openings for the 3 vaulted entrances
    const nearPortal = portalAngles.some((pa) => Math.abs(angle - pa) < 0.1);
    if (nearPortal) continue;

    const r = 11.9;
    const px = Math.sin(angle) * r;
    const pz = Math.cos(angle) * r;
    _dummyObj.position.set(px, 0.72, pz);
    _dummyObj.rotation.set(0, angle, 0);
    _dummyObj.scale.set(1, 1, 1);
    _dummyObj.updateMatrix();
    podiumInst.setMatrixAt(podiumCount, _dummyObj.matrix);

    // Inner sand edge shadow cast inward from podium wall + directional sun offset
    const sr = 10.95;
    _dummyObj.rotation.order = 'YXZ';
    _dummyObj.position.set(
      Math.sin(angle) * sr + sunShadowDir.x * 0.48,
      0.02,
      Math.cos(angle) * sr + sunShadowDir.z * 0.48
    );
    _dummyObj.rotation.set(-Math.PI / 2, angle, 0);
    _dummyObj.scale.set(1, 1, 1);
    _dummyObj.updateMatrix();
    podiumShadowInst.setMatrixAt(podiumCount, _dummyObj.matrix);
    _dummyObj.rotation.order = 'XYZ';

    podiumCount++;
  }
  podiumInst.count = podiumCount;
  podiumInst.computeBoundingSphere();
  podiumShadowInst.count = podiumCount;
  podiumShadowInst.computeBoundingSphere();
  romanGroup.add(podiumInst);
  romanGroup.add(podiumShadowInst);

  // Construct 3 Vaulted Stone Entrances (Jambs, Arch Voussoir, Recessed Tunnel & Portcullis Bars)
  const jambGeo = trackG(new THREE.BoxGeometry(0.48, 2.3, 1.15));
  const lintelGeo = trackG(new THREE.BoxGeometry(3.15, 0.36, 1.25));
  const portalArchGeo = trackG(new THREE.TorusGeometry(1.06, 0.25, 8, 16, Math.PI));
  const tunnelRecessGeo = trackG(new THREE.BoxGeometry(2.12, 2.25, 0.9));
  const archSoffitGeo = trackG(new THREE.BoxGeometry(2.1, 0.35, 0.95));
  const portcullisBarGeo = trackG(new THREE.CylinderGeometry(0.032, 0.032, 1.7, 6));
  const gateThresholdGeo = trackG(new THREE.PlaneGeometry(3.4, 3.8));
  const jambShadowGeo = trackG(new THREE.PlaneGeometry(1.5, 2.2));
  const gateShadowMat = trackM(
    new THREE.MeshBasicMaterial({
      map: textures.archOcclShadowMap,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );

  const portcullisBarInst = trackI(
    new THREE.InstancedMesh(portcullisBarGeo, bronzeMat, portalAngles.length * 7)
  );
  markCastReceive(portcullisBarInst, true, false);
  let barIdx = 0;

  portalAngles.forEach((angle) => {
    const portalGroup = new THREE.Group();
    const r = 11.95;
    const px = Math.sin(angle) * r;
    const pz = Math.cos(angle) * r;
    const portalRotY = angle + Math.PI;
    portalGroup.position.set(px, 0, pz);
    // Point local +Z inward toward arena center (0,0,0)
    portalGroup.rotation.y = portalRotY;

    const lJamb = new THREE.Mesh(jambGeo, travertineMat);
    lJamb.position.set(-1.14, 1.15, 0.08);
    markCastReceive(lJamb, true, true);
    portalGroup.add(lJamb);

    const rJamb = new THREE.Mesh(jambGeo, travertineMat);
    rJamb.position.set(1.14, 1.15, 0.08);
    markCastReceive(rJamb, true, true);
    portalGroup.add(rJamb);

    const corniceCap = new THREE.Mesh(lintelGeo, warmStoneMat);
    corniceCap.position.set(0, 3.25, 0.12);
    markCastReceive(corniceCap, true, true);
    portalGroup.add(corniceCap);

    const arch = new THREE.Mesh(portalArchGeo, travertineMat);
    arch.position.set(0, 2.15, 0.42);
    markCastReceive(arch, true, true);
    portalGroup.add(arch);

    // Recessed shadowed tunnel opening + dark soffit ceiling behind the stone jambs & arch
    const recess = new THREE.Mesh(tunnelRecessGeo, darkStoneMat);
    recess.position.set(0, 1.12, -0.35);
    markCastReceive(recess, false, true);
    portalGroup.add(recess);

    const archSoffit = new THREE.Mesh(archSoffitGeo, darkStoneMat);
    archSoffit.position.set(0, 2.38, -0.05);
    portalGroup.add(archSoffit);

    // Deep gate threshold shadow spilling onto the arena sand + jamb base contact shadows
    const thresholdShadow = new THREE.Mesh(gateThresholdGeo, gateShadowMat);
    thresholdShadow.rotation.x = -Math.PI / 2;
    thresholdShadow.position.set(0, 0.025, 1.25);
    portalGroup.add(thresholdShadow);

    for (const jx of [-1.14, 1.14]) {
      const jambShadow = new THREE.Mesh(jambShadowGeo, gateShadowMat);
      jambShadow.rotation.x = -Math.PI / 2;
      jambShadow.position.set(jx, 0.028, 0.55);
      portalGroup.add(jambShadow);
    }

    // Batched bronze/iron portcullis grate framed inside the arch (1 draw call across all 3 portals)
    _portalParentMat.makeRotationY(portalRotY);
    _portalParentMat.setPosition(px, 0, pz);
    _portalQuat.identity();
    for (let b = -3; b <= 3; b++) {
      _portalPos.set(b * 0.24, 2.05, 0.12);
      _portalLocalMat.compose(_portalPos, _portalQuat, _portalScale);
      _portalWorldMat.multiplyMatrices(_portalParentMat, _portalLocalMat);
      portcullisBarInst.setMatrixAt(barIdx++, _portalWorldMat);
    }

    romanGroup.add(portalGroup);
  });
  portcullisBarInst.computeBoundingSphere();
  romanGroup.add(portcullisBarInst);

  // 4. Four Enormous Concentric Stone Seating Terraces (Cavea)
  const TIER_RADII = [12.6, 14.0, 15.4, 16.8];
  const TIER_HEIGHTS = [1.85, 2.75, 3.65, 4.55];
  const TIER_SEGMENTS = 30;
  const seatBlockGeo = trackG(new THREE.BoxGeometry(2.75, 1.05, 1.5));
  const seatInst = trackI(
    new THREE.InstancedMesh(
      seatBlockGeo,
      warmStoneMat,
      TIER_RADII.length * TIER_SEGMENTS
    )
  );
  markCastReceive(seatInst, true, true);

  let seatIdx = 0;
  for (let tier = 0; tier < TIER_RADII.length; tier++) {
    const r = TIER_RADII[tier];
    const h = TIER_HEIGHTS[tier];
    for (let i = 0; i < TIER_SEGMENTS; i++) {
      const t = i / (TIER_SEGMENTS - 1);
      const angle = ARC_START + t * ARC_SPAN;
      _dummyObj.position.set(Math.sin(angle) * r, h - 0.52, Math.cos(angle) * r);
      _dummyObj.rotation.set(0, angle, 0);
      _dummyObj.scale.set(1, 1, 1);
      _dummyObj.updateMatrix();
      seatInst.setMatrixAt(seatIdx++, _dummyObj.matrix);
    }
  }
  seatInst.computeBoundingSphere();
  romanGroup.add(seatInst);

  // 5. Monumental 3-Tier Flavian Colosseum Arcaded Facade + Attic Story + Velarium Masts
  const BAY_COUNT = 18;
  const FACADE_RADIUS = 18.4;
  const PIER_COUNT = BAY_COUNT + 1;

  const pierGeo = trackG(new THREE.BoxGeometry(0.95, 3.85, 1.3));
  const halfColGeo = trackG(new THREE.CylinderGeometry(0.28, 0.32, 3.7, 10));
  const archGeo = trackG(new THREE.TorusGeometry(1.42, 0.28, 8, 18, Math.PI));

  const pierInst = trackI(new THREE.InstancedMesh(pierGeo, travertineMat, PIER_COUNT * 2));
  const colInst = trackI(new THREE.InstancedMesh(halfColGeo, warmStoneMat, PIER_COUNT * 2));
  const archInst = trackI(new THREE.InstancedMesh(archGeo, travertineMat, BAY_COUNT * 2));
  markCastReceive(pierInst, true, true);
  markCastReceive(colInst, true, true);
  markCastReceive(archInst, true, true);

  // Base contact & directional shadow strips beneath every pier and engaged column
  const colShadowGeo = trackG(new THREE.PlaneGeometry(1.7, 2.45));
  const colShadowInst = trackI(new THREE.InstancedMesh(colShadowGeo, archOcclMat, PIER_COUNT * 2));

  // Attic Story Wall & Velarium Wooden Masts along the 3rd upper level
  const atticGeo = trackG(new THREE.BoxGeometry(3.25, 2.75, 0.9));
  const atticInst = trackI(new THREE.InstancedMesh(atticGeo, travertineMat, BAY_COUNT));
  markCastReceive(atticInst, true, true);
  const mastGeo = trackG(new THREE.CylinderGeometry(0.08, 0.1, 3.1, 6));
  const mastInst = trackI(new THREE.InstancedMesh(mastGeo, timberMat, PIER_COUNT));
  markCastReceive(mastInst, true, false);

  let pIdx = 0;
  for (let tier = 0; tier < 2; tier++) {
    const baseY = tier === 0 ? 4.85 : 8.65;
    for (let i = 0; i < PIER_COUNT; i++) {
      const t = i / (PIER_COUNT - 1);
      const angle = ARC_START + t * ARC_SPAN;
      const px = Math.sin(angle) * FACADE_RADIUS;
      const pz = Math.cos(angle) * FACADE_RADIUS;

      _dummyObj.position.set(px, baseY + 1.85, pz);
      _dummyObj.rotation.set(0, angle, 0);
      _dummyObj.scale.set(1, 1, 1);
      _dummyObj.updateMatrix();
      pierInst.setMatrixAt(pIdx, _dummyObj.matrix);

      // Engaged Classical Column on inner arena face of each pier
      const colX = Math.sin(angle) * (FACADE_RADIUS - 0.65);
      const colZ = Math.cos(angle) * (FACADE_RADIUS - 0.65);
      _dummyObj.position.set(colX, baseY + 1.85, colZ);
      _dummyObj.updateMatrix();
      colInst.setMatrixAt(pIdx, _dummyObj.matrix);

      // Grounded column & pier base shadow on the upper arcade ledges
      _dummyObj.rotation.order = 'YXZ';
      _dummyObj.position.set(
        colX + sunShadowDir.x * 0.32,
        baseY + 0.18,
        colZ + sunShadowDir.z * 0.32
      );
      _dummyObj.rotation.set(-Math.PI / 2, angle, 0);
      _dummyObj.scale.set(1, 1, 1);
      _dummyObj.updateMatrix();
      colShadowInst.setMatrixAt(pIdx, _dummyObj.matrix);
      _dummyObj.rotation.order = 'XYZ';

      if (tier === 1) {
        _dummyObj.position.set(
          Math.sin(angle) * (FACADE_RADIUS - 0.3),
          15.4,
          Math.cos(angle) * (FACADE_RADIUS - 0.3)
        );
        _dummyObj.updateMatrix();
        mastInst.setMatrixAt(i, _dummyObj.matrix);
      }

      pIdx++;
    }
  }
  pierInst.computeBoundingSphere();
  colInst.computeBoundingSphere();
  colShadowInst.computeBoundingSphere();
  mastInst.computeBoundingSphere();
  romanGroup.add(pierInst);
  romanGroup.add(colInst);
  romanGroup.add(colShadowInst);
  romanGroup.add(mastInst);

  let aIdx = 0;
  for (let tier = 0; tier < 2; tier++) {
    const archY = tier === 0 ? 6.95 : 10.75;
    for (let i = 0; i < BAY_COUNT; i++) {
      const t = (i + 0.5) / BAY_COUNT;
      const angle = ARC_START + t * ARC_SPAN;
      const ax = Math.sin(angle) * FACADE_RADIUS;
      const az = Math.cos(angle) * FACADE_RADIUS;

      _dummyObj.position.set(ax, archY, az);
      _dummyObj.rotation.set(0, angle, 0);
      _dummyObj.scale.set(1, 1, 1);
      _dummyObj.updateMatrix();
      archInst.setMatrixAt(aIdx++, _dummyObj.matrix);

      if (tier === 1) {
        _dummyObj.position.set(ax, 13.85, az);
        _dummyObj.updateMatrix();
        atticInst.setMatrixAt(i, _dummyObj.matrix);
      }
    }
  }
  archInst.computeBoundingSphere();
  atticInst.computeBoundingSphere();
  romanGroup.add(archInst);
  romanGroup.add(atticInst);

  // Horizontal Entablature Cornice Rings across all 3 Colosseum levels + deep underside shadow bands
  const corniceGeo = trackG(
    new THREE.CylinderGeometry(
      FACADE_RADIUS + 0.65,
      FACADE_RADIUS + 0.65,
      0.44,
      40,
      1,
      true,
      ARC_START - 0.04,
      ARC_SPAN + 0.08
    )
  );
  const corniceUnderGeo = trackG(
    new THREE.CylinderGeometry(
      FACADE_RADIUS + 0.35,
      FACADE_RADIUS + 0.35,
      0.24,
      40,
      1,
      true,
      ARC_START - 0.04,
      ARC_SPAN + 0.08
    )
  );
  const corniceMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xd0bc9a,
      roughness: 0.78,
      metalness: 0.06,
      side: THREE.DoubleSide,
    })
  );
  const corniceUnderMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x160e08,
      roughness: 0.96,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  for (const cy of [4.8, 8.6, 12.4, 15.3]) {
    const cornice = new THREE.Mesh(corniceGeo, corniceMat);
    cornice.position.y = cy;
    markCastReceive(cornice, true, true);
    romanGroup.add(cornice);

    const underShadowBand = new THREE.Mesh(corniceUnderGeo, corniceUnderMat);
    underShadowBand.position.y = cy - 0.34;
    romanGroup.add(underShadowBand);
  }

  // 6. Populate 80 AD Spectator Crowd (~720 cheering citizens), Roman Legionaries, Centurions, Aquila Bearers & City Skyline
  const romanPopGroup = new THREE.Group();
  romanGroup.add(romanPopGroup);
  const population = buildRomanColosseumPopulation(
    romanPopGroup as unknown as THREE.Scene,
    textures.scutumMap,
    textures.contactShadowMap,
    textures.castShadowOvalMap,
    sunShadowDir,
    travertineMat,
    warmStoneMat,
    effectiveShadows
  );

  // 6b. Build 14th-15th Century Majapahit Java Worlds (Kotaraja & Desa Sawah)
  const majapahitWorlds = buildMajapahitWorlds(scene, textures, sunShadowDir, effectiveShadows);

  // 7. Arena Duelists / Javanese Warriors
  const playerRig: FighterRig = createGladiatorRig(
    0x1e3a8a,
    0x2563eb,
    textures.armorWeaveBump,
    textures.scutumMap,
    textures.jarikMap,
    textures.tamengMap,
    textures.contactShadowMap,
    textures.castShadowOvalMap,
    sunShadowDir,
    effectiveShadows
  );
  const botRig: FighterRig = createGladiatorRig(
    0x7f1d1d,
    0xdc2626,
    textures.armorWeaveBump,
    textures.scutumMap,
    textures.jarikMap,
    textures.tamengMap,
    textures.contactShadowMap,
    textures.castShadowOvalMap,
    sunShadowDir,
    effectiveShadows
  );
  scene.add(playerRig.root);
  scene.add(botRig.root);

  // 8. Golden Afternoon Floating Dust Motes (pooled up to 80 motes scaled by quality, zero GC)
  const DUST_COUNT = 80;
  const dustMotes: DustMote[] = Array.from({ length: DUST_COUNT }, (_, i) => ({
    x: ((i * 17) % 20) - 10,
    y: 0.4 + (i % 9) * 0.75,
    z: ((i * 11) % 14) - 8,
    speed: 0.14 + (i % 4) * 0.06,
    drift: 0.3 + (i % 3) * 0.15,
    phase: i * 0.9,
    scale: 0.03 + (i % 3) * 0.014,
  }));
  const dustGeo = trackG(new THREE.OctahedronGeometry(1, 0));
  const dustMat = trackM(
    new THREE.MeshBasicMaterial({
      color: 0xffe4b5,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    })
  );
  const dustMesh = trackI(new THREE.InstancedMesh(dustGeo, dustMat, DUST_COUNT));
  dustMesh.frustumCulled = false;
  dustMesh.count = activeQualitySpec.dustCount;
  scene.add(dustMesh);

  // 9. Pooled Blade Clash Spark Ring Buffer (64 instances, zero GC)
  const MAX_SPARKS = 64;
  const sparks: SparkParticle[] = Array.from({ length: MAX_SPARKS }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 0.3,
    scale: 1,
    color: new THREE.Color(0xffffff),
  }));
  let sparkCursor = 0;

  const sparkGeo = trackG(new THREE.OctahedronGeometry(0.08, 0));
  const sparkMat = trackM(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    })
  );
  const sparkMesh = trackI(new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_SPARKS));
  sparkMesh.frustumCulled = false;
  for (let i = 0; i < MAX_SPARKS; i++) {
    _dummyObj.position.set(0, -100, 0);
    _dummyObj.scale.set(0, 0, 0);
    _dummyObj.updateMatrix();
    sparkMesh.setMatrixAt(i, _dummyObj.matrix);
    sparkMesh.setColorAt(i, sparks[i].color);
  }
  scene.add(sparkMesh);

  // Pooled Clash Shockwave Ring Pool (4 simultaneous waves in 1 InstancedMesh draw call)
  const MAX_SHOCKWAVES = 4;
  const shockwavePool = new FixedRingPool<ShockwaveSlot>(MAX_SHOCKWAVES, () => ({
    active: false,
    x: 0,
    y: 0,
    life: 0,
    duration: 0.2,
    color: new THREE.Color(0xf59e0b),
  }));
  const waveMat = trackM(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const shockwaveGeo = trackG(new THREE.RingGeometry(0.46, 0.54, 40));
  const shockwaveInst = trackI(new THREE.InstancedMesh(shockwaveGeo, waveMat, MAX_SHOCKWAVES));
  shockwaveInst.frustumCulled = false;
  for (let i = 0; i < MAX_SHOCKWAVES; i++) {
    _dummyObj.position.set(0, -100, 0);
    _dummyObj.rotation.set(0, 0, 0);
    _dummyObj.scale.set(0, 0, 0);
    _dummyObj.updateMatrix();
    shockwaveInst.setMatrixAt(i, _dummyObj.matrix);
    shockwaveInst.setColorAt(i, shockwavePool.items[i].color);
  }
  if (shockwaveInst.instanceColor) shockwaveInst.instanceColor.needsUpdate = true;
  scene.add(shockwaveInst);

  const spawnSparkBurst = (x: number, y: number, colorHex: number, count: number, speed = 7.5) => {
    for (let i = 0; i < count; i++) {
      const idx = sparkCursor;
      const p = sparks[idx];
      sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.35) * Math.PI;
      const spd = speed * (0.45 + Math.random() * 0.75);
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = (Math.random() - 0.5) * 0.35;
      p.vx = Math.cos(theta) * Math.cos(phi) * spd;
      p.vy = Math.sin(phi) * spd + 1.8;
      p.vz = Math.sin(theta) * Math.cos(phi) * spd;
      p.maxLife = 0.22 + Math.random() * 0.2;
      p.life = p.maxLife;
      p.scale = 0.65 + Math.random() * 0.9;
      p.color.setHex(colorHex);
      sparkMesh.setColorAt(idx, p.color);
    }
    if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
  };

  const spawnShockwave = (x: number, y: number, colorHex: number) => {
    const { item, index } = shockwavePool.acquire();
    item.active = true;
    item.x = x;
    item.y = y;
    item.duration = 0.2;
    item.life = item.duration;
    item.color.setHex(colorHex);
    shockwaveInst.setColorAt(index, item.color);
    if (shockwaveInst.instanceColor) shockwaveInst.instanceColor.needsUpdate = true;
  };

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  const handleResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', handleResize);

  const handleContextLost = (e: Event) => {
    e.preventDefault();
  };
  renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

  const fpsMonitor = new FpsMonitor(60);
  let frameId = 0;
  let disposed = false;
  let lastTickMs = performance.now();
  const startTickMs = lastTickMs;
  let lastAmbientUpdateElapsed = -10;
  let cachedDrawCalls = 0;
  let cachedTriangles = 0;

  const setQuality = (nextQuality: GraphicsQualityId) => {
    const spec = getGraphicsQualitySpec(nextQuality);
    activeQuality = nextQuality;
    activeQualitySpec = spec;
    effectiveShadows = !isSoftwareGl && spec.shadowsEnabled;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, spec.maxPixelRatio)
    );
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = effectiveShadows;
    renderer.shadowMap.needsUpdate = true;

    scene.environmentIntensity = spec.envMapIntensity;
    sunLight.castShadow = effectiveShadows;
    if (
      sunLight.shadow.mapSize.x !== spec.shadowMapSize ||
      sunLight.shadow.mapSize.y !== spec.shadowMapSize
    ) {
      sunLight.shadow.map?.dispose();
      sunLight.shadow.map = null;
      sunLight.shadow.mapSize.set(spec.shadowMapSize, spec.shadowMapSize);
    }

    for (let i = 0; i < shadowCasters.length; i++) {
      shadowCasters[i].castShadow = effectiveShadows;
    }
    for (let i = 0; i < shadowReceivers.length; i++) {
      shadowReceivers[i].receiveShadow = effectiveShadows;
    }
    population.setShadowsEnabled(effectiveShadows);
    majapahitWorlds.setShadowsEnabled(effectiveShadows);
    playerRig.setShadowsEnabled(effectiveShadows);
    botRig.setShadowsEnabled(effectiveShadows);

    dustMesh.count = spec.dustCount;
    textures.setAnisotropy(spec.anisotropyCap);
    lastAmbientUpdateElapsed = -10;
  };

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function updateVfx(dt: number, elapsed: number) {
    // Update floating golden afternoon dust motes (bounded by quality dustCount)
    const activeDust = Math.min(DUST_COUNT, activeQualitySpec.dustCount);
    for (let i = 0; i < activeDust; i++) {
      const m = dustMotes[i];
      m.y += m.speed * dt;
      if (m.y > 7.5) m.y = 0.3;
      const sx = m.x + Math.sin(elapsed * 0.45 + m.phase) * m.drift;
      const sz = m.z + Math.cos(elapsed * 0.38 + m.phase) * m.drift;
      _dummyObj.position.set(sx, m.y, sz);
      _dummyObj.rotation.set(elapsed * 0.5 + i, elapsed * 0.3, 0);
      _dummyObj.scale.setScalar(m.scale);
      _dummyObj.updateMatrix();
      dustMesh.setMatrixAt(i, _dummyObj.matrix);
    }
    dustMesh.instanceMatrix.needsUpdate = true;

    // Update burst sparks
    let anyChanged = false;
    for (let i = 0; i < MAX_SPARKS; i++) {
      const p = sparks[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummyObj.position.set(0, -100, 0);
        _dummyObj.scale.set(0, 0, 0);
        _dummyObj.updateMatrix();
        sparkMesh.setMatrixAt(i, _dummyObj.matrix);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.04, p.y + p.vy * dt);
      p.z += p.vz * dt;
      const ratio = p.life / p.maxLife;
      const s = p.scale * ratio;
      _dummyObj.position.set(p.x, p.y, p.z);
      _dummyObj.rotation.set(p.life * 10, p.life * 14, 0);
      _dummyObj.scale.set(s, s * 1.8, s);
      _dummyObj.updateMatrix();
      sparkMesh.setMatrixAt(i, _dummyObj.matrix);
    }
    if (anyChanged) {
      sparkMesh.instanceMatrix.needsUpdate = true;
    }

    // Update pooled clash shockwaves in 1 batched InstancedMesh
    let wavesChanged = false;
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const sw = shockwavePool.items[i];
      if (!sw.active) continue;
      wavesChanged = true;
      sw.life -= dt;
      if (sw.life <= 0) {
        sw.active = false;
        _dummyObj.position.set(0, -100, 0);
        _dummyObj.rotation.set(0, 0, 0);
        _dummyObj.scale.set(0, 0, 0);
        _dummyObj.updateMatrix();
        shockwaveInst.setMatrixAt(i, _dummyObj.matrix);
        continue;
      }
      const prog = 1 - Math.max(0, sw.life / sw.duration);
      const scale = (0.55 + prog * 2.45) * (1 - prog * 0.12);
      _dummyObj.position.set(sw.x, sw.y, 0.25);
      _dummyObj.rotation.set(0, 0, 0);
      _dummyObj.scale.setScalar(scale);
      _dummyObj.updateMatrix();
      shockwaveInst.setMatrixAt(i, _dummyObj.matrix);
    }
    if (wavesChanged) {
      shockwaveInst.instanceMatrix.needsUpdate = true;
    }
  }

  let activeSceneLocation: LocationId | null = null;

  const applyLocationEnvironment = (locId: LocationId) => {
    activeSceneLocation = locId;
    const spec = getLocationSpec(locId);

    romanGroup.visible = locId === 'colosseum';
    majapahitWorlds.kotarajaGroup.visible = locId === 'majapahit_kotaraja';
    majapahitWorlds.desaGroup.visible = locId === 'majapahit_desa';

    portalGlowLeft.visible = locId === 'colosseum';
    portalGlowRight.visible = locId === 'colosseum';

    (scene.background as THREE.Color).setHex(spec.skyHex);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.setHex(spec.skyHex);
      scene.fog.density = spec.fogDensity;
    }

    sunLight.color.setHex(spec.sunHex);
    sunLight.intensity = spec.sunIntensity;
    hemiLight.color.setHex(spec.hemiSkyHex);
    hemiLight.groundColor.setHex(spec.hemiGroundHex);
    hemiLight.intensity = spec.hemiIntensity;
    dustMat.color.setHex(locId === 'majapahit_desa' ? 0xdde5b6 : 0xffe4b5);
    lastAmbientUpdateElapsed = -10;
  };

  function tick() {
    if (disposed) return;
    const nowMs = performance.now();
    const rawDtMs = Math.max(0, nowMs - lastTickMs);
    const rawDt = rawDtMs / 1000;
    lastTickMs = nowMs;
    fpsMonitor.recordFrame(rawDtMs);
    const dt = Math.min(rawDt, 0.05);
    const elapsed = (nowMs - startTickMs) / 1000;

    onStep(dt, rawDt);
    const state = getState();
    const armOverride = getArmOverride?.();

    if (state.location !== activeSceneLocation) {
      applyLocationEnvironment(state.location);
    }

    // Update fighters & active historical world (ambient background animations throttled by quality)
    playerRig.updatePose(state.player, dt, elapsed, 1, armOverride);
    botRig.updatePose(state.bot, dt, elapsed, -1);
    if (elapsed - lastAmbientUpdateElapsed >= activeQualitySpec.ambientAnimIntervalSec) {
      lastAmbientUpdateElapsed = elapsed;
      if (state.location === 'colosseum') {
        population.update(elapsed);
      } else {
        majapahitWorlds.update(elapsed, state.location);
      }
    }

    // Update dust & combat sparks
    updateVfx(dt, elapsed);

    const midX = (state.player.x + state.bot.x) * 0.5;

    // Camera choreography: Wide-angle 80 AD Colosseum establishing shot on Title vs Dynamic Duel Framing
    if (state.screen === 'title') {
      const orbitAngle = 0.25 + Math.sin(elapsed * 0.2) * 0.22;
      _camGoal.set(
        -1.75 + Math.sin(orbitAngle) * 10.6,
        3.95 + Math.sin(elapsed * 0.45) * 0.16,
        Math.cos(orbitAngle) * 10.6
      );
      camera.position.lerp(_camGoal, 1 - Math.exp(-4 * dt));
      _camTarget.set(-1.6, 2.05, -2.2);
      camera.lookAt(_camTarget);
    } else {
      const dist = Math.abs(state.bot.x - state.player.x);
      const zoomZ = THREE.MathUtils.clamp(6.8 + dist * 0.72, 7.6, 11.4);

      _camGoal.set(midX * 0.72, 3.05 + (zoomZ - 7.6) * 0.16, zoomZ);
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoal.x, 8, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoal.y, 8, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoal.z, 8, dt);

      _camTarget.set(midX, 1.75, -1.2);
      camera.lookAt(_camTarget);

      if (state.cameraTrauma > 0.005) {
        const shake = state.cameraTrauma * state.cameraTrauma;
        camera.position.x += (Math.random() - 0.5) * shake * 0.45;
        camera.position.y += (Math.random() - 0.5) * shake * 0.35;
        camera.rotation.z += (Math.random() - 0.5) * shake * 0.04;
      }
    }

    renderer.render(scene, camera);
    cachedDrawCalls = renderer.info.render.calls;
    cachedTriangles = renderer.info.render.triangles;

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  frameId = requestAnimationFrame(tick);

  return {
    spawnSparkBurst,
    spawnShockwave,
    setQuality,
    getRenderMetrics: () => {
      const fpsStats = fpsMonitor.getStats();
      return {
        ...fpsStats,
        drawCalls: cachedDrawCalls,
        triangles: cachedTriangles,
        quality: activeQuality,
      };
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      scene.environment = null;
      playerRig.dispose();
      botRig.dispose();
      population.dispose();
      majapahitWorlds.dispose();
      textures.dispose();
      envRT.dispose();
      sunLight.shadow.map?.dispose();
      trackedInstanced.forEach((inst) => inst.dispose());
      trackedGeos.forEach((g) => g.dispose());
      trackedMats.forEach((m) => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
