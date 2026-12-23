import { create } from 'zustand';
import { detectRecommendedQualityTier } from '../scene/performance/qualityProfile';
import { localStorageAdapter } from '../storage/localStorageAdapter';
import type { StorageAdapter } from '../storage/storageAdapter';
import type {
  ActivePanel,
  AssetSourceMode,
  CameraPresetId,
  EnvironmentPreset,
  GrayboxRenderMode,
  PerfSnapshot,
  PersistedAppPreferences,
  QualityTier,
  StorageStatus,
} from '../types/app';

export const PREFERENCES_STORAGE_KEY = 'preferences';

export const DEFAULT_PREFERENCES: PersistedAppPreferences = {
  environmentPreset: 'dusk',
  cameraPreset: 'birdsEye',
  grayboxMode: 'stylized',
  assetSourceMode: 'glb',
  qualityTier: detectRecommendedQualityTier(),
  livingAmbience: true,
  rainEnabled: false,
  showGrid: false,
  activePanel: 'info',
};

const VALID_PRESETS: ReadonlySet<string> = new Set(['day', 'dusk', 'night']);
const VALID_CAMERAS: ReadonlySet<string> = new Set([
  'birdsEye',
  'cornerHero',
  'streetLevel',
  'riverEdge',
]);
const VALID_GRAYBOX_MODES: ReadonlySet<string> = new Set(['stylized', 'clay']);
const VALID_ASSET_MODES: ReadonlySet<string> = new Set(['glb', 'graybox']);
const VALID_QUALITY_TIERS: ReadonlySet<string> = new Set(['high', 'balanced']);
const VALID_PANELS: ReadonlySet<string> = new Set(['none', 'info']);

/**
 * Validates and gently upgrades Phase 01 preferences payloads so older keys
 * seamlessly inherit Phase 02 defaults without dropping valid user settings.
 */
function parsePersistedPreferences(
  value: unknown,
): PersistedAppPreferences | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const candidate = value as Record<string, unknown>;

  if (
    typeof candidate.environmentPreset !== 'string' ||
    !VALID_PRESETS.has(candidate.environmentPreset) ||
    typeof candidate.showGrid !== 'boolean'
  ) {
    return null;
  }

  const cameraPreset: CameraPresetId =
    typeof candidate.cameraPreset === 'string' &&
    VALID_CAMERAS.has(candidate.cameraPreset)
      ? (candidate.cameraPreset as CameraPresetId)
      : DEFAULT_PREFERENCES.cameraPreset;

  const grayboxMode: GrayboxRenderMode =
    typeof candidate.grayboxMode === 'string' &&
    VALID_GRAYBOX_MODES.has(candidate.grayboxMode)
      ? (candidate.grayboxMode as GrayboxRenderMode)
      : DEFAULT_PREFERENCES.grayboxMode;

  const assetSourceMode: AssetSourceMode =
    typeof candidate.assetSourceMode === 'string' &&
    VALID_ASSET_MODES.has(candidate.assetSourceMode)
      ? (candidate.assetSourceMode as AssetSourceMode)
      : DEFAULT_PREFERENCES.assetSourceMode;

  const qualityTier: QualityTier =
    typeof candidate.qualityTier === 'string' &&
    VALID_QUALITY_TIERS.has(candidate.qualityTier)
      ? (candidate.qualityTier as QualityTier)
      : DEFAULT_PREFERENCES.qualityTier;

  const livingAmbience: boolean =
    typeof candidate.livingAmbience === 'boolean'
      ? candidate.livingAmbience
      : DEFAULT_PREFERENCES.livingAmbience;

  const rainEnabled: boolean =
    typeof candidate.rainEnabled === 'boolean'
      ? candidate.rainEnabled
      : DEFAULT_PREFERENCES.rainEnabled;

  const activePanel: ActivePanel =
    typeof candidate.activePanel === 'string' &&
    VALID_PANELS.has(candidate.activePanel)
      ? (candidate.activePanel as ActivePanel)
      : DEFAULT_PREFERENCES.activePanel;

  return {
    environmentPreset: candidate.environmentPreset as EnvironmentPreset,
    cameraPreset,
    grayboxMode,
    assetSourceMode,
    qualityTier,
    livingAmbience,
    rainEnabled,
    showGrid: candidate.showGrid,
    activePanel,
  };
}

export interface AppState extends PersistedAppPreferences {
  storageStatus: StorageStatus;
  sceneMounted: boolean;
  cameraTransitionNonce: number;
  perfSnapshot: PerfSnapshot | null;
  setEnvironmentPreset: (preset: EnvironmentPreset) => void;
  setCameraPreset: (preset: CameraPresetId) => void;
  setGrayboxMode: (mode: GrayboxRenderMode) => void;
  setAssetSourceMode: (mode: AssetSourceMode) => void;
  setQualityTier: (tier: QualityTier) => void;
  toggleLivingAmbience: () => void;
  toggleRain: () => void;
  toggleGrid: () => void;
  setActivePanel: (panel: ActivePanel) => void;
  setSceneMounted: (mounted: boolean) => void;
  setPerfSnapshot: (snapshot: PerfSnapshot) => void;
  resetPreferences: () => void;
}

