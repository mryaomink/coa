import type { AdCreativeAssignment, AdCreativeTheme } from '../types/advertising';
import type { StorageWriteResult } from '../types/app';
import { localStorageAdapter } from './localStorageAdapter';
import type { StorageAdapter } from './storageAdapter';

export const AD_ASSIGNMENTS_KEY = 'ad_assignments';
export const AD_SELECTION_KEY = 'ad_selected_slot';
export const MAX_IMAGE_DATA_URL_BYTES = 120 * 1024; // 120 KB guard per image for localStorage safety

const VALID_THEMES: ReadonlySet<string> = new Set<AdCreativeTheme>([
  'dark_navy',
  'tropical_emerald',
  'warm_sunset',
  'clean_light',
]);

function isCreativeAssignment(value: unknown): value is AdCreativeAssignment {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const c = value as Record<string, unknown>;
  return (
    typeof c.headline === 'string' &&
    typeof c.subheadline === 'string' &&
    typeof c.badge === 'string' &&
    typeof c.accentColor === 'string' &&
    typeof c.theme === 'string' &&
    VALID_THEMES.has(c.theme) &&
    typeof c.updatedAt === 'string' &&
    (c.imageDataUrl === undefined || typeof c.imageDataUrl === 'string')
  );
}

function isAssignmentsRecord(
  value: unknown,
): value is Record<string, AdCreativeAssignment> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  return Object.values(value).every(isCreativeAssignment);
}

export interface AdAssignmentRepository {
  isAvailable(): boolean;
  loadAssignments(): Record<string, AdCreativeAssignment>;
  saveAssignments(
    assignments: Record<string, AdCreativeAssignment>,
  ): StorageWriteResult;
  loadSelectedSlotId(): string | null;
  saveSelectedSlotId(slotId: string | null): StorageWriteResult;
  clearAll(): void;
}

/**
 * Temporary localStorage-backed repository for COA advertising slot assignments.
 * Swappable behind AdAssignmentRepository when migrating to a backend database.
 */
export function createAdAssignmentRepository(
  adapter: StorageAdapter = localStorageAdapter,
): AdAssignmentRepository {
  return {
    isAvailable: () => adapter.isAvailable(),

    loadAssignments: () => {
      const stored = adapter.get<Record<string, AdCreativeAssignment>>(
        AD_ASSIGNMENTS_KEY,
        isAssignmentsRecord,
      );
      return stored ?? {};
    },

    saveAssignments: (assignments) => {
      for (const creative of Object.values(assignments)) {
        if (
          creative.imageDataUrl &&
          creative.imageDataUrl.length > MAX_IMAGE_DATA_URL_BYTES
        ) {
          return { ok: false, error: 'payload_too_large' };
        }
      }
      return adapter.set(AD_ASSIGNMENTS_KEY, assignments);
    },

    loadSelectedSlotId: () => {
      const stored = adapter.get<string | null>(
        AD_SELECTION_KEY,
        (v): v is string | null => v === null || typeof v === 'string',
      );
      return stored ?? null;
    },

    saveSelectedSlotId: (slotId) => adapter.set(AD_SELECTION_KEY, slotId),

    clearAll: () => {
      adapter.remove(AD_ASSIGNMENTS_KEY);
      adapter.remove(AD_SELECTION_KEY);
    },
  };
}

export const adAssignmentRepository = createAdAssignmentRepository();
