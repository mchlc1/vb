import * as THREE from 'three';
import { type ProceduralTextureSet } from './materials';

export interface MajapahitWorldsHandle {
  kotarajaGroup: THREE.Group;
  desaGroup: THREE.Group;
  update: (elapsed: number, activeLocation: 'majapahit_kotaraja' | 'majapahit_desa') => void;
  setShadowsEnabled: (enabled: boolean) => void;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export function buildMajapahitWorlds(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  sunShadowDir: { x: number; z: number },
  enableShadows: boolean
): MajapahitWorldsHandle {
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

  // Shared 14th-15th Century Majapahit Palette Materials (varied roughness >= 0.25 delta)
  const redBrickMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.redBrickMap,
      bumpMap: textures.redBrickBump,
      bumpScale: 0.04,
      roughness: 0.86,
      metalness: 0.03,
    })
  );

  const andesiteStoneMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x57524b,
      bumpMap: textures.redBrickBump,
      bumpScale: 0.025,
      roughness: 0.9,
      metalness: 0.04,
    })
  );

  const darkRecessMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x150d08,
      roughness: 0.96,
      metalness: 0.02,
    })
  );

  const teakWoodMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x4f3018,
      roughness: 0.78,
      metalness: 0.05,
    })
  );

  const bambooMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x8d7141,
      roughness: 0.76,
      metalness: 0.03,
    })
  );

  const jogloRoofMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.thatchMap,
      roughness: 0.88,
      metalness: 0.02,
    })
  );

  const brassMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xc8963e,
      roughness: 0.24,
      metalness: 0.88,
    })
  );

  const earthMudMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x5d4329,
      roughness: 0.94,
      metalness: 0.02,
    })
  );

  const sawahWaterMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x465a3c,
      roughness: 0.16,
      metalness: 0.12,
    })
  );

  const lushGreenMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.02,
    })
  );

  const marketClothMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xb89c72,
      roughness: 0.9,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );

  const marketAccentClothMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x8f3422,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );

  const forgeGlowMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xff6b1a,
      emissive: 0xff4500,
      emissiveIntensity: 1.6,
      roughness: 0.45,
      metalness: 0.1,
    })
  );

  const skinJawaMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xa6734d,
      roughness: 0.8,
      metalness: 0.02,
    })
  );

  const jarikClothMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.jarikMap,
      roughness: 0.88,
      metalness: 0.02,
    })
  );

  const strawCapingMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xb5955c,
      roughness: 0.9,
      metalness: 0.02,
    })
  );

  const mountainMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x4b5642,
      roughness: 0.95,
      metalness: 0.01,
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

  const castOvalMat = trackM(
    new THREE.MeshBasicMaterial({
      map: textures.castShadowOvalMap,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );

  const worldShadowAngle = Math.atan2(-sunShadowDir.z, sunShadowDir.x);

  // Helper: Build Composite Javanese Candi / Gapura Bata Merah (Stepped Majapahit Shrine/Gate)
  const createMajapahitCandi = (scale = 1, isSplitGate = false): THREE.Group => {
    const g = new THREE.Group();

    // 1) Andesite & Red-Brick Plinth Base (Foot)
    const plinth = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(4.4 * scale, 0.85 * scale, 3.2 * scale)),
      andesiteStoneMat
    );
    plinth.position.y = 0.425 * scale;
    g.add(plinth);

    const brickBody = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(3.8 * scale, 0.7 * scale, 2.7 * scale)),
      redBrickMat
    );
    brickBody.position.y = 1.2 * scale;
    g.add(brickBody);

    if (isSplitGate) {
      // Candi Bentar / Paduraksa twin brick towers flanking a shadowy central passage
      for (const side of [-1, 1]) {
        const tower = new THREE.Mesh(
          trackG(new THREE.BoxGeometry(1.35 * scale, 3.1 * scale, 2.1 * scale)),
          redBrickMat
        );
        tower.position.set(side * 1.15 * scale, 3.05 * scale, 0);
        g.add(tower);

        // Stepped tiered crown
        for (let step = 0; step < 3; step++) {
          const w = (1.15 - step * 0.24) * scale;
          const d = (1.85 - step * 0.32) * scale;
          const tier = new THREE.Mesh(
            trackG(new THREE.BoxGeometry(w, 0.55 * scale, d)),
            step === 2 ? andesiteStoneMat : redBrickMat
          );
          tier.position.set(side * 1.15 * scale, (4.8 + step * 0.52) * scale, 0);
          g.add(tier);
        }
      }
      // Carved stone lintel & dark recessed arch opening
      const lintel = new THREE.Mesh(
        trackG(new THREE.BoxGeometry(2.6 * scale, 0.48 * scale, 2.2 * scale)),
        andesiteStoneMat
      );
      lintel.position.set(0, 4.15 * scale, 0);
      g.add(lintel);

      const doorway = new THREE.Mesh(
        trackG(new THREE.BoxGeometry(1.1 * scale, 2.35 * scale, 1.4 * scale)),
        darkRecessMat
      );
      doorway.position.set(0, 2.68 * scale, -0.1 * scale);
      g.add(doorway);
    } else {
      // Main Candi Shrine Body + Stepped Pyramid Crown (Ratna / Amalaka spire)
      const sanctum = new THREE.Mesh(
        trackG(new THREE.BoxGeometry(2.9 * scale, 2.4 * scale, 2.4 * scale)),
        redBrickMat
      );
      sanctum.position.y = 2.75 * scale;
      g.add(sanctum);

      const portalRecess = new THREE.Mesh(
        trackG(new THREE.BoxGeometry(0.95 * scale, 1.65 * scale, 0.5 * scale)),
        darkRecessMat
      );
      portalRecess.position.set(0, 2.35 * scale, 1.05 * scale);
      g.add(portalRecess);

      const kalaLintel = new THREE.Mesh(
        trackG(new THREE.BoxGeometry(1.45 * scale, 0.35 * scale, 0.45 * scale)),
        andesiteStoneMat
      );
      kalaLintel.position.set(0, 3.35 * scale, 1.15 * scale);
      g.add(kalaLintel);

      for (let t = 0; t < 4; t++) {
        const s = (2.5 - t * 0.45) * scale;
        const roofTier = new THREE.Mesh(
          trackG(new THREE.BoxGeometry(s, 0.52 * scale, s * 0.88)),
          t % 2 === 0 ? redBrickMat : andesiteStoneMat
        );
        roofTier.position.y = (4.2 + t * 0.5) * scale;
        g.add(roofTier);
      }

      const pinnacle = new THREE.Mesh(
        trackG(new THREE.ConeGeometry(0.32 * scale, 0.9 * scale, 6)),
        redBrickMat
      );
      pinnacle.position.y = 6.35 * scale;
      g.add(pinnacle);
    }

    // Grounded contact shadow slab
    const sh = new THREE.Mesh(
      trackG(new THREE.PlaneGeometry(5.8 * scale, 4.6 * scale)),
      shadowMat
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.025;
    g.add(sh);

    g.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material !== shadowMat) {
        markCastReceive(obj, true, true);
      }
    });
    return g;
  };

  // Helper: Build Composite Javanese Rumah Joglo / Pendopo (Timber Pillars + Tiered Pyramid Roof)
  const createJogloHouse = (width: number, depth: number, isPendopo = false): THREE.Group => {
    const g = new THREE.Group();

    // Stone plinth / raised platform (batur)
    const plinth = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(width + 0.5, 0.36, depth + 0.5)),
      andesiteStoneMat
    );
    plinth.position.y = 0.18;
    g.add(plinth);

    // Four carved teak soko guru & outer timber pillars
    const pillarGeo = trackG(new THREE.CylinderGeometry(0.11, 0.13, 2.35, 8));
    const pxOff = width * 0.42;
    const pzOff = depth * 0.42;
    for (const px of [-pxOff, pxOff]) {
      for (const pz of [-pzOff, pzOff]) {
        const post = new THREE.Mesh(pillarGeo, teakWoodMat);
        post.position.set(px, 1.5, pz);
        g.add(post);
      }
    }

    if (!isPendopo) {
      // Woven bamboo / timber walls (gebyok) for enclosed village Joglo house
      const wallBack = new THREE.Mesh(
        trackG(new THREE.BoxGeometry(width * 0.88, 2.1, 0.16)),
        teakWoodMat
      );
      wallBack.position.set(0, 1.4, -depth * 0.4);
      g.add(wallBack);

      for (const sx of [-1, 1]) {
        const sideWall = new THREE.Mesh(
          trackG(new THREE.BoxGeometry(0.16, 2.1, depth * 0.82)),
          bambooMat
        );
        sideWall.position.set(sx * width * 0.44, 1.4, 0);
        g.add(sideWall);
      }
    }

    // Lower flared Joglo skirt roof (brunjung / penanggap)
    const lowerRoof = new THREE.Mesh(
      trackG(new THREE.ConeGeometry(Math.max(width, depth) * 0.82, 1.15, 4)),
      jogloRoofMat
    );
    lowerRoof.rotation.y = Math.PI / 4;
    lowerRoof.position.y = 3.1;
    g.add(lowerRoof);

    // Steep upper Tajug / Joglo crown
    const upperRoof = new THREE.Mesh(
      trackG(new THREE.ConeGeometry(Math.max(width, depth) * 0.44, 1.55, 4)),
      jogloRoofMat
    );
    upperRoof.rotation.y = Math.PI / 4;
    upperRoof.position.y = 4.25;
    g.add(upperRoof);

    // Brass / terracotta roof ridge finial (mustaka)
    const finial = new THREE.Mesh(
      trackG(new THREE.CylinderGeometry(0.06, 0.14, 0.35, 6)),
      brassMat
    );
    finial.position.y = 5.05;
    g.add(finial);

    const sh = new THREE.Mesh(
      trackG(new THREE.PlaneGeometry(width + 1.8, depth + 1.8)),
      shadowMat
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.022;
    g.add(sh);

    g.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material !== shadowMat) {
        markCastReceive(obj, true, true);
      }
    });
    return g;
  };

  // Helper: Build Traditional Market Stall (Los Pasar / Warung)
  const createMarketStall = (accentCloth: boolean): THREE.Group => {
    const g = new THREE.Group();
    const postGeo = trackG(new THREE.CylinderGeometry(0.055, 0.065, 2.1, 6));
    for (const px of [-1.05, 1.05]) {
      for (const pz of [-0.65, 0.65]) {
        const post = new THREE.Mesh(postGeo, bambooMat);
        post.position.set(px, 1.05, pz);
        g.add(post);
      }
    }
    // Slanted cloth/bamboo canopy
    const canopy = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(2.5, 0.08, 1.75)),
      accentCloth ? marketAccentClothMat : marketClothMat
    );
    canopy.position.set(0, 2.08, 0.05);
    canopy.rotation.x = 0.18;
    g.add(canopy);

    // Timber counter table + clay pottery & woven grain baskets
    const table = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(2.15, 0.12, 0.9)),
      teakWoodMat
    );
    table.position.set(0, 0.82, 0.15);
    g.add(table);

    for (const bx of [-0.62, 0, 0.58]) {
      const pot = new THREE.Mesh(
        trackG(new THREE.CylinderGeometry(0.18, 0.22, 0.28, 8)),
        bx === 0 ? strawCapingMat : redBrickMat
      );
      pot.position.set(bx, 1.02, 0.18);
      g.add(pot);
    }

    const sh = new THREE.Mesh(trackG(new THREE.PlaneGeometry(2.9, 2.3)), shadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.022;
    g.add(sh);

    g.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material !== shadowMat) {
        markCastReceive(obj, true, true);
      }
    });
    return g;
  };

  // Helper: Populate Diverse Majapahit Social Hierarchy Characters (Petani, Pedagang, Pandai Besi, Prajurit, Bangsawan)
  interface JawaNpcSpec {
    x: number;
    z: number;
    yaw: number;
    role: 'petani' | 'pedagang' | 'pandai' | 'prajurit' | 'bangsawan';
  }

  const populateJavaneseSociety = (targetGroup: THREE.Group, specs: JawaNpcSpec[]) => {
    const legGeo = trackG(new THREE.CylinderGeometry(0.08, 0.07, 0.65, 7));
    const jarikGeo = trackG(new THREE.CylinderGeometry(0.21, 0.25, 0.62, 9));
    const torsoGeo = trackG(new THREE.CylinderGeometry(0.2, 0.19, 0.52, 8));
    const headGeo = trackG(new THREE.SphereGeometry(0.13, 9, 9));
    const capingGeo = trackG(new THREE.ConeGeometry(0.32, 0.17, 9));
    const hairBunGeo = trackG(new THREE.SphereGeometry(0.075, 7, 7));
    const tombakShaftGeo = trackG(new THREE.CylinderGeometry(0.022, 0.024, 2.3, 6));
    const tombakTipGeo = trackG(new THREE.ConeGeometry(0.042, 0.22, 4));
    const payungPoleGeo = trackG(new THREE.CylinderGeometry(0.024, 0.024, 2.55, 6));
    const payungDomeGeo = trackG(new THREE.ConeGeometry(0.65, 0.22, 10));

    const npcContactGeo = trackG(new THREE.CircleGeometry(0.62, 14));
    const npcCastGeo = trackG(new THREE.PlaneGeometry(2.1, 0.88));
    const npcContactInst = trackI(new THREE.InstancedMesh(npcContactGeo, shadowMat, specs.length));
    const npcCastInst = trackI(new THREE.InstancedMesh(npcCastGeo, castOvalMat, specs.length));

    specs.forEach((npc, idx) => {
      const p = new THREE.Group();
      p.position.set(npc.x, 0, npc.z);
      p.rotation.y = npc.yaw;

      for (const sx of [-0.09, 0.09]) {
        const leg = new THREE.Mesh(legGeo, skinJawaMat);
        leg.position.set(sx, 0.32, 0);
        p.add(leg);
      }

      const jarik = new THREE.Mesh(jarikGeo, jarikClothMat);
      jarik.position.y = 0.72;
      p.add(jarik);

      const torsoMat =
        npc.role === 'bangsawan'
          ? marketAccentClothMat
          : npc.role === 'prajurit'
          ? redBrickMat
          : npc.role === 'pandai'
          ? skinJawaMat
          : teakWoodMat;
      const torso = new THREE.Mesh(torsoGeo, torsoMat);
      torso.position.y = 1.24;
      p.add(torso);

      const head = new THREE.Mesh(headGeo, skinJawaMat);
      head.position.y = 1.62;
      p.add(head);

      const hair = new THREE.Mesh(hairBunGeo, darkRecessMat);
      hair.position.set(0, 1.61, -0.13);
      p.add(hair);

      if (npc.role === 'petani') {
        const caping = new THREE.Mesh(capingGeo, strawCapingMat);
        caping.position.y = 1.74;
        p.add(caping);
      } else if (npc.role === 'prajurit') {
        const shaft = new THREE.Mesh(tombakShaftGeo, teakWoodMat);
        shaft.position.set(0.3, 1.15, 0.14);
        p.add(shaft);
        const tip = new THREE.Mesh(tombakTipGeo, andesiteStoneMat);
        tip.position.set(0.3, 2.38, 0.14);
        p.add(tip);
      } else if (npc.role === 'bangsawan') {
        // Ceremonial gilded umbrella & upright dignity
        const pole = new THREE.Mesh(payungPoleGeo, teakWoodMat);
        pole.position.set(-0.34, 1.28, -0.1);
        p.add(pole);
        const dome = new THREE.Mesh(payungDomeGeo, brassMat);
        dome.position.set(-0.34, 2.58, -0.1);
        p.add(dome);
      }

      p.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          markCastReceive(obj, true, true);
        }
      });
      targetGroup.add(p);

      // Grounded contact + sun-cast shadow
      _dummy.rotation.order = 'XYZ';
      _dummy.position.set(npc.x, 0.025, npc.z);
      _dummy.rotation.set(-Math.PI / 2, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      npcContactInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.rotation.order = 'YXZ';
      _dummy.position.set(npc.x + sunShadowDir.x * 0.85, 0.015, npc.z + sunShadowDir.z * 0.85);
      _dummy.rotation.set(-Math.PI / 2, worldShadowAngle, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      npcCastInst.setMatrixAt(idx, _dummy.matrix);
    });
    _dummy.rotation.order = 'XYZ';
    npcContactInst.computeBoundingSphere();
    npcCastInst.computeBoundingSphere();
    targetGroup.add(npcContactInst);
    targetGroup.add(npcCastInst);
  };

  // Helper: Dense Tropical Forest Trees (Teak, Banyan, Palms) via InstancedMesh
  const swayingFoliageGroups: Array<{
    mesh: THREE.InstancedMesh;
    anchors: Array<{ x: number; y: number; z: number; scale: number; phase: number }>;
  }> = [];

  const populateTropicalForest = (
    targetGroup: THREE.Group,
    treePositions: Array<{ x: number; z: number; scale: number }>
  ) => {
    const trunkGeo = trackG(new THREE.CylinderGeometry(0.16, 0.28, 3.7, 7));
    const canopyGeo = trackG(new THREE.DodecahedronGeometry(1.48, 1));
    const trunkInst = trackI(new THREE.InstancedMesh(trunkGeo, teakWoodMat, treePositions.length));
    const canopyInst = trackI(new THREE.InstancedMesh(canopyGeo, lushGreenMat, treePositions.length * 2));
    canopyInst.frustumCulled = false;

    const forestPalette = [0x26401b, 0x2f4d21, 0x395826, 0x213718, 0x43602a];
    const anchors: Array<{ x: number; y: number; z: number; scale: number; phase: number }> = [];

    treePositions.forEach((tp, idx) => {
      _dummy.position.set(tp.x, 1.8 * tp.scale, tp.z);
      _dummy.rotation.set(0, idx * 0.7, 0);
      _dummy.scale.set(tp.scale, tp.scale, tp.scale);
      _dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, _dummy.matrix);

      // Main broad spreading banyan/teak crown
      const cy = 3.85 * tp.scale;
      _dummy.position.set(tp.x, cy, tp.z);
      _dummy.scale.set(tp.scale * 1.18, tp.scale * 0.72, tp.scale * 1.12);
      _dummy.updateMatrix();
      canopyInst.setMatrixAt(idx * 2, _dummy.matrix);

      // Offset secondary foliage lobe for organic tropical silhouette
      const sideX = (idx % 2 === 0 ? 0.62 : -0.62) * tp.scale;
      const sideZ = (idx % 3 === 0 ? 0.45 : -0.4) * tp.scale;
      const cy2 = 4.35 * tp.scale;
      _dummy.position.set(tp.x + sideX, cy2, tp.z + sideZ);
      _dummy.scale.set(tp.scale * 0.85, tp.scale * 0.62, tp.scale * 0.85);
      _dummy.updateMatrix();
      canopyInst.setMatrixAt(idx * 2 + 1, _dummy.matrix);

      _color.setHex(forestPalette[idx % forestPalette.length]);
      canopyInst.setColorAt(idx * 2, _color);
      _color.setHex(forestPalette[(idx + 2) % forestPalette.length]);
      canopyInst.setColorAt(idx * 2 + 1, _color);

      anchors.push({ x: tp.x, y: cy, z: tp.z, scale: tp.scale * 1.12, phase: idx * 0.85 });
      anchors.push({
        x: tp.x + sideX,
        y: cy2,
        z: tp.z + sideZ,
        scale: tp.scale * 0.82,
        phase: idx * 0.85 + 0.6,
      });
    });

    markCastReceive(trunkInst, true, true);
    markCastReceive(canopyInst, true, true);
    trunkInst.computeBoundingSphere();
    canopyInst.computeBoundingSphere();
    if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;

    targetGroup.add(trunkInst);
    targetGroup.add(canopyInst);
    swayingFoliageGroups.push({ mesh: canopyInst, anchors });
  };

  // ============================================================================
  // LOCATION 1: KOTARAJA MAJAPAHIT (Red-Brick Walls, Gapura Candi, Pendopo & Hierarchy)
  // ============================================================================
  const kotarajaGroup = new THREE.Group();
  kotarajaGroup.visible = false;
  scene.add(kotarajaGroup);

  // Extended laterite outer terrain
  const kotarajaOuterEarth = new THREE.Mesh(
    trackG(new THREE.CircleGeometry(85, 48)),
    earthMudMat
  );
  kotarajaOuterEarth.rotation.x = -Math.PI / 2;
  kotarajaOuterEarth.position.y = -0.18;
  markCastReceive(kotarajaOuterEarth, false, true);
  kotarajaGroup.add(kotarajaOuterEarth);

  // Central Packed Earth & Flagstone Royal Courtyard
  const kotarajaCourtMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.courtyardFloorMap,
      bumpMap: textures.arenaFloorBump,
      bumpScale: 0.025,
      roughness: 0.9,
      metalness: 0.03,
    })
  );
  const kotarajaFloor = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(12.2, 12.4, 0.24, 56)),
    kotarajaCourtMat
  );
  kotarajaFloor.position.y = -0.12;
  markCastReceive(kotarajaFloor, false, true);
  kotarajaGroup.add(kotarajaFloor);

  // Red-Brick Perimeter Wall Segments with Stepped Pilasters & Antefix Caps
  const brickWallSegGeo = trackG(new THREE.BoxGeometry(3.4, 2.55, 0.85));
  const wallCapGeo = trackG(new THREE.BoxGeometry(3.6, 0.32, 1.05));
  const wallShadowGeo = trackG(new THREE.PlaneGeometry(3.8, 2.4));

  const kotarajaWallAngles = [
    Math.PI * 0.42,
    Math.PI * 0.58,
    Math.PI * 0.76,
    Math.PI * 1.24,
    Math.PI * 1.42,
    Math.PI * 1.58,
  ];
  kotarajaWallAngles.forEach((angle) => {
    const r = 13.0;
    const wg = new THREE.Group();
    wg.position.set(Math.sin(angle) * r, 0, Math.cos(angle) * r);
    wg.rotation.y = angle;

    const wall = new THREE.Mesh(brickWallSegGeo, redBrickMat);
    wall.position.y = 1.28;
    markCastReceive(wall, true, true);
    wg.add(wall);

    const cap = new THREE.Mesh(wallCapGeo, andesiteStoneMat);
    cap.position.y = 2.68;
    markCastReceive(cap, true, false);
    wg.add(cap);

    const wSh = new THREE.Mesh(wallShadowGeo, shadowMat);
    wSh.rotation.x = -Math.PI / 2;
    wSh.position.set(0, 0.02, -1.1);
    wg.add(wSh);

    kotarajaGroup.add(wg);
  });

  // Grand Center Paduraksa Red-Brick Gate & Flanking Candi Shrines
  const centerGapura = createMajapahitCandi(1.22, true);
  centerGapura.position.set(0, 0, -12.8);
  kotarajaGroup.add(centerGapura);

  const westCandi = createMajapahitCandi(0.95, false);
  westCandi.position.set(-10.8, 0, -9.2);
  westCandi.rotation.y = 0.65;
  kotarajaGroup.add(westCandi);

  const eastCandi = createMajapahitCandi(0.92, false);
  eastCandi.position.set(10.8, 0, -9.2);
  eastCandi.rotation.y = -0.65;
  kotarajaGroup.add(eastCandi);

  // Royal Timber Pendopo & Side Joglo Halls
  const mainPendopo = createJogloHouse(5.2, 4.2, true);
  mainPendopo.position.set(-6.2, 0, -11.4);
  mainPendopo.rotation.y = 0.25;
  kotarajaGroup.add(mainPendopo);

  const eastJoglo = createJogloHouse(4.6, 3.8, false);
  eastJoglo.position.set(6.4, 0, -11.2);
  eastJoglo.rotation.y = -0.25;
  kotarajaGroup.add(eastJoglo);

  // Blacksmith (Pandai Besi) Forge Hearth beside Courtyard
  const forgeGroup = new THREE.Group();
  forgeGroup.position.set(-8.6, 0, -4.6);
  forgeGroup.rotation.y = 0.5;
  const hearthBase = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.3, 0.75, 1.0)), redBrickMat);
  hearthBase.position.y = 0.375;
  forgeGroup.add(hearthBase);
  const coals = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.28, 8, 6)), forgeGlowMat);
  coals.scale.set(1.2, 0.45, 0.9);
  coals.position.set(0, 0.76, 0.1);
  forgeGroup.add(coals);
  const anvil = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.45, 0.45, 0.3)), andesiteStoneMat);
  anvil.position.set(1.05, 0.225, 0.25);
  forgeGroup.add(anvil);
  kotarajaGroup.add(forgeGroup);

  // Hierarchical Majapahit Society in the Courtyard
  populateJavaneseSociety(kotarajaGroup, [
    // Palace Tombak Guards securing the Paduraksa gate & flanks
    { x: -1.8, z: -9.8, yaw: 0.1, role: 'prajurit' },
    { x: 1.8, z: -9.8, yaw: -0.1, role: 'prajurit' },
    { x: -6.9, z: 2.2, yaw: 0.78, role: 'prajurit' },
    { x: 6.9, z: 2.2, yaw: -0.78, role: 'prajurit' },
    // Nobility (Bangsawan) observing from beneath Pendopo
    { x: -5.4, z: -8.6, yaw: 0.2, role: 'bangsawan' },
    { x: 5.5, z: -8.4, yaw: -0.25, role: 'bangsawan' },
    // Pandai Besi near forge + Traders & Farmers bringing tributes
    { x: -7.5, z: -4.1, yaw: 0.6, role: 'pandai' },
    { x: -8.2, z: -1.6, yaw: 0.85, role: 'pedagang' },
    { x: 8.1, z: -2.0, yaw: -0.8, role: 'pedagang' },
    { x: 7.4, z: -4.8, yaw: -0.65, role: 'petani' },
    { x: -3.9, z: -10.5, yaw: 0.15, role: 'petani' },
    { x: 3.9, z: -10.5, yaw: -0.15, role: 'prajurit' },
  ]);

  // Distant Javanese Volcanic Mountain Ridge + Dense Tropical Perimeter Trees
  for (let m = 0; m < 6; m++) {
    const ang = Math.PI * 0.35 + (m / 5) * Math.PI * 1.3;
    const dist = 48 + (m % 2) * 8;
    const cone = new THREE.Mesh(
      trackG(new THREE.ConeGeometry(16 + (m % 3) * 4, 15 + (m % 2) * 6, 7)),
      mountainMat
    );
    cone.position.set(Math.sin(ang) * dist, 6.5, Math.cos(ang) * dist);
    kotarajaGroup.add(cone);
  }

  const kotarajaTrees: Array<{ x: number; z: number; scale: number }> = [];
  for (let i = 0; i < 28; i++) {
    const ang = Math.PI * 0.24 + (i / 27) * Math.PI * 1.52;
    const r = 18.5 + (i % 4) * 3.6;
    kotarajaTrees.push({
      x: Math.sin(ang) * r,
      z: Math.cos(ang) * r,
      scale: 0.88 + (i % 4) * 0.14,
    });
  }
  populateTropicalForest(kotarajaGroup, kotarajaTrees);

  // ============================================================================
  // LOCATION 2: DESA AGRARIS, PASAR & SAWAH (Mud Road, Joglo, Market, Rice Paddies & Jungle)
  // ============================================================================
  const desaGroup = new THREE.Group();
  desaGroup.visible = false;
  scene.add(desaGroup);

  const desaOuterEarth = new THREE.Mesh(
    trackG(new THREE.CircleGeometry(85, 48)),
    trackM(new THREE.MeshStandardMaterial({ color: 0x3b4826, roughness: 0.94, metalness: 0.02 }))
  );
  desaOuterEarth.rotation.x = -Math.PI / 2;
  desaOuterEarth.position.y = -0.18;
  markCastReceive(desaOuterEarth, false, true);
  desaGroup.add(desaOuterEarth);

  // Muddy Earthen Trade Road (Jalan Berlumpur) Duel Strip
  const mudRoadMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.mudFloorMap,
      bumpMap: textures.arenaFloorBump,
      bumpScale: 0.03,
      roughness: 0.84,
      metalness: 0.04,
    })
  );
  const mudRoad = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(12.2, 12.6, 0.24, 48)),
    mudRoadMat
  );
  mudRoad.position.y = -0.12;
  markCastReceive(mudRoad, false, true);
  desaGroup.add(mudRoad);

  // Tiered Rice Paddies (Sawah) flanking West & East backgrounds with Earthen Bunds (Galengan)
  const paddyConfigs = [
    { x: -9.5, z: -8.4, w: 7.4, d: 4.8, y: 0.04 },
    { x: -10.2, z: -13.6, w: 8.6, d: 4.4, y: 0.36 },
    { x: 9.5, z: -8.4, w: 7.4, d: 4.8, y: 0.04 },
    { x: 10.2, z: -13.6, w: 8.6, d: 4.4, y: 0.36 },
  ];
  const ricePositions: Array<{ x: number; y: number; z: number }> = [];

  paddyConfigs.forEach((pad) => {
    const bund = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(pad.w + 0.5, 0.32, pad.d + 0.5)),
      earthMudMat
    );
    bund.position.set(pad.x, pad.y - 0.1, pad.z);
    markCastReceive(bund, false, true);
    desaGroup.add(bund);

    const water = new THREE.Mesh(
      trackG(new THREE.PlaneGeometry(pad.w, pad.d)),
      sawahWaterMat
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(pad.x, pad.y + 0.07, pad.z);
    desaGroup.add(water);

    for (let rx = -pad.w * 0.43; rx <= pad.w * 0.43; rx += 0.62) {
      for (let rz = -pad.d * 0.4; rz <= pad.d * 0.4; rz += 0.62) {
        ricePositions.push({ x: pad.x + rx, y: pad.y + 0.08, z: pad.z + rz });
      }
    }
  });

  // Instanced Rice Stalk Tufts across Sawah Terraces (grounded Javanese paddy greens)
  const riceStalkGeo = trackG(new THREE.ConeGeometry(0.085, 0.52, 4));
  const riceInst = trackI(new THREE.InstancedMesh(riceStalkGeo, lushGreenMat, ricePositions.length));
  riceInst.frustumCulled = false;
  const riceColors = [0x476821, 0x557727, 0x3b591b, 0x61822e];
  ricePositions.forEach((rp, idx) => {
    _dummy.position.set(rp.x, rp.y + 0.21, rp.z);
    _dummy.rotation.set(((idx % 3) - 1) * 0.08, idx * 0.5, (((idx + 1) % 3) - 1) * 0.06);
    _dummy.scale.set(1, 0.85 + (idx % 3) * 0.16, 1);
    _dummy.updateMatrix();
    riceInst.setMatrixAt(idx, _dummy.matrix);
    _color.setHex(riceColors[idx % riceColors.length]);
    riceInst.setColorAt(idx, _color);
  });
  if (riceInst.instanceColor) riceInst.instanceColor.needsUpdate = true;
  riceInst.computeBoundingSphere();
  desaGroup.add(riceInst);

  // Traditional Market Stalls (Pasar Tradisional) & Village Rumah Joglo
  const stallWest = createMarketStall(false);
  stallWest.position.set(-4.3, 0, -7.2);
  stallWest.rotation.y = 0.25;
  desaGroup.add(stallWest);

  const stallEast = createMarketStall(true);
  stallEast.position.set(4.1, 0, -7.1);
  stallEast.rotation.y = -0.28;
  desaGroup.add(stallEast);

  const villageJogloLeft = createJogloHouse(4.6, 3.8, false);
  villageJogloLeft.position.set(-5.8, 0, -12.2);
  villageJogloLeft.rotation.y = 0.22;
  desaGroup.add(villageJogloLeft);

  const villageJogloRight = createJogloHouse(4.4, 3.6, false);
  villageJogloRight.position.set(5.9, 0, -12.0);
  villageJogloRight.rotation.y = -0.22;
  desaGroup.add(villageJogloRight);

  // Ancient Red-Brick Village Candi Shrine overlooking the trade crossroads
  const ridgeCandi = createMajapahitCandi(0.88, false);
  ridgeCandi.position.set(0, 0.15, -14.8);
  desaGroup.add(ridgeCandi);

  // Roadside clay amphora & timber crate beside West market stall (leaving central mud path clear)
  const crateStack = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(0.75, 0.52, 0.65)),
    teakWoodMat
  );
  crateStack.position.set(-2.9, 0.26, -6.2);
  crateStack.rotation.y = 0.3;
  markCastReceive(crateStack, true, true);
  desaGroup.add(crateStack);

  const roadsideJar = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(0.18, 0.24, 0.44, 9)),
    redBrickMat
  );
  roadsideJar.position.set(2.9, 0.22, -6.1);
  markCastReceive(roadsideJar, true, false);
  desaGroup.add(roadsideJar);

  // Farmers, Market Traders, Blacksmith & Patrolling Guards in Desa
  populateJavaneseSociety(desaGroup, [
    { x: -4.3, z: -6.1, yaw: 0.15, role: 'pedagang' },
    { x: 4.1, z: -6.0, yaw: -0.15, role: 'pedagang' },
    { x: -7.2, z: -5.2, yaw: 0.7, role: 'petani' },
    { x: 7.4, z: -5.4, yaw: -0.7, role: 'petani' },
    { x: -8.3, z: 2.3, yaw: 0.8, role: 'prajurit' },
    { x: 8.3, z: 2.3, yaw: -0.8, role: 'prajurit' },
    { x: -2.2, z: -10.8, yaw: 0.2, role: 'pandai' },
    { x: 2.3, z: -10.6, yaw: -0.2, role: 'petani' },
  ]);

  // Dense Tropical Jungle Forest (Hutan Lebat) framing the Village & Road
  const desaTrees: Array<{ x: number; z: number; scale: number }> = [];
  for (let i = 0; i < 42; i++) {
    const ang = Math.PI * 0.18 + (i / 41) * Math.PI * 1.64;
    const r = 16.5 + (i % 5) * 3.1;
    desaTrees.push({
      x: Math.sin(ang) * r,
      z: Math.cos(ang) * r,
      scale: 0.92 + (i % 4) * 0.16,
    });
  }
  populateTropicalForest(desaGroup, desaTrees);

  for (let m = 0; m < 5; m++) {
    const ang = Math.PI * 0.4 + (m / 4) * Math.PI * 1.2;
    const dist = 52 + (m % 2) * 7;
    const cone = new THREE.Mesh(
      trackG(new THREE.ConeGeometry(18 + (m % 3) * 3, 14 + (m % 2) * 5, 7)),
      mountainMat
    );
    cone.position.set(Math.sin(ang) * dist, 6.0, Math.cos(ang) * dist);
    desaGroup.add(cone);
  }

  // Gentle breeze animation across tropical forest canopies & sawah stalks
  const update = (elapsed: number, activeLocation: 'majapahit_kotaraja' | 'majapahit_desa') => {
    const targetGroup = activeLocation === 'majapahit_kotaraja' ? kotarajaGroup : desaGroup;
    for (const fg of swayingFoliageGroups) {
      if (fg.mesh.parent !== targetGroup) continue;
      for (let i = 0; i < fg.anchors.length; i++) {
        const a = fg.anchors[i];
        const sway = Math.sin(elapsed * 1.35 + a.phase) * 0.08;
        _dummy.position.set(a.x + sway, a.y, a.z);
        _dummy.rotation.set(sway * 0.35, a.phase, sway * 0.45);
        _dummy.scale.set(a.scale * 1.05, a.scale * 0.82, a.scale * 1.05);
        _dummy.updateMatrix();
        fg.mesh.setMatrixAt(i, _dummy.matrix);
      }
      fg.mesh.instanceMatrix.needsUpdate = true;
    }
  };

  return {
    kotarajaGroup,
    desaGroup,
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
      trackedInstanced.forEach((inst) => inst.dispose());
      trackedGeos.forEach((g) => g.dispose());
      trackedMats.forEach((m) => m.dispose());
    },
  };
}
