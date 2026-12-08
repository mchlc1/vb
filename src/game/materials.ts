import * as THREE from 'three';

export interface ProceduralTextureSet {
  arenaFloorMap: THREE.CanvasTexture;
  arenaFloorBump: THREE.CanvasTexture;
  travertineMap: THREE.CanvasTexture;
  travertineBump: THREE.CanvasTexture;
  armorWeaveBump: THREE.CanvasTexture;
  scutumMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  castShadowOvalMap: THREE.CanvasTexture;
  archOcclShadowMap: THREE.CanvasTexture;
  // Majapahit 14th-15th Century Javanese Material Textures
  redBrickMap: THREE.CanvasTexture;
  redBrickBump: THREE.CanvasTexture;
  courtyardFloorMap: THREE.CanvasTexture;
  mudFloorMap: THREE.CanvasTexture;
  jarikMap: THREE.CanvasTexture;
  tamengMap: THREE.CanvasTexture;
  thatchMap: THREE.CanvasTexture;
  // Sengoku Era Japanese Bamboo Forest Textures
  bambooMudFloorMap: THREE.CanvasTexture;
  bambooMudBump: THREE.CanvasTexture;
  bambooBarkMap: THREE.CanvasTexture;
  mossStoneMap: THREE.CanvasTexture;
  setAnisotropy: (anisotropy: number) => void;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. 80 AD Colosseum Harena Sand Floor Albedo
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 1024;
  floorCanvas.height = 1024;
  const fCtx = floorCanvas.getContext('2d')!;

  const sandGrad = fCtx.createRadialGradient(512, 512, 40, 512, 512, 512);
  sandGrad.addColorStop(0, '#d6b47e');
  sandGrad.addColorStop(0.55, '#c19a61');
  sandGrad.addColorStop(0.86, '#9c7848');
  sandGrad.addColorStop(1, '#7c5d36');
  fCtx.fillStyle = sandGrad;
  fCtx.fillRect(0, 0, 1024, 1024);

  for (let i = 0; i < 5200; i++) {
    const x = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * 1024;
    const y = Math.abs((Math.sin(i * 78.233) * 43758.5453) % 1) * 1024;
    fCtx.fillStyle = i % 2 === 0 ? 'rgba(255, 240, 204, 0.1)' : 'rgba(66, 44, 20, 0.12)';
    fCtx.fillRect(x, y, 2.5, 2.5);
  }

  const cx = 512;
  const cy = 512;
  const ringRadii = [148, 285, 420, 480];
  ringRadii.forEach((r, idx) => {
    fCtx.beginPath();
    fCtx.arc(cx, cy, r, 0, Math.PI * 2);
    fCtx.strokeStyle =
      idx === 2 ? 'rgba(232, 204, 158, 0.34)' : 'rgba(84, 58, 30, 0.25)';
    fCtx.lineWidth = idx === 2 ? 6 : 3;
    fCtx.stroke();
  });

  const drawHatch = (hx: number, hy: number, hw: number, hh: number) => {
    fCtx.fillStyle = 'rgba(72, 48, 26, 0.22)';
    fCtx.fillRect(hx - hw / 2, hy - hh / 2, hw, hh);
    fCtx.strokeStyle = 'rgba(54, 34, 16, 0.38)';
    fCtx.lineWidth = 2;
    fCtx.strokeRect(hx - hw / 2, hy - hh / 2, hw, hh);
    for (let p = 1; p < 4; p++) {
      const py = hy - hh / 2 + (hh / 4) * p;
      fCtx.beginPath();
      fCtx.moveTo(hx - hw / 2, py);
      fCtx.lineTo(hx + hw / 2, py);
      fCtx.stroke();
    }
  };
  drawHatch(cx - 190, cy - 175, 76, 52);
  drawHatch(cx + 190, cy - 175, 76, 52);
  drawHatch(cx, cy - 235, 84, 54);

  const arenaFloorMap = new THREE.CanvasTexture(floorCanvas);
  arenaFloorMap.colorSpace = THREE.SRGBColorSpace;
  arenaFloorMap.anisotropy = maxAnisotropy;

