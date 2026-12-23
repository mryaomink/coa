import { describe, expect, it } from 'vitest';
import {
  AD_CREATIVE_PRESETS,
  AD_SLOT_CATALOG,
} from '../../src/scene/advertising/adSlotCatalog';
import {
  MAX_IMAGE_DATA_URL_BYTES,
  createAdAssignmentRepository,
} from '../../src/storage/adAssignmentRepository';
import { createCampaignRepository } from '../../src/storage/campaignRepository';
import { LocalStorageAdapter } from '../../src/storage/localStorageAdapter';
import { createAdvertisingStore } from '../../src/stores/useAdvertisingStore';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe('Phase 05 Advertising Infrastructure Catalog & Persistence', () => {
  it('defines all 4 distinct advertising formats with globally unique semantic slot IDs across all 3 blocks', () => {
    const ids = AD_SLOT_CATALOG.map((s) => s.slotId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(22);

    const formats = new Set(AD_SLOT_CATALOG.map((s) => s.format));
    expect(formats).toEqual(
      new Set([
        'rooftop_billboard',
        'roadside_billboard',
        'kiosk_vertical',
        'shop_sign',
      ]),
    );
  });

  it('persists slot selection, creative updates, and presets across store reloads via localStorage', () => {
    const memory = createMemoryStorage();
    const adapter = new LocalStorageAdapter({ storage: memory });
    const repo = createAdAssignmentRepository(adapter);
    const campRepo = createCampaignRepository(adapter);

    const firstStore = createAdvertisingStore(repo, campRepo);
    firstStore.getState().selectSlot('slot_roadside_east_01');
    const ok = firstStore.getState().updateSlotCreative('slot_roadside_east_01', {
      headline: 'KOPI BARABAI',
      subheadline: 'DISKON 30% HARI INI',
      accentColor: '#f59e0b',
    });
    expect(ok).toBe(true);

    const presetOk = firstStore
      .getState()
      .applyPresetToSlot('slot_kiosk_nw_01', AD_CREATIVE_PRESETS[0].id);
    expect(presetOk).toBe(true);

    // Hover is transient and must not persist
    firstStore.getState().setHoveredSlot('slot_rooftop_sw_01');

    // Reload simulation
    const reloadedStore = createAdvertisingStore(repo, campRepo);
    expect(reloadedStore.getState().selectedSlotId).toBe(
      'slot_roadside_east_01',
    );
    expect(reloadedStore.getState().hoveredSlotId).toBeNull();
    expect(
      reloadedStore.getState().getEffectiveCreative('slot_roadside_east_01')
        ?.headline,
    ).toBe('KOPI BARABAI');
    expect(
      reloadedStore.getState().getEffectiveCreative('slot_kiosk_nw_01')
        ?.headline,
    ).toBe(AD_CREATIVE_PRESETS[0].headline);
  });

  it('guards localStorage against oversized image data URLs and supports slot reset', () => {
    const memory = createMemoryStorage();
    const adapter = new LocalStorageAdapter({ storage: memory });
    const repo = createAdAssignmentRepository(adapter);
    const campRepo = createCampaignRepository(adapter);
    const store = createAdvertisingStore(repo, campRepo);

    const hugeDataUrl = `data:image/jpeg;base64,${'A'.repeat(MAX_IMAGE_DATA_URL_BYTES + 1024)}`;
    const accepted = store
      .getState()
      .updateSlotCreative('slot_rooftop_sw_01', { imageDataUrl: hugeDataUrl });
    expect(accepted).toBe(false);
    expect(store.getState().storageStatus).toBe('quota_warning');
    expect(store.getState().lastError).toContain('120 KB');

    store
      .getState()
      .updateSlotCreative('slot_rooftop_sw_01', { headline: 'TEMP AD' });
    expect(
      store.getState().getEffectiveCreative('slot_rooftop_sw_01')?.headline,
    ).toBe('TEMP AD');

    store.getState().resetSlotAssignment('slot_rooftop_sw_01');
    expect(
      store.getState().getEffectiveCreative('slot_rooftop_sw_01')?.headline,
    ).toBe('NEXUS BARABAI');
  });
});
