import type { BlockId } from '../scene/city/districtManifest';
import {
  CITY_EXPLORER_ITEMS,
  TUGU_360_ANGLES,
} from '../scene/city/poiCatalog';
import { useCameraStore } from '../stores/useCameraStore';
import { useCityStore } from '../stores/useCityStore';

const KIND_BADGE: Record<string, string> = {
  district: 'DISTRICT',
  block: 'BLOCK',
  poi: 'POI',
  ad_slot: 'AD SLOT',
};

const LOD_LABEL: Record<string, string> = {
  high: 'HIGH',
  lod_proxy: 'LOD',
  unloaded: 'OFF',
};

export function CityExplorerDrawer() {
  const explorerOpen = useCameraStore((s) => s.explorerOpen);
  const selectedEntity = useCameraStore((s) => s.selectedEntity);
  const autoFocusOnSelect = useCameraStore((s) => s.autoFocusOnSelect);
  const blockStates = useCityStore((s) => s.blockStates);
  const streamingEnabled = useCityStore((s) => s.streamingEnabled);
  const setStreamingEnabled = useCityStore((s) => s.setStreamingEnabled);

  const setExplorerOpen = useCameraStore((s) => s.setExplorerOpen);
  const setAutoFocusOnSelect = useCameraStore((s) => s.setAutoFocusOnSelect);
  const selectCityItem = useCameraStore((s) => s.selectCityItem);
  const flyToPose = useCameraStore((s) => s.flyToPose);
  const focusSelectedEntity = useCameraStore((s) => s.focusSelectedEntity);
  const clearSelection = useCameraStore((s) => s.clearSelection);

  if (!explorerOpen) {
    return null;
  }

  return (
    <aside className="explorer-drawer" aria-label="City explorer navigation">
      <div className="ad-inspector-header">
        <div>
          <h2>City Explorer</h2>
          <p className="ad-inspector-sub">
            District · Block · POIs · Guided Camera
          </p>
        </div>
        <button
          type="button"
          className="hud-btn"
          onClick={() => setExplorerOpen(false)}
          aria-label="Close city explorer"
        >
          ✕
        </button>
      </div>

      {selectedEntity && (
        <div className="explorer-active-card">
          <div className="explorer-active-head">
            <span className="explorer-kind-pill">
              {KIND_BADGE[selectedEntity.kind] ?? selectedEntity.kind}
            </span>
            <div className="explorer-active-actions">
              <button
                type="button"
                className="hud-link-btn"
                onClick={focusSelectedEntity}
                title="Fly camera to selected entity (shortcut: F)"
              >
                Focus (F)
              </button>
              <button
                type="button"
                className="hud-link-btn"
                onClick={clearSelection}
                title="Clear selection (shortcut: Esc)"
              >
                Clear
              </button>
            </div>
          </div>
          <strong className="explorer-active-name">
            {selectedEntity.label}
          </strong>
          {selectedEntity.subtitle && (
            <span className="explorer-active-sub">
              {selectedEntity.subtitle}
            </span>
          )}
        </div>
      )}

      <div className="explorer-tugu-bar">
        <span className="explorer-tugu-label">
          Tugu Burung Anggang · 360° Views
        </span>
        <div className="explorer-tugu-angles">
          {TUGU_360_ANGLES.map((angle) => (
            <button
              key={angle.id}
              type="button"
              className="hud-btn"
              onClick={() => {
                selectCityItem('poi_tugu_anggang', false);
                flyToPose(angle.pose, angle.id);
              }}
            >
              {angle.label}
            </button>
          ))}
        </div>
      </div>

      <div className="explorer-list" role="list">
        {CITY_EXPLORER_ITEMS.map((item) => {
          const isSelected = selectedEntity?.id === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={
                isSelected
                  ? 'explorer-item explorer-item-active'
                  : 'explorer-item'
              }
              onClick={() => selectCityItem(item.id, true)}
            >
              <div className="explorer-item-top">
                <span className="explorer-item-name">{item.name}</span>
                <span className="explorer-kind-pill">
                  {item.kind === 'block'
                    ? `${KIND_BADGE[item.kind]} · ${LOD_LABEL[blockStates[item.id as BlockId] ?? 'high']}`
                    : KIND_BADGE[item.kind]}
                </span>
              </div>
              <span className="explorer-item-sub">{item.subtitle}</span>
            </button>
          );
        })}
      </div>

      <label className="explorer-toggle">
        <input
          type="checkbox"
          checked={streamingEnabled}
          onChange={(e) => setStreamingEnabled(e.target.checked)}
        />
        <span>Progressive LOD streaming (auto load/unload by distance)</span>
      </label>

      <label className="explorer-toggle">
        <input
          type="checkbox"
          checked={autoFocusOnSelect}
          onChange={(e) => setAutoFocusOnSelect(e.target.checked)}
        />
        <span>Auto-fly camera when clicking POI or Ad Slot</span>
      </label>

      <p className="explorer-shortcuts">
        <strong>Controls:</strong> Drag orbit · Right-drag/WASD pan ·
        Scroll/Pinch zoom · <code>1–4</code> views · <code>F</code> focus ·{' '}
        <code>Esc</code> clear
      </p>
    </aside>
  );
}
