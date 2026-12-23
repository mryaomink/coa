import { useRef, useState, type ChangeEvent } from 'react';
import { getRolePermissions } from '../domain/adPermissions';
import { validateImageUploadFile } from '../domain/uploadSecurity';
import {
  AD_ACCENT_SWATCHES,
  AD_CREATIVE_PRESETS,
  AD_SLOT_BY_ID,
  AD_SLOT_CATALOG,
} from '../scene/advertising/adSlotCatalog';
import {
  resolveSlotDisplay,
  useAdvertisingStore,
} from '../stores/useAdvertisingStore';
import { useCameraStore } from '../stores/useCameraStore';
import type { AdCreativeTheme, AdFormatType } from '../types/advertising';

const FORMAT_GROUPS: readonly { format: AdFormatType; label: string }[] = [
  { format: 'rooftop_billboard', label: 'Rooftop Frames' },
  { format: 'roadside_billboard', label: 'Roadside Pipe Frames' },
  { format: 'kiosk_vertical', label: 'Sidewalk Kiosks' },
  { format: 'shop_sign', label: 'Shop-Mounted Signs' },
];

const THEME_OPTIONS: readonly { id: AdCreativeTheme; label: string }[] = [
  { id: 'dark_navy', label: 'Dark Navy' },
  { id: 'tropical_emerald', label: 'Emerald' },
  { id: 'warm_sunset', label: 'Sunset' },
  { id: 'clean_light', label: 'Light' },
];

/**
 * Downscales an uploaded image file cleanly into a compact JPEG data URL
 * so custom ad previews persist safely within browser localStorage limits.
 */
