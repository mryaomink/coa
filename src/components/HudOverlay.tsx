import { Suspense, lazy } from 'react';
import { AD_SLOT_CATALOG } from '../scene/advertising/adSlotCatalog';
import {
  CAMERA_PRESETS,
  CAMERA_PRESET_ORDER,
} from '../scene/visual/visualTokens';
import { useAdvertisingStore } from '../stores/useAdvertisingStore';
import { useAppStore } from '../stores/useAppStore';
import { useCameraStore } from '../stores/useCameraStore';
import { useCityStore } from '../stores/useCityStore';
import { AdSlotInspector } from './AdSlotInspector';
import { CityExplorerDrawer } from './CityExplorerDrawer';
import type {
  AssetSourceMode,
  EnvironmentPreset,
  GrayboxRenderMode,
} from '../types/app';

const LazyCampaignPlatformDrawer = lazy(() =>
  import('./CampaignPlatformDrawer').then((m) => ({
    default: m.CampaignPlatformDrawer,
  })),
);

const LIGHTING_OPTIONS: readonly { id: EnvironmentPreset; label: string }[] = [
  { id: 'day', label: 'Day' },
  { id: 'dusk', label: 'Dusk' },
  { id: 'night', label: 'Night' },
];

const GRAYBOX_MODES: readonly { id: GrayboxRenderMode; label: string }[] = [
  { id: 'stylized', label: 'Stylized' },
  { id: 'clay', label: 'Clay' },
];

const ASSET_MODES: readonly { id: AssetSourceMode; label: string }[] = [
  { id: 'glb', label: 'GLB Kit' },
  { id: 'graybox', label: 'Graybox' },
];

