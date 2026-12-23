import type { StorageWriteResult } from '../types/app';

export const STORAGE_NAMESPACE = 'coa';
export const STORAGE_SCHEMA_VERSION = 1;
export const DEFAULT_MAX_ENTRY_BYTES = 512 * 1024; // 512 KB soft guard per entry

export function buildVersionedKey(
  key: string,
  version: number = STORAGE_SCHEMA_VERSION,
): string {
  return `${STORAGE_NAMESPACE}:v${version}:${key}`;
}

export function getNamespacePrefix(
  version: number = STORAGE_SCHEMA_VERSION,
): string {
  return `${STORAGE_NAMESPACE}:v${version}:`;
}

export interface StorageAdapter {
  readonly schemaVersion: number;
  isAvailable(): boolean;
  get<T>(key: string, validator?: (value: unknown) => value is T): T | null;
  set<T>(key: string, value: T): StorageWriteResult;
  remove(key: string): void;
  clearNamespace(): void;
  estimateUsageBytes(): number;
}
