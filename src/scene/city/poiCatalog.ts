import type { AdSlotDefinition } from '../../types/advertising';
import { BARABAI_BLOCK_01 } from './barabaiBlock01';

export type SelectableEntityKind = 'district' | 'block' | 'poi' | 'ad_slot';

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
}

export interface CityPoiDefinition {
  id: string;
  kind: 'district' | 'block' | 'poi';
  name: string;
  subtitle: string;
  districtId: string;
  blockId: string;
  buildingId?: string;
  cameraPose: CameraPose;
}

export const CITY_EXPLORER_ITEMS: readonly CityPoiDefinition[] = [
  {
    id: BARABAI_BLOCK_01.districtId,
    kind: 'district',
    name: 'Barabai Central District',
    subtitle: 'District Overview · Commercial Corridor',
    districtId: BARABAI_BLOCK_01.districtId,
    blockId: BARABAI_BLOCK_01.blockId,
    cameraPose: {
      position: [28, 25, 29],
      target: [-2, 3.5, -2],
    },
  },
  {
    id: BARABAI_BLOCK_01.blockId,
    kind: 'block',
    name: 'Simpang Barabai · Block 01',
    subtitle: '4-Way Commercial Intersection Block (13 ads)',
    districtId: BARABAI_BLOCK_01.districtId,
    blockId: BARABAI_BLOCK_01.blockId,
    cameraPose: {
      position: [20, 14, 21],
      target: [-1, 3.8, -1],
    },
  },
  {
    id: 'block_barabai_02_east',
    kind: 'block',
    name: 'Koridor Niaga Timur · Block 02',
    subtitle: 'Eastern Expansion Shophouse Corridor (3 ads)',
    districtId: BARABAI_BLOCK_01.districtId,
    blockId: 'block_barabai_02_east',
    cameraPose: {
      position: [62, 14.5, 22],
      target: [45, 4.2, -1],
    },
  },
  {
    id: 'block_barabai_03_south',
    kind: 'block',
    name: 'Koridor Pasar Selatan · Block 03',
    subtitle: 'Southern Expansion Market Corridor (3 ads)',
    districtId: BARABAI_BLOCK_01.districtId,
    blockId: 'block_barabai_03_south',
    cameraPose: {
      position: [22, 14.5, 62],
      target: [0, 4.2, 43],
    },
  },
  {
    id: 'poi_central_corner',
    kind: 'poi',
    name: 'Central Corner Ruko (3F)',
    subtitle: 'Hero Chamfered Shophouse & Commercial Arcade',
    districtId: BARABAI_BLOCK_01.districtId,
    blockId: BARABAI_BLOCK_01.blockId,
    buildingId: BARABAI_BLOCK_01.heroCornerBuilding.id,
    cameraPose: {
      position: [6.5, 9.5, 7.5],
      target: [-10.5, 5.8, -10.5],
    },
  },
  {
    id: 'poi_banjar_complex',
    kind: 'poi',
    name: 'Banjar Pitched Roof Complex',
    subtitle: 'South Kalimantan Architectural Landmark',
    districtId: BARABAI_BLOCK_01.districtId,
    blockId: BARABAI_BLOCK_01.blockId,
    buildingId: BARABAI_BLOCK_01.traditionalComplex.id,
    cameraPose: {
      position: [-19.5, 11.5, 8.5],
      target: [-25.8, 7.2, -10.4],
    },
  },
  {
    id: 'poi_warung_apam',
    kind: 'poi',
    name: 'Warung Apam Barabai',
    subtitle: 'Street-Level Local Commerce Anchor (SE)',
    districtId: BARABAI_BLOCK_01.districtId,
    blockId: BARABAI_BLOCK_01.blockId,
    buildingId: BARABAI_BLOCK_01.warungAnchor.id,
    cameraPose: {
      position: [4.4, 2.35, 1.4],
      target: [8.4, 2.0, 8.8],
    },
  },
  {
    id: 'poi_river_bridge',
    kind: 'poi',
    name: 'Barabai River Truss Bridge',
    subtitle: 'West Riverfront Approach & Retaining Wall',
    districtId: BARABAI_BLOCK_01.districtId,
    blockId: BARABAI_BLOCK_01.blockId,
    buildingId: BARABAI_BLOCK_01.riverBridge.id,
    cameraPose: {
      position: [-38.35, 8.5, 16.5],
      target: [-37.35, 2.2, 0],
    },
  },
  {
    id: 'poi_tugu_anggang',
    kind: 'poi',
    name: 'Taman Tugu Burung Anggang',
    subtitle: 'Iconic Barabai Hornbill Monument · West Riverfront Park',
    districtId: BARABAI_BLOCK_01.districtId,
    blockId: BARABAI_BLOCK_01.blockId,
    buildingId: BARABAI_BLOCK_01.tuguMonument.id,
    cameraPose: {
      position: [-41.2, 3.8, 12.2],
      target: [-49.2, 2.4, 7.6],
    },
  },
  {
    id: 'poi_river_jetty',
    kind: 'poi',
    name: 'Dermaga Kelotok & Lanting',
    subtitle: 'Floating Timber River Dock & Solar Buoy Channel',
    districtId: BARABAI_BLOCK_01.districtId,
    blockId: BARABAI_BLOCK_01.blockId,
    buildingId: BARABAI_BLOCK_01.riverJetty.id,
    cameraPose: {
      position: [-44.2, 5.5, 19.5],
      target: [-34.2, -0.5, 13.5],
    },
  },
  {
    id: 'poi_west_bank_village',
    kind: 'poi',
    name: 'Kampung Tepi Sungai',
    subtitle: 'Traditional Stilt Houses, Kelotok & West Bridge View',
    districtId: BARABAI_BLOCK_01.districtId,
    blockId: BARABAI_BLOCK_01.blockId,
    cameraPose: {
      position: [-57.2, 10.5, 22.0],
      target: [-32.7, 2.5, 2.0],
    },
  },
  {
    id: 'poi_skyline_overview',
    kind: 'poi',
    name: 'Skyline & Props Panorama',
    subtitle: 'Exact hero reference framing of Koi billboards, river & skyline',
    districtId: BARABAI_BLOCK_01.districtId,
    blockId: BARABAI_BLOCK_01.blockId,
    cameraPose: {
      position: [24.0, 40.0, 66.0],
      target: [-2.0, 21.2, 2.0],
    },
  },
];

