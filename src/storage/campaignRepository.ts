import {
  estimateCampaignBudgetIdr,
  validateCreativePayload,
} from '../domain/adPermissions';
import { validateJsonBackupPayload } from '../domain/uploadSecurity';
import { AD_SLOT_BY_ID } from '../scene/advertising/adSlotCatalog';
import type {
  AdCampaign,
  AdCreativeAssignment,
  AdCreativeTheme,
  CampaignStatus,
  CoaPlatformSnapshot,
  UserRole,
} from '../types/advertising';
import type { StorageWriteResult } from '../types/app';
import { MAX_IMAGE_DATA_URL_BYTES } from './adAssignmentRepository';
import { localStorageAdapter } from './localStorageAdapter';
import {
  STORAGE_SCHEMA_VERSION,
  type StorageAdapter,
} from './storageAdapter';

export const CAMPAIGNS_STORAGE_KEY = 'campaigns';
export const USER_ROLE_STORAGE_KEY = 'user_role';

const VALID_ROLES: ReadonlySet<string> = new Set<UserRole>([
  'operator',
  'advertiser',
  'viewer',
]);
const VALID_STATUSES: ReadonlySet<string> = new Set<CampaignStatus>([
  'draft',
  'pending_review',
  'active',
  'paused',
  'completed',
]);
const VALID_THEMES: ReadonlySet<string> = new Set<AdCreativeTheme>([
  'dark_navy',
  'tropical_emerald',
  'warm_sunset',
  'clean_light',
]);

