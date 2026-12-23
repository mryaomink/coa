import * as THREE from 'three';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
  bumpMap?: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

export type PbrMaterialKind =
  | 'plasterWeathered'
  | 'corrugatedRoofRust'
  | 'wetAsphalt'
  | 'sidewalkTiles'
  | 'tactileYellow'
  | 'riverbankConcrete'
  | 'riverWater'
  | 'galvanizedSteel'
  | 'woodTimber'
  | 'shopInteriorGlow'
  | 'foliageBark'
  | 'foliageLeaf';

/** Deterministic PRNG (Mulberry32) so procedural textures look identical across loads. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return [canvas, ctx];
}

function toTexture(
  canvas: HTMLCanvasElement,
  options: {
    srgb?: boolean;
    repeatX?: number;
    repeatY?: number;
    anisotropy?: number;
  } = {},
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  tex.anisotropy = options.anisotropy ?? 4;
  tex.colorSpace = options.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** 1. Clean weathered tropical Barabai ruko plaster: subtle stucco grain & fine joints (no blotchy stripes). */
function buildPlasterWeathered(): PbrTextureSet | null {
  const size = 256;
  const alb = makeCanvas(size);
  const rgh = makeCanvas(size);
  const bmp = makeCanvas(size);
  if (!alb || !rgh || !bmp) return null;

  const [aCan, aCtx] = alb;
  const [rCan, rCtx] = rgh;
  const [bCan, bCtx] = bmp;
  const rand = mulberry32(101);

  aCtx.fillStyle = '#ddd7cd';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dedede';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Tropical damp rainwater streaks & weathered patina (breaks flat plastic look)
  for (let i = 0; i < 220; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 10 + rand() * 28;
    const dark = rand() > 0.42;
    aCtx.fillStyle = dark
      ? `rgba(82, 84, 74, ${0.04 + rand() * 0.055})`
      : `rgba(248, 244, 236, ${0.03 + rand() * 0.035})`;
    aCtx.beginPath();
    aCtx.arc(x, y, rad, 0, Math.PI * 2);
    aCtx.fill();

    rCtx.fillStyle = dark
      ? 'rgba(238, 238, 238, 0.09)'
      : 'rgba(182, 182, 182, 0.08)';
    rCtx.beginPath();
    rCtx.arc(x, y, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Subtle vertical rainwater drip streaks from window sills & cornices
  for (let i = 0; i < 42; i += 1) {
    const sx = rand() * size;
    const sy = rand() * size * 0.7;
    const sh = 18 + rand() * 44;
    const sw = 2 + rand() * 5;
    const sGrad = aCtx.createLinearGradient(sx, sy, sx, sy + sh);
    sGrad.addColorStop(0, 'rgba(66, 70, 58, 0.14)');
    sGrad.addColorStop(1, 'rgba(66, 70, 58, 0)');
    aCtx.fillStyle = sGrad;
    aCtx.fillRect(sx, sy, sw, sh);
  }

  // Crisp horizontal concrete panel formwork lines
  for (let row = 1; row < 4; row += 1) {
    const y = (size / 4) * row;
    aCtx.fillStyle = 'rgba(64, 66, 60, 0.22)';
    aCtx.fillRect(0, y, size, 1.8);
    bCtx.fillStyle = 'rgba(38, 38, 38, 0.45)';
    bCtx.fillRect(0, y, size, 2.2);
  }

  // Fine mineral stucco micro-grit
  for (let i = 0; i < 1200; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const shade = rand() > 0.5 ? 168 : 92;
    bCtx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.14)`;
    bCtx.fillRect(x, y, 2, 2);
  }

  return {
    map: toTexture(aCan, { srgb: true, repeatX: 1, repeatY: 1 }),
    roughnessMap: toTexture(rCan, { repeatX: 1, repeatY: 1 }),
    bumpMap: toTexture(bCan, { repeatX: 1, repeatY: 1 }),
  };
}

/** 2. Corrugated rusted zinc roof (atap seng bergelombang berkarat). */
function buildCorrugatedRoofRust(): PbrTextureSet | null {
  const size = 256;
  const alb = makeCanvas(size);
  const rgh = makeCanvas(size);
  const bmp = makeCanvas(size);
  if (!alb || !rgh || !bmp) return null;

  const [aCan, aCtx] = alb;
  const [rCan, rCtx] = rgh;
  const [bCan, bCtx] = bmp;
  const rand = mulberry32(202);

  aCtx.fillStyle = '#9aa0a6';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#8a8a8a'; // semi-metallic zinc ~0.54
  rCtx.fillRect(0, 0, size, size);

  // Corrugated vertical sinusoidal ribs
  const ribCount = 32;
  const ribW = size / ribCount;
  for (let i = 0; i < ribCount; i += 1) {
    const x = i * ribW;
    const bGrad = bCtx.createLinearGradient(x, 0, x + ribW, 0);
    bGrad.addColorStop(0, '#282828');
    bGrad.addColorStop(0.5, '#f0f0f0');
    bGrad.addColorStop(1, '#282828');
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(x, 0, ribW, size);

    const aGrad = aCtx.createLinearGradient(x, 0, x + ribW, 0);
    aGrad.addColorStop(0, 'rgba(30, 34, 40, 0.28)');
    aGrad.addColorStop(0.45, 'rgba(235, 240, 245, 0.18)');
    aGrad.addColorStop(1, 'rgba(30, 34, 40, 0.28)');
    aCtx.fillStyle = aGrad;
    aCtx.fillRect(x, 0, ribW, size);
  }

  // Horizontal overlapping sheet seams
  for (let row = 1; row < 4; row += 1) {
    const y = (size / 4) * row;
    aCtx.fillStyle = 'rgba(35, 26, 20, 0.42)';
    aCtx.fillRect(0, y, size, 4);
    bCtx.fillStyle = '#181818';
    bCtx.fillRect(0, y, size, 3);
  }

  // Rust oxidation streaks & patches (high roughness where rusted)
  for (let i = 0; i < 160; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 6 + rand() * 34;
    const h = 14 + rand() * 90;
    aCtx.fillStyle = `rgba(${115 + Math.floor(rand() * 45)}, ${54 + Math.floor(rand() * 24)}, ${30 + Math.floor(rand() * 18)}, ${0.18 + rand() * 0.34})`;
    aCtx.fillRect(x, y, w, h);

    rCtx.fillStyle = `rgba(230, 230, 230, ${0.3 + rand() * 0.45})`;
    rCtx.fillRect(x, y, w, h);
  }

  return {
    map: toTexture(aCan, { srgb: true, repeatX: 3, repeatY: 3 }),
    roughnessMap: toTexture(rCan, { repeatX: 3, repeatY: 3 }),
    bumpMap: toTexture(bCan, { repeatX: 3, repeatY: 3 }),
  };
}

/** 3. Smooth, cohesive tropical asphalt (subtle aggregate & gentle damp sheen — never noisy/harsh). */
function buildWetAsphalt(): PbrTextureSet | null {
  const size = 256;
  const alb = makeCanvas(size);
  const rgh = makeCanvas(size);
  const bmp = makeCanvas(size);
  if (!alb || !rgh || !bmp) return null;

  const [aCan, aCtx] = alb;
  const [rCan, rCtx] = rgh;
  const [bCan, bCtx] = bmp;
  const rand = mulberry32(303);

  // Clean smooth neutral charcoal asphalt base
  aCtx.fillStyle = '#3b414b';
  aCtx.fillRect(0, 0, size, size);
  // Satin-matte damp asphalt roughness (~0.68)
  rCtx.fillStyle = '#b6b6b6';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Realistic damp puddle sheen variation (low-roughness wet reflections vs matte aggregate)
  for (let i = 0; i < 32; i += 1) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rad = 20 + rand() * 48;
    const wet = rand() > 0.42;
    const grad = aCtx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    grad.addColorStop(
      0,
      wet ? 'rgba(24, 28, 36, 0.22)' : 'rgba(84, 92, 104, 0.12)',
    );
    grad.addColorStop(1, 'rgba(59, 65, 75, 0)');
    aCtx.fillStyle = grad;
    aCtx.beginPath();
    aCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    aCtx.fill();

    const rGrad = rCtx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    rGrad.addColorStop(
      0,
      wet ? 'rgba(48, 48, 48, 0.55)' : 'rgba(210, 210, 210, 0.28)',
    );
    rGrad.addColorStop(1, 'rgba(182, 182, 182, 0)');
    rCtx.fillStyle = rGrad;
    rCtx.beginPath();
    rCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Crisp realistic asphalt aggregate micro-grain
  for (let i = 0; i < 1900; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 42 + Math.floor(rand() * 38);
    aCtx.fillStyle = `rgba(${v}, ${v + 4}, ${v + 8}, 0.20)`;
    aCtx.fillRect(x, y, 2, 2);

    const bv = rand() > 0.5 ? 168 : 88;
    bCtx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.22)`;
    bCtx.fillRect(x, y, 2, 2);
  }

  return {
    map: toTexture(aCan, { srgb: true, repeatX: 6, repeatY: 6 }),
    roughnessMap: toTexture(rCan, { repeatX: 6, repeatY: 6 }),
    bumpMap: toTexture(bCan, { repeatX: 6, repeatY: 6 }),
  };
}

/** 4. Clean concrete sidewalk paving slabs (crisp joint grid, no muddy circular blotches). */
function buildSidewalkTiles(): PbrTextureSet | null {
  const size = 256;
  const alb = makeCanvas(size);
  const rgh = makeCanvas(size);
  const bmp = makeCanvas(size);
  if (!alb || !rgh || !bmp) return null;

  const [aCan, aCtx] = alb;
  const [rCan, rCtx] = rgh;
  const [bCan, bCtx] = bmp;
  const rand = mulberry32(404);

  aCtx.fillStyle = '#9ea5ac';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#929292';
  bCtx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  for (let ty = 0; ty < tiles; ty += 1) {
    for (let tx = 0; tx < tiles; tx += 1) {
      const shade = Math.floor((rand() - 0.5) * 14);
      aCtx.fillStyle = `rgb(${156 + shade}, ${160 + shade}, ${164 + shade})`;
      aCtx.fillRect(tx * step + 2, ty * step + 2, step - 4, step - 4);

      const rVal = 196 + Math.floor(rand() * 34);
      rCtx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
      rCtx.fillRect(tx * step + 2, ty * step + 2, step - 4, step - 4);
    }
  }

  // Crisp bevelled paving joints
  for (let i = 0; i <= tiles; i += 1) {
    const pos = i * step;
    aCtx.fillStyle = 'rgba(54, 60, 66, 0.45)';
    aCtx.fillRect(pos - 1, 0, 2, size);
    aCtx.fillRect(0, pos - 1, size, 2);

    bCtx.fillStyle = '#363636';
    bCtx.fillRect(pos - 1, 0, 2, size);
    bCtx.fillRect(0, pos - 1, size, 2);
  }

  // Fine stone aggregate micro-grain
  for (let i = 0; i < 700; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const v = rand() > 0.5 ? 168 : 92;
    bCtx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.16)`;
    bCtx.fillRect(x, y, 2, 2);
  }

  return {
    map: toTexture(aCan, { srgb: true, repeatX: 8, repeatY: 8 }),
    roughnessMap: toTexture(rCan, { repeatX: 8, repeatY: 8 }),
    bumpMap: toTexture(bCan, { repeatX: 8, repeatY: 8 }),
  };
}

/** 5. Indonesian yellow tactile guiding blocks (ubin pemandu kuning). */
function buildTactileYellow(): PbrTextureSet | null {
  const size = 256;
  const alb = makeCanvas(size);
  const bmp = makeCanvas(size);
  if (!alb || !bmp) return null;

  const [aCan, aCtx] = alb;
  const [bCan, bCtx] = bmp;

  aCtx.fillStyle = '#d9a426';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#555555';
  bCtx.fillRect(0, 0, size, size);

  // Raised tactile bars
  for (let i = 0; i < 6; i += 1) {
    const y = 14 + i * 42;
    aCtx.fillStyle = '#ecc048';
    aCtx.fillRect(10, y, size - 20, 18);
    aCtx.fillStyle = 'rgba(120, 82, 12, 0.35)';
    aCtx.fillRect(10, y + 18, size - 20, 4);

    bCtx.fillStyle = '#f0f0f0';
    bCtx.fillRect(10, y, size - 20, 18);
  }

  return {
    map: toTexture(aCan, { srgb: true, repeatX: 16, repeatY: 1 }),
    bumpMap: toTexture(bCan, { repeatX: 16, repeatY: 1 }),
  };
}

/** 6. Concrete riverbank retaining wall (turap sungai) with waterline moss band. */
function buildRiverbankConcrete(): PbrTextureSet | null {
  const size = 256;
  const alb = makeCanvas(size);
  const rgh = makeCanvas(size);
  const bmp = makeCanvas(size);
  if (!alb || !rgh || !bmp) return null;

  const [aCan, aCtx] = alb;
  const [rCan, rCtx] = rgh;
  const [bCan, bCtx] = bmp;
  const rand = mulberry32(606);

  aCtx.fillStyle = '#848c92';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d2d2d2';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Concrete block joints
  for (let i = 0; i < 8; i += 1) {
    const x = i * (size / 8);
    aCtx.fillStyle = 'rgba(38, 44, 46, 0.38)';
    aCtx.fillRect(x, 0, 3, size);
    bCtx.fillStyle = '#252525';
    bCtx.fillRect(x, 0, 3, size);
  }

  // Waterline green-brown algae & wet darkening on lower half
  const mossGrad = aCtx.createLinearGradient(0, size * 0.48, 0, size);
  mossGrad.addColorStop(0, 'rgba(42, 64, 44, 0)');
  mossGrad.addColorStop(0.55, 'rgba(44, 68, 42, 0.58)');
  mossGrad.addColorStop(1, 'rgba(24, 38, 28, 0.78)');
  aCtx.fillStyle = mossGrad;
  aCtx.fillRect(0, size * 0.48, size, size * 0.52);

  // Wet low-roughness waterline
  const rGrad = rCtx.createLinearGradient(0, size * 0.55, 0, size);
  rGrad.addColorStop(0, 'rgba(210, 210, 210, 0)');
  rGrad.addColorStop(1, 'rgba(45, 45, 45, 0.85)');
  rCtx.fillStyle = rGrad;
  rCtx.fillRect(0, size * 0.55, size, size * 0.45);

  for (let i = 0; i < 800; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const v = rand() > 0.5 ? 165 : 75;
    bCtx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.2)`;
    bCtx.fillRect(x, y, 3, 3);
  }

  return {
    map: toTexture(aCan, { srgb: true, repeatX: 12, repeatY: 1 }),
    roughnessMap: toTexture(rCan, { repeatX: 12, repeatY: 1 }),
    bumpMap: toTexture(bCan, { repeatX: 12, repeatY: 1 }),
  };
}

