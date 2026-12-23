import type { AssetId } from '../loaders/assetManifest';
import { MATERIAL_TOKENS, WORLD_UNITS } from '../visual/visualTokens';

export interface PlacedBuildingSpec {
  id: string;
  label: string;
  assetId: AssetId;
  position: [number, number, number];
  rotationY: number;
  scale?: [number, number, number];
  wallColor?: string;
  awningColor?: string;
}

export interface PlacedPropSpec {
  id: string;
  assetId: AssetId;
  position: [number, number, number];
  rotationY: number;
  scale?: number;
  signalPhase?: 'green' | 'red';
}

export interface PlacedTreeSpec {
  id: string;
  assetId: 'tree_tropical_ketapang_01' | 'tree_tropical_palm_01';
  position: [number, number, number];
  rotationY: number;
  scale: number;
}

export interface DrainageGrateSpec {
  id: string;
  position: [number, number, number];
  rotationY: number;
}

const curbH = WORLD_UNITS.curbHeight;

/**
 * Declarative specification for Phase 04 First Commercial Block (block_barabai_01).
 * Every building, infrastructure element, streetlamp, signal, prop, and tree
 * carries a stable semantic ID independent of Three.js / GLB mesh names.
 */
export const BARABAI_BLOCK_01 = {
  districtId: 'district_barabai_central',
  blockId: 'block_barabai_01',
  name: 'Simpang Barabai Commercial Block 01',

  heroCornerBuilding: {
    id: 'bldg_corner_central_01',
    label: 'Central Corner Ruko (3F)',
    assetId: 'building_corner_central_01' as AssetId,
    position: [-11.8, curbH, -11.8] as [number, number, number],
    rotationY: 0,
  },

  traditionalComplex: {
    id: 'bldg_traditional_banjar_01',
    label: 'Banjar Pitched Roof Complex',
    assetId: 'building_traditional_banjar_01' as AssetId,
    position: [-25.8, curbH, -10.4] as [number, number, number],
    rotationY: 0,
  },

  warungAnchor: {
    id: 'bldg_warung_apam_01',
    label: 'Warung & Gerobak Apam Barabai',
    assetId: 'building_warung_apam_01' as AssetId,
    position: [11.6, curbH, 10.6] as [number, number, number],
    rotationY: Math.PI,
  },

  riverBridge: {
    id: 'infra_bridge_west_01',
    label: 'Barabai West River Truss Bridge',
    assetId: 'bridge_river_truss_01' as AssetId,
    position: [-37.2, 0, 0] as [number, number, number],
    rotationY: 0,
  },

  tuguMonument: {
    id: 'landmark_tugu_anggang_01',
    label: 'Taman Tugu Burung Anggang',
    assetId: 'landmark_tugu_anggang_01' as AssetId,
    position: [-49.2, 0.02, 7.6] as [number, number, number],
    rotationY: Math.PI * 0.68,
    scale: 0.72,
  },

  riverJetty: {
    id: 'infra_river_jetty_01',
    label: 'Dermaga Kelotok & Lanting Barabai',
    assetId: 'prop_river_jetty_01' as AssetId,
    position: [-33.15, WORLD_UNITS.waterSurfaceY + 0.04, 13.5] as [
      number,
      number,
      number,
    ],
    rotationY: 0,
  },

  riverStiltHouses: [
    {
      id: 'bldg_river_house_nw_01',
      label: 'Rumah Panggung Tepi Sungai (NW)',
      assetId: 'building_house_banjar_stilt_01',
      position: [-48.2, 0, -14.2],
      rotationY: Math.PI / 2,
      scale: [1.14, 1.04, 0.95],
    },
    {
      id: 'bldg_river_house_sw_01',
      label: 'Rumah Panggung Tepi Sungai (SW)',
      assetId: 'building_house_banjar_stilt_01',
      position: [-47.4, 0, 14.8],
      rotationY: Math.PI / 2 + 0.08,
      scale: [0.86, 0.92, 0.9],
    },
    {
      id: 'bldg_river_house_nw_02',
      label: 'Rumah Seberang Jembatan (Barat Laut)',
      assetId: 'building_house_banjar_stilt_01',
      position: [-58.5, 0, -10.8],
      rotationY: 0,
      scale: [1.0, 0.96, 0.92],
    },
    {
      id: 'bldg_river_house_sw_02',
      label: 'Rumah Seberang Jembatan (Barat Daya)',
      assetId: 'building_house_banjar_stilt_01',
      position: [-59.0, 0, 11.2],
      rotationY: Math.PI,
      scale: [0.94, 0.94, 0.92],
    },
    {
      id: 'bldg_river_house_nw_03',
      label: 'Rumah Panggung Tepi Sungai (Utara)',
      assetId: 'building_house_banjar_stilt_01',
      position: [-48.0, 0, -32.0],
      rotationY: Math.PI / 2 + 0.05,
      scale: [1.0, 0.94, 0.92],
    },
    {
      id: 'bldg_river_house_sw_03',
      label: 'Rumah Panggung Tepi Sungai (Selatan)',
      assetId: 'building_house_banjar_stilt_01',
      position: [-49.0, 0, 38.0],
      rotationY: Math.PI / 2 - 0.04,
      scale: [0.9, 0.92, 0.9],
    },
  ] satisfies PlacedBuildingSpec[],

  parkedBentor: {
    id: 'veh_bentor_warung_01',
    label: 'Parked Electric Bentor',
    assetId: 'vehicle_bentor_barabai_01' as AssetId,
    position: [12.6, curbH, 6.4] as [number, number, number],
    rotationY: Math.PI / 2,
  },

  riverBuoys: [
    {
      id: 'infra_river_buoy_north_01',
      assetId: 'prop_river_buoy_01',
      position: [-35.8, WORLD_UNITS.waterSurfaceY + 0.02, -14.0],
      rotationY: 0.4,
    },
    {
      id: 'infra_river_buoy_south_01',
      assetId: 'prop_river_buoy_01',
      position: [-35.8, WORLD_UNITS.waterSurfaceY + 0.02, 23.5],
      rotationY: 2.1,
    },
  ] satisfies PlacedPropSpec[],

  utilityPoles: [
    {
      id: 'prop_pole_nw_01',
      assetId: 'prop_utility_pole_pln_01',
      position: [-21.05, curbH, -4.65],
      rotationY: Math.PI / 2,
    },
    {
      id: 'prop_pole_sw_01',
      assetId: 'prop_utility_pole_pln_01',
      position: [-21.05, curbH, 4.65],
      rotationY: Math.PI / 2,
    },
    {
      id: 'prop_pole_ne_01',
      assetId: 'prop_utility_pole_pln_01',
      position: [19.2, curbH, -4.65],
      rotationY: Math.PI / 2,
    },
    {
      id: 'prop_pole_se_01',
      assetId: 'prop_utility_pole_pln_01',
      position: [19.2, curbH, 4.65],
      rotationY: Math.PI / 2,
    },
  ] satisfies PlacedPropSpec[],

  modularShoplots: [
    {
      id: 'bldg_shoplot_sw_01',
      label: 'West Koi Billboard Ruko (2F)',
      assetId: 'building_shoplot_shell_01',
      position: [-12.0, curbH, 12.0],
      rotationY: Math.PI / 2,
      wallColor: MATERIAL_TOKENS.concreteCool.color,
      awningColor: MATERIAL_TOKENS.roofRust.color,
    },
    {
      id: 'bldg_shoplot_sw_west_01',
      label: 'Northwest Riverfront Pitched Ruko',
      assetId: 'building_ruko_pitched_01',
      position: [-22.5, curbH, -49.0],
      rotationY: 0,
      scale: [0.84, 0.78, 0.82],
      wallColor: MATERIAL_TOKENS.plasterCream.color,
      awningColor: MATERIAL_TOKENS.roofRust.color,
    },
    {
      id: 'bldg_shoplot_nw_north_01',
      label: 'Northwest Corridor Pitched Ruko A',
      assetId: 'building_ruko_pitched_01',
      position: [-11.8, curbH, -29.2],
      rotationY: Math.PI / 2,
      scale: [0.86, 0.88, 0.88],
      wallColor: MATERIAL_TOKENS.plasterWarm.color,
      awningColor: MATERIAL_TOKENS.awningTeal.color,
    },
    {
      id: 'bldg_shoplot_nw_north_02',
      label: 'Northwest Corridor Pitched Ruko B',
      assetId: 'building_ruko_pitched_01',
      position: [-11.8, curbH, -40.2],
      rotationY: Math.PI / 2,
      scale: [0.82, 0.82, 0.86],
      wallColor: MATERIAL_TOKENS.concreteCool.color,
      awningColor: MATERIAL_TOKENS.roofRust.color,
    },
    {
      id: 'bldg_shoplot_ne_01',
      label: 'East Koi Billboard Ruko (2F)',
      assetId: 'building_shoplot_shell_01',
      position: [12.0, curbH, -11.8],
      rotationY: 0,
      wallColor: MATERIAL_TOKENS.plasterWarm.color,
      awningColor: MATERIAL_TOKENS.awningTeal.color,
    },
    {
      id: 'bldg_shoplot_ne_north_01',
      label: 'Northeast Corridor Pitched Ruko',
      assetId: 'building_ruko_pitched_01',
      position: [12.0, curbH, -24.4],
      rotationY: -Math.PI / 2,
      scale: [0.84, 0.86, 0.86],
      wallColor: MATERIAL_TOKENS.plasterCream.color,
      awningColor: MATERIAL_TOKENS.awningTeal.color,
    },
    {
      id: 'bldg_shoplot_ne_north_02',
      label: 'Northeast Corridor Pitched Ruko B',
      assetId: 'building_ruko_pitched_01',
      position: [12.0, curbH, -36.0],
      rotationY: -Math.PI / 2,
      scale: [0.82, 0.84, 0.86],
      wallColor: MATERIAL_TOKENS.plasterWarm.color,
      awningColor: MATERIAL_TOKENS.roofRust.color,
    },
    {
      id: 'bldg_shoplot_ne_east_01',
      label: 'Northeast Avenue Pitched Ruko',
      assetId: 'building_ruko_pitched_01',
      position: [24.6, curbH, -11.8],
      rotationY: 0,
      scale: [0.82, 0.82, 0.84],
      wallColor: MATERIAL_TOKENS.plasterCream.color,
      awningColor: MATERIAL_TOKENS.roofRust.color,
    },
    {
      id: 'bldg_shoplot_se_01',
      label: 'Southeast Pitched-Roof Ruko (2F)',
      assetId: 'building_ruko_pitched_01',
      position: [22.8, curbH, 13.6],
      rotationY: Math.PI,
      scale: [0.88, 0.78, 0.86],
      wallColor: MATERIAL_TOKENS.plasterCream.color,
      awningColor: MATERIAL_TOKENS.roofRust.color,
    },
  ] satisfies PlacedBuildingSpec[],

  streetLamps: [
    {
      id: 'prop_lamp_nw_01',
      assetId: 'street_lamp_tropical_01',
      position: [-4.32, curbH, -13.8],
      rotationY: 0,
    },
    {
      id: 'prop_lamp_se_01',
      assetId: 'street_lamp_tropical_01',
      position: [4.45, curbH, 17.2],
      rotationY: Math.PI,
    },
    {
      id: 'prop_lamp_ne_01',
      assetId: 'street_lamp_tropical_01',
      position: [11.8, curbH, -4.45],
      rotationY: -Math.PI / 2,
    },
    {
      id: 'prop_lamp_sw_01',
      assetId: 'street_lamp_tropical_01',
      position: [-11.8, curbH, 4.45],
      rotationY: Math.PI / 2,
    },
    {
      id: 'prop_lamp_west_bridge_01',
      assetId: 'street_lamp_tropical_01',
      position: [-29.8, curbH, -4.55],
      rotationY: -Math.PI / 2,
    },
    {
      id: 'prop_lamp_west_bridge_02',
      assetId: 'street_lamp_tropical_01',
      position: [-29.8, curbH, 4.55],
      rotationY: Math.PI / 2,
    },
    {
      id: 'prop_lamp_river_east_n_01',
      assetId: 'street_lamp_tropical_01',
      position: [-30.4, curbH, -18.5],
      rotationY: Math.PI,
    },
    {
      id: 'prop_lamp_river_east_s_01',
      assetId: 'street_lamp_tropical_01',
      position: [-30.4, curbH, 19.2],
      rotationY: Math.PI,
    },
    {
      id: 'prop_lamp_river_west_n_01',
      assetId: 'street_lamp_tropical_01',
      position: [-46.2, 0, -11.8],
      rotationY: 0,
    },
    {
      id: 'prop_lamp_river_west_s_01',
      assetId: 'street_lamp_tropical_01',
      position: [-46.2, 0, 11.8],
      rotationY: 0,
    },
    {
      id: 'prop_lamp_east_road_01',
      assetId: 'street_lamp_tropical_01',
      position: [29.8, curbH, 4.55],
      rotationY: Math.PI / 2,
    },
    {
      id: 'prop_lamp_east_road_02',
      assetId: 'street_lamp_tropical_01',
      position: [29.8, curbH, -4.55],
      rotationY: -Math.PI / 2,
    },
  ] satisfies PlacedPropSpec[],

  trafficSignals: [
    {
      id: 'prop_signal_nw_01',
      assetId: 'prop_traffic_signal_01',
      position: [-4.35, curbH, -9.2],
      rotationY: 0,
      signalPhase: 'green',
    },
    {
      id: 'prop_signal_se_01',
      assetId: 'prop_traffic_signal_01',
      position: [4.55, curbH, 9.2],
      rotationY: Math.PI,
      signalPhase: 'green',
    },
    {
      id: 'prop_signal_ne_01',
      assetId: 'prop_traffic_signal_01',
      position: [9.4, curbH, -4.45],
      rotationY: -Math.PI / 2,
      signalPhase: 'red',
    },
    {
      id: 'prop_signal_sw_01',
      assetId: 'prop_traffic_signal_01',
      position: [-9.2, curbH, 4.45],
      rotationY: Math.PI / 2,
      signalPhase: 'red',
    },
  ] satisfies PlacedPropSpec[],

  utilityProps: [
    {
      id: 'prop_pln_se_01',
      assetId: 'prop_pln_substation_01',
      position: [25.2, curbH, 16.4],
      rotationY: Math.PI / 2,
    },
    {
      id: 'prop_pln_sw_01',
      assetId: 'prop_pln_substation_01',
      position: [-29.4, curbH, 18.2],
      rotationY: Math.PI / 2,
    },
  ] satisfies PlacedPropSpec[],

  trees: [
    {
      id: 'tree_palm_nw_01',
      assetId: 'tree_tropical_palm_01',
      position: [-27.8, curbH, -19.2],
      rotationY: 0.4,
      scale: 0.88,
    },
    {
      id: 'tree_ketapang_river_bend_01',
      assetId: 'tree_tropical_ketapang_01',
      position: [-21.8, 0, -37.5],
      rotationY: 1.5,
      scale: 1.15,
    },
    {
      id: 'tree_palm_sw_01',
      assetId: 'tree_tropical_palm_01',
      position: [-27.6, 0, 21.8],
      rotationY: 1.1,
      scale: 0.92,
    },
    {
      id: 'tree_ketapang_sw_02',
      assetId: 'tree_tropical_ketapang_01',
      position: [-20.8, 0, 24.8],
      rotationY: 2.2,
      scale: 1.02,
    },
    {
      id: 'tree_ketapang_ne_01',
      assetId: 'tree_tropical_ketapang_01',
      position: [22.5, 0, -24.2],
      rotationY: 0.9,
      scale: 1.02,
    },
    {
      id: 'tree_palm_ne_02',
      assetId: 'tree_tropical_palm_01',
      position: [23.5, 0, -22.5],
      rotationY: 2.6,
      scale: 0.92,
    },
    {
      id: 'tree_palm_se_01',
      assetId: 'tree_tropical_palm_01',
      position: [26.2, 0, 22.4],
      rotationY: 0.2,
      scale: 0.96,
    },
    {
      id: 'tree_ketapang_se_02',
      assetId: 'tree_tropical_ketapang_01',
      position: [8.8, 0, 24.6],
      rotationY: 1.7,
      scale: 0.95,
    },
    {
      id: 'tree_palm_river_west_01',
      assetId: 'tree_tropical_palm_01',
      position: [-46.2, 0, -23.5],
      rotationY: 0.8,
      scale: 1.05,
    },
    {
      id: 'tree_ketapang_river_west_02',
      assetId: 'tree_tropical_ketapang_01',
      position: [-46.5, 0, 24.2],
      rotationY: 2.9,
      scale: 1.08,
    },
  ] satisfies PlacedTreeSpec[],

  drainageGrates: [
    { id: 'drain_nw_01', position: [-10.5, curbH + 0.008, -4.18], rotationY: 0 },
    { id: 'drain_nw_02', position: [-4.18, curbH + 0.008, -11.5], rotationY: Math.PI / 2 },
    { id: 'drain_ne_01', position: [11.2, curbH + 0.008, -4.18], rotationY: 0 },
    { id: 'drain_sw_01', position: [-10.5, curbH + 0.008, 4.18], rotationY: 0 },
    { id: 'drain_se_01', position: [11.2, curbH + 0.008, 4.18], rotationY: 0 },
    { id: 'drain_se_02', position: [4.18, curbH + 0.008, 11.5], rotationY: Math.PI / 2 },
  ] satisfies DrainageGrateSpec[],
} as const;