export function createSeedCampaigns(): AdCampaign[] {
  const now = '2026-12-23T00:00:00.000Z';
  return [
    {
      id: 'cmp_seed_apam_hst',
      name: 'Festival Apam Barabai 2026',
      advertiserName: 'Dinas Pariwisata HST',
      status: 'active',
      slotIds: ['slot_roadside_south_01', 'slot_kiosk_se_01'],
      startDate: '2026-12-20',
      endDate: '2027-01-05',
      estimatedBudgetIdr: estimateCampaignBudgetIdr(
        ['slot_roadside_south_01', 'slot_kiosk_se_01'],
        '2026-12-20',
        '2027-01-05',
      ),
      creative: {
        headline: 'FESTIVAL APAM',
        subheadline: 'KULINER KHAS BARABAI HST',
        badge: 'EVENT HST',
        accentColor: '#f59e0b',
        theme: 'warm_sunset',
      },
      createdByRole: 'operator',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'cmp_seed_meratus_proposal',
      name: 'Wisata Alam Pegunungan Meratus',
      advertiserName: 'Pesona Meratus UMKM',
      status: 'pending_review',
      slotIds: ['slot_east_rooftop_01'],
      startDate: '2026-12-24',
      endDate: '2027-01-10',
      estimatedBudgetIdr: estimateCampaignBudgetIdr(
        ['slot_east_rooftop_01'],
        '2026-12-24',
        '2027-01-10',
      ),
      creative: {
        headline: 'EXPLORE MERATUS',
        subheadline: 'ECOTOURISM KALIMANTAN SELATAN',
        badge: 'WISATA HST',
        accentColor: '#10b981',
        theme: 'tropical_emerald',
      },
      createdByRole: 'advertiser',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function isCampaignRecord(value: unknown): value is AdCampaign {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const c = value as Record<string, unknown>;
  if (
    typeof c.id !== 'string' ||
    typeof c.name !== 'string' ||
    typeof c.advertiserName !== 'string' ||
    typeof c.status !== 'string' ||
    !VALID_STATUSES.has(c.status) ||
    !Array.isArray(c.slotIds) ||
    typeof c.startDate !== 'string' ||
    typeof c.endDate !== 'string' ||
    typeof c.estimatedBudgetIdr !== 'number' ||
    typeof c.createdByRole !== 'string' ||
    !VALID_ROLES.has(c.createdByRole) ||
    typeof c.createdAt !== 'string' ||
    typeof c.updatedAt !== 'string' ||
    typeof c.creative !== 'object' ||
    c.creative === null
  ) {
    return false;
  }

  const slotIdsValid = c.slotIds.every(
    (s) => typeof s === 'string' && AD_SLOT_BY_ID.has(s),
  );
  if (!slotIdsValid) {
    return false;
  }

  const cr = c.creative as Record<string, unknown>;
  if (
    typeof cr.headline !== 'string' ||
    typeof cr.subheadline !== 'string' ||
    typeof cr.badge !== 'string' ||
    typeof cr.accentColor !== 'string' ||
    typeof cr.theme !== 'string' ||
    !VALID_THEMES.has(cr.theme) ||
    (cr.imageDataUrl !== undefined && typeof cr.imageDataUrl !== 'string')
  ) {
    return false;
  }

  return true;
}

function isCampaignList(value: unknown): value is AdCampaign[] {
  return Array.isArray(value) && value.every(isCampaignRecord);
}

export interface SnapshotParseResult {
  ok: boolean;
  snapshot?: CoaPlatformSnapshot;
  error?: string;
}

export function parsePlatformSnapshotJson(raw: string): SnapshotParseResult {
  const secCheck = validateJsonBackupPayload(raw);
  if (!secCheck.ok) {
    return { ok: false, error: secCheck.error };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax.' };
  }

  if (typeof parsed !== 'object' || parsed === null) {
    return { ok: false, error: 'Snapshot root must be a JSON object.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.schemaVersion !== STORAGE_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported schemaVersion (expected ${STORAGE_SCHEMA_VERSION}).`,
    };
  }
  if (!isCampaignList(obj.campaigns)) {
    return { ok: false, error: 'Invalid or corrupted campaigns array.' };
  }
  if (
    typeof obj.assignments !== 'object' ||
    obj.assignments === null ||
    Array.isArray(obj.assignments)
  ) {
    return { ok: false, error: 'Invalid assignments object.' };
  }

  // Enforce image byte limits & creative validation across imported data
  for (const camp of obj.campaigns) {
    const check = validateCreativePayload(camp.creative);
    if (!check.ok) {
      return {
        ok: false,
        error: `Campaign "${camp.name}" failed validation: ${check.errors[0]}`,
      };
    }
  }

  const assignments = obj.assignments as Record<string, AdCreativeAssignment>;
  for (const [slotId, creative] of Object.entries(assignments)) {
    if (!AD_SLOT_BY_ID.has(slotId)) {
      return { ok: false, error: `Unknown slotId in assignments: ${slotId}` };
    }
    if (
      creative.imageDataUrl &&
      creative.imageDataUrl.length > MAX_IMAGE_DATA_URL_BYTES
    ) {
      return {
        ok: false,
        error: `Slot "${slotId}" image exceeds 120 KB localStorage limit.`,
      };
    }
  }

  return {
    ok: true,
    snapshot: {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      project:
        typeof obj.project === 'string'
          ? obj.project
          : 'City of Advertising (COA)',
      exportedAt:
        typeof obj.exportedAt === 'string'
          ? obj.exportedAt
          : new Date().toISOString(),
      assignments,
      campaigns: obj.campaigns,
    },
  };
}

export interface CampaignRepository {
  isAvailable(): boolean;
  loadCampaigns(): AdCampaign[];
  saveCampaigns(campaigns: AdCampaign[]): StorageWriteResult;
  loadRole(): UserRole;
  saveRole(role: UserRole): StorageWriteResult;
  estimateUsageBytes(): number;
  clearCampaigns(): void;
}

export function createCampaignRepository(
  adapter: StorageAdapter = localStorageAdapter,
): CampaignRepository {
  return {
    isAvailable: () => adapter.isAvailable(),

    loadCampaigns: () => {
      const stored = adapter.get<AdCampaign[]>(
        CAMPAIGNS_STORAGE_KEY,
        isCampaignList,
      );
      if (stored !== null) {
        return stored;
      }
      const seeded = createSeedCampaigns();
      adapter.set(CAMPAIGNS_STORAGE_KEY, seeded);
      return seeded;
    },

    saveCampaigns: (campaigns) => {
      for (const camp of campaigns) {
        if (
          camp.creative.imageDataUrl &&
          camp.creative.imageDataUrl.length > MAX_IMAGE_DATA_URL_BYTES
        ) {
          return { ok: false, error: 'payload_too_large' };
        }
      }
      return adapter.set(CAMPAIGNS_STORAGE_KEY, campaigns);
    },

    loadRole: () => {
      const stored = adapter.get<UserRole>(
        USER_ROLE_STORAGE_KEY,
        (v): v is UserRole => typeof v === 'string' && VALID_ROLES.has(v),
      );
      return stored ?? 'operator';
    },

    saveRole: (role) => adapter.set(USER_ROLE_STORAGE_KEY, role),

    estimateUsageBytes: () => adapter.estimateUsageBytes(),

    clearCampaigns: () => adapter.remove(CAMPAIGNS_STORAGE_KEY),
  };
}

export const campaignRepository = createCampaignRepository();