/** 7. Flowing Barabai river water ripple map. */
function buildRiverWater(): PbrTextureSet | null {
  const size = 256;
  const alb = makeCanvas(size);
  const bmp = makeCanvas(size);
  if (!alb || !bmp) return null;

  const [aCan, aCtx] = alb;
  const [bCan, bCtx] = bmp;
  const rand = mulberry32(707);

  aCtx.fillStyle = '#24464f';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 18 + rand() * 58;
    const h = 4 + rand() * 14;
    const bright = rand() > 0.5;
    aCtx.fillStyle = bright
      ? `rgba(88, 138, 148, ${0.08 + rand() * 0.1})`
      : `rgba(14, 30, 38, ${0.12 + rand() * 0.14})`;
    aCtx.beginPath();
    aCtx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    aCtx.fill();

    bCtx.fillStyle = bright
      ? `rgba(210, 210, 210, ${0.16 + rand() * 0.2})`
      : `rgba(48, 48, 48, ${0.16 + rand() * 0.2})`;
    bCtx.beginPath();
    bCtx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    bCtx.fill();
  }

  return {
    map: toTexture(aCan, { srgb: true, repeatX: 2, repeatY: 10 }),
    bumpMap: toTexture(bCan, { repeatX: 2, repeatY: 10 }),
  };
}

