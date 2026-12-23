import { describe, expect, it } from 'vitest';
import { LocalStorageAdapter } from '../../src/storage/localStorageAdapter';
import { buildVersionedKey } from '../../src/storage/storageAdapter';
import {
  DEFAULT_PREFERENCES,
  PREFERENCES_STORAGE_KEY,
  createAppStore,
} from '../../src/stores/useAppStore';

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

describe('useAppStore', () => {
  it('hydrates defaults and persists Phase 02 durable UI preferences across store instances', () => {
    const memory = createMemoryStorage();
    const adapter = new LocalStorageAdapter({ storage: memory });

    const firstStore = createAppStore(adapter);
    expect(firstStore.getState().environmentPreset).toBe(
      DEFAULT_PREFERENCES.environmentPreset,
    );
    expect(firstStore.getState().cameraPreset).toBe(
      DEFAULT_PREFERENCES.cameraPreset,
    );
    expect(firstStore.getState().grayboxMode).toBe(
      DEFAULT_PREFERENCES.grayboxMode,
    );
    expect(firstStore.getState().storageStatus).toBe('ready');

    firstStore.getState().setEnvironmentPreset('night');
    firstStore.getState().setCameraPreset('streetLevel');
    firstStore.getState().setGrayboxMode('clay');
    firstStore.getState().toggleLivingAmbience();
    firstStore.getState().toggleGrid();
    firstStore.getState().setActivePanel('none');
    firstStore.getState().setSceneMounted(false);

    expect(firstStore.getState().cameraTransitionNonce).toBe(1);

    // Reload simulation: transient state resets, durable preferences hydrate
    const reloadedStore = createAppStore(adapter);
    expect(reloadedStore.getState().environmentPreset).toBe('night');
    expect(reloadedStore.getState().cameraPreset).toBe('streetLevel');
    expect(reloadedStore.getState().grayboxMode).toBe('clay');
    expect(reloadedStore.getState().livingAmbience).toBe(false);
    expect(reloadedStore.getState().showGrid).toBe(true);
    expect(reloadedStore.getState().activePanel).toBe('none');
    expect(reloadedStore.getState().sceneMounted).toBe(true);
    expect(reloadedStore.getState().cameraTransitionNonce).toBe(0);
  });

  it('smoothly upgrades legacy Phase 01 persisted preferences', () => {
    const memory = createMemoryStorage();
    memory.setItem(
      buildVersionedKey(PREFERENCES_STORAGE_KEY),
      JSON.stringify({
        version: 1,
        updatedAt: '2026-12-22T00:00:00.000Z',
        data: {
          environmentPreset: 'day',
          showGrid: true,
          activePanel: 'info',
        },
      }),
    );

    const adapter = new LocalStorageAdapter({ storage: memory });
    const store = createAppStore(adapter);

    expect(store.getState().environmentPreset).toBe('day');
    expect(store.getState().showGrid).toBe(true);
    expect(store.getState().cameraPreset).toBe(DEFAULT_PREFERENCES.cameraPreset);
    expect(store.getState().grayboxMode).toBe(DEFAULT_PREFERENCES.grayboxMode);
  });

  it('falls back to defaults on corrupted stored preferences and resets cleanly', () => {
    const memory = createMemoryStorage();
    memory.setItem(
      buildVersionedKey(PREFERENCES_STORAGE_KEY),
      JSON.stringify({
        version: 1,
        updatedAt: '2026-01-01T00:00:00.000Z',
        data: { environmentPreset: 'invalid_preset', showGrid: 'yes' },
      }),
    );

    const adapter = new LocalStorageAdapter({ storage: memory });
    const store = createAppStore(adapter);

    expect(store.getState().environmentPreset).toBe(
      DEFAULT_PREFERENCES.environmentPreset,
    );
    expect(store.getState().showGrid).toBe(DEFAULT_PREFERENCES.showGrid);

    store.getState().setEnvironmentPreset('day');
    store.getState().setCameraPreset('riverEdge');
    expect(store.getState().environmentPreset).toBe('day');
    expect(store.getState().cameraPreset).toBe('riverEdge');

    store.getState().resetPreferences();
    expect(store.getState().environmentPreset).toBe(
      DEFAULT_PREFERENCES.environmentPreset,
    );
    expect(store.getState().cameraPreset).toBe(DEFAULT_PREFERENCES.cameraPreset);
    expect(store.getState().grayboxMode).toBe(DEFAULT_PREFERENCES.grayboxMode);
    expect(store.getState().showGrid).toBe(DEFAULT_PREFERENCES.showGrid);
    expect(store.getState().activePanel).toBe(DEFAULT_PREFERENCES.activePanel);
  });

  it('reports fallback storageStatus when storage is unavailable', () => {
    const unavailableAdapter = new LocalStorageAdapter({ storage: null });
    const store = createAppStore(unavailableAdapter);

    expect(store.getState().storageStatus).toBe('fallback');
    store.getState().setEnvironmentPreset('night');
    expect(store.getState().environmentPreset).toBe('night');
    expect(store.getState().storageStatus).toBe('fallback');
  });
});