export function HudOverlay() {
  const environmentPreset = useAppStore((state) => state.environmentPreset);
  const cameraPreset = useAppStore((state) => state.cameraPreset);
  const grayboxMode = useAppStore((state) => state.grayboxMode);
  const assetSourceMode = useAppStore((state) => state.assetSourceMode);
  const qualityTier = useAppStore((state) => state.qualityTier);
  const livingAmbience = useAppStore((state) => state.livingAmbience);
  const rainEnabled = useAppStore((state) => state.rainEnabled);
  const showGrid = useAppStore((state) => state.showGrid);
  const activePanel = useAppStore((state) => state.activePanel);
  const storageStatus = useAppStore((state) => state.storageStatus);
  const sceneMounted = useAppStore((state) => state.sceneMounted);
  const perfSnapshot = useAppStore((state) => state.perfSnapshot);
  const inspectorOpen = useAdvertisingStore((state) => state.inspectorOpen);
  const setInspectorOpen = useAdvertisingStore(
    (state) => state.setInspectorOpen,
  );
  const platformOpen = useAdvertisingStore((state) => state.platformOpen);
  const setPlatformOpen = useAdvertisingStore((state) => state.setPlatformOpen);
  const activeRole = useAdvertisingStore((state) => state.activeRole);
  const activeCampaignCount = useAdvertisingStore(
    (state) => state.campaigns.filter((c) => c.status === 'active').length,
  );
  const savedAdCount = useAdvertisingStore(
    (state) => Object.keys(state.assignments).length,
  );
  const explorerOpen = useCameraStore((state) => state.explorerOpen);
  const setExplorerOpen = useCameraStore((state) => state.setExplorerOpen);
  const selectedEntity = useCameraStore((state) => state.selectedEntity);
  const blockStates = useCityStore((state) => state.blockStates);

  const setEnvironmentPreset = useAppStore(
    (state) => state.setEnvironmentPreset,
  );
  const setCameraPreset = useAppStore((state) => state.setCameraPreset);
  const setGrayboxMode = useAppStore((state) => state.setGrayboxMode);
  const setAssetSourceMode = useAppStore((state) => state.setAssetSourceMode);
  const setQualityTier = useAppStore((state) => state.setQualityTier);
  const toggleLivingAmbience = useAppStore(
    (state) => state.toggleLivingAmbience,
  );
  const toggleRain = useAppStore((state) => state.toggleRain);
  const toggleGrid = useAppStore((state) => state.toggleGrid);
  const setActivePanel = useAppStore((state) => state.setActivePanel);
  const setSceneMounted = useAppStore((state) => state.setSceneMounted);
  const resetPreferences = useAppStore((state) => state.resetPreferences);

  const toggleInfoPanel = () => {
    setActivePanel(activePanel === 'info' ? 'none' : 'info');
  };

  const currentCameraInfo = CAMERA_PRESETS[cameraPreset];

  return (
    <div className="hud-root">
      <header className="hud-topbar">
        <div className="hud-brand">
          <span className="hud-badge">COA</span>
          <div>
            <h1 className="hud-title">City of Advertising</h1>
            <p className="hud-subtitle">
              v1.0 Release Candidate · {activeRole}
            </p>
          </div>
        </div>

        <div
          className="hud-controls"
          role="toolbar"
          aria-label="Visual system review controls"
        >
          <div className="hud-segment" role="group" aria-label="Camera presets">
            {CAMERA_PRESET_ORDER.map((presetId) => {
              const preset = CAMERA_PRESETS[presetId];
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={
                    cameraPreset === preset.id
                      ? 'hud-btn hud-btn-active'
                      : 'hud-btn'
                  }
                  aria-pressed={cameraPreset === preset.id}
                  title={preset.description}
                  onClick={() => setCameraPreset(preset.id)}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div
            className="hud-segment"
            role="group"
            aria-label="Lighting presets"
          >
            {LIGHTING_OPTIONS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={
                  environmentPreset === preset.id
                    ? 'hud-btn hud-btn-active'
                    : 'hud-btn'
                }
                aria-pressed={environmentPreset === preset.id}
                onClick={() => setEnvironmentPreset(preset.id)}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="hud-segment" role="group" aria-label="Asset source">
            {ASSET_MODES.map((mode) => (
              <button
                key={mode.id}
                type="button"
                className={
                  assetSourceMode === mode.id
                    ? 'hud-btn hud-btn-active'
                    : 'hud-btn'
                }
                aria-pressed={assetSourceMode === mode.id}
                onClick={() => setAssetSourceMode(mode.id)}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <div className="hud-segment" role="group" aria-label="Graybox shading">
            {GRAYBOX_MODES.map((mode) => (
              <button
                key={mode.id}
                type="button"
                className={
                  grayboxMode === mode.id ? 'hud-btn hud-btn-active' : 'hud-btn'
                }
                aria-pressed={grayboxMode === mode.id}
                onClick={() => setGrayboxMode(mode.id)}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="hud-btn"
            onClick={() =>
              setQualityTier(qualityTier === 'high' ? 'balanced' : 'high')
            }
            title="Switch between High (desktop 2K shadows) and Balanced (mobile 1K shadows)"
          >
            {qualityTier === 'high' ? 'Quality: High' : 'Quality: Bal'}
          </button>

          <button
            type="button"
            className={livingAmbience ? 'hud-btn hud-btn-active' : 'hud-btn'}
            aria-pressed={livingAmbience}
            onClick={toggleLivingAmbience}
            title="Toggle moving street traffic, drifting clouds, and river kelotok"
          >
            Ambience
          </button>

          <button
            type="button"
            className={rainEnabled ? 'hud-btn hud-btn-active' : 'hud-btn'}
            aria-pressed={rainEnabled}
            onClick={toggleRain}
            title="Toggle optional tropical rain drizzle"
          >
            Rain
          </button>

          <button
            type="button"
            className={showGrid ? 'hud-btn hud-btn-active' : 'hud-btn'}
            aria-pressed={showGrid}
            onClick={toggleGrid}
          >
            Grid
          </button>

          <button
            type="button"
            className="hud-btn"
            onClick={() => setSceneMounted(!sceneMounted)}
            title="Verify clean WebGL mount/unmount lifecycle"
          >
            {sceneMounted ? 'Unmount 3D' : 'Mount 3D'}
          </button>

          <button
            type="button"
            className={explorerOpen ? 'hud-btn hud-btn-active' : 'hud-btn'}
            aria-expanded={explorerOpen}
            onClick={() => setExplorerOpen(!explorerOpen)}
          >
            Explore
          </button>

          <button
            type="button"
            className={platformOpen ? 'hud-btn hud-btn-active' : 'hud-btn'}
            aria-expanded={platformOpen}
            onClick={() => setPlatformOpen(!platformOpen)}
          >
            Platform ({activeCampaignCount} live)
          </button>

          <button
            type="button"
            className={inspectorOpen ? 'hud-btn hud-btn-active' : 'hud-btn'}
            aria-expanded={inspectorOpen}
            onClick={() => setInspectorOpen(!inspectorOpen)}
          >
            Ad Slots ({AD_SLOT_CATALOG.length})
          </button>

          <button
            type="button"
            className={
              activePanel === 'info' ? 'hud-btn hud-btn-active' : 'hud-btn'
            }
            aria-expanded={activePanel === 'info'}
            onClick={toggleInfoPanel}
          >
            Info
          </button>
        </div>
      </header>

      <div className="hud-bottom-row">
      <div className="hud-left-stack">
      <CityExplorerDrawer />
      {activePanel === 'info' && (
        <aside className="hud-panel" aria-label="Visual system specification">
          <div className="hud-panel-header">
            <h2>Simpang Barabai · Explorer</h2>
            <span
              className={`hud-status hud-status-${storageStatus}`}
              title="Temporary browser localStorage adapter status"
            >
              localStorage: {storageStatus}
            </span>
          </div>

          <p className="hud-camera-note">
            <strong>View:</strong> {currentCameraInfo.label} ·{' '}
            <strong>Selected:</strong>{' '}
            {selectedEntity ? selectedEntity.label : 'None (click POI / Ad)'}
          </p>

          <ul className="hud-list">
            <li>
              <strong>District Streaming:</strong> B1{' '}
              <code>{blockStates.block_barabai_01}</code> · B2E{' '}
              <code>{blockStates.block_barabai_02_east}</code> · B3S{' '}
              <code>{blockStates.block_barabai_03_south}</code>
            </li>
            <li>
              <strong>Geography:</strong> Stylized Barabai concept (non-GIS) ·
              23 shared GLBs across 3 blocks
            </li>
            <li>
              <strong>Ad Inventory:</strong> {AD_SLOT_CATALOG.length} semantic
              slots (<code>{savedAdCount}</code> custom in{' '}
              <code>localStorage</code>)
            </li>
            <li>
              <strong>Perf Baseline:</strong>{' '}
              {perfSnapshot ? (
                <code>
                  {perfSnapshot.fps} FPS · {perfSnapshot.drawCalls} calls ·{' '}
                  {perfSnapshot.triangles.toLocaleString()} tris
                </code>
              ) : (
                <code>Sampling...</code>
              )}
            </li>
          </ul>

          <div className="hud-panel-footer">
            <span className="hud-hint">
              Keys: 1–4 views · WASD pan · F focus · Esc clear
            </span>
            <button
              type="button"
              className="hud-link-btn"
              onClick={resetPreferences}
            >
              Reset prefs
            </button>
          </div>
        </aside>
      )}
      </div>
      <AdSlotInspector />
      </div>
      <div className="sr-only" aria-live="polite">
        {selectedEntity
          ? `Selected ${selectedEntity.label}`
          : `Camera view ${currentCameraInfo.label}`}
      </div>
      {platformOpen && (
        <Suspense fallback={null}>
          <LazyCampaignPlatformDrawer />
        </Suspense>
      )}
    </div>
  );
}