/** 8. Weathered galvanized steel for trusses, lamp poles & river bridge. */
function buildGalvanizedSteel(): PbrTextureSet | null {
  const size = 256;
  const alb = makeCanvas(size);
  const rgh = makeCanvas(size);
  const bmp = makeCanvas(size);
  if (!alb || !rgh || !bmp) return null;

  const [aCan, aCtx] = alb;
  const [rCan, rCtx] = rgh;
  const [bCan, bCtx] = bmp;
  const rand = mulberry32(808);

  aCtx.fillStyle = '#737f8c';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#7c7c7c';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 16 + rand() * 52;
    aCtx.fillStyle =
      rand() > 0.5 ? 'rgba(220, 232, 245, 0.08)' : 'rgba(28, 34, 42, 0.14)';
    aCtx.fillRect(x, y, w, 2);

    rCtx.fillStyle =
      rand() > 0.5 ? 'rgba(180, 180, 180, 0.2)' : 'rgba(80, 80, 80, 0.2)';
    rCtx.fillRect(x, y, w, 3);
    bCtx.fillStyle =
      rand() > 0.5 ? 'rgba(165, 165, 165, 0.15)' : 'rgba(95, 95, 95, 0.15)';
    bCtx.fillRect(x, y, w, 2);
  }

  return {
    map: toTexture(aCan, { srgb: true, repeatX: 2, repeatY: 2 }),
    roughnessMap: toTexture(rCan, { repeatX: 2, repeatY: 2 }),
    bumpMap: toTexture(bCan, { repeatX: 2, repeatY: 2 }),
  };
}

