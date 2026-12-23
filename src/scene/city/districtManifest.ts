import { MATERIAL_TOKENS, WORLD_UNITS } from '../visual/visualTokens';
import type {
  PlacedBuildingSpec,
  PlacedPropSpec,
  PlacedTreeSpec,
} from './barabaiBlock01';

export type BlockId =
  | 'block_barabai_01'
  | 'block_barabai_02_east'
  | 'block_barabai_03_south';

export type BlockLodState = 'high' | 'lod_proxy' | 'unloaded';

export interface DistrictBlockSpec {
  blockId: BlockId;
  districtId: string;
  name: string;
  subtitle: string;
  center: [number, number, number];
  footprintMeters: { width: number; depth: number };
  alwaysLoaded: boolean;
  lodHighMaxMeters: number;
  lodProxyMaxMeters: number;
  cameraPose: {
    position: [number, number, number];
    target: [number, number, number];
  };
}

export interface ExpansionBlockLayout {
  blockId: Exclude<BlockId, 'block_barabai_01'>;
  center: [number, number, number];
  roadAxis: 'x' | 'z';
  shoplots: PlacedBuildingSpec[];
  streetLamps: PlacedPropSpec[];
  utilityProps: PlacedPropSpec[];
  trees: PlacedTreeSpec[];
  proxyVolumes: Array<{
    id: string;
    position: [number, number, number];
    size: [number, number, number];
    color: string;
  }>;
}

const curbH = WORLD_UNITS.curbHeight;

export const DISTRICT_MANIFEST = {
  districtId: 'district_barabai_central',
  districtName: 'Barabai Central Commercial District',
  geographicFidelity: 'STYLIZED_CONCEPT_NON_GIS' as const,
  hysteresisMeters: 8,
  blocks: [
    {
      blockId: 'block_barabai_01',
      districtId: 'district_barabai_central',
      name: 'Simpang Barabai Core (Block 01)',
      subtitle: 'Primary 4-way intersection & river bridge',
      center: [0, 0, 0],
      footprintMeters: { width: 56, depth: 48 },
      alwaysLoaded: true,
      lodHighMaxMeters: 84,
      lodProxyMaxMeters: 150,
      cameraPose: {
        position: [20, 14, 21],
        target: [-1, 3.8, -1],
      },
    },
    {
      blockId: 'block_barabai_02_east',
      districtId: 'district_barabai_central',
      name: 'Koridor Niaga Timur (Block 02)',
      subtitle: 'Eastern commercial shophouse row & roadside media',
      center: [46, 0, 0],
      footprintMeters: { width: 44, depth: 44 },
      alwaysLoaded: false,
      lodHighMaxMeters: 92,
      lodProxyMaxMeters: 150,
      cameraPose: {
        position: [62, 14.5, 22],
        target: [45, 4.2, -1],
      },
    },
    {
      blockId: 'block_barabai_03_south',
      districtId: 'district_barabai_central',
      name: 'Koridor Pasar Selatan (Block 03)',
      subtitle: 'Southern market shophouses & roadside corridor',
      center: [0, 0, 44],
      footprintMeters: { width: 44, depth: 44 },
      alwaysLoaded: false,
      lodHighMaxMeters: 92,
      lodProxyMaxMeters: 150,
      cameraPose: {
        position: [22, 14.5, 62],
        target: [0, 4.2, 43],
      },
    },
  ] satisfies DistrictBlockSpec[],
} as const;

export const EXPANSION_BLOCK_LAYOUTS: Record<
  Exclude<BlockId, 'block_barabai_01'>,
  ExpansionBlockLayout
