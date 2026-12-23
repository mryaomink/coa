export type EnvironmentPreset = 'day' | 'dusk' | 'night';

export type CameraPresetId =
  | 'birdsEye'
  | 'cornerHero'
  | 'streetLevel'
  | 'riverEdge';

export type GrayboxRenderMode = 'stylized' | 'clay';

export type AssetSourceMode = 'glb' | 'graybox';

export type QualityTier = 'high' | 'balanced';

export type ActivePanel = 'none' | 'info';

export type StorageStatus = 'ready' | 'fallback' | 'quota_warning';

export interface PerfSnapshot {
  fps: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

export interface PersistedAppPreferences {
  environmentPreset: EnvironmentPreset;
  cameraPreset: CameraPresetId;
  grayboxMode: GrayboxRenderMode;
  assetSourceMode: AssetSourceMode;
  qualityTier: QualityTier;
  livingAmbience: boolean;
  rainEnabled: boolean;
  showGrid: boolean;
  activePanel: ActivePanel;
}

export interface StorageEnvelope<T> {
  version: number;
  updatedAt: string;
  data: T;
}

export type StorageErrorCode =
  | 'quota_exceeded'
  | 'payload_too_large'
  | 'unavailable'
  | 'serialization_error';

export interface StorageWriteResult {
  ok: boolean;
  error?: StorageErrorCode;
}