/** 9. Kalimantan Ulin / tropical wood plank texture for warung & Banjar accents. */
function buildWoodTimber(): PbrTextureSet | null {
  const size = 256;
  const alb = makeCanvas(size);
  const bmp = makeCanvas(size);
  if (!alb || !bmp) return null;

  const [aCan, aCtx] = alb;
  const [bCan, bCtx] = bmp;
  const rand = mulberry32(909);

  aCtx.fillStyle = '#7d5a3c';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const planks = 6;
  const ph = size / planks;
  for (let p = 0; p < planks; p += 1) {
    const y = p * ph;
    const delta = Math.floor((rand() - 0.5) * 26);
    aCtx.fillStyle = `rgb(${120 + delta}, ${84 + delta}, ${54 + Math.floor(delta * 0.7)})`;
    aCtx.fillRect(0, y + 1, size, ph - 2);
    aCtx.fillStyle = 'rgba(28, 18, 10, 0.55)';
    aCtx.fillRect(0, y, size, 2);
    bCtx.fillStyle = '#242424';
    bCtx.fillRect(0, y, size, 2);
  }

  for (let i = 0; i < 180; i += 1) {
    const y = rand() * size;
    aCtx.fillStyle =
      rand() > 0.5 ? 'rgba(54, 34, 18, 0.2)' : 'rgba(182, 138, 96, 0.12)';
    aCtx.fillRect(0, y, size, 1.5);
    bCtx.fillStyle =
      rand() > 0.5 ? 'rgba(60, 60, 60, 0.25)' : 'rgba(180, 180, 180, 0.2)';
    bCtx.fillRect(0, y, size, 1.5);
  }

  return {
    map: toTexture(aCan, { srgb: true, repeatX: 2, repeatY: 2 }),
    bumpMap: toTexture(bCan, { repeatX: 2, repeatY: 2 }),
  };
}

