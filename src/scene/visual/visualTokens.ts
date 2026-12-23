import type { CameraPresetId, EnvironmentPreset } from '../../types/app';

/**
 * Single source of truth for COA Phase 02 Visual Bible measurements & tokens.
 * Convention: 1.0 unit = 1.0 meter, Y-up, road surface at y = 0.0.
 */
export const WORLD_UNITS = {
  metersPerUnit: 1,
  roadWidth: 8.0,
  laneWidth: 3.6,
  crosswalkDepth: 3.2,
  sidewalkWidth: 2.4,
  curbHeight: 0.18,
  groundFloorHeight: 3.8,
  upperFloorHeight: 3.2,
  waterSurfaceY: -2.0,
  kioskSize: [1.35, 3.0, 0.36] as const,
  rooftopBillboardSize: [10.0, 5.2, 0.44] as const,
  facadeBladeSize: [2.2, 4.0, 0.24] as const,
} as const;

export interface MaterialToken {
  color: string;
  roughness: number;
  metalness: number;
}

export const MATERIAL_TOKENS = {
  plasterWarm: { color: '#b8b0a2', roughness: 0.88, metalness: 0.0 },
  plasterCream: { color: '#c9bfb0', roughness: 0.86, metalness: 0.0 },
  concreteCool: { color: '#8f969c', roughness: 0.9, metalness: 0.02 },
  concreteDark: { color: '#69717a', roughness: 0.88, metalness: 0.04 },
  roofRust: { color: '#6d4d3e', roughness: 0.66, metalness: 0.34 },
  roofSlate: { color: '#4d5a63', roughness: 0.62, metalness: 0.38 },
  awningTeal: { color: '#3b584f', roughness: 0.68, metalness: 0.26 },
  asphaltDay: { color: '#2f353f', roughness: 0.56, metalness: 0.05 },
  asphaltNight: { color: '#1d242e', roughness: 0.44, metalness: 0.08 },
  sidewalk: { color: '#9aa1a8', roughness: 0.86, metalness: 0.0 },
  tactileYellow: { color: '#d9a426', roughness: 0.78, metalness: 0.0 },
  galvanizedSteel: { color: '#47525e', roughness: 0.48, metalness: 0.78 },
  darkSteel: { color: '#28313c', roughness: 0.42, metalness: 0.82 },
  foliageDeep: { color: '#2f5235', roughness: 0.84, metalness: 0.0 },
  foliageMid: { color: '#3f6940', roughness: 0.8, metalness: 0.0 },
  foliageLight: { color: '#517d49', roughness: 0.78, metalness: 0.0 },
  trunkBark: { color: '#5c493b', roughness: 0.92, metalness: 0.0 },
  waterDay: { color: '#2d5360', roughness: 0.28, metalness: 0.14 },
  waterNight: { color: '#132635', roughness: 0.2, metalness: 0.22 },
  solarPanel: { color: '#1e334d', roughness: 0.3, metalness: 0.65 },
  clayBuilding: { color: '#b7bcc2', roughness: 0.88, metalness: 0.0 },
  clayGround: { color: '#8f969e', roughness: 0.92, metalness: 0.0 },
  clayAccent: { color: '#687482', roughness: 0.75, metalness: 0.05 },
} as const satisfies Record<string, MaterialToken>;

export interface LightingPresetConfig {
  background: string;
  fog: string;
  fogNear: number;
  fogFar: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  sunColor: string;
  sunIntensity: number;
  sunPosition: [number, number, number];
  rimColor: string;
  rimIntensity: number;
  adEmissiveIntensity: number;
  practicalLightIntensity: number;
  roofTrimEmissive: number;
}

export const LIGHTING_PRESETS: Record<EnvironmentPreset, LightingPresetConfig> =
  {
    day: {
      background: '#c8e0f4',
      fog: '#d6e9f6',
      fogNear: 56,
      fogFar: 225,
      hemiSky: '#eaf4ff',
      hemiGround: '#787165',
      hemiIntensity: 0.92,
      sunColor: '#fff5e0',
      sunIntensity: 2.05,
      sunPosition: [26, 38, 22],
      rimColor: '#9ecae8',
      rimIntensity: 0.48,
      adEmissiveIntensity: 0.35,
      practicalLightIntensity: 0.0,
      roofTrimEmissive: 0.0,
    },
    dusk: {
      // Cool blue-hour sky + restrained warm key so lit shopfronts and ad
      // screens read as the warm focal contrast instead of white road glare.
      background: '#1a2a44',
      fog: '#2b4058',
      fogNear: 64,
      fogFar: 400,
      hemiSky: '#7fb2ea',
      hemiGround: '#3a2520',
      hemiIntensity: 0.72,
      sunColor: '#ff9550',
      sunIntensity: 1.62,
      sunPosition: [-36, 14, 22],
      rimColor: '#5fd2f4',
      rimIntensity: 0.72,
      adEmissiveIntensity: 1.36,
      practicalLightIntensity: 1.16,
      roofTrimEmissive: 1.36,
    },
    night: {
      background: '#081426',
      fog: '#0f2238',
      fogNear: 60,
      fogFar: 380,
      hemiSky: '#5a86c6',
      hemiGround: '#1a222e',
      hemiIntensity: 0.48,
      sunColor: '#86b4ff',
      sunIntensity: 0.78,
      sunPosition: [-26, 28, -20],
      rimColor: '#45c9ff',
      rimIntensity: 0.86,
      adEmissiveIntensity: 1.56,
      practicalLightIntensity: 1.46,
      roofTrimEmissive: 1.56,
    },
  };

export interface CameraPresetConfig {
  id: CameraPresetId;
  label: string;
  description: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPresetConfig> = {
  birdsEye: {
    id: 'birdsEye',
    label: "Bird's-Eye",
    description: 'Reference hero overview framing Koi billboards, river & skyline',
    // Reference-matched high three-quarter aerial framing: stretches the city
    // from the foreground 4-way intersection up across the river, Banjar roof
    // complex and commercial skyline below the blue-hour storm sky.
    position: [24.0, 40.0, 66.0],
    target: [-2.0, 21.2, 2.0],
  },
  cornerHero: {
    id: 'cornerHero',
    label: 'Corner Hero',
    description: 'Bundaran Tugu Burung Anggang & Central Corner Ruko',
    position: [12.8, 7.0, 18.2],
    target: [-2.3, 4.5, -3.0],
  },
  streetLevel: {
    id: 'streetLevel',
    label: 'Street Level',
    description: 'Human pedestrian eye height (1.88 m) facing Bundaran Tugu',
    position: [1.8, 1.88, 11.4],
    target: [0, 2.6, 0],
  },
  riverEdge: {
    id: 'riverEdge',
    label: 'River Edge',
    description: 'Barabai River, truss bridge & west kampung waterfront',
    position: [-23.5, 10.5, 24.0],
    target: [-40.0, 1.2, -5.0],
  },
};

export const CAMERA_PRESET_ORDER: readonly CameraPresetId[] = [
  'birdsEye',
  'cornerHero',
  'streetLevel',
  'riverEdge',
];
