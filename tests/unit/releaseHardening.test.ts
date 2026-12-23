import { describe, expect, it } from 'vitest';
import {
  MAX_JSON_BACKUP_BYTES,
  MAX_RAW_UPLOAD_BYTES,
  validateImageUploadFile,
  validateJsonBackupPayload,
} from '../../src/domain/uploadSecurity';
import { QUALITY_PROFILES } from '../../src/scene/performance/qualityProfile';
import { parsePlatformSnapshotJson } from '../../src/storage/campaignRepository';
import { LocalStorageAdapter } from '../../src/storage/localStorageAdapter';
import {
  createAppStore,
  PREFERENCES_STORAGE_KEY,
} from '../../src/stores/useAppStore';

function createInMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

describe('Phase 10 Release Hardening — Upload & JSON Security', () => {
  it('accepts valid raster creative uploads (PNG, JPEG, WebP) within 5 MB', () => {
    expect(
      validateImageUploadFile({
        type: 'image/png',
        size: 120_000,
        name: 'banner.png',
      }).ok,
    ).toBe(true);
    expect(
      validateImageUploadFile({
        type: 'image/jpeg',
        size: 512_000,
        name: 'photo.jpg',
      }).ok,
    ).toBe(true);
    expect(
      validateImageUploadFile({
        type: 'image/webp',
        size: 80_000,
        name: 'poster.webp',
      }).ok,
    ).toBe(true);
  });

  it('rejects SVG, HTML, empty, and oversized (>5 MB) image uploads', () => {
    const svgRes = validateImageUploadFile({
      type: 'image/svg+xml',
      size: 2048,
      name: 'xss.svg',
    });
    expect(svgRes.ok).toBe(false);
    expect(svgRes.error).toContain('Unsupported image type');

    const htmlRes = validateImageUploadFile({
      type: 'text/html',
      size: 1024,
      name: 'payload.html',
    });
    expect(htmlRes.ok).toBe(false);

    const emptyRes = validateImageUploadFile({
      type: 'image/png',
      size: 0,
    });
    expect(emptyRes.ok).toBe(false);

    const bigRes = validateImageUploadFile({
      type: 'image/png',
      size: MAX_RAW_UPLOAD_BYTES + 1,
    });
    expect(bigRes.ok).toBe(false);
  });

  it('rejects empty, oversized (>1 MB), and prototype-pollution JSON backups', () => {
    expect(validateJsonBackupPayload('').ok).toBe(false);
    expect(
      validateJsonBackupPayload('a'.repeat(MAX_JSON_BACKUP_BYTES + 1)).ok,
    ).toBe(false);

    const protoPayload = '{"schemaVersion":1,"__proto__":{"polluted":true}}';
    expect(validateJsonBackupPayload(protoPayload).ok).toBe(false);
    expect(parsePlatformSnapshotJson(protoPayload).ok).toBe(false);

    const ctorPayload = '{"schemaVersion":1,"constructor":{"prototype":{}}}';
    expect(validateJsonBackupPayload(ctorPayload).ok).toBe(false);
    expect(parsePlatformSnapshotJson(ctorPayload).ok).toBe(false);
  });
});

describe('Phase 10 Release Hardening — Quality Profiles & Preferences Migration', () => {
  it('defines High and Balanced quality profiles with stricter mobile/balanced caps', () => {
    expect(QUALITY_PROFILES.high.dprRange[1]).toBe(1.5);
    expect(QUALITY_PROFILES.high.shadowMapSize).toBe(1024);
    expect(QUALITY_PROFILES.balanced.dprRange[1]).toBe(1);
    expect(QUALITY_PROFILES.balanced.shadowMapSize).toBe(512);
    expect(QUALITY_PROFILES.balanced.shadowMapSize).toBeLessThan(
      QUALITY_PROFILES.high.shadowMapSize,
    );
  });

  it('persists qualityTier toggles and gracefully upgrades legacy preferences without qualityTier', () => {
    const adapter = new LocalStorageAdapter({
      storage: createInMemoryStorage(),
    });
    // Simulate a legacy v1 preference payload saved before Phase 10
    adapter.set(PREFERENCES_STORAGE_KEY, {
      environmentPreset: 'night',
      showGrid: true,
    });

    const store = createAppStore(adapter);
    expect(store.getState().environmentPreset).toBe('night');
    expect(store.getState().showGrid).toBe(true);
    expect(['high', 'balanced']).toContain(store.getState().qualityTier);

    store.getState().setQualityTier('balanced');
    expect(store.getState().qualityTier).toBe('balanced');

    const reloaded = createAppStore(adapter);
    expect(reloaded.getState().qualityTier).toBe('balanced');
    expect(reloaded.getState().environmentPreset).toBe('night');
  });
});