/** 10. Realistic Barabai ground-floor glass retail storefront (glTF flipY=false, 1:1 per-bay UVs). */
function buildShopInteriorGlow(): PbrTextureSet | null {
  const size = 256;
  const alb = makeCanvas(size);
  const ems = makeCanvas(size);
  if (!alb || !ems) return null;

  const [aCan, aCtx] = alb;
  const [eCan, eCtx] = ems;

  for (const ctx of [aCtx, eCtx]) {
    // Soft architectural warm shop interior depth (ceiling warm light -> cozy wooden counter)
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0.0, '#2a221d');
    grad.addColorStop(0.14, '#ffdfa3');
    grad.addColorStop(0.45, '#d99858');
    grad.addColorStop(0.75, '#6b442a');
    grad.addColorStop(1.0, '#291c15');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle interior pendant lamp pools near top
    for (const lx of [size * 0.28, size * 0.72]) {
      const pGrad = ctx.createRadialGradient(lx, size * 0.24, 2, lx, size * 0.24, size * 0.22);
      pGrad.addColorStop(0, 'rgba(255, 248, 224, 0.85)');
      pGrad.addColorStop(1, 'rgba(255, 220, 150, 0)');
      ctx.fillStyle = pGrad;
      ctx.fillRect(0, 0, size, size);
    }

    // Subtle retail counter & display shelf silhouette
    ctx.fillStyle = 'rgba(32, 22, 18, 0.58)';
    ctx.fillRect(0, size * 0.64, size, size * 0.36);
    ctx.fillStyle = 'rgba(60, 40, 28, 0.45)';
    ctx.fillRect(14, size * 0.48, size - 28, 8);

    // Diagonal glass sheen streak
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.moveTo(size * 0.12, 0);
    ctx.lineTo(size * 0.32, 0);
    ctx.lineTo(size * 0.10, size);
    ctx.lineTo(0, size);
    ctx.closePath();
    ctx.fill();

    // Clean thin dark aluminum storefront frame & single center glass mullion + transom
    ctx.fillStyle = '#1f2733';
    ctx.fillRect(0, 0, size, 12);
    ctx.fillRect(0, size - 14, size, 14);
    ctx.fillRect(0, 0, 8, size);
    ctx.fillRect(size - 8, 0, 8, size);
    ctx.fillRect(size / 2 - 3, 0, 6, size);
    ctx.fillRect(0, size * 0.22, size, 4);
  }

  const mapTex = toTexture(aCan, { srgb: true, repeatX: 1, repeatY: 1 });
  const emsTex = toTexture(eCan, { srgb: true, repeatX: 1, repeatY: 1 });
  mapTex.flipY = false;
  emsTex.flipY = false;

  return {
    map: mapTex,
    emissiveMap: emsTex,
  };
}