export interface MonumentAnglePreset {
  id: string;
  label: string;
  pose: CameraPose;
}

/**
 * 360-degree unobstructed camera presets framing Bundaran Tugu Burung Anggang
 * at [0, 0.02, 0] straight down the 4 wide open avenues (zero poles blocking lens!).
 */
export const TUGU_360_ANGLES: readonly MonumentAnglePreset[] = [
  {
    id: 'tugu_front',
    label: 'Front',
    pose: { position: [-41.2, 3.8, 12.2], target: [-49.2, 2.4, 7.6] },
  },
  {
    id: 'tugu_left',
    label: 'Left',
    pose: { position: [-57.8, 3.6, 8.2], target: [-49.2, 2.4, 7.6] },
  },
  {
    id: 'tugu_right',
    label: 'Right',
    pose: { position: [-40.4, 3.6, 6.2], target: [-49.2, 2.4, 7.6] },
  },
  {
    id: 'tugu_rear',
    label: 'Rear',
    pose: { position: [-54.8, 3.8, 1.2], target: [-49.2, 2.4, 7.6] },
  },
  {
    id: 'tugu_top',
    label: 'Top',
    pose: { position: [-43.8, 12.4, 14.5], target: [-49.2, 2.0, 7.6] },
  },
];

export const POI_BY_ID: ReadonlyMap<string, CityPoiDefinition> = new Map(
  CITY_EXPLORER_ITEMS.map((item) => [item.id, item]),
);

export const POI_BY_BUILDING_ID: ReadonlyMap<string, CityPoiDefinition> =
  new Map(
    CITY_EXPLORER_ITEMS.filter((item) => Boolean(item.buildingId)).map(
      (item) => [item.buildingId as string, item],
    ),
  );

/**
 * Computes a clean front-facing guided camera pose for any semantic ad slot,
 * positioned along the display's forward +Z normal at an optimal reading distance.
 */
export function computeAdSlotCameraPose(slot: AdSlotDefinition): CameraPose {
  const { width, height } = slot.dimensionsMeters;
  const [x, y, z] = slot.position;

  // Vertical center of display screen relative to slot mounting origin
  let screenCenterY = y;
  if (slot.format === 'rooftop_billboard') {
    screenCenterY = y + 4.7 * (height / 5.2);
  } else if (slot.format === 'roadside_billboard') {
    screenCenterY = y + 3.6 + height / 2;
  } else if (slot.format === 'kiosk_vertical') {
    screenCenterY = y + height * 0.56;
  }

  // Forward unit vector for rotationY around Y (local +Z rotated by rotationY)
  const forwardX = Math.sin(slot.rotationY);
  const forwardZ = Math.cos(slot.rotationY);

  const majorSpan = Math.max(width, height);
  const viewDist = Math.min(20, Math.max(5.2, majorSpan * 1.65));

  const camX = x + forwardX * viewDist;
  const camZ = z + forwardZ * viewDist;
  const camY = Math.max(
    1.85,
    screenCenterY + (slot.format === 'kiosk_vertical' ? 0.35 : 0.8),
  );

  return {
    position: [
      Number(camX.toFixed(2)),
      Number(camY.toFixed(2)),
      Number(camZ.toFixed(2)),
    ],
    target: [
      Number(x.toFixed(2)),
      Number(screenCenterY.toFixed(2)),
      Number(z.toFixed(2)),
    ],
  };
}
