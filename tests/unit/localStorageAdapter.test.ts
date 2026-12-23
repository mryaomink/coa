import { describe, expect, it } from 'vitest';
import { LocalStorageAdapter } from '../../src/storage/localStorageAdapter';
import { buildVersionedKey } from '../../src/storage/storageAdapter';

function createMemoryStorage(options?: {
  throwOnSet?: Error;
}): Storage {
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
      if (options?.throwOnSet) {
        throw options.throwOnSet;
      }
      store.set(key, value);
    },
  };
}

describe('LocalStorageAdapter', () => {
  it('stores and retrieves typed values under versioned coa:v1 keys', () => {
    const memory = createMemoryStorage();
    const adapter = new LocalStorageAdapter({ storage: memory });

    expect(adapter.isAvailable()).toBe(true);

    const write = adapter.set('prefs', { preset: 'dusk', grid: false });
    expect(write).toEqual({ ok: true });

    const raw = memory.getItem(buildVersionedKey('prefs'));
    expect(raw).not.toBeNull();
    expect(raw).toContain('"version":1');

    const read = adapter.get<{ preset: string; grid: boolean }>('prefs');
    expect(read).toEqual({ preset: 'dusk', grid: false });
    expect(adapter.estimateUsageBytes()).toBeGreaterThan(0);
  });

  it('returns null when JSON is corrupted, schema version mismatches, or validator fails', () => {
    const memory = createMemoryStorage();
    const adapter = new LocalStorageAdapter({ storage: memory });

    memory.setItem(buildVersionedKey('corrupt'), '{not-valid-json');
    expect(adapter.get('corrupt')).toBeNull();

    memory.setItem(
      buildVersionedKey('wrongVersion'),
      JSON.stringify({ version: 99, updatedAt: '2026-01-01', data: { ok: true } }),
    );
    expect(adapter.get('wrongVersion')).toBeNull();

    adapter.set('validated', { count: 'not-a-number' });
    const isCount = (v: unknown): v is { count: number } =>
      typeof v === 'object' &&
      v !== null &&
      typeof (v as Record<string, unknown>).count === 'number';
    expect(adapter.get('validated', isCount)).toBeNull();
  });

  it('handles QuotaExceededError and oversized payloads gracefully', () => {
    const quotaError = new Error('Storage quota exceeded');
    quotaError.name = 'QuotaExceededError';

    const quotaAdapter = new LocalStorageAdapter({
      storage: createMemoryStorage({ throwOnSet: quotaError }),
    });
    expect(quotaAdapter.set('prefs', { a: 1 })).toEqual({
      ok: false,
      error: 'quota_exceeded',
    });

    const cappedAdapter = new LocalStorageAdapter({
      storage: createMemoryStorage(),
      maxEntryBytes: 64,
    });
    expect(cappedAdapter.set('large', { payload: 'x'.repeat(200) })).toEqual({
      ok: false,
      error: 'payload_too_large',
    });
  });

  it('falls back safely when storage is unavailable', () => {
    const adapter = new LocalStorageAdapter({ storage: null });
    expect(adapter.isAvailable()).toBe(false);
    expect(adapter.get('anything')).toBeNull();
    expect(adapter.set('anything', { ok: true })).toEqual({
      ok: false,
      error: 'unavailable',
    });
    expect(adapter.estimateUsageBytes()).toBe(0);
  });

  it('clears only coa:v1 namespaced keys', () => {
    const memory = createMemoryStorage();
    const adapter = new LocalStorageAdapter({ storage: memory });

    memory.setItem('external_app_key', 'keep-me');
    adapter.set('alpha', { a: 1 });
    adapter.set('beta', { b: 2 });

    adapter.clearNamespace();

    expect(adapter.get('alpha')).toBeNull();
    expect(adapter.get('beta')).toBeNull();
    expect(memory.getItem('external_app_key')).toBe('keep-me');
  });
});