> = {
  block_barabai_02_east: {
    blockId: 'block_barabai_02_east',
    center: [46, 0, 0],
    roadAxis: 'x',
    shoplots: [
      {
        id: 'bldg_east_n_01',
        label: 'East Corridor North Pitched Ruko A',
        assetId: 'building_ruko_pitched_01',
        position: [36.2, curbH, -11.4],
        rotationY: 0,
        scale: [0.76, 0.95, 0.92],
        wallColor: MATERIAL_TOKENS.plasterCream.color,
        awningColor: MATERIAL_TOKENS.awningTeal.color,
      },
      {
        id: 'bldg_east_n_02',
        label: 'East Corridor North Ruko B',
        assetId: 'building_shoplot_shell_01',
        position: [51.0, curbH, -11.8],
        rotationY: 0,
        scale: [0.92, 0.94, 0.94],
        wallColor: MATERIAL_TOKENS.concreteCool.color,
        awningColor: MATERIAL_TOKENS.roofRust.color,
      },
      {
        id: 'bldg_east_s_01',
        label: 'East Corridor South Ruko A',
        assetId: 'building_shoplot_shell_01',
        position: [37.8, curbH, 12.1],
        rotationY: Math.PI,
        scale: [0.92, 0.94, 0.92],
        wallColor: MATERIAL_TOKENS.plasterWarm.color,
        awningColor: MATERIAL_TOKENS.roofRust.color,
      },
      {
        id: 'bldg_east_s_02',
        label: 'East Corridor South Pitched Ruko B',
        assetId: 'building_ruko_pitched_01',
        position: [52.4, curbH, 11.4],
        rotationY: Math.PI,
        scale: [0.82, 0.94, 0.92],
        wallColor: MATERIAL_TOKENS.plasterCream.color,
        awningColor: MATERIAL_TOKENS.awningTeal.color,
      },
    ],
    streetLamps: [
      {
        id: 'prop_lamp_east_b2_01',
        assetId: 'street_lamp_tropical_01',
        position: [34.0, curbH, -4.8],
        rotationY: -Math.PI / 2,
      },
      {
        id: 'prop_lamp_east_b2_02',
        assetId: 'street_lamp_tropical_01',
        position: [48.0, curbH, -4.8],
        rotationY: -Math.PI / 2,
      },
      {
        id: 'prop_lamp_east_b2_03',
        assetId: 'street_lamp_tropical_01',
        position: [41.0, curbH, 4.8],
        rotationY: Math.PI / 2,
      },
      {
        id: 'prop_lamp_east_b2_04',
        assetId: 'street_lamp_tropical_01',
        position: [55.0, curbH, 4.8],
        rotationY: Math.PI / 2,
      },
    ],
    utilityProps: [
      {
        id: 'prop_pln_east_b2_01',
        assetId: 'prop_pln_substation_01',
        position: [42.35, curbH, -15.5],
        rotationY: 0,
      },
    ],
    trees: [
      {
        id: 'tree_ketapang_east_01',
        assetId: 'tree_tropical_ketapang_01',
        position: [63.2, 0, -14.5],
        rotationY: 0.6,
        scale: 1.04,
      },
      {
        id: 'tree_palm_east_02',
        assetId: 'tree_tropical_palm_01',
        position: [61.5, 0, 14.2],
        rotationY: 1.9,
        scale: 0.96,
      },
      {
        id: 'tree_palm_east_03',
        assetId: 'tree_tropical_palm_01',
        position: [44.2, 0, 20.5],
        rotationY: 2.4,
        scale: 0.92,
      },
    ],
    proxyVolumes: [
      {
        id: 'proxy_east_n_01',
        position: [36.2, 4.0, -11.4],
        size: [8.4, 7.8, 9.9],
        color: MATERIAL_TOKENS.plasterCream.color,
      },
      {
        id: 'proxy_east_n_02',
        position: [51.0, 4.2, -11.8],
        size: [12.6, 8.2, 11.0],
        color: MATERIAL_TOKENS.concreteCool.color,
      },
      {
        id: 'proxy_east_s_01',
        position: [37.8, 4.45, 12.1],
        size: [12.8, 8.7, 10.6],
        color: MATERIAL_TOKENS.plasterWarm.color,
      },
      {
        id: 'proxy_east_s_02',
        position: [52.4, 3.95, 11.4],
        size: [9.1, 7.7, 9.9],
        color: MATERIAL_TOKENS.plasterCream.color,
      },
    ],
  },

  block_barabai_03_south: {
    blockId: 'block_barabai_03_south',
    center: [0, 0, 44],
    roadAxis: 'z',
    shoplots: [
      {
        id: 'bldg_south_w_01',
        label: 'South Market West Pitched Ruko A',
        assetId: 'building_ruko_pitched_01',
        position: [-11.6, curbH, 35.8],
        rotationY: Math.PI / 2,
        scale: [0.78, 0.95, 0.94],
        wallColor: MATERIAL_TOKENS.plasterWarm.color,
        awningColor: MATERIAL_TOKENS.awningTeal.color,
      },
      {
        id: 'bldg_south_w_02',
        label: 'South Market West Ruko B',
        assetId: 'building_shoplot_shell_01',
        position: [-12.0, curbH, 50.2],
        rotationY: Math.PI / 2,
        scale: [0.92, 0.94, 0.92],
        wallColor: MATERIAL_TOKENS.concreteCool.color,
        awningColor: MATERIAL_TOKENS.roofRust.color,
      },
      {
        id: 'bldg_south_e_01',
        label: 'South Market East Pitched Ruko A',
        assetId: 'building_ruko_pitched_01',
        position: [11.9, curbH, 36.8],
        rotationY: -Math.PI / 2,
        scale: [0.92, 0.94, 0.92],
        wallColor: MATERIAL_TOKENS.plasterCream.color,
        awningColor: MATERIAL_TOKENS.roofRust.color,
      },
      {
        id: 'bldg_south_e_02',
        label: 'South Market East Ruko B',
        assetId: 'building_shoplot_shell_01',
        position: [11.8, curbH, 50.0],
        rotationY: -Math.PI / 2,
        scale: [0.88, 1.0, 1.0],
        wallColor: MATERIAL_TOKENS.plasterWarm.color,
        awningColor: MATERIAL_TOKENS.awningTeal.color,
      },
    ],
    streetLamps: [
      {
        id: 'prop_lamp_south_b3_01',
        assetId: 'street_lamp_tropical_01',
        position: [-4.8, curbH, 34.0],
        rotationY: 0,
      },
      {
        id: 'prop_lamp_south_b3_02',
        assetId: 'street_lamp_tropical_01',
        position: [-4.8, curbH, 48.0],
        rotationY: 0,
      },
      {
        id: 'prop_lamp_south_b3_03',
        assetId: 'street_lamp_tropical_01',
        position: [4.8, curbH, 41.0],
        rotationY: Math.PI,
      },
      {
        id: 'prop_lamp_south_b3_04',
        assetId: 'street_lamp_tropical_01',
        position: [4.8, curbH, 63.0],
        rotationY: Math.PI,
      },
    ],
    utilityProps: [
      {
        id: 'prop_pln_south_b3_01',
        assetId: 'prop_pln_substation_01',
        position: [-15.8, curbH, 41.3],
        rotationY: Math.PI / 2,
      },
    ],
    trees: [
      {
        id: 'tree_ketapang_south_01',
        assetId: 'tree_tropical_ketapang_01',
        position: [-14.5, 0, 62.6],
        rotationY: 1.2,
        scale: 1.02,
      },
      {
        id: 'tree_palm_south_02',
        assetId: 'tree_tropical_palm_01',
        position: [14.6, 0, 60.0],
        rotationY: 0.4,
        scale: 0.95,
      },
      {
        id: 'tree_palm_south_03',
        assetId: 'tree_tropical_palm_01',
        position: [22.4, 0, 44.2],
        rotationY: 2.1,
        scale: 0.94,
      },
    ],
    proxyVolumes: [
      {
        id: 'proxy_south_w_01',
        position: [-11.6, 4.0, 35.8],
        size: [10.1, 7.8, 8.6],
        color: MATERIAL_TOKENS.plasterWarm.color,
      },
      {
        id: 'proxy_south_w_02',
        position: [-12.0, 4.4, 50.2],
        size: [10.8, 8.6, 12.8],
        color: MATERIAL_TOKENS.concreteCool.color,
      },
      {
        id: 'proxy_south_e_01',
        position: [11.9, 4.35, 36.8],
        size: [10.4, 8.5, 12.6],
        color: MATERIAL_TOKENS.plasterCream.color,
      },
      {
        id: 'proxy_south_e_02',
        position: [11.8, 4.2, 50.0],
        size: [10.8, 8.2, 9.8],
        color: MATERIAL_TOKENS.plasterWarm.color,
      },
    ],
  },
};
