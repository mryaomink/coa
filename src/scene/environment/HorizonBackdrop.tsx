import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useAppStore } from '../../stores/useAppStore';
import { useCameraStore } from '../../stores/useCameraStore';
import { mergeGeometriesWithMatrices } from '../loaders/glbMerge';
import { RiverBridgeGlbAsset, SafeGlbMount } from '../loaders/HybridAssetModels';
import { getPbrTextureSet } from '../visual/pbrTextureFactory';
import { LIGHTING_PRESETS, WORLD_UNITS } from '../visual/visualTokens';
import {
  WATER_FRAGMENT_SHADER,
  WATER_PALETTES,
  WATER_VERTEX_SHADER,
} from './riverWaterShaders';

const SKYLINE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKYLINE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uTopColor;
  uniform vec3 uFogColor;
  uniform float uLitStrength;
  uniform float uFogNear;
  uniform float uFogFar;
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  float hash11(float p) {
    return fract(sin(p * 127.1) * 43758.5453);
  }

  void main() {
    vec3 col = mix(uBaseColor, uTopColor, smoothstep(0.02, 0.95, vUv.y));
    float isSide = step(abs(vWorldNormal.y), 0.5);
    float bandId = floor(vUv.y * 16.0);
    float bandUv = fract(vUv.y * 16.0);
    float softBand = smoothstep(0.28, 0.44, bandUv) * smoothstep(0.76, 0.58, bandUv);
    float cols = 7.0;
    float colF = fract(vUv.x * cols);
    float colGap = smoothstep(0.16, 0.3, colF) * smoothstep(0.86, 0.7, colF);
    float colId = floor(vUv.x * cols);
    float rnd = hash11(bandId * 1.3 + colId * 1.7 + 3.1);
    float lit = step(0.58, rnd) * softBand * colGap * isSide * smoothstep(0.06, 0.22, vUv.y) * smoothstep(0.975, 0.88, vUv.y);
    vec3 warmTint = vec3(1.0, 0.8, 0.5);
    vec3 coolTint = vec3(0.5, 0.86, 1.0);
    vec3 winCol = mix(warmTint, coolTint, step(0.8, rnd));
    col += winCol * lit * uLitStrength * 0.62;

    float colF2 = fract(vUv.x * 5.0);
    float arnd = hash11(floor(vUv.x * 5.0) * 2.3 + floor(bandId * 0.08) + 1.7);
    float accent = step(0.7, arnd) * smoothstep(0.455, 0.5, abs(colF2 - 0.5)) * isSide * smoothstep(0.08, 0.26, vUv.y) * smoothstep(0.985, 0.9, vUv.y);
    vec3 neon = mix(vec3(1.0, 0.32, 0.7), vec3(0.3, 0.9, 1.0), step(0.84, arnd));
    col += neon * accent * uLitStrength * 0.46;

    col += winCol * isSide * smoothstep(0.972, 0.998, vUv.y) * uLitStrength * 0.14;

    float baseFade = smoothstep(0.0, 0.22, vUv.y);
    col = mix(uFogColor, col, 0.28 + 0.72 * baseFade);
    float dist = distance(cameraPosition, vWorldPos);
    float fogF = smoothstep(uFogNear, uFogFar, dist);
    col = mix(col, uFogColor, fogF * 0.78);
    gl_FragColor = vec4(pow(col, vec3(0.4545)), 1.0);
  }