  // 2. Arena Sand & Earth Bump Map (Linear space)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3400; i++) {
    const px = Math.abs((Math.sin(i * 45.164) * 43758.5453) % 1) * 512;
    const py = Math.abs((Math.sin(i * 93.719) * 43758.5453) % 1) * 512;
    bCtx.fillStyle = i % 2 === 0 ? '#9e9e9e' : '#626262';
    bCtx.fillRect(px, py, 2, 2);
  }
  const arenaFloorBump = new THREE.CanvasTexture(bumpCanvas);
  arenaFloorBump.colorSpace = THREE.NoColorSpace;
  arenaFloorBump.wrapS = THREE.RepeatWrapping;
  arenaFloorBump.wrapT = THREE.RepeatWrapping;
  arenaFloorBump.repeat.set(3, 3);
  arenaFloorBump.anisotropy = maxAnisotropy;

  // 3. Roman Travertine Ashlar Stone Masonry Texture
  const travCanvas = document.createElement('canvas');
  travCanvas.width = 512;
  travCanvas.height = 512;
  const tCtx = travCanvas.getContext('2d')!;
  tCtx.fillStyle = '#bca788';
  tCtx.fillRect(0, 0, 512, 512);

  const travBumpCanvas = document.createElement('canvas');
  travBumpCanvas.width = 512;
  travBumpCanvas.height = 512;
  const tbCtx = travBumpCanvas.getContext('2d')!;
  tbCtx.fillStyle = '#8e8e8e';
  tbCtx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const cols = 4;
  const rowH = 512 / rows;
  const colW = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset;
      const by = r * rowH;
      const shade = 186 + ((r * 7 + c * 13) % 26) - 13;
      tCtx.fillStyle = `rgb(${shade}, ${Math.round(shade * 0.89)}, ${Math.round(shade * 0.73)})`;
      tCtx.fillRect(bx + 2, by + 2, colW - 4, rowH - 4);

      tbCtx.fillStyle = '#a8a8a8';
      tbCtx.fillRect(bx + 3, by + 3, colW - 6, rowH - 6);
    }
  }

  const travertineMap = new THREE.CanvasTexture(travCanvas);
  travertineMap.colorSpace = THREE.SRGBColorSpace;
  travertineMap.wrapS = THREE.RepeatWrapping;
  travertineMap.wrapT = THREE.RepeatWrapping;
  travertineMap.repeat.set(2, 2);
  travertineMap.anisotropy = maxAnisotropy;

  const travertineBump = new THREE.CanvasTexture(travBumpCanvas);
  travertineBump.colorSpace = THREE.NoColorSpace;
  travertineBump.wrapS = THREE.RepeatWrapping;
  travertineBump.wrapT = THREE.RepeatWrapping;
  travertineBump.repeat.set(2, 2);
  travertineBump.anisotropy = maxAnisotropy;

  // 4. Hammered Bronze & Segmented Armor Micro-relief Bump Map
  const weaveCanvas = document.createElement('canvas');
  weaveCanvas.width = 256;
  weaveCanvas.height = 256;
  const wCtx = weaveCanvas.getContext('2d')!;
  wCtx.fillStyle = '#7e7e7e';
  wCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    wCtx.fillStyle = '#626262';
    wCtx.fillRect(0, y, 256, 3);
    wCtx.fillStyle = '#9a9a9a';
    wCtx.fillRect(0, y + 3, 256, 2);
  }
  const armorWeaveBump = new THREE.CanvasTexture(weaveCanvas);
  armorWeaveBump.colorSpace = THREE.NoColorSpace;
  armorWeaveBump.wrapS = THREE.RepeatWrapping;
  armorWeaveBump.wrapT = THREE.RepeatWrapping;
  armorWeaveBump.repeat.set(2, 2);

  // 5. Historical Roman Scutum Shield Emblem Texture
  const scutumCanvas = document.createElement('canvas');
  scutumCanvas.width = 256;
  scutumCanvas.height = 384;
  const scCtx = scutumCanvas.getContext('2d')!;
  scCtx.fillStyle = '#8e1b18';
  scCtx.fillRect(0, 0, 256, 384);
  scCtx.strokeStyle = '#d4a348';
  scCtx.lineWidth = 14;
  scCtx.strokeRect(7, 7, 242, 370);
  scCtx.strokeStyle = '#e6b856';
  scCtx.fillStyle = '#e6b856';
  scCtx.lineWidth = 7;
  for (const dir of [-1, 1]) {
    scCtx.beginPath();
    scCtx.moveTo(128, 192);
    scCtx.quadraticCurveTo(128 + dir * 56, 118, 128 + dir * 88, 92);
    scCtx.quadraticCurveTo(128 + dir * 68, 152, 128 + dir * 32, 192);
    scCtx.fill();

    scCtx.beginPath();
    scCtx.moveTo(128, 192);
    scCtx.quadraticCurveTo(128 + dir * 56, 266, 128 + dir * 88, 292);
    scCtx.quadraticCurveTo(128 + dir * 68, 232, 128 + dir * 32, 192);
    scCtx.fill();
  }
  scCtx.beginPath();
  scCtx.moveTo(52, 192);
  scCtx.lineTo(204, 192);
  scCtx.stroke();

  const scutumMap = new THREE.CanvasTexture(scutumCanvas);
  scutumMap.colorSpace = THREE.SRGBColorSpace;
  scutumMap.anisotropy = maxAnisotropy;

  // 6. Deep Radial Contact Shadow Disc Texture
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sCtx = shadowCanvas.getContext('2d')!;
  const grad = sCtx.createRadialGradient(64, 64, 8, 64, 64, 61);
  grad.addColorStop(0, 'rgba(10, 6, 2, 0.94)');
  grad.addColorStop(0.45, 'rgba(12, 7, 3, 0.68)');
  grad.addColorStop(0.75, 'rgba(16, 10, 4, 0.24)');
  grad.addColorStop(1, 'rgba(16, 10, 4, 0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;

  // 7. Elongated Directional Cast-Shadow Silhouette Texture
  const castCanvas = document.createElement('canvas');
  castCanvas.width = 256;
  castCanvas.height = 128;
  const cCtx = castCanvas.getContext('2d')!;
  cCtx.save();
  cCtx.translate(128, 64);
  cCtx.scale(1.0, 0.48);
  const castGrad = cCtx.createRadialGradient(0, 0, 14, 0, 0, 118);
  castGrad.addColorStop(0, 'rgba(9, 5, 2, 0.92)');
  castGrad.addColorStop(0.42, 'rgba(11, 6, 2, 0.78)');
  castGrad.addColorStop(0.74, 'rgba(14, 8, 3, 0.36)');
  castGrad.addColorStop(1, 'rgba(14, 8, 3, 0)');
  cCtx.fillStyle = castGrad;
  cCtx.fillRect(-128, -135, 256, 270);
  cCtx.restore();
  const castShadowOvalMap = new THREE.CanvasTexture(castCanvas);
  castShadowOvalMap.colorSpace = THREE.SRGBColorSpace;

  // 8. Architectural Ambient Occlusion & Portal Threshold Shadow Texture
  const occlCanvas = document.createElement('canvas');
  occlCanvas.width = 128;
  occlCanvas.height = 128;
  const oCtx = occlCanvas.getContext('2d')!;
  const occlGrad = oCtx.createRadialGradient(64, 64, 10, 64, 64, 62);
  occlGrad.addColorStop(0, 'rgba(8, 5, 2, 0.94)');
  occlGrad.addColorStop(0.5, 'rgba(10, 6, 2, 0.66)');
  occlGrad.addColorStop(0.82, 'rgba(12, 7, 3, 0.2)');
  occlGrad.addColorStop(1, 'rgba(12, 7, 3, 0)');
  oCtx.fillStyle = occlGrad;
  oCtx.fillRect(0, 0, 128, 128);
  const archOcclShadowMap = new THREE.CanvasTexture(occlCanvas);
  archOcclShadowMap.colorSpace = THREE.SRGBColorSpace;

  // 9. Majapahit Red Terracotta Brickwork (Bata Merah) Albedo + Bump
  const brickCanvas = document.createElement('canvas');
  brickCanvas.width = 512;
  brickCanvas.height = 512;
  const brCtx = brickCanvas.getContext('2d')!;
  brCtx.fillStyle = '#5c2c1d';
  brCtx.fillRect(0, 0, 512, 512);

  const brickBumpCanvas = document.createElement('canvas');
  brickBumpCanvas.width = 512;
  brickBumpCanvas.height = 512;
  const brbCtx = brickBumpCanvas.getContext('2d')!;
  brbCtx.fillStyle = '#5c5c5c';
  brbCtx.fillRect(0, 0, 512, 512);

  const bRows = 12;
  const bCols = 6;
  const bRowH = 512 / bRows;
  const bColW = 512 / bCols;
  for (let r = 0; r < bRows; r++) {
    const off = (r % 2) * (bColW * 0.5);
    for (let c = -1; c <= bCols; c++) {
      const bx = c * bColW + off;
      const by = r * bRowH;
      const v = ((r * 13 + c * 29) % 24) - 12;
      const red = Math.max(95, Math.min(185, 148 + v));
      const grn = Math.max(40, Math.min(90, 66 + Math.round(v * 0.5)));
      const blu = Math.max(25, Math.min(62, 42 + Math.round(v * 0.35)));
      brCtx.fillStyle = `rgb(${red}, ${grn}, ${blu})`;
      brCtx.fillRect(bx + 2, by + 2, bColW - 4, bRowH - 4);
      // Weathering & moss specks near joints
      if ((r + c) % 5 === 0) {
        brCtx.fillStyle = 'rgba(54, 68, 34, 0.22)';
        brCtx.fillRect(bx + 4, by + bRowH - 8, bColW - 10, 5);
      }
      brbCtx.fillStyle = '#a8a8a8';
      brbCtx.fillRect(bx + 2, by + 2, bColW - 4, bRowH - 4);
    }
  }
  const redBrickMap = new THREE.CanvasTexture(brickCanvas);
  redBrickMap.colorSpace = THREE.SRGBColorSpace;
  redBrickMap.wrapS = THREE.RepeatWrapping;
  redBrickMap.wrapT = THREE.RepeatWrapping;
  redBrickMap.repeat.set(2, 2);
  redBrickMap.anisotropy = maxAnisotropy;

  const redBrickBump = new THREE.CanvasTexture(brickBumpCanvas);
  redBrickBump.colorSpace = THREE.NoColorSpace;
  redBrickBump.wrapS = THREE.RepeatWrapping;
  redBrickBump.wrapT = THREE.RepeatWrapping;
  redBrickBump.repeat.set(2, 2);
  redBrickBump.anisotropy = maxAnisotropy;

  // 10. Kotaraja Packed Earth & Flagstone Courtyard Floor
  const courtCanvas = document.createElement('canvas');
  courtCanvas.width = 1024;
  courtCanvas.height = 1024;
  const ctCtx = courtCanvas.getContext('2d')!;
  const courtGrad = ctCtx.createRadialGradient(512, 512, 30, 512, 512, 512);
  courtGrad.addColorStop(0, '#8d6442');
  courtGrad.addColorStop(0.55, '#765033');
  courtGrad.addColorStop(0.9, '#5b3c25');
  courtGrad.addColorStop(1, '#442b1a');
  ctCtx.fillStyle = courtGrad;
  ctCtx.fillRect(0, 0, 1024, 1024);

  // Subtle reddish laterite dust & laid stone paving slabs near center
  for (let i = 0; i < 4200; i++) {
    const x = Math.abs((Math.sin(i * 19.31) * 43758.5453) % 1) * 1024;
    const y = Math.abs((Math.sin(i * 67.17) * 43758.5453) % 1) * 1024;
    ctCtx.fillStyle = i % 2 === 0 ? 'rgba(182, 114, 72, 0.14)' : 'rgba(38, 22, 12, 0.16)';
    ctCtx.fillRect(x, y, 3, 3);
  }
  for (let y = 260; y <= 760; y += 64) {
    for (let x = 180; x <= 840; x += 72) {
      if ((x + y) % 128 === 0) continue;
      ctCtx.fillStyle = 'rgba(104, 86, 68, 0.28)';
      ctCtx.fillRect(x + 4, y + 4, 60, 52);
      ctCtx.strokeStyle = 'rgba(42, 26, 16, 0.25)';
      ctCtx.lineWidth = 2;
      ctCtx.strokeRect(x + 4, y + 4, 60, 52);
    }
  }
  const courtyardFloorMap = new THREE.CanvasTexture(courtCanvas);
  courtyardFloorMap.colorSpace = THREE.SRGBColorSpace;
  courtyardFloorMap.anisotropy = maxAnisotropy;

  // 11. Muddy Agrarian Trade Road Floor (Desa & Sawah)
  const mudCanvas = document.createElement('canvas');
  mudCanvas.width = 1024;
  mudCanvas.height = 1024;
  const mCtx = mudCanvas.getContext('2d')!;
  const mudGrad = mCtx.createRadialGradient(512, 512, 40, 512, 512, 512);
  mudGrad.addColorStop(0, '#6a4b32');
  mudGrad.addColorStop(0.55, '#593e27');
  mudGrad.addColorStop(0.86, '#473621');
  mudGrad.addColorStop(1, '#363b21');
  mCtx.fillStyle = mudGrad;
  mCtx.fillRect(0, 0, 1024, 1024);

  // Cart ruts & damp puddles along the road
  mCtx.fillStyle = 'rgba(44, 30, 18, 0.34)';
  mCtx.fillRect(80, 440, 864, 34);
  mCtx.fillRect(80, 545, 864, 34);
  for (let i = 0; i < 4800; i++) {
    const x = Math.abs((Math.sin(i * 23.41) * 43758.5453) % 1) * 1024;
    const y = Math.abs((Math.sin(i * 51.83) * 43758.5453) % 1) * 1024;
    mCtx.fillStyle = i % 3 === 0 ? 'rgba(84, 104, 46, 0.14)' : 'rgba(34, 22, 12, 0.18)';
    mCtx.fillRect(x, y, 3, 3);
  }
  const mudFloorMap = new THREE.CanvasTexture(mudCanvas);
  mudFloorMap.colorSpace = THREE.SRGBColorSpace;
  mudFloorMap.anisotropy = maxAnisotropy;

  // 12. Javanese Traditional Kain Jarik Batik/Lurik Pattern
  const jarikCanvas = document.createElement('canvas');
  jarikCanvas.width = 256;
  jarikCanvas.height = 256;
  const jCtx = jarikCanvas.getContext('2d')!;
  jCtx.fillStyle = '#c8aa82';
  jCtx.fillRect(0, 0, 256, 256);
  jCtx.strokeStyle = 'rgba(48, 28, 16, 0.55)';
  jCtx.lineWidth = 4;
  for (let i = -256; i < 512; i += 24) {
    jCtx.beginPath();
    jCtx.moveTo(i, 0);
    jCtx.lineTo(i + 256, 256);
    jCtx.stroke();
  }
  jCtx.fillStyle = 'rgba(66, 38, 20, 0.45)';
  for (let y = 12; y < 256; y += 32) {
    for (let x = 12; x < 256; x += 32) {
      jCtx.beginPath();
      jCtx.arc(x, y, 4, 0, Math.PI * 2);
      jCtx.fill();
    }
  }
  const jarikMap = new THREE.CanvasTexture(jarikCanvas);
  jarikMap.colorSpace = THREE.SRGBColorSpace;
  jarikMap.wrapS = THREE.RepeatWrapping;
  jarikMap.wrapT = THREE.RepeatWrapping;
  jarikMap.repeat.set(2, 1);
  jarikMap.anisotropy = maxAnisotropy;

  // 13. Traditional Woven Rattan & Hardwood Javanese Tameng Shield
  const tamengCanvas = document.createElement('canvas');
  tamengCanvas.width = 256;
  tamengCanvas.height = 384;
  const tmCtx = tamengCanvas.getContext('2d')!;
  tmCtx.fillStyle = '#6c4727';
  tmCtx.fillRect(0, 0, 256, 384);
  for (let y = 0; y < 384; y += 14) {
    tmCtx.fillStyle = y % 28 === 0 ? 'rgba(164, 118, 66, 0.36)' : 'rgba(42, 26, 12, 0.28)';
    tmCtx.fillRect(0, y, 256, 7);
  }
  tmCtx.strokeStyle = '#382210';
  tmCtx.lineWidth = 14;
  tmCtx.strokeRect(7, 7, 242, 370);
  tmCtx.strokeStyle = '#b48a4e';
  tmCtx.lineWidth = 4;
  tmCtx.beginPath();
  tmCtx.arc(128, 192, 62, 0, Math.PI * 2);
  tmCtx.stroke();
  const tamengMap = new THREE.CanvasTexture(tamengCanvas);
  tamengMap.colorSpace = THREE.SRGBColorSpace;
  tamengMap.anisotropy = maxAnisotropy;

  // 14. Joglo & Pendopo Ijuk / Terracotta Roof Shingles Texture
  const thatchCanvas = document.createElement('canvas');
  thatchCanvas.width = 256;
  thatchCanvas.height = 256;
  const thCtx = thatchCanvas.getContext('2d')!;
  thCtx.fillStyle = '#4e3524';
  thCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    thCtx.fillStyle = y % 32 === 0 ? '#5d3e29' : '#3e291b';
    thCtx.fillRect(0, y, 256, 13);
    thCtx.fillStyle = '#291a10';
    thCtx.fillRect(0, y + 13, 256, 3);
  }
  const thatchMap = new THREE.CanvasTexture(thatchCanvas);
  thatchMap.colorSpace = THREE.SRGBColorSpace;
  thatchMap.wrapS = THREE.RepeatWrapping;
  thatchMap.wrapT = THREE.RepeatWrapping;
  thatchMap.repeat.set(3, 3);
  thatchMap.anisotropy = maxAnisotropy;

  // 15. Sengoku Post-Rain Wet Muddy Clearing Floor + Wet Fallen Leaves
  const sengokuMudCanvas = document.createElement('canvas');
  sengokuMudCanvas.width = 1024;
  sengokuMudCanvas.height = 1024;
  const smCtx = sengokuMudCanvas.getContext('2d')!;
  const smGrad = smCtx.createRadialGradient(512, 512, 40, 512, 512, 512);
  smGrad.addColorStop(0, '#4d3a29');
  smGrad.addColorStop(0.55, '#3e2f21');
  smGrad.addColorStop(0.86, '#30281c');
  smGrad.addColorStop(1, '#232418');
  smCtx.fillStyle = smGrad;
  smCtx.fillRect(0, 0, 1024, 1024);

  // Subtle wet mud ripples & soil grain
  for (let i = 0; i < 4200; i++) {
    const x = Math.abs((Math.sin(i * 31.73) * 43758.5453) % 1) * 1024;
    const y = Math.abs((Math.sin(i * 63.19) * 43758.5453) % 1) * 1024;
    smCtx.fillStyle = i % 4 === 0 ? 'rgba(66, 80, 44, 0.16)' : 'rgba(22, 16, 10, 0.22)';
    smCtx.fillRect(x, y, 3, 2);
  }
  // Scattered wet fallen bamboo leaves pressed into damp mud
  for (let i = 0; i < 950; i++) {
    const lx = Math.abs((Math.sin(i * 17.81) * 43758.5453) % 1) * 1024;
    const ly = Math.abs((Math.sin(i * 89.43) * 43758.5453) % 1) * 1024;
    const ang = (i % 12) * 0.52;
    smCtx.save();
    smCtx.translate(lx, ly);
    smCtx.rotate(ang);
    smCtx.fillStyle = i % 3 === 0 ? 'rgba(92, 74, 42, 0.45)' : 'rgba(54, 62, 34, 0.42)';
    smCtx.fillRect(-7, -1.5, 14, 3);
    smCtx.restore();
  }
  const bambooMudFloorMap = new THREE.CanvasTexture(sengokuMudCanvas);
  bambooMudFloorMap.colorSpace = THREE.SRGBColorSpace;
  bambooMudFloorMap.anisotropy = maxAnisotropy;

  // 16. Sengoku Wet Mud Bump Map (Linear space)
  const smBumpCanvas = document.createElement('canvas');
  smBumpCanvas.width = 512;
  smBumpCanvas.height = 512;
  const smbCtx = smBumpCanvas.getContext('2d')!;
  smbCtx.fillStyle = '#7e7e7e';
  smbCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3600; i++) {
    const px = Math.abs((Math.sin(i * 29.41) * 43758.5453) % 1) * 512;
    const py = Math.abs((Math.sin(i * 74.11) * 43758.5453) % 1) * 512;
    smbCtx.fillStyle = i % 2 === 0 ? '#a4a4a4' : '#585858';
    smbCtx.fillRect(px, py, 3, 2);
  }
  const bambooMudBump = new THREE.CanvasTexture(smBumpCanvas);
  bambooMudBump.colorSpace = THREE.NoColorSpace;
  bambooMudBump.wrapS = THREE.RepeatWrapping;
  bambooMudBump.wrapT = THREE.RepeatWrapping;
  bambooMudBump.repeat.set(3, 3);
  bambooMudBump.anisotropy = maxAnisotropy;

  // 17. Segmented Bamboo Culm Bark Texture (vertical fibers + node rings)
  const bambooCanvas = document.createElement('canvas');
  bambooCanvas.width = 256;
  bambooCanvas.height = 512;
  const bmCtx = bambooCanvas.getContext('2d')!;
  bmCtx.fillStyle = '#5c7538';
  bmCtx.fillRect(0, 0, 256, 512);
  for (let x = 0; x < 256; x += 4) {
    bmCtx.fillStyle = x % 8 === 0 ? 'rgba(130, 152, 74, 0.22)' : 'rgba(34, 48, 20, 0.18)';
    bmCtx.fillRect(x, 0, 2, 512);
  }
  for (let y = 48; y < 512; y += 96) {
    bmCtx.fillStyle = '#2d3b1b';
    bmCtx.fillRect(0, y - 3, 256, 6);
    bmCtx.fillStyle = '#8fa35a';
    bmCtx.fillRect(0, y + 3, 256, 4);
  }
  const bambooBarkMap = new THREE.CanvasTexture(bambooCanvas);
  bambooBarkMap.colorSpace = THREE.SRGBColorSpace;
  bambooBarkMap.wrapS = THREE.RepeatWrapping;
  bambooBarkMap.wrapT = THREE.RepeatWrapping;
  bambooBarkMap.repeat.set(1, 3);
  bambooBarkMap.anisotropy = maxAnisotropy;

  // 18. Mossy Wet Stone Footpath Texture (Tobi-ishi / Shrine Flagstones)
  const mossCanvas = document.createElement('canvas');
  mossCanvas.width = 256;
  mossCanvas.height = 256;
  const msCtx = mossCanvas.getContext('2d')!;
  msCtx.fillStyle = '#555852';
  msCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const sx = Math.abs((Math.sin(i * 15.2) * 43758.5453) % 1) * 256;
    const sy = Math.abs((Math.sin(i * 47.9) * 43758.5453) % 1) * 256;
    msCtx.fillStyle = i % 3 === 0 ? 'rgba(68, 92, 42, 0.42)' : 'rgba(42, 44, 40, 0.28)';
    msCtx.fillRect(sx, sy, 5, 4);
  }
  const mossStoneMap = new THREE.CanvasTexture(mossCanvas);
  mossStoneMap.colorSpace = THREE.SRGBColorSpace;
  mossStoneMap.anisotropy = maxAnisotropy;

  return {
    arenaFloorMap,
    arenaFloorBump,
    travertineMap,
    travertineBump,
    armorWeaveBump,
    scutumMap,
    contactShadowMap,
    castShadowOvalMap,
    archOcclShadowMap,
    redBrickMap,
    redBrickBump,
    courtyardFloorMap,
    mudFloorMap,
    jarikMap,
    tamengMap,
    thatchMap,
    bambooMudFloorMap,
    bambooMudBump,
    bambooBarkMap,
    mossStoneMap,
    setAnisotropy: (anisotropy: number) => {
      const clamped = Math.max(1, Math.min(maxAnisotropy, Math.floor(anisotropy)));
      const anisoMaps = [
        arenaFloorMap,
        arenaFloorBump,
        travertineMap,
        travertineBump,
        scutumMap,
        redBrickMap,
        redBrickBump,
        courtyardFloorMap,
        mudFloorMap,
        jarikMap,
        tamengMap,
        thatchMap,
        bambooMudFloorMap,
        bambooMudBump,
        bambooBarkMap,
        mossStoneMap,
      ];
      for (const tex of anisoMaps) {
        if (tex.anisotropy !== clamped) {
          tex.anisotropy = clamped;
          tex.needsUpdate = true;
        }
      }
    },
    dispose: () => {
      arenaFloorMap.dispose();
      arenaFloorBump.dispose();
      travertineMap.dispose();
      travertineBump.dispose();
      armorWeaveBump.dispose();
      scutumMap.dispose();
      contactShadowMap.dispose();
      castShadowOvalMap.dispose();
      archOcclShadowMap.dispose();
      redBrickMap.dispose();
      redBrickBump.dispose();
      courtyardFloorMap.dispose();
      mudFloorMap.dispose();
      jarikMap.dispose();
      tamengMap.dispose();
      thatchMap.dispose();
      bambooMudFloorMap.dispose();
      bambooMudBump.dispose();
      bambooBarkMap.dispose();
      mossStoneMap.dispose();
    },
  };
}