/** 11. Tropical tree bark grooves. */
function buildFoliageBark(): PbrTextureSet | null {
  const size = 256;
  const alb = makeCanvas(size);
  const bmp = makeCanvas(size);
  if (!alb || !bmp) return null;

  const [aCan, aCtx] = alb;
  const [bCan, bCtx] = bmp;
  const rand = mulberry32(1101);

  aCtx.fillStyle = '#625142';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i += 1) {
    const x = rand() * size;
    const w = 2 + rand() * 7;
    aCtx.fillStyle =
      rand() > 0.5 ? 'rgba(38, 28, 20, 0.35)' : 'rgba(130, 114, 94, 0.2)';
    aCtx.fillRect(x, 0, w, size);
    bCtx.fillStyle =
      rand() > 0.5 ? 'rgba(35, 35, 35, 0.45)' : 'rgba(195, 195, 195, 0.3)';
    bCtx.fillRect(x, 0, w, size);
  }

  return {
    map: toTexture(aCan, { srgb: true, repeatX: 2, repeatY: 3 }),
    bumpMap: toTexture(bCan, { repeatX: 2, repeatY: 3 }),
  };
}

/** 12. Layered tropical Ketapang/Palm leaf mottling for organic canopy shading. */
function buildFoliageLeaf(): PbrTextureSet | null {
  const size = 256;
  const alb = makeCanvas(size);
  const bmp = makeCanvas(size);
  if (!alb || !bmp) return null;

  const [aCan, aCtx] = alb;
  const [bCan, bCtx] = bmp;
  const rand = mulberry32(1202);

  aCtx.fillStyle = '#477344';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 6 + rand() * 16;
    const ry = 3 + rand() * 8;
    const rot = rand() * Math.PI;
    const light = rand() > 0.45;
    aCtx.save();
    aCtx.translate(x, y);
    aCtx.rotate(rot);
    aCtx.fillStyle = light
      ? `rgba(116, 168, 92, ${0.22 + rand() * 0.25})`
      : `rgba(26, 56, 30, ${0.24 + rand() * 0.28})`;
    aCtx.beginPath();
    aCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    aCtx.fill();
    aCtx.restore();

    bCtx.save();
    bCtx.translate(x, y);
    bCtx.rotate(rot);
    bCtx.fillStyle = light ? 'rgba(205, 205, 205, 0.35)' : 'rgba(50, 50, 50, 0.35)';
    bCtx.beginPath();
    bCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    bCtx.fill();
    bCtx.restore();
  }

  return {
    map: toTexture(aCan, { srgb: true, repeatX: 3, repeatY: 3 }),
    bumpMap: toTexture(bCan, { repeatX: 3, repeatY: 3 }),
  };
}

const BUILDERS: Record<PbrMaterialKind, () => PbrTextureSet | null> = {
  plasterWeathered: buildPlasterWeathered,
  corrugatedRoofRust: buildCorrugatedRoofRust,
  wetAsphalt: buildWetAsphalt,
  sidewalkTiles: buildSidewalkTiles,
  tactileYellow: buildTactileYellow,
  riverbankConcrete: buildRiverbankConcrete,
  riverWater: buildRiverWater,
  galvanizedSteel: buildGalvanizedSteel,
  woodTimber: buildWoodTimber,
  shopInteriorGlow: buildShopInteriorGlow,
  foliageBark: buildFoliageBark,
  foliageLeaf: buildFoliageLeaf,
};

const CACHE = new Map<PbrMaterialKind, PbrTextureSet>();

/**
 * Returns a cached procedural PBR texture set for the given surface kind.
 * Safe in headless/Node test environments (returns null when document is absent).
 */
export function getPbrTextureSet(kind: PbrMaterialKind): PbrTextureSet | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const existing = CACHE.get(kind);
  if (existing) {
    return existing;
  }
  const built = BUILDERS[kind]();
  if (built) {
    CACHE.set(kind, built);
  }
  return built;
}

export function disposeAllPbrTextures(): void {
  for (const set of CACHE.values()) {
    set.map.dispose();
    set.roughnessMap?.dispose();
    set.bumpMap?.dispose();
    set.emissiveMap?.dispose();
  }
  CACHE.clear();
}
