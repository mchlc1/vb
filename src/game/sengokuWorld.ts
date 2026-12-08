import * as THREE from 'three';
import { type ProceduralTextureSet } from './materials';

export interface SengokuWorldHandle {
  bambooGroup: THREE.Group;
  update: (elapsed: number) => void;
  setShadowsEnabled: (enabled: boolean) => void;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

interface BambooStalkAnchor {
  x: number;
  z: number;
  height: number;
  radius: number;
  phase: number;
  leanX: number;
  leanZ: number;
}

interface DriftingPetalSpec {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  phase: number;
  scale: number;
  isSakura: boolean;
}

export function buildSengokuWorld(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  enableShadows: boolean
): SengokuWorldHandle {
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
      obj.castShadow = enableShadows;
      shadowCasters.push(obj);
    }
    if (receive) {
      obj.receiveShadow = enableShadows;
      shadowReceivers.push(obj);
    }
  };

  const bambooGroup = new THREE.Group();
  bambooGroup.visible = false;
  scene.add(bambooGroup);

  // Materials
  const outerMudMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x26291c,
      roughness: 0.94,
      metalness: 0.02,
    })
  );

  const mudClearingMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.bambooMudFloorMap,
      bumpMap: textures.bambooMudBump,
      bumpScale: 0.036,
      roughness: 0.62, // Post-rain damp soil sheen
      metalness: 0.05,
    })
  );

  const makeFeatheredTexture = (radial: boolean): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      if (radial) {
        const grad = ctx.createRadialGradient(64, 64, 16, 64, 64, 62);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.65, '#c8c8c8');
        grad.addColorStop(1, '#000000');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 128);
      } else {
        const gradX = ctx.createLinearGradient(0, 0, 128, 0);
        gradX.addColorStop(0, '#000000');
        gradX.addColorStop(0.5, '#ffffff');
        gradX.addColorStop(1, '#000000');
        ctx.fillStyle = gradX;
        ctx.fillRect(0, 0, 128, 128);
        const gradY = ctx.createLinearGradient(0, 0, 0, 128);
        gradY.addColorStop(0, 'rgba(0,0,0,0.85)');
        gradY.addColorStop(0.25, 'rgba(0,0,0,0)');
        gradY.addColorStop(0.8, 'rgba(0,0,0,0.2)');
        gradY.addColorStop(1, 'rgba(0,0,0,0.95)');
        ctx.fillStyle = gradY;
        ctx.fillRect(0, 0, 128, 128);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.NoColorSpace;
    return tex;
  };
  const puddleAlphaTex = makeFeatheredTexture(true);
  const sunShaftAlphaTex = makeFeatheredTexture(false);

  const rainPuddleMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x261e16,
      roughness: 0.14,
      metalness: 0.14,
      alphaMap: puddleAlphaTex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    })
  );

  const mossStoneMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.mossStoneMap,
      bumpMap: textures.bambooMudBump,
      bumpScale: 0.024,
      roughness: 0.78,
      metalness: 0.04,
    })
  );

  const bambooCulmMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.bambooBarkMap,
      roughness: 0.56,
      metalness: 0.04,
    })
  );

  const bambooCanopyMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.74,
      metalness: 0.02,
    })
  );

  const toriiVermilionMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x7b281c, // Weathered aged Shinto vermilion
      roughness: 0.8,
      metalness: 0.03,
    })
  );

  const shrineWoodMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x4b3626,
      roughness: 0.86,
      metalness: 0.03,
    })
  );

  const darkStoneBaseMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x2d2e2b,
      roughness: 0.9,
      metalness: 0.03,
    })
  );

  const lanternGlowMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffc670,
      emissive: 0xff8a24,
      emissiveIntensity: 1.55,
      roughness: 0.4,
      metalness: 0.05,
    })
  );

  const shadowMat = trackM(
    new THREE.MeshBasicMaterial({
      map: textures.archOcclShadowMap,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );

  const mistMat = trackM(
    new THREE.MeshBasicMaterial({
      color: 0xc2aa96,
      alphaMap: puddleAlphaTex,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const sunShaftMat = trackM(
    new THREE.MeshBasicMaterial({
      color: 0xff9d4a,
      alphaMap: sunShaftAlphaTex,
      transparent: true,
      opacity: 0.068,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const petalMat = trackM(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
    })
  );

  // 1. Forest Floor & Wet Muddy Clearing (y = 0)
  const outerEarth = new THREE.Mesh(trackG(new THREE.CircleGeometry(90, 48)), outerMudMat);
  outerEarth.rotation.x = -Math.PI / 2;
  outerEarth.position.y = -0.18;
  markCastReceive(outerEarth, false, true);
  bambooGroup.add(outerEarth);

  const mudClearing = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(13.2, 13.6, 0.24, 56)),
    mudClearingMat
  );
  mudClearing.position.y = -0.12;
  markCastReceive(mudClearing, false, true);
  bambooGroup.add(mudClearing);

  // Reflective Post-Rain Puddles scattered across the muddy clearing (catching dusk amber light)
  const puddleConfigs = [
    { x: -3.1, z: 0.9, rx: 1.45, rz: 0.95, rot: 0.2 },
    { x: 1.6, z: -0.75, rx: 1.65, rz: 1.05, rot: -0.35 },
    { x: -0.45, z: 1.35, rx: 1.25, rz: 0.78, rot: 0.12 },
    { x: 4.4, z: 1.15, rx: 1.35, rz: 0.85, rot: 0.45 },
    { x: -5.2, z: -1.8, rx: 1.5, rz: 0.9, rot: -0.25 },
  ];
  const puddleGeo = trackG(new THREE.CircleGeometry(1, 20));
  puddleConfigs.forEach((pd) => {
    const puddle = new THREE.Mesh(puddleGeo, rainPuddleMat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.rotation.z = pd.rot;
    puddle.scale.set(pd.rx, pd.rz, 1);
    puddle.position.set(pd.x, 0.008, pd.z);
    markCastReceive(puddle, false, true);
    bambooGroup.add(puddle);
  });

  // Winding Mossy Stone Footpath (Tobi-ishi stepping stones leading toward the old Shinto shrine)
  const stoneSteppingSpecs = [
    { x: -6.8, z: -3.2, w: 1.15, d: 0.85, yRot: 0.25 },
    { x: -5.5, z: -4.4, w: 1.05, d: 0.82, yRot: -0.18 },
    { x: -4.4, z: -5.7, w: 1.18, d: 0.86, yRot: 0.34 },
    { x: -3.7, z: -7.1, w: 1.12, d: 0.88, yRot: 0.12 },
    { x: -3.4, z: -8.6, w: 1.24, d: 0.92, yRot: -0.08 },
    { x: -3.3, z: -10.1, w: 1.32, d: 0.95, yRot: 0.04 },
    { x: -3.2, z: -11.6, w: 1.4, d: 1.0, yRot: 0.0 },
    // Village trail heading East
    { x: 4.9, z: -2.4, w: 1.1, d: 0.82, yRot: -0.4 },
    { x: 6.4, z: -3.3, w: 1.05, d: 0.84, yRot: -0.28 },
    { x: 8.1, z: -4.2, w: 1.14, d: 0.86, yRot: -0.35 },
  ];
  const stoneSlabGeo = trackG(new THREE.BoxGeometry(1, 0.08, 1));
  stoneSteppingSpecs.forEach((st) => {
    const slab = new THREE.Mesh(stoneSlabGeo, mossStoneMat);
    slab.position.set(st.x, 0.02, st.z);
    slab.scale.set(st.w, 1, st.d);
    slab.rotation.y = st.yRot;
    markCastReceive(slab, false, true);
    bambooGroup.add(slab);
  });

  // 2. Old Shinto Shrine Area (Torii Gate + Aged Wooden Hokora Shrine + Mossy Toro Stone Lanterns)
  const shrineGroup = new THREE.Group();
  shrineGroup.position.set(-3.2, 0, -10.8);
  shrineGroup.rotation.y = 0.24;

  // Weathered Torii Gate
  const toriiPostGeo = trackG(new THREE.CylinderGeometry(0.16, 0.19, 3.85, 10));
  const toriiBaseGeo = trackG(new THREE.CylinderGeometry(0.24, 0.27, 0.48, 10));
  for (const sx of [-1.45, 1.45]) {
    const kamebara = new THREE.Mesh(toriiBaseGeo, darkStoneBaseMat);
    kamebara.position.set(sx, 0.24, 0);
    markCastReceive(kamebara, true, true);
    shrineGroup.add(kamebara);

    const hashira = new THREE.Mesh(toriiPostGeo, toriiVermilionMat);
    hashira.position.set(sx, 2.08, 0);
    hashira.rotation.z = sx > 0 ? 0.03 : -0.03; // Authentic slight inward cant (korobi)
    markCastReceive(hashira, true, true);
    shrineGroup.add(hashira);
  }
  const nukiBeam = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.85, 0.22, 0.22)), toriiVermilionMat);
  nukiBeam.position.set(0, 3.12, 0);
  markCastReceive(nukiBeam, true, true);
  shrineGroup.add(nukiBeam);

  const shimakiBeam = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.35, 0.26, 0.34)), toriiVermilionMat);
  shimakiBeam.position.set(0, 3.92, 0);
  markCastReceive(shimakiBeam, true, true);
  shrineGroup.add(shimakiBeam);

  const kasagiCap = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.65, 0.18, 0.42)), darkStoneBaseMat);
  kasagiCap.position.set(0, 4.12, 0);
  markCastReceive(kasagiCap, true, true);
  shrineGroup.add(kasagiCap);

  const gakuzukaTablet = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.48, 0.65, 0.18)), shrineWoodMat);
  gakuzukaTablet.position.set(0, 3.52, 0.04);
  markCastReceive(gakuzukaTablet, true, true);
  shrineGroup.add(gakuzukaTablet);

  // Old Wooden Hokora Shrine behind the Torii
  const hokoraGroup = new THREE.Group();
  hokoraGroup.position.set(0, 0, -3.1);
  const hokoraPlinth = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.6, 0.45, 2.2)), mossStoneMat);
  hokoraPlinth.position.y = 0.225;
  markCastReceive(hokoraPlinth, true, true);
  hokoraGroup.add(hokoraPlinth);

  const hokoraBody = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.75, 1.45, 1.45)), shrineWoodMat);
  hokoraBody.position.y = 1.15;
  markCastReceive(hokoraBody, true, true);
  hokoraGroup.add(hokoraBody);

  const hokoraRoof = new THREE.Mesh(trackG(new THREE.ConeGeometry(1.65, 1.05, 4)), darkStoneBaseMat);
  hokoraRoof.rotation.y = Math.PI / 4;
  hokoraRoof.position.y = 2.35;
  markCastReceive(hokoraRoof, true, true);
  hokoraGroup.add(hokoraRoof);

  const hokoraShadow = new THREE.Mesh(trackG(new THREE.PlaneGeometry(3.4, 3.0)), shadowMat);
  hokoraShadow.rotation.x = -Math.PI / 2;
  hokoraShadow.position.y = 0.025;
  hokoraGroup.add(hokoraShadow);
  shrineGroup.add(hokoraGroup);

  // Paired Mossy Stone Toro Lanterns flanking the Shinto Path
  const createStoneLantern = (lx: number, lz: number) => {
    const lg = new THREE.Group();
    lg.position.set(lx, 0, lz);
    const pedestal = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.24, 0.34, 0.35, 6)), mossStoneMat);
    pedestal.position.y = 0.175;
    lg.add(pedestal);
    const shaft = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.13, 0.15, 0.9, 6)), mossStoneMat);
    shaft.position.y = 0.78;
    lg.add(shaft);
    const firebox = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.32, 0.3, 0.32)), lanternGlowMat);
    firebox.position.y = 1.38;
    lg.add(firebox);
    const roof = new THREE.Mesh(trackG(new THREE.ConeGeometry(0.45, 0.28, 6)), darkStoneBaseMat);
    roof.position.y = 1.66;
    lg.add(roof);
    const lShadow = new THREE.Mesh(trackG(new THREE.PlaneGeometry(1.1, 1.1)), shadowMat);
    lShadow.rotation.x = -Math.PI / 2;
    lShadow.position.y = 0.022;
    lg.add(lShadow);
    lg.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material !== shadowMat && obj.material !== lanternGlowMat) {
        markCastReceive(obj, true, true);
      }
    });
    return lg;
  };
  shrineGroup.add(createStoneLantern(-2.15, 0.85));
  shrineGroup.add(createStoneLantern(2.15, 0.85));

  const toriiShadow = new THREE.Mesh(trackG(new THREE.PlaneGeometry(4.6, 2.0)), shadowMat);
  toriiShadow.rotation.x = -Math.PI / 2;
  toriiShadow.position.set(0, 0.022, 0);
  shrineGroup.add(toriiShadow);

  bambooGroup.add(shrineGroup);

  // 3. Dense Tall Swaying Bamboo Forest (InstancedMesh culms + high leafy crowns)
  const bambooAnchors: BambooStalkAnchor[] = [];
  for (let i = 0; i < 185; i++) {
    // Concentrate densely in rear and flanking arcs while keeping the central duel strip clear
    const ring = i % 4;
    const t = i / 184;
    const angle = Math.PI * 0.2 + t * Math.PI * 1.6 + Math.sin(i * 3.17) * 0.08;
    const radius = 8.4 + ring * 3.8 + ((i * 7) % 5) * 0.75;
    const bx = Math.sin(angle) * radius;
    const bz = Math.cos(angle) * radius;
    // Keep foreground duel corridor & shrine path clear
    if (bz > 3.2 && Math.abs(bx) < 8.5) continue;
    if (Math.hypot(bx - -3.2, bz - -10.8) < 2.9) continue;

    bambooAnchors.push({
      x: bx,
      z: bz,
      height: 8.5 + (i % 5) * 1.65,
      radius: 0.095 + (i % 3) * 0.028,
      phase: i * 0.73,
      leanX: ((i % 7) - 3) * 0.015,
      leanZ: (((i * 3) % 7) - 3) * 0.014,
    });
  }

  const stalkCount = bambooAnchors.length;
  const stalkGeo = trackG(new THREE.CylinderGeometry(0.82, 1.0, 1, 7));
  const stalkInst = trackI(new THREE.InstancedMesh(stalkGeo, bambooCulmMat, stalkCount));
  stalkInst.frustumCulled = false;
  markCastReceive(stalkInst, true, true);

  const foliageGeo = trackG(new THREE.ConeGeometry(0.95, 2.2, 6));
  const foliageInst = trackI(new THREE.InstancedMesh(foliageGeo, bambooCanopyMat, stalkCount * 2));
  foliageInst.frustumCulled = false;
  markCastReceive(foliageInst, true, false);

  const bambooPalettes = [0x4b6a2c, 0x567534, 0x3e5924, 0x62803a, 0x456228];
  for (let i = 0; i < stalkCount; i++) {
    const a = bambooAnchors[i];
    _color.setHex(bambooPalettes[i % bambooPalettes.length]);
    stalkInst.setColorAt(i, _color);

    _color.setHex(bambooPalettes[(i + 1) % bambooPalettes.length]);
    foliageInst.setColorAt(i * 2, _color);
    _color.setHex(bambooPalettes[(i + 3) % bambooPalettes.length]);
    foliageInst.setColorAt(i * 2 + 1, _color);

    // Initial static transform
    _dummy.position.set(a.x, a.height * 0.5, a.z);
    _dummy.rotation.set(a.leanZ, a.phase, a.leanX);
    _dummy.scale.set(a.radius, a.height, a.radius);
    _dummy.updateMatrix();
    stalkInst.setMatrixAt(i, _dummy.matrix);
  }
  if (stalkInst.instanceColor) stalkInst.instanceColor.needsUpdate = true;
  if (foliageInst.instanceColor) foliageInst.instanceColor.needsUpdate = true;
  stalkInst.computeBoundingSphere();
  foliageInst.computeBoundingSphere();
  bambooGroup.add(stalkInst);
  bambooGroup.add(foliageInst);

  // 4. Low Thin Mist Layers & Warm Orange Dusk Sunbeams Piercing the Bamboo
  const mistGeo = trackG(new THREE.PlaneGeometry(16, 10));
  const mistLayers: Array<{ mesh: THREE.Mesh; baseX: number; phase: number }> = [];
  const mistPlacements = [
    { x: -4.5, y: 0.45, z: -5.5, rotY: 0.15 },
    { x: 4.8, y: 0.52, z: -7.2, rotY: -0.2 },
    { x: 0, y: 0.65, z: -11.5, rotY: 0.05 },
  ];
  mistPlacements.forEach((mp, idx) => {
    const mPlane = new THREE.Mesh(mistGeo, mistMat);
    mPlane.position.set(mp.x, mp.y, mp.z);
    mPlane.rotation.y = mp.rotY;
    bambooGroup.add(mPlane);
    mistLayers.push({ mesh: mPlane, baseX: mp.x, phase: idx * 1.9 });
  });

  const shaftGeo = trackG(new THREE.PlaneGeometry(2.6, 14));
  const sunShaftSpecs = [
    { x: -3.8, y: 4.8, z: -4.5, rz: -0.46, ry: 0.2 },
    { x: 1.4, y: 5.0, z: -6.2, rz: -0.44, ry: -0.15 },
    { x: 5.2, y: 4.6, z: -3.8, rz: -0.48, ry: -0.3 },
  ];
  sunShaftSpecs.forEach((ss) => {
    const beam = new THREE.Mesh(shaftGeo, sunShaftMat);
    beam.position.set(ss.x, ss.y, ss.z);
    beam.rotation.set(0, ss.ry, ss.rz);
    bambooGroup.add(beam);
  });

  // 5. Drifting Dry Bamboo Leaves & Occasional Pale Pink Sakura Petals (Pooled InstancedMesh)
  const PETAL_COUNT = 54;
  const driftingPetals: DriftingPetalSpec[] = Array.from({ length: PETAL_COUNT }, (_, i) => ({
    x: ((i * 19) % 24) - 12,
    y: 0.5 + ((i * 7) % 8),
    z: ((i * 13) % 16) - 10,
    vx: 0.48 + (i % 5) * 0.14,
    vy: -(0.28 + (i % 4) * 0.08),
    vz: ((i % 3) - 1) * 0.14,
    phase: i * 0.85,
    scale: i % 4 === 0 ? 0.085 : 0.125,
    isSakura: i % 4 === 0, // ~25% sakura petals, ~75% dry bamboo leaves
  }));
  const petalGeo = trackG(new THREE.PlaneGeometry(1, 0.42));
  const petalInst = trackI(new THREE.InstancedMesh(petalGeo, petalMat, PETAL_COUNT));
  petalInst.frustumCulled = false;
  for (let i = 0; i < PETAL_COUNT; i++) {
    const p = driftingPetals[i];
    _color.setHex(p.isSakura ? 0xf6bfd0 : i % 2 === 0 ? 0x9c8248 : 0x776234);
    petalInst.setColorAt(i, _color);
  }
  if (petalInst.instanceColor) petalInst.instanceColor.needsUpdate = true;
  bambooGroup.add(petalInst);

  let lastUpdateElapsed = 0;

  const update = (elapsed: number) => {
    const dt = Math.min(0.15, Math.max(0.001, elapsed - lastUpdateElapsed));
    lastUpdateElapsed = elapsed;

    // Gentle wind wave rippling across bamboo stalks and upper foliage
    for (let i = 0; i < stalkCount; i++) {
      const a = bambooAnchors[i];
      const gust = Math.sin(elapsed * 1.15 + a.x * 0.22 + a.phase * 0.35) * 0.032;
      const rx = a.leanZ + gust * 0.65;
      const rz = a.leanX + gust;

      _dummy.position.set(a.x, a.height * 0.5, a.z);
      _dummy.rotation.set(rx, a.phase, rz);
      _dummy.scale.set(a.radius, a.height, a.radius);
      _dummy.updateMatrix();
      stalkInst.setMatrixAt(i, _dummy.matrix);

      // Swaying upper canopy leaf tufts near the top two nodes
      const topShiftX = Math.sin(rz) * a.height * 0.45;
      const topShiftZ = Math.sin(rx) * a.height * 0.45;
      _dummy.position.set(a.x - topShiftX, a.height * 0.78, a.z + topShiftZ);
      _dummy.rotation.set(rx * 1.4, a.phase, rz * 1.4 + 0.35);
      _dummy.scale.set(0.72, 0.88, 0.72);
      _dummy.updateMatrix();
      foliageInst.setMatrixAt(i * 2, _dummy.matrix);

      _dummy.position.set(a.x - topShiftX * 1.15 + 0.25, a.height * 0.9, a.z + topShiftZ * 1.15 - 0.2);
      _dummy.rotation.set(rx * 1.5, a.phase + 1.4, rz * 1.5 - 0.38);
      _dummy.scale.set(0.62, 0.78, 0.62);
      _dummy.updateMatrix();
      foliageInst.setMatrixAt(i * 2 + 1, _dummy.matrix);
    }
    stalkInst.instanceMatrix.needsUpdate = true;
    foliageInst.instanceMatrix.needsUpdate = true;

    // Slow horizontal drift of low post-rain mist
    for (let i = 0; i < mistLayers.length; i++) {
      const ml = mistLayers[i];
      ml.mesh.position.x = ml.baseX + Math.sin(elapsed * 0.24 + ml.phase) * 1.25;
    }

    // Wind-carried dry bamboo leaves & sakura petals
    for (let i = 0; i < PETAL_COUNT; i++) {
      const p = driftingPetals[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt + Math.sin(elapsed * 2.2 + p.phase) * 0.12 * dt;
      p.z += p.vz * dt;
      if (p.y < 0.08 || p.x > 13.5) {
        p.x = -12.5 + ((i * 5) % 6);
        p.y = 6.5 + (i % 4) * 1.1;
        p.z = ((i * 11) % 14) - 9;
      }
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(
        elapsed * 1.4 + p.phase,
        elapsed * 0.9 + p.phase * 0.5,
        elapsed * 1.1 + p.phase
      );
      _dummy.scale.set(p.scale, p.isSakura ? p.scale * 1.2 : p.scale * 0.85, p.scale);
      _dummy.updateMatrix();
      petalInst.setMatrixAt(i, _dummy.matrix);
    }
    petalInst.instanceMatrix.needsUpdate = true;
  };

  return {
    bambooGroup,
    update,
    setShadowsEnabled: (enabled: boolean) => {
      for (let i = 0; i < shadowCasters.length; i++) {
        shadowCasters[i].castShadow = enabled;
      }
      for (let i = 0; i < shadowReceivers.length; i++) {
        shadowReceivers[i].receiveShadow = enabled;
      }
    },
    dispose: () => {
      puddleAlphaTex.dispose();
      sunShaftAlphaTex.dispose();
      trackedInstanced.forEach((inst) => inst.dispose());
      trackedGeos.forEach((g) => g.dispose());
      trackedMats.forEach((m) => m.dispose());
    },
  };
}
