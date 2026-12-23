import type { StorageEnvelope, StorageWriteResult } from '../types/app';
import {
  DEFAULT_MAX_ENTRY_BYTES,
  STORAGE_SCHEMA_VERSION,
  buildVersionedKey,
  getNamespacePrefix,
  type StorageAdapter,
} from './storageAdapter';

export interface LocalStorageAdapterOptions {
  storage?: Storage | null;
  schemaVersion?: number;
  maxEntryBytes?: number;
}

function resolveBrowserStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

function isQuotaExceededError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const domErr = error as Error & { code?: number };
  return (
    domErr.name === 'QuotaExceededError' ||
    domErr.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    domErr.code === 22 ||
    domErr.code === 1014
  );
}

function utf8ByteLength(value: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(value).byteLength;
  }
  return value.length * 2;
}

function isStorageEnvelope(value: unknown): value is StorageEnvelope<unknown> {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.version === 'number' &&
    typeof candidate.updatedAt === 'string' &&
    'data' in candidate
  );
}

export class LocalStorageAdapter implements StorageAdapter {
  readonly schemaVersion: number;
  private readonly backend: Storage | null;
  private readonly maxEntryBytes: number;

  constructor(options: LocalStorageAdapterOptions = {}) {
    this.backend =
      options.storage !== undefined ? options.storage : resolveBrowserStorage();
    this.schemaVersion = options.schemaVersion ?? STORAGE_SCHEMA_VERSION;
    this.maxEntryBytes = options.maxEntryBytes ?? DEFAULT_MAX_ENTRY_BYTES;
  }

  isAvailable(): boolean {
    if (!this.backend) {
      return false;
    }
    const probeKey = buildVersionedKey('__probe__', this.schemaVersion);
    try {
      this.backend.setItem(probeKey, '1');
      this.backend.removeItem(probeKey);
      return true;
    } catch {
      return false;
    }
  }

  get<T>(key: string, validator?: (value: unknown) => value is T): T | null {
    if (!this.backend) {
      return null;
    }
    const fullKey = buildVersionedKey(key, this.schemaVersion);
    try {
      const raw = this.backend.getItem(fullKey);
      if (raw === null) {
        return null;
      }
      const parsed: unknown = JSON.parse(raw);
      if (!isStorageEnvelope(parsed) || parsed.version !== this.schemaVersion) {
        return null;
      }
      if (validator && !validator(parsed.data)) {
        return null;
      }
      return parsed.data as T;
    } catch {
      return null;
    }
  }

  set<T>(key: string, value: T): StorageWriteResult {
    if (!this.backend) {
      return { ok: false, error: 'unavailable' };
    }
    const envelope: StorageEnvelope<T> = {
      version: this.schemaVersion,
      updatedAt: new Date().toISOString(),
      data: value,
    };

    let serialized: string;
    try {
      serialized = JSON.stringify(envelope);
    } catch {
      return { ok: false, error: 'serialization_error' };
    }

    if (utf8ByteLength(serialized) > this.maxEntryBytes) {
      return { ok: false, error: 'payload_too_large' };
    }

    const fullKey = buildVersionedKey(key, this.schemaVersion);
    try {
      this.backend.setItem(fullKey, serialized);
      return { ok: true };
    } catch (error) {
      if (isQuotaExceededError(error)) {
        return { ok: false, error: 'quota_exceeded' };
      }
      return { ok: false, error: 'unavailable' };
    }
  }

  remove(key: string): void {
    if (!this.backend) {
      return;
    }
    try {
      this.backend.removeItem(buildVersionedKey(key, this.schemaVersion));
    } catch {
      // Ignore removal failures when storage is blocked
    }
  }

  clearNamespace(): void {
    if (!this.backend) {
      return;
    }
    const prefix = getNamespacePrefix(this.schemaVersion);
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < this.backend.length; i += 1) {
        const key = this.backend.key(i);
        if (key && key.startsWith(prefix)) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        this.backend.removeItem(key);
      }
    } catch {
      // Ignore namespace clear failures when storage is blocked
    }
  }

  estimateUsageBytes(): number {
    if (!this.backend) {
      return 0;
    }
    const prefix = getNamespacePrefix(this.schemaVersion);
    let total = 0;
    try {
      for (let i = 0; i < this.backend.length; i += 1) {
        const key = this.backend.key(i);
        if (key && key.startsWith(prefix)) {
          const val = this.backend.getItem(key) ?? '';
          total += utf8ByteLength(key) + utf8ByteLength(val);
        }
      }
    } catch {
      return 0;
    }
    return total;
  }
}

export const localStorageAdapter = new LocalStorageAdapter();