`;

const ACCENTS = ['#f9a8d4', '#7dd3fc', '#38bdf8', '#c4b5fd', '#fde68a'] as const;

// [x, z, w, h, d, accentIndex] — focal cluster center-right of frame, flanking clusters left/right
const SKYLINE_TOWERS: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
  // Focal downtown cluster (screen x ~0.54-0.72)
  [-46, -144, 6.2, 38, 5.6, 1],
  [-39, -138, 5.6, 48, 5.0, 0],
  [-32, -146, 5.2, 58, 4.8, 2],
  [-26, -140, 6.4, 44, 5.4, 3],
  [-20, -148, 5.4, 66, 5.0, 2],
  [-14, -140, 6.0, 52, 5.2, 1],
  [-8, -146, 5.0, 60, 4.6, 3],
  [-2, -138, 5.6, 42, 5.0, 4],
  [4, -144, 5.2, 50, 4.8, 2],
  // Left-center district cluster (screen x ~0.28-0.5)
  [-166, -140, 5.2, 28, 4.8, 4],
  [-154, -136, 4.8, 20, 4.4, 1],
  [-142, -142, 5.4, 32, 4.8, 2],
  [-128, -138, 4.8, 22, 4.4, 0],
  [-116, -144, 5.0, 34, 4.6, 3],
  [-104, -138, 4.8, 24, 4.4, 1],
  [-92, -142, 5.0, 30, 4.6, 2],
  [-80, -136, 4.6, 18, 4.2, 4],
  // Far-left skyline cluster (screen x ~0.09-0.22)
  [-246, -142, 5.4, 26, 4.8, 1],
  [-232, -138, 5.0, 32, 4.6, 2],
  [-218, -146, 5.4, 40, 4.8, 0],
  [-204, -140, 5.0, 28, 4.6, 3],
  [-190, -144, 5.2, 34, 4.8, 2],
  [-176, -138, 4.8, 24, 4.4, 4],
  // Right district cluster (screen x ~0.78-0.93)
  [23, -140, 5.2, 26, 4.8, 1],
  [31, -144, 5.4, 38, 4.8, 2],
  [39, -138, 5.0, 30, 4.6, 0],
  [47, -142, 5.0, 24, 4.4, 3],
  [55, -138, 4.6, 32, 4.2, 1],
];

// Midground commercial blocks behind the hero intersection [x, z, w, h, d]
const MIDRISE_BLOCKS: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [-18, -70, 6, 12, 5],
  [26, -72, 7, 14, 6],
  [-92, -78, 7, 16, 7],
  [-118, -96, 8, 20, 7],
  [-140, -112, 7, 22, 7],
  [46, -86, 8, 17, 7],
  [68, -104, 7, 20, 7],
  [88, -68, 7, 14, 6],
  [-66, -108, 7, 15, 7],
  [-176, -112, 8, 18, 7],
  [-58, -104, 7, 16, 6],
  [16, -104, 7, 17, 6],
  [-8, -86, 6, 17, 6],
  [38, -112, 7, 18, 6],
  [-104, -116, 7, 17, 6],
  [-198, -104, 8, 16, 7],
];

const TELECOM_MASTS: ReadonlyArray<readonly [number, number, number, number]> = [
  [-95, -56, 54, 4.4],
  [31, -64, 50, 3.8],
];

const SEARCHLIGHTS: ReadonlyArray<{
  x: number;
  z: number;
  rotZ: number;
  radius: number;
  color: string;
}> = [
  { x: -44, z: -136, rotZ: -0.16, radius: 1.5, color: '#a5d8ff' },
  { x: -24, z: -138, rotZ: 0.13, radius: 1.8, color: '#d8c7ff' },
  { x: -2, z: -136, rotZ: -0.08, radius: 1.4, color: '#ffc7e4' },
];

const WINDOW_COLORS = ['#ffd27a', '#ffbb5c', '#fff1c9', '#8fdcff', '#ff9d6b', '#ffb347'] as const;
const SIGN_COLORS = ['#22d3ee', '#f472b6', '#fbbf24', '#a3e635', '#fb7185', '#60a5fa'] as const;
const WALL_TINTS = ['#ffffff', '#eef2f6', '#f6efe6', '#e4eaf1', '#f3f1ee'] as const;
const ROOF_TINTS = ['#ffffff', '#e8d4c8', '#cbd3da', '#d6c2b6', '#e6cdbd', '#b9b6b4', '#c9a79a'] as const;

const RIVER_CENTER_X = -38.35;
const RIVER_HALF_WIDTH = 8.0;
const CURVED_RIVER_START_Z = -47.5;
const CURVED_RIVER_LENGTH = 86.0;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Horizontal centre of the river: straight canal south, gentle east bend north. */
function riverCenterX(z: number): number {
  if (z >= CURVED_RIVER_START_Z) return RIVER_CENTER_X;
  const t = clamp01((CURVED_RIVER_START_Z - z) / CURVED_RIVER_LENGTH);
  return RIVER_CENTER_X + Math.pow(Math.max(0, (t - 0.05) / 0.95), 1.7) * 7.5;
}

/** Half-width of the river channel: straight 16m canal widening gently north. */
function riverHalfWidth(z: number): number {
  if (z >= CURVED_RIVER_START_Z) return RIVER_HALF_WIDTH;
  const t = clamp01((CURVED_RIVER_START_Z - z) / CURVED_RIVER_LENGTH);
  return RIVER_HALF_WIDTH + smoothstep01(0.12, 0.36, t) * 3.5;
}

function riverHoleHalf(z: number): number {
  return riverHalfWidth(z) - 1.1;
}

function isInRiverCorridor(x: number, z: number): boolean {
  if (z > 52 || z < -136) return false;
  const cx = riverCenterX(z);
  return Math.abs(x - cx) < riverHalfWidth(z) + 3.2;
}

interface House {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  ry: number;
  rh: number;
}

interface QuadSpec {
  hx: number;
  hz: number;
  ry: number;
  face: 'south' | 'east';
  lx: number;
  ly: number;
  lz: number;
  off: number;
  lw: number;
  lh: number;
  color: string;
}

interface SprawlTree {
  x: number;
  z: number;
  s: number;
}

export function HorizonBackdrop() {
  const environmentPreset = useAppStore((s) => s.environmentPreset);
  const grayboxMode = useAppStore((s) => s.grayboxMode);
  const livingAmbience = useAppStore((s) => s.livingAmbience);
  const useGlb = useAppStore((s) => s.assetSourceMode === 'glb');

  const isClay = grayboxMode === 'clay';
  const isDark = environmentPreset !== 'day';

  const bgWallTex = useMemo(() => getPbrTextureSet('plasterWeathered'), []);
  const bgRoofTex = useMemo(() => getPbrTextureSet('corrugatedRoofRust'), []);
  const bgBarkTex = useMemo(() => getPbrTextureSet('foliageBark'), []);
  const bgLeafTex = useMemo(() => getPbrTextureSet('foliageLeaf'), []);

  const towerRef = useRef<THREE.InstancedMesh>(null);
  const crownRef = useRef<THREE.InstancedMesh>(null);
  const bgHouseWallRef = useRef<THREE.InstancedMesh>(null);
  const bgHouseRoofRef = useRef<THREE.InstancedMesh>(null);
  const bgWindowRef = useRef<THREE.InstancedMesh>(null);
  const bgSignRef = useRef<THREE.InstancedMesh>(null);
  const jungleTrunkRef = useRef<THREE.InstancedMesh>(null);
  const jungleLeafRef = useRef<THREE.InstancedMesh>(null);

  const bgData = useMemo(() => {
    const houses: House[] = [];
    const windows: QuadSpec[] = [];
    const signs: QuadSpec[] = [];
    const reserved: Array<[number, number, number]> = [
      ...SKYLINE_TOWERS.map((t) => [t[0], t[1], 112] as [number, number, number]),
      ...MIDRISE_BLOCKS.map((b) => [b[0], b[1], 112] as [number, number, number]),
      ...TELECOM_MASTS.map((m) => [m[0], m[1], 120] as [number, number, number]),
      [-11.8, -29.2, 95],
      [-11.8, -40.2, 95],
      [12.0, -24.4, 95],
      [12.0, -36.0, 95],
      [-22.5, -49.0, 95],
      [24.6, -11.8, 95],
      [-48.2, -14.2, 74],
      [-47.4, 14.8, 74],
      [-58.5, -10.8, 74],
      [-59.0, 11.2, 74],
      [-48.0, -32.0, 74],
      [-49.0, 38.0, 74],
      [18, -26, 92],
    ];

    const zones: ReadonlyArray<{
      minX: number;
      maxX: number;
      minZ: number;
      maxZ: number;
      stepX: number;
      stepZ: number;
      density: number;
    }> = [
      { minX: -125, maxX: -56, minZ: -60, maxZ: -10, stepX: 7.8, stepZ: 7.4, density: 0.78 },
      { minX: -125, maxX: -55, minZ: 8, maxZ: 46, stepX: 7.8, stepZ: 7.4, density: 0.72 },
      { minX: -23, maxX: 24, minZ: -102, maxZ: -54, stepX: 7.3, stepZ: 7.0, density: 0.82 },
      { minX: 26, maxX: 66, minZ: -102, maxZ: -26, stepX: 7.6, stepZ: 7.4, density: 0.76 },
      { minX: 26, maxX: 86, minZ: 24, maxZ: 46, stepX: 8.0, stepZ: 7.8, density: 0.62 },
      { minX: -190, maxX: -54, minZ: -116, maxZ: -62, stepX: 8.0, stepZ: 7.6, density: 0.78 },
      { minX: -300, maxX: -190, minZ: -120, maxZ: -60, stepX: 9.0, stepZ: 8.4, density: 0.55 },
      { minX: 66, maxX: 112, minZ: -116, maxZ: -48, stepX: 8.8, stepZ: 8.4, density: 0.58 },
      { minX: -304, maxX: 112, minZ: -146, maxZ: -110, stepX: 8.2, stepZ: 7.2, density: 0.82 },
      { minX: -304, maxX: -110, minZ: -184, maxZ: -146, stepX: 9.6, stepZ: 8.6, density: 0.5 },
    ];

    const rand = mulberry32(20261224);

    const addQuads = (
      list: QuadSpec[],
      x: number,
      z: number,
      ry: number,
      w: number,
      d: number,
      h: number,
      sign = false,
      shopfront = false,
    ) => {
      const count = shopfront ? 1 : sign ? (h > 5.0 ? 2 : 1) : 3 + Math.floor(rand() * 3);
      for (let i = 0; i < count; i += 1) {
        const face: 'south' | 'east' = sign || shopfront
          ? (rand() < 0.68 ? 'south' : 'east')
          : (i === 0 ? 'south' : rand() < 0.62 ? 'south' : 'east');
        const lw = shopfront
          ? Math.min(w - 1.2, 2.8 + rand() * 2.2)
          : sign
            ? 2.2 + rand() * 3.2
            : 1.0 + rand() * 0.9;
        const lh = shopfront ? 0.42 + rand() * 0.26 : sign ? 0.58 + rand() * 0.52 : 0.62 + rand() * 0.45;
        const ly = shopfront
          ? 0.95 + rand() * 0.7
          : sign
            ? Math.min(h - 0.5, h * 0.62 + rand() * 1.1)
            : h * 0.26 + rand() * h * 0.52;
        const palette = sign ? SIGN_COLORS : shopfront ? [WINDOW_COLORS[0], WINDOW_COLORS[2], WINDOW_COLORS[4], SIGN_COLORS[2]] : WINDOW_COLORS;
        const color = palette[Math.floor(rand() * palette.length)];
        if (face === 'south') {
          const span = Math.max(0.5, w - (sign || shopfront ? lw : 1.4));
          list.push({
            hx: x, hz: z, ry, face,
            lx: (rand() - 0.5) * span,
            ly,
            lz: 0,
            off: d / 2 + 0.05,
            lw, lh, color,
          });
        } else {
          const span = Math.max(0.5, d - (sign || shopfront ? lw : 1.4));
          list.push({
            hx: x, hz: z, ry, face,
            lx: 0,
            ly,
            lz: (rand() - 0.5) * span,
            off: w / 2 + 0.05,
            lw, lh, color,
          });
        }
      }
    };

    for (const zone of zones) {
      const cols = Math.max(1, Math.floor((zone.maxX - zone.minX) / zone.stepX));
      const rows = Math.max(1, Math.floor((zone.maxZ - zone.minZ) / zone.stepZ));
      for (let gx = 0; gx < cols; gx += 1) {
        for (let gz = 0; gz < rows; gz += 1) {
          const x = zone.minX + (gx + 0.5) * zone.stepX + (rand() - 0.5) * 1.6;
          const z = zone.minZ + (gz + 0.5) * zone.stepZ + (rand() - 0.5) * 1.6;
          const keep = rand();
          const w = 5.6 + rand() * 3.2;
          const d = 4.8 + rand() * 1.9;
          const h = 3.7 + rand() * 4.9;
          const ry = (rand() - 0.5) * 0.24;
          const rh = rand() < 0.62 ? 0.1 + rand() * 0.14 : 0.42 + rand() * 0.5;
          const withSign = rand() < 0.74;
          const withShop = rand() < 0.68;
          const withBillboard = rand() < 0.16;
          if (keep > zone.density) continue;
          if (isInRiverCorridor(x, z)) continue;
          if (Math.abs(x) < 7.6 && z > -52 && z < -8) continue;
          let tooClose = false;
          for (let i = 0; i < reserved.length; i += 1) {
            const r = reserved[i];
            const dx = x - r[0];
            const dz = z - r[1];
            if (dx * dx + dz * dz < r[2]) {
              tooClose = true;
              break;
            }
          }
          if (tooClose) continue;
          houses.push({ x, z, w, h, d, ry, rh });
          addQuads(windows, x, z, ry, w, d, h);
          if (withShop) addQuads(windows, x, z, ry, w, d, h, false, true);
          if (withSign && h > 3.6) addQuads(signs, x, z, ry, w, d, h, true);
          if (withBillboard && h > 4.2) {
            const face: 'south' | 'east' = rand() < 0.7 ? 'south' : 'east';
            const bw = 3.2 + rand() * 2.4;
            const bh = 1.0 + rand() * 0.9;
            const pal = [SIGN_COLORS[0], SIGN_COLORS[1], SIGN_COLORS[2], SIGN_COLORS[5]];
            const color = pal[Math.floor(rand() * pal.length)];
            if (face === 'south') {
              signs.push({ hx: x, hz: z, ry, face, lx: (rand() - 0.5) * 1.2, ly: h + 0.4 + bh * 0.5, lz: 0, off: d / 2 - 0.55, lw: bw, lh: bh, color });
            } else {
              signs.push({ hx: x, hz: z, ry, face, lx: 0, ly: h + 0.4 + bh * 0.5, lz: (rand() - 0.5) * 1.2, off: w / 2 - 0.55, lw: bw, lh: bh, color });
            }
          }
        }
      }
    }

    // Tropical canopy strips along riverbanks & outer village edges
    const treeCandidates: SprawlTree[] = [
      { x: riverCenterX(-52) - riverHalfWidth(-52) - 4.4, z: -52, s: 2.0 },
      { x: riverCenterX(-66) - riverHalfWidth(-66) - 5.0, z: -66, s: 2.2 },
      { x: riverCenterX(-82) - riverHalfWidth(-82) - 4.6, z: -82, s: 2.1 },
      { x: riverCenterX(-100) - riverHalfWidth(-100) - 4.4, z: -100, s: 2.0 },
      { x: riverCenterX(-118) - riverHalfWidth(-118) - 4.0, z: -118, s: 1.9 },
      { x: riverCenterX(-74) + riverHalfWidth(-74) + 4.6, z: -78, s: 1.8 },
      { x: riverCenterX(-96) + riverHalfWidth(-96) + 4.8, z: -96, s: 1.9 },
      { x: -54.5, z: -24, s: 2.0 },
      { x: -56, z: 24, s: 2.1 },
      { x: -60, z: 40, s: 1.9 },
      { x: -62, z: -44, s: 1.8 },
      { x: -78, z: -50, s: 2.1 },
      { x: -96, z: -62, s: 2.0 },
      { x: -124, z: -56, s: 2.1 },
      { x: -150, z: -72, s: 2.2 },
      { x: -102, z: -114, s: 2.0 },
      { x: -172, z: -122, s: 2.2 },
      { x: -224, z: -128, s: 2.1 },
      { x: -268, z: -100, s: 2.0 },
      { x: 72, z: -42, s: 1.9 },
      { x: 92, z: -72, s: 2.0 },
      { x: 56, z: -114, s: 2.0 },
      { x: 86, z: -120, s: 1.9 },
      { x: -140, z: -30, s: 2.1 },
      { x: -156, z: -16, s: 2.0 },
      { x: 104, z: -26, s: 1.9 },
      { x: -114, z: 28, s: 2.0 },
      { x: -106, z: -30, s: 1.9 },
      { x: 58, z: 34, s: 1.9 },
    ];
    const trees = treeCandidates.filter((t) => {
      if (isInRiverCorridor(t.x, t.z)) return false;
      for (let i = 0; i < reserved.length; i += 1) {
        const r = reserved[i];
        const dx = t.x - r[0];
        const dz = t.z - r[1];
        if (dx * dx + dz * dz < r[2] * 0.72) return false;
      }
      for (let i = 0; i < houses.length; i += 1) {
        const h = houses[i];
        if (
          Math.abs(t.x - h.x) < h.w * 0.55 + 2.9 * t.s &&
          Math.abs(t.z - h.z) < h.d * 0.55 + 2.9 * t.s
        ) {
          return false;
        }
      }
      return true;
    });

    return { houses, windows, signs, trees };
  }, []);

  const curvedRiverGeo = useMemo(() => {
    const segs = 32;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= segs; i += 1) {
      const t = i / segs;
      const z = CURVED_RIVER_START_Z - t * CURVED_RIVER_LENGTH;
      const cx = riverCenterX(z);
      const hw = riverHalfWidth(z);
      positions.push(cx - hw, WORLD_UNITS.waterSurfaceY + 0.01, z);
      positions.push(cx + hw, WORLD_UNITS.waterSurfaceY + 0.01, z);
      uvs.push(0, t);
      uvs.push(1, t);
      if (i < segs) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }, []);

  const curvedBankGeo = useMemo(() => {
    const segs = 32;
    const positions: number[] = [];
    const indices: number[] = [];
    for (const side of [-1, 1] as const) {
      const base = positions.length / 3;
      for (let i = 0; i <= segs; i += 1) {
        const t = i / segs;
        const z = CURVED_RIVER_START_Z - t * CURVED_RIVER_LENGTH;
        const cx = riverCenterX(z);
        positions.push(cx + side * (riverHoleHalf(z) + 0.02), 0.0, z);
        positions.push(cx + side * (riverHalfWidth(z) + 0.12), -2.1, z);
        if (i < segs) {
          const a = base + i * 2;
          indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }, []);

  const groundGeo = useMemo(() => {
    const shape = new THREE.Shape();
    const yOfZ = (z: number) => -z;
    shape.moveTo(-320, yOfZ(110));
    shape.lineTo(150, yOfZ(110));
    shape.lineTo(150, yOfZ(-196));
    shape.lineTo(-320, yOfZ(-196));
    shape.closePath();

    const hole = new THREE.Path();
    const segs = 32;
    hole.moveTo(-31.45, yOfZ(48));
    hole.lineTo(-31.45, yOfZ(CURVED_RIVER_START_Z));
    for (let i = 1; i <= segs; i += 1) {
      const t = i / segs;
      const z = CURVED_RIVER_START_Z - t * CURVED_RIVER_LENGTH;
      hole.lineTo(riverCenterX(z) + riverHoleHalf(z), yOfZ(z));
    }
    for (let i = segs; i >= 0; i -= 1) {
      const t = i / segs;
      const z = CURVED_RIVER_START_Z - t * CURVED_RIVER_LENGTH;
      hole.lineTo(riverCenterX(z) - riverHoleHalf(z), yOfZ(z));
    }
    hole.lineTo(-45.25, yOfZ(CURVED_RIVER_START_Z));
    hole.lineTo(-45.25, yOfZ(48));
    hole.closePath();
    shape.holes.push(hole);
    return new THREE.ShapeGeometry(shape, 12);
  }, []);

  const waterMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uDeepColor: { value: new THREE.Color(WATER_PALETTES.day.deep) },
          uShallowColor: { value: new THREE.Color(WATER_PALETTES.day.shallow) },
          uSkyTint: { value: new THREE.Color(WATER_PALETTES.day.sky) },
          uFoamColor: { value: new THREE.Color(WATER_PALETTES.day.foam) },
          uGlowStrength: { value: WATER_PALETTES.day.glow },
        },
        vertexShader: WATER_VERTEX_SHADER,
        fragmentShader: WATER_FRAGMENT_SHADER,
        side: THREE.DoubleSide,
      }),
    [],
  );

  const skylineMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uBaseColor: { value: new THREE.Color('#2a4566') },
          uTopColor: { value: new THREE.Color('#4d6f94') },
          uFogColor: { value: new THREE.Color(LIGHTING_PRESETS.dusk.fog) },
          uLitStrength: { value: 1.0 },
          uFogNear: { value: LIGHTING_PRESETS.dusk.fogNear },
          uFogFar: { value: LIGHTING_PRESETS.dusk.fogFar },
        },
        vertexShader: SKYLINE_VERTEX_SHADER,
        fragmentShader: SKYLINE_FRAGMENT_SHADER,
      }),
    [],
  );

  useEffect(() => {
    const p = WATER_PALETTES[environmentPreset];
    const lighting = LIGHTING_PRESETS[environmentPreset];
    waterMat.uniforms.uDeepColor.value.set(isClay ? '#6f7982' : p.deep);
    waterMat.uniforms.uShallowColor.value.set(isClay ? '#8f969e' : p.shallow);
    waterMat.uniforms.uSkyTint.value.set(isClay ? '#aeb6be' : p.sky);
    waterMat.uniforms.uFoamColor.value.set(isClay ? '#bfc6ce' : p.foam);
    waterMat.uniforms.uGlowStrength.value = isClay ? 0 : p.glow;

    skylineMat.uniforms.uFogColor.value.set(lighting.fog);
    skylineMat.uniforms.uFogNear.value = lighting.fogNear;
    skylineMat.uniforms.uFogFar.value = lighting.fogFar;
    if (isClay) {
      skylineMat.uniforms.uBaseColor.value.set('#969ea6');
      skylineMat.uniforms.uTopColor.value.set('#b7bcc2');
      skylineMat.uniforms.uLitStrength.value = 0.0;
    } else if (environmentPreset === 'day') {
      skylineMat.uniforms.uBaseColor.value.set('#7b93aa');
      skylineMat.uniforms.uTopColor.value.set('#9ab4c9');
      skylineMat.uniforms.uLitStrength.value = 0.0;
    } else if (environmentPreset === 'dusk') {
      skylineMat.uniforms.uBaseColor.value.set('#24486a');
      skylineMat.uniforms.uTopColor.value.set('#3c6285');
      skylineMat.uniforms.uLitStrength.value = 1.0;
    } else {
      skylineMat.uniforms.uBaseColor.value.set('#12243b');
      skylineMat.uniforms.uTopColor.value.set('#274764');
      skylineMat.uniforms.uLitStrength.value = 1.25;
    }
  }, [environmentPreset, isClay, skylineMat, waterMat]);

  useEffect(
    () => () => {
      curvedRiverGeo.dispose();
      curvedBankGeo.dispose();
      groundGeo.dispose();
      waterMat.dispose();
      skylineMat.dispose();
    },
    [curvedRiverGeo, curvedBankGeo, groundGeo, skylineMat, waterMat],
  );

  useFrame((_, delta) => {
    if (!livingAmbience || isClay) return;
    waterMat.uniforms.uTime.value += Math.min(delta, 0.05);
  });

  // Midground commercial blocks: merged bodies + crowns + neon strips + lit windows
  const midriseGeos = useMemo(() => {
    const bodies: Array<{ geometry: THREE.BufferGeometry; matrix: THREE.Matrix4 }> = [];
    const crowns: typeof bodies = [];
    const cyan: typeof bodies = [];
    const magenta: typeof bodies = [];
    const amber: typeof bodies = [];
    const warm: typeof bodies = [];
    const cool: typeof bodies = [];
    const box = (w: number, h: number, d: number, x: number, y: number, z: number) => ({
      geometry: new THREE.BoxGeometry(w, h, d),
      matrix: new THREE.Matrix4().makeTranslation(x, y, z),
    });
    const plane = (w: number, h: number, x: number, y: number, z: number, ry = 0) => {
      const m = new THREE.Matrix4().makeRotationY(ry);
      m.setPosition(x, y, z);
      return { geometry: new THREE.PlaneGeometry(w, h), matrix: m };
    };

    MIDRISE_BLOCKS.forEach((b, idx) => {
      const [x, z, w, h, d] = b;
      bodies.push(box(w, h, d, x, h / 2, z));
      bodies.push(box(w + 1.0, 2.6, d + 1.0, x, 1.3, z));
      crowns.push(box(w * 0.62, 1.0, d * 0.62, x, h + 0.5, z));
      bodies.push(box(0.16, 2.8, 0.16, x + w * 0.18, h + 1.8, z - d * 0.15));

      const panels = [cyan, magenta, amber];
      const neonA = idx % 3;
      const neonB = (idx + 1) % 3;
      const vh = h * 0.3;
      const vy = h * 0.58;
      panels[neonA].push(plane(0.86, vh, x - w * 0.26, vy, z + d / 2 + 0.05));
      panels[neonA].push(plane(0.86, vh * 0.82, x + w / 2 + 0.05, vy, z - d * 0.16, Math.PI / 2));
      panels[neonB].push(plane(w * 0.4, 0.58, x + w * 0.16, h * 0.84, z + d / 2 + 0.05));
      panels[neonB].push(plane(d * 0.4, 0.5, x + w / 2 + 0.05, h * 0.36, z + d * 0.16, Math.PI / 2));

      const colsS = Math.max(3, Math.floor((w - 0.8) / 1.05));
      const colsE = Math.max(3, Math.floor((d - 0.8) / 1.05));
      const rows = Math.max(3, Math.floor((h - 2.6) / 1.15));
      for (let r = 0; r < rows; r += 1) {
        const ly = 1.9 + (r + 0.5) * ((h - 2.6) / rows);
        for (let c = 0; c < colsS; c += 1) {
          if ((r * 7 + c * 11 + idx * 5) % 5 < 1) continue;
          const lx = -w / 2 + 0.5 + (c + 0.5) * ((w - 1.0) / colsS);
          const target = (r + c + idx) % 3 === 0 ? cool : warm;
          target.push(plane(0.56, 0.64, x + lx, ly, z + d / 2 + 0.045));
        }
        for (let c = 0; c < colsE; c += 1) {
          if ((r * 9 + c * 7 + idx * 3) % 5 < 1) continue;
          const lz = -d / 2 + 0.5 + (c + 0.5) * ((d - 1.0) / colsE);
          const target = (r + c + idx) % 4 === 0 ? cool : warm;
          target.push(plane(0.56, 0.64, x + w / 2 + 0.045, ly, z + lz, Math.PI / 2));
        }
      }
    });

    return {
      body: mergeGeometriesWithMatrices(bodies),
      crown: mergeGeometriesWithMatrices(crowns),
      cyan: mergeGeometriesWithMatrices(cyan),
      magenta: mergeGeometriesWithMatrices(magenta),
      amber: mergeGeometriesWithMatrices(amber),
      warm: mergeGeometriesWithMatrices(warm),
      cool: mergeGeometriesWithMatrices(cool),
    };
  }, []);

  useEffect(
    () => () => {
      Object.values(midriseGeos).forEach((g) => g?.dispose());
    },
    [midriseGeos],
  );

  // Red/white lattice telecom masts with cross-bracing (2 draw calls)
  const mastGeos = useMemo(() => {
    const white: Array<{ geometry: THREE.BufferGeometry; matrix: THREE.Matrix4 }> = [];
    const red: typeof white = [];
    const bar = (
      list: typeof white,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0,
    ) => {
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz));
      m.setPosition(x, y, z);
      list.push({ geometry: new THREE.BoxGeometry(w, h, d), matrix: m });
    };
    for (const spec of TELECOM_MASTS) {
      const [mx, mz, mh, baseW] = spec;
      const tiers = 12;
      const segH = mh / tiers;
      for (let k = 0; k < tiers; k += 1) {
        const list = k % 2 === 0 ? white : red;
        const yMid = (k + 0.5) * segH;
        const w1 = baseW * (1 - ((k + 1) / tiers) * 0.8);
        const w0 = baseW * (1 - (k / tiers) * 0.8);
        const halfMid = (w0 + w1) / 4;
        const halfTop = w1 / 2;
        for (const sx of [-1, 1] as const) {
          for (const sz of [-1, 1] as const) {
            const xa = sx * halfMid;
            const xb = sx * (k % 2 === 0 ? halfTop : halfTop);
            bar(list, 0.42, segH + 0.24, 0.42, mx + (xa + xb) / 2, yMid, mz + sz * halfMid);
          }
        }
        const ringY = (k + 1) * segH;
        for (const sz of [-1, 1] as const) {
          bar(list, w1 + 0.52, 0.3, 0.3, mx, ringY, mz + sz * halfTop);
        }
        for (const sx of [-1, 1] as const) {
          bar(list, 0.3, 0.3, w1 + 0.52, mx + sx * halfTop, ringY, mz);
        }
        const diagLen = Math.hypot(segH, w0 * 0.9);
        const tilt = Math.atan2(w0 * 0.9, segH);
        const braceList = k % 2 === 0 ? red : white;
        for (const sz of [-1, 1] as const) {
          bar(braceList, 0.22, diagLen, 0.22, mx, yMid, mz + sz * halfMid, sz * tilt, 0, 0);
        }
        for (const sx of [-1, 1] as const) {
          bar(braceList, 0.22, diagLen, 0.22, mx + sx * halfMid, yMid, mz, 0, 0, -sx * tilt);
        }
      }
      bar(white, baseW * 0.68, 0.34, 0.34, mx, mh - 3.8, mz);
      bar(red, baseW * 0.56, 0.3, 0.3, mx, mh - 2.4, mz);
      for (const sx of [-1, 1] as const) {
        for (const sz of [-1, 1] as const) {
          bar(red, 0.44, 2.4, 0.62, mx + sx * 1.05, mh - 4.4, mz + sz * 0.9);
        }
      }
      bar(red, 0.26, 4.2, 0.26, mx, mh + 2.0, mz);
    }
    return {
      white: mergeGeometriesWithMatrices(white),
      red: mergeGeometriesWithMatrices(red),
    };
  }, []);

  useEffect(
    () => () => {
      mastGeos.white?.dispose();
      mastGeos.red?.dispose();
    },
    [mastGeos],
  );

  // Tall-tower rooftop spires & antennas (1 draw call)
  const spireGeo = useMemo(() => {
    const parts: Array<{ geometry: THREE.BufferGeometry; matrix: THREE.Matrix4 }> = [];
    for (const tw of SKYLINE_TOWERS) {
      const [x, z, , h] = tw;
      if (h < 50) continue;
      parts.push({
        geometry: new THREE.BoxGeometry(0.22, 9, 0.22),
        matrix: new THREE.Matrix4().makeTranslation(x, h + 4.5, z),
      });
      parts.push({
        geometry: new THREE.BoxGeometry(2.4, 0.28, 0.28),
        matrix: new THREE.Matrix4().makeTranslation(x, h + 3.0, z),
      });
    }
    return mergeGeometriesWithMatrices(parts);
  }, []);

  useEffect(() => () => spireGeo?.dispose(), [spireGeo]);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const setFacadeQuads = (mesh: THREE.InstancedMesh | null, list: QuadSpec[]) => {
      if (!mesh) return;
      const baseMatrix = new THREE.Matrix4();
      const baseQuat = new THREE.Quaternion();
      const localPos = new THREE.Vector3();
      const localQuat = new THREE.Quaternion();
      const scale = new THREE.Vector3();
      const localMat = new THREE.Matrix4();
      const euler = new THREE.Euler();
      const color = new THREE.Color();
      list.forEach((w, idx) => {
        baseQuat.setFromEuler(euler.set(0, w.ry, 0));
        baseMatrix.compose(localPos.set(w.hx, 0, w.hz), baseQuat, scale.set(1, 1, 1));
        if (w.face === 'south') {
          localPos.set(w.lx, w.ly, w.off);
          localQuat.setFromEuler(euler.set(0, 0, 0));
        } else {
          localPos.set(w.off, w.ly, w.lz);
          localQuat.setFromEuler(euler.set(0, Math.PI / 2, 0));
        }
        localMat.compose(localPos, localQuat, scale.set(w.lw, w.lh, 1));
        localMat.premultiply(baseMatrix);
        mesh.setMatrixAt(idx, localMat);
        mesh.setColorAt(idx, color.set(w.color));
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };

    if (towerRef.current && crownRef.current) {
      SKYLINE_TOWERS.forEach((tw, idx) => {
        const [x, z, w, h, d, accent] = tw;
        dummy.position.set(x, h / 2 - 0.1, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(w, h, d);
        dummy.updateMatrix();
        towerRef.current!.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(x, h - 0.55, z);
        dummy.scale.set(w + 0.16, 0.62, d + 0.16);
        dummy.updateMatrix();
        crownRef.current!.setMatrixAt(idx, dummy.matrix);
        crownRef.current!.setColorAt(idx, new THREE.Color(ACCENTS[accent]));
      });
      towerRef.current.instanceMatrix.needsUpdate = true;
      crownRef.current.instanceMatrix.needsUpdate = true;
      if (crownRef.current.instanceColor) crownRef.current.instanceColor.needsUpdate = true;
    }

    const wallColor = new THREE.Color();
    const roofColor = new THREE.Color();
    const wallTints = isClay ? ['#ffffff'] : WALL_TINTS;
    const roofTints = isClay ? ['#ffffff'] : ROOF_TINTS;
    if (bgHouseWallRef.current && bgHouseRoofRef.current) {
      bgData.houses.forEach((h, idx) => {
        dummy.position.set(h.x, h.h / 2 - 0.06, h.z);
        dummy.rotation.set(0, h.ry, 0);
        dummy.scale.set(h.w, h.h, h.d);
        dummy.updateMatrix();
        bgHouseWallRef.current!.setMatrixAt(idx, dummy.matrix);
        bgHouseWallRef.current!.setColorAt(
          idx,
          wallColor.set(wallTints[(idx * 7 + 3) % wallTints.length]),
        );

        dummy.position.set(h.x, h.h + 0.48 * h.rh, h.z);
        dummy.rotation.set(0, h.ry + Math.PI / 4, 0);
        dummy.scale.set(h.w * 0.86, 1.15 * h.rh, h.d * 0.86);
        dummy.updateMatrix();
        bgHouseRoofRef.current!.setMatrixAt(idx, dummy.matrix);
        bgHouseRoofRef.current!.setColorAt(
          idx,
          roofColor.set(roofTints[(idx * 11 + 5) % roofTints.length]),
        );
      });
      bgHouseWallRef.current.instanceMatrix.needsUpdate = true;
      bgHouseRoofRef.current.instanceMatrix.needsUpdate = true;
      if (bgHouseWallRef.current.instanceColor) bgHouseWallRef.current.instanceColor.needsUpdate = true;
      if (bgHouseRoofRef.current.instanceColor) bgHouseRoofRef.current.instanceColor.needsUpdate = true;
    }

    setFacadeQuads(bgWindowRef.current, bgData.windows);
    setFacadeQuads(bgSignRef.current, bgData.signs);

    if (jungleTrunkRef.current && jungleLeafRef.current) {
      bgData.trees.forEach((tr, idx) => {
        dummy.position.set(tr.x, 1.5 * tr.s, tr.z);
        dummy.rotation.set(0, idx * 0.7, 0);
        dummy.scale.set(0.34 * tr.s, 3.0 * tr.s, 0.34 * tr.s);
        dummy.updateMatrix();
        jungleTrunkRef.current!.setMatrixAt(idx, dummy.matrix);

        const lobes: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
          [0, 3.5, 0, 2.5, 1.95, 2.3],
          [0.95, 3.95, -0.55, 1.8, 1.4, 1.7],
          [-0.85, 3.15, 0.6, 1.7, 1.3, 1.6],
        ];
        for (let l = 0; l < 3; l += 1) {
          const lobe = lobes[l];
          dummy.position.set(tr.x + lobe[0] * tr.s, lobe[1] * tr.s, tr.z + lobe[2] * tr.s);
          dummy.rotation.set(0.1 * (idx % 3), idx * 0.9 + l * 1.3, 0);
          dummy.scale.set(lobe[3] * tr.s, lobe[4] * tr.s, lobe[5] * tr.s);
          dummy.updateMatrix();
          jungleLeafRef.current!.setMatrixAt(idx * 3 + l, dummy.matrix);
        }
      });
      jungleTrunkRef.current.instanceMatrix.needsUpdate = true;
      jungleLeafRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [bgData, isClay]);

  return (
    <group name="horizon_backdrop">
      {/* Distant high-rise skyline with procedural lit windows & haze (1 draw call) */}
      <instancedMesh
        ref={towerRef}
        args={[undefined, undefined, SKYLINE_TOWERS.length]}
        material={skylineMat}
        castShadow={false}
        receiveShadow={false}
        raycast={() => null}
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>

      {spireGeo && (
        <mesh geometry={spireGeo} raycast={() => null}>
          <meshBasicMaterial
            color={isClay ? '#8f969e' : environmentPreset === 'day' ? '#7b93aa' : '#4d6f94'}
            fog={false}
          />
        </mesh>
      )}

      {/* Soft glowing skyline crown bands (Dusk/Night) */}
      <instancedMesh
        ref={crownRef}
        args={[undefined, undefined, SKYLINE_TOWERS.length]}
        visible={isDark && !isClay}
        castShadow={false}
        receiveShadow={false}
        raycast={() => null}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={environmentPreset === 'night' ? 0.55 : 0.4}
          toneMapped={false}
        />
      </instancedMesh>

      {/* Thin upward sky searchlights from the downtown cluster (Dusk/Night) */}
      {isDark && !isClay && (
        <group name="skyline_searchlights">
          {SEARCHLIGHTS.map((beam, idx) => (
            <mesh
              key={`beam_${idx}`}
              position={[beam.x, 82, beam.z]}
              rotation={[Math.PI, 0, beam.rotZ]}
              raycast={() => null}
            >
              <coneGeometry args={[beam.radius, 112, 12, 1, true]} />
              <meshBasicMaterial
                color={beam.color}
                transparent
                opacity={environmentPreset === 'night' ? 0.07 : 0.045}
                side={THREE.DoubleSide}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* Ground plane with river cut-out following the canal + curved north reach */}
      <mesh
        geometry={groundGeo}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.06, 0]}
        receiveShadow
        onClick={(event) => {
          if (event.delta > 5) return;
          useCameraStore.getState().clearSelection();
        }}
      >
        <meshStandardMaterial
          color={
            isClay
              ? '#7d858f'
              : environmentPreset === 'day'
                ? '#7b8f6d'
                : environmentPreset === 'dusk'
                  ? '#263838'
                  : '#1e2e34'
          }
          roughness={0.94}
        />
      </mesh>

      {/* Extended curved north Barabai River sharing live GLSL water shader */}
      <mesh geometry={curvedRiverGeo} material={waterMat} receiveShadow={false} raycast={() => null} />
      <mesh geometry={curvedBankGeo} receiveShadow={false} raycast={() => null}>
        <meshStandardMaterial
          color={isClay ? '#7d858f' : environmentPreset === 'day' ? '#8b9499' : '#384958'}
          roughness={0.92}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* 2nd distant river truss bridge reusing cached GLB */}
      <group position={[RIVER_CENTER_X, 0, -52.0]}>
        <group scale={[1.22, 1, 1]}>
          {useGlb ? (
            <SafeGlbMount fallback={null}>
              <RiverBridgeGlbAsset
                position={[0, 0, 0]}
                environmentPreset={environmentPreset}
                grayboxMode={grayboxMode}
              />
            </SafeGlbMount>
          ) : (
            <mesh position={[0, -0.18, 0]}>
              <boxGeometry args={[12.8, 0.4, 9.6]} />
              <meshStandardMaterial color={isClay ? '#8f969e' : '#47525e'} />
            </mesh>
          )}
          {isDark && !isClay && (
            <group raycast={() => null}>
              <mesh position={[0, 0.55, 4.95]}>
                <boxGeometry args={[12.6, 0.24, 0.16]} />
                <meshBasicMaterial color="#f43f5e" toneMapped={false} />
              </mesh>
              <mesh position={[0, 0.55, -4.95]}>
                <boxGeometry args={[12.6, 0.24, 0.16]} />
                <meshBasicMaterial color="#e879f9" toneMapped={false} />
              </mesh>
              <mesh position={[0, -0.25, 4.95]}>
                <boxGeometry args={[11.8, 0.14, 0.12]} />
                <meshBasicMaterial color="#22d3ee" toneMapped={false} />
              </mesh>
            </group>
          )}
        </group>
      </group>

      {/* Dense background city sprawl: walls + roofs */}
      <instancedMesh
        ref={bgHouseWallRef}
        args={[undefined, undefined, bgData.houses.length]}
        castShadow={false}
        receiveShadow={false}
        raycast={() => null}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color={isClay ? '#b7bcc2' : isDark ? '#b3bec9' : '#b4aea4'}
          emissive={isDark && !isClay ? '#1b2838' : '#000000'}
          emissiveIntensity={0.35}
          map={isClay ? null : bgWallTex?.map}
          roughnessMap={isClay ? null : bgWallTex?.roughnessMap}
          bumpMap={isClay ? null : bgWallTex?.bumpMap}
          bumpScale={0.02}
          roughness={0.86}
        />
      </instancedMesh>
      <instancedMesh
        ref={bgHouseRoofRef}
        args={[undefined, undefined, bgData.houses.length]}
        castShadow={false}
        receiveShadow={false}
        raycast={() => null}
      >
        <coneGeometry args={[1, 1, 4]} />
        <meshStandardMaterial
          color={isClay ? '#687482' : isDark ? '#b9a394' : '#6b4539'}
          map={isClay ? null : bgRoofTex?.map}
          roughnessMap={isClay ? null : bgRoofTex?.roughnessMap}
          bumpMap={isClay ? null : bgRoofTex?.bumpMap}
          bumpScale={0.03}
          roughness={0.68}
          metalness={0.28}
        />
      </instancedMesh>

      {/* Warm/cool lit window quads across sprawl (Dusk/Night) */}
      <instancedMesh
        ref={bgWindowRef}
        args={[undefined, undefined, Math.max(1, bgData.windows.length)]}
        visible={isDark && !isClay}
        castShadow={false}
        receiveShadow={false}
        raycast={() => null}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={environmentPreset === 'night' ? 0.96 : 0.9}
          toneMapped={false}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Neon shop signage across sprawl (Dusk/Night) */}
      <instancedMesh
        ref={bgSignRef}
        args={[undefined, undefined, Math.max(1, bgData.signs.length)]}
        visible={isDark && !isClay}
        castShadow={false}
        receiveShadow={false}
        raycast={() => null}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={environmentPreset === 'night' ? 0.96 : 0.9}
          toneMapped={false}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Tropical canopy strips along riverbanks & outer perimeter */}
      <instancedMesh
        ref={jungleTrunkRef}
        args={[undefined, undefined, Math.max(1, bgData.trees.length)]}
        castShadow={false}
        receiveShadow={false}
        raycast={() => null}
      >
        <cylinderGeometry args={[0.8, 1.2, 1, 6]} />
        <meshStandardMaterial
          color={isClay ? '#687482' : '#4a382b'}
          map={isClay ? null : bgBarkTex?.map}
          bumpMap={isClay ? null : bgBarkTex?.bumpMap}
          bumpScale={0.04}
          roughness={0.92}
        />
      </instancedMesh>
      <instancedMesh
        ref={jungleLeafRef}
        args={[undefined, undefined, Math.max(1, bgData.trees.length * 3)]}
        castShadow={false}
        receiveShadow={false}
        raycast={() => null}
      >
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial
          color={isClay ? '#8f969e' : isDark ? '#3e7a4c' : '#3e7545'}
          emissive={isDark && !isClay ? '#0d2615' : '#000000'}
          emissiveIntensity={0.6}
          map={isClay ? null : bgLeafTex?.map}
          bumpMap={isClay ? null : bgLeafTex?.bumpMap}
          bumpScale={0.035}
          roughness={0.85}
        />
      </instancedMesh>

      {/* Red/white lattice telecom masts */}
      <group name="telecom_masts">
        {mastGeos.white && (
          <mesh geometry={mastGeos.white} raycast={() => null}>
            <meshStandardMaterial
              color={isClay ? '#a7aeb6' : '#e2e8f0'}
              roughness={0.55}
              metalness={0.2}
            />
          </mesh>
        )}
        {mastGeos.red && (
          <mesh geometry={mastGeos.red} raycast={() => null}>
            <meshStandardMaterial
              color={isClay ? '#8f969e' : '#e05248'}
              emissive={isDark && !isClay ? '#9f1c1c' : '#000000'}
              emissiveIntensity={environmentPreset === 'night' ? 0.8 : 0.5}
              roughness={0.5}
              metalness={0.15}
            />
          </mesh>
        )}
      </group>

      {/* Midground commercial neon blocks with lit windows */}
      <group name="midground_neon_towers">
        {midriseGeos.body && (
          <mesh geometry={midriseGeos.body} raycast={() => null}>
            <meshStandardMaterial
              color={isClay ? '#9aa2ab' : isDark ? '#3b546e' : '#8d99a6'}
              roughness={0.86}
            />
          </mesh>
        )}
        {midriseGeos.crown && (
          <mesh geometry={midriseGeos.crown} raycast={() => null}>
            <meshStandardMaterial
              color={isClay ? '#879099' : isDark ? '#2c435c' : '#778390'}
              roughness={0.84}
            />
          </mesh>
        )}
        {midriseGeos.cyan && !isClay && (
          <mesh geometry={midriseGeos.cyan} raycast={() => null}>
            <meshBasicMaterial
              color={isDark ? '#22d3ee' : '#0284c7'}
              transparent
              opacity={isDark ? 0.95 : 0.65}
              toneMapped={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}
        {midriseGeos.magenta && !isClay && (
          <mesh geometry={midriseGeos.magenta} raycast={() => null}>
            <meshBasicMaterial
              color={isDark ? '#f472b6' : '#db2777'}
              transparent
              opacity={isDark ? 0.93 : 0.62}
              toneMapped={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}
        {midriseGeos.amber && !isClay && (
          <mesh geometry={midriseGeos.amber} raycast={() => null}>
            <meshBasicMaterial
              color={isDark ? '#fbbf24' : '#d97706'}
              transparent
              opacity={isDark ? 0.9 : 0.6}
              toneMapped={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}
        {midriseGeos.warm && (
          <mesh geometry={midriseGeos.warm} raycast={() => null} visible={!isClay && environmentPreset !== 'day'}>
            <meshBasicMaterial color="#ffd490" toneMapped={false} />
          </mesh>
        )}
        {midriseGeos.cool && (
          <mesh geometry={midriseGeos.cool} raycast={() => null} visible={!isClay && environmentPreset !== 'day'}>
            <meshBasicMaterial color="#8fdcff" toneMapped={false} />
          </mesh>
        )}
      </group>
    </group>
  );
}