function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const maxSide = 480;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(64, Math.round(img.width * scale));
        canvas.height = Math.max(64, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function AdSlotInspector() {
  const activeRole = useAdvertisingStore((s) => s.activeRole);
  const selectedSlotId = useAdvertisingStore((s) => s.selectedSlotId);
  const inspectorOpen = useAdvertisingStore((s) => s.inspectorOpen);
  const assignments = useAdvertisingStore((s) => s.assignments);
  const campaigns = useAdvertisingStore((s) => s.campaigns);
  const previewCampaignId = useAdvertisingStore((s) => s.previewCampaignId);
  const storageStatus = useAdvertisingStore((s) => s.storageStatus);
  const lastError = useAdvertisingStore((s) => s.lastError);

  const selectSlot = useAdvertisingStore((s) => s.selectSlot);
  const setInspectorOpen = useAdvertisingStore((s) => s.setInspectorOpen);
  const setPlatformOpen = useAdvertisingStore((s) => s.setPlatformOpen);
  const updateSlotCreative = useAdvertisingStore((s) => s.updateSlotCreative);
  const applyPresetToSlot = useAdvertisingStore((s) => s.applyPresetToSlot);
  const resetSlotAssignment = useAdvertisingStore((s) => s.resetSlotAssignment);
  const resetAllAssignments = useAdvertisingStore((s) => s.resetAllAssignments);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const perms = getRolePermissions(activeRole);

  if (!inspectorOpen) {
    return null;
  }

  const selectedSlot = selectedSlotId
    ? (AD_SLOT_BY_ID.get(selectedSlotId) ?? null)
    : null;
  const effectiveDisplay = selectedSlot
    ? resolveSlotDisplay(
        selectedSlot.slotId,
        assignments,
        campaigns,
        previewCampaignId,
      )
    : null;
  const activeCreative = effectiveDisplay?.creative ?? null;
  const isCustomized = selectedSlot
    ? Boolean(assignments[selectedSlot.slotId])
    : false;
  const customizedCount = Object.keys(assignments).length;

  const handleImageChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !selectedSlot) {
      return;
    }
    const check = validateImageUploadFile(file);
    if (!check.ok) {
      setUploadError(check.error ?? 'Invalid image upload.');
      return;
    }
    setUploadError(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      updateSlotCreative(selectedSlot.slotId, { imageDataUrl: dataUrl });
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Image upload failed.',
      );
    }
  };

  return (
    <aside className="ad-inspector" aria-label="Advertising slot inspector">
      <div className="ad-inspector-header">
        <div>
          <h2>Ad Infrastructure</h2>
          <p className="ad-inspector-sub">
            {AD_SLOT_CATALOG.length} semantic slots · {customizedCount} saved
          </p>
        </div>
        <div className="ad-inspector-header-actions">
          <span className={`hud-status hud-status-${storageStatus}`}>
            {storageStatus}
          </span>
          <button
            type="button"
            className="hud-btn"
            onClick={() => setInspectorOpen(false)}
            aria-label="Close advertising inspector"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Slot Selector Dropdown grouped by the 4 distinct ad formats */}
      <label className="ad-field">
        <span className="ad-label">Active Slot (click any display in 3D)</span>
        <select
          className="ad-select"
          value={selectedSlotId ?? ''}
          onChange={(e) => {
            const nextId = e.target.value || null;
            selectSlot(nextId, true);
            if (nextId) {
              useCameraStore.getState().selectAdSlotEntity(nextId);
            } else {
              useCameraStore.getState().clearSelection();
            }
          }}
        >
          <option value="">— Select an ad slot —</option>
          {FORMAT_GROUPS.map((group) => (
            <optgroup key={group.format} label={group.label}>
              {AD_SLOT_CATALOG.filter((s) => s.format === group.format).map(
                (slot) => (
                  <option key={slot.slotId} value={slot.slotId}>
                    {assignments[slot.slotId] ? '● ' : ''}
                    {slot.displayName} ({slot.dimensionsMeters.width}×
                    {slot.dimensionsMeters.height}m)
                  </option>
                ),
              )}
            </optgroup>
          ))}
        </select>
      </label>

      {selectedSlot && activeCreative ? (
        <div className="ad-inspector-body">
          {/* Stable Metadata Card */}
          <div className="ad-meta-card">
            <div className="ad-meta-row">
              <span>Slot ID</span>
              <code>{selectedSlot.slotId}</code>
            </div>
            <div className="ad-meta-row">
              <span>Format</span>
              <strong>{selectedSlot.formatLabel}</strong>
            </div>
            <div className="ad-meta-row">
              <span>Dimensions</span>
              <code>
                {selectedSlot.dimensionsMeters.width}m ×{' '}
                {selectedSlot.dimensionsMeters.height}m
              </code>
            </div>
            <div className="ad-meta-row">
              <span>Source</span>
              <strong>
                {effectiveDisplay?.campaignName
                  ? `Campaign: ${effectiveDisplay.campaignName}`
                  : effectiveDisplay?.source === 'slot_override'
                    ? 'Direct Override'
                    : 'Default Placeholder'}
              </strong>
            </div>
            <p className="ad-meta-note">{selectedSlot.placementNote}</p>
            <button
              type="button"
              className="hud-btn hud-btn-active ad-focus-btn"
              onClick={() =>
                useCameraStore
                  .getState()
                  .selectAdSlotEntity(selectedSlot.slotId, true)
              }
            >
              Focus Camera on Slot (F)
            </button>
          </div>

          {!perms.canDirectEditSlot && (
            <div className="ad-meta-card">
              <p className="ad-meta-note">
                Direct slot editing requires <strong>Operator</strong> role
                (current: <code>{activeRole}</code>).
              </p>
              <button
                type="button"
                className="hud-link-btn"
                onClick={() => setPlatformOpen(true)}
              >
                Open Campaign Platform →
              </button>
            </div>
          )}

          {/* Quick 1-click Creative Presets */}
          <div className="ad-field">
            <span className="ad-label">Quick Creative Presets</span>
            <div className="ad-preset-grid">
              {AD_CREATIVE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="ad-preset-btn"
                  onClick={() => applyPresetToSlot(selectedSlot.slotId, preset.id)}
                >
                  <span
                    className="ad-swatch-dot"
                    style={{ backgroundColor: preset.accentColor }}
                  />
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Live Dynamic Content Editor (updates 3D display texture without rebuilding city) */}
          <label className="ad-field">
            <span className="ad-label">Headline</span>
            <input
              type="text"
              className="ad-input"
              maxLength={28}
              value={activeCreative.headline}
              onChange={(e) =>
                updateSlotCreative(selectedSlot.slotId, {
                  headline: e.target.value,
                })
              }
            />
          </label>

          <label className="ad-field">
            <span className="ad-label">Subheadline</span>
            <input
              type="text"
              className="ad-input"
              maxLength={40}
              value={activeCreative.subheadline}
              onChange={(e) =>
                updateSlotCreative(selectedSlot.slotId, {
                  subheadline: e.target.value,
                })
              }
            />
          </label>

          <label className="ad-field">
            <span className="ad-label">Header Badge</span>
            <input
              type="text"
              className="ad-input"
              maxLength={18}
              value={activeCreative.badge}
              onChange={(e) =>
                updateSlotCreative(selectedSlot.slotId, {
                  badge: e.target.value,
                })
              }
            />
          </label>

          <div className="ad-field">
            <span className="ad-label">Accent &amp; Backdrop Theme</span>
            <div className="ad-swatch-row">
              {AD_ACCENT_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  className={
                    activeCreative.accentColor === hex
                      ? 'ad-swatch ad-swatch-active'
                      : 'ad-swatch'
                  }
                  style={{ backgroundColor: hex }}
                  aria-label={`Set accent color ${hex}`}
                  onClick={() =>
                    updateSlotCreative(selectedSlot.slotId, {
                      accentColor: hex,
                    })
                  }
                />
              ))}
            </div>
            <div className="ad-theme-row">
              {THEME_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={
                    activeCreative.theme === t.id
                      ? 'hud-btn hud-btn-active'
                      : 'hud-btn'
                  }
                  onClick={() =>
                    updateSlotCreative(selectedSlot.slotId, { theme: t.id })
                  }
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Optional Custom Image Backdrop (compressed for localStorage) */}
          <div className="ad-field">
            <span className="ad-label">Custom Image Backdrop (localStorage)</span>
            <div className="ad-upload-row">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="ad-file-hidden"
                onChange={handleImageChange}
              />
              <button
                type="button"
                className="hud-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                Upload Image
              </button>
              {activeCreative.imageDataUrl && (
                <button
                  type="button"
                  className="hud-link-btn"
                  onClick={() =>
                    updateSlotCreative(selectedSlot.slotId, {
                      imageDataUrl: undefined,
                    })
                  }
                >
                  Remove image
                </button>
              )}
            </div>
          </div>

          {(uploadError || lastError) && (
            <p className="ad-error" role="alert">
              {uploadError ?? lastError}
            </p>
          )}

          <div className="ad-inspector-footer">
            <button
              type="button"
              className="hud-link-btn"
              disabled={!isCustomized}
              onClick={() => resetSlotAssignment(selectedSlot.slotId)}
            >
              Reset this slot
            </button>
            <button
              type="button"
              className="hud-link-btn"
              disabled={customizedCount === 0}
              onClick={resetAllAssignments}
            >
              Reset all ({customizedCount})
            </button>
          </div>
        </div>
      ) : (
        <div className="ad-empty">
          <p>
            Click any <strong>Rooftop Billboard</strong>,{' '}
            <strong>Roadside Pipe Frame</strong>,{' '}
            <strong>Sidewalk Kiosk</strong>, or <strong>Shop Sign</strong> in
            the 3D city to inspect metadata and assign live ad creatives.
          </p>
        </div>
      )}
    </aside>
  );
}