export function createAppStore(adapter: StorageAdapter = localStorageAdapter) {
  const available = adapter.isAvailable();
  const rawStored = available
    ? adapter.get<unknown>(PREFERENCES_STORAGE_KEY)
    : null;
  const hydrated = parsePersistedPreferences(rawStored);

  const initialPreferences: PersistedAppPreferences =
    hydrated ?? DEFAULT_PREFERENCES;

  const extractDurable = (state: AppState): PersistedAppPreferences => ({
    environmentPreset: state.environmentPreset,
    cameraPreset: state.cameraPreset,
    grayboxMode: state.grayboxMode,
    assetSourceMode: state.assetSourceMode,
    qualityTier: state.qualityTier,
    livingAmbience: state.livingAmbience,
    rainEnabled: state.rainEnabled,
    showGrid: state.showGrid,
    activePanel: state.activePanel,
  });

  const persistPreferences = (
    prefs: PersistedAppPreferences,
  ): StorageStatus => {
    const result = adapter.set(PREFERENCES_STORAGE_KEY, prefs);
    if (result.ok) {
      return 'ready';
    }
    if (
      result.error === 'quota_exceeded' ||
      result.error === 'payload_too_large'
    ) {
      return 'quota_warning';
    }
    return 'fallback';
  };

  return create<AppState>((set, get) => ({
    ...initialPreferences,
    storageStatus: available ? 'ready' : 'fallback',
    sceneMounted: true,
    cameraTransitionNonce: 0,
    perfSnapshot: null,

    setEnvironmentPreset: (preset) => {
      const next: PersistedAppPreferences = {
        ...extractDurable(get()),
        environmentPreset: preset,
      };
      const storageStatus = persistPreferences(next);
      set({ environmentPreset: preset, storageStatus });
    },

    setCameraPreset: (preset) => {
      const next: PersistedAppPreferences = {
        ...extractDurable(get()),
        cameraPreset: preset,
      };
      const storageStatus = persistPreferences(next);
      set((state) => ({
        cameraPreset: preset,
        cameraTransitionNonce: state.cameraTransitionNonce + 1,
        storageStatus,
      }));
    },

    setGrayboxMode: (mode) => {
      const next: PersistedAppPreferences = {
        ...extractDurable(get()),
        grayboxMode: mode,
      };
      const storageStatus = persistPreferences(next);
      set({ grayboxMode: mode, storageStatus });
    },

    setAssetSourceMode: (mode) => {
      const next: PersistedAppPreferences = {
        ...extractDurable(get()),
        assetSourceMode: mode,
      };
      const storageStatus = persistPreferences(next);
      set({ assetSourceMode: mode, storageStatus });
    },

    setQualityTier: (tier) => {
      const next: PersistedAppPreferences = {
        ...extractDurable(get()),
        qualityTier: tier,
      };
      const storageStatus = persistPreferences(next);
      set({ qualityTier: tier, storageStatus });
    },

    toggleLivingAmbience: () => {
      const nextAmbience = !get().livingAmbience;
      const next: PersistedAppPreferences = {
        ...extractDurable(get()),
        livingAmbience: nextAmbience,
      };
      const storageStatus = persistPreferences(next);
      set({ livingAmbience: nextAmbience, storageStatus });
    },

    toggleRain: () => {
      const nextRain = !get().rainEnabled;
      const next: PersistedAppPreferences = {
        ...extractDurable(get()),
        rainEnabled: nextRain,
      };
      const storageStatus = persistPreferences(next);
      set({ rainEnabled: nextRain, storageStatus });
    },

    toggleGrid: () => {
      const nextGrid = !get().showGrid;
      const next: PersistedAppPreferences = {
        ...extractDurable(get()),
        showGrid: nextGrid,
      };
      const storageStatus = persistPreferences(next);
      set({ showGrid: nextGrid, storageStatus });
    },

    setActivePanel: (panel) => {
      const next: PersistedAppPreferences = {
        ...extractDurable(get()),
        activePanel: panel,
      };
      const storageStatus = persistPreferences(next);
      set({ activePanel: panel, storageStatus });
    },

    setSceneMounted: (mounted) => {
      // Transient lifecycle state: intentionally never persisted
      set({ sceneMounted: mounted });
    },

    setPerfSnapshot: (snapshot) => {
      // Throttled 1 Hz telemetry: intentionally never persisted
      set({ perfSnapshot: snapshot });
    },

    resetPreferences: () => {
      adapter.remove(PREFERENCES_STORAGE_KEY);
      const storageStatus = persistPreferences(DEFAULT_PREFERENCES);
      set((state) => ({
        ...DEFAULT_PREFERENCES,
        cameraTransitionNonce: state.cameraTransitionNonce + 1,
        storageStatus,
      }));
    },
  }));
}

export const useAppStore = createAppStore();
