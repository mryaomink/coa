export type AssetCategory =
  | 'advertising'
  | 'street_furniture'
  | 'building'
  | 'infrastructure'
  | 'vegetation'
  | 'vehicle'
  | 'landmark';

export type AssetId =
  | 'ad_kiosk_vertical_01'
  | 'ad_billboard_rooftop_01'
  | 'ad_billboard_roadside_01'
  | 'street_lamp_tropical_01'
  | 'building_shoplot_shell_01'
  | 'building_corner_central_01'
  | 'building_traditional_banjar_01'
  | 'building_warung_apam_01'
  | 'bridge_river_truss_01'
  | 'prop_traffic_signal_01'
  | 'prop_pln_substation_01'
  | 'tree_tropical_ketapang_01'
  | 'tree_tropical_palm_01'
  | 'vehicle_bus_barabai_01'
  | 'vehicle_sedan_city_01'
  | 'vehicle_bentor_barabai_01'
  | 'vehicle_kelotok_barabai_01'
  | 'landmark_tugu_anggang_01'
  | 'prop_utility_pole_pln_01'
  | 'prop_river_jetty_01'
  | 'prop_river_buoy_01'
  | 'building_ruko_pitched_01'
  | 'building_house_banjar_stilt_01';

export interface AssetManifestEntry {
  id: AssetId;
  name: string;
  file: string;
  category: AssetCategory;
  district: string;
  pipelineStage: string;
  dimensionsMeters: {
    width: number;
    depth: number;
    height: number;
  };
  pivot: string;
  forwardAxis: string;
  materialSlots: string[];
  dynamicSurfaceMeshes: string[];
  lodPolicy: string;
  textureReferences: string[];
  sourceProject: Record<string, string | undefined>;
  license: string;
  provenance: string;
  triangleCount: number;
  fileSizeBytes: number;
  validationStatus: string;
}

export interface AssetManifest {
  manifestVersion: string;
  project: string;
  phase: string;
  generatedAt: string;
  conventions: {
    units: string;
    upAxis: string;
    forwardAxis: string;
    pivot: string;
    compressionPolicy: string;
  };
  runtimeBoundary: {
    requiresScultaAtRuntime: boolean;
    requiresBlenderAtRuntime: boolean;
    requiresGeoMeshyAtRuntime: boolean;
  };
  licenseNotes: Record<string, string>;
  assets: AssetManifestEntry[];
}

export const PHASE03_GLB_URLS: Record<AssetId, string> = {
  ad_kiosk_vertical_01: '/assets/models/ad_kiosk_vertical_01.glb',
  ad_billboard_rooftop_01: '/assets/models/ad_billboard_rooftop_01.glb',
  ad_billboard_roadside_01: '/assets/models/ad_billboard_roadside_01.glb',
  street_lamp_tropical_01: '/assets/models/street_lamp_tropical_01.glb',
  building_shoplot_shell_01: '/assets/models/building_shoplot_shell_01.glb',
  building_corner_central_01: '/assets/models/building_corner_central_01.glb',
  building_traditional_banjar_01: '/assets/models/building_traditional_banjar_01.glb',
  building_warung_apam_01: '/assets/models/building_warung_apam_01.glb',
  bridge_river_truss_01: '/assets/models/bridge_river_truss_01.glb',
  prop_traffic_signal_01: '/assets/models/prop_traffic_signal_01.glb',
  prop_pln_substation_01: '/assets/models/prop_pln_substation_01.glb',
  tree_tropical_ketapang_01: '/assets/models/tree_tropical_ketapang_01.glb',
  tree_tropical_palm_01: '/assets/models/tree_tropical_palm_01.glb',
  vehicle_bus_barabai_01: '/assets/models/vehicle_bus_barabai_01.glb',
  vehicle_sedan_city_01: '/assets/models/vehicle_sedan_city_01.glb',
  vehicle_bentor_barabai_01: '/assets/models/vehicle_bentor_barabai_01.glb',
  vehicle_kelotok_barabai_01: '/assets/models/vehicle_kelotok_barabai_01.glb',
  landmark_tugu_anggang_01: '/assets/models/landmark_tugu_anggang_01.glb',
  prop_utility_pole_pln_01: '/assets/models/prop_utility_pole_pln_01.glb',
  prop_river_jetty_01: '/assets/models/prop_river_jetty_01.glb',
  prop_river_buoy_01: '/assets/models/prop_river_buoy_01.glb',
  building_ruko_pitched_01: '/assets/models/building_ruko_pitched_01.glb',
  building_house_banjar_stilt_01: '/assets/models/building_house_banjar_stilt_01.glb',
};
