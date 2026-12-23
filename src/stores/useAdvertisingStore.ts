import { create } from 'zustand';
import {
  canDeleteCampaign,
  estimateCampaignBudgetIdr,
  getRolePermissions,
  validateCampaignDraft,
  validateCreativePayload,
  type CampaignDraftInput,
} from '../domain/adPermissions';
import {
  AD_CREATIVE_PRESETS,
  AD_SLOT_BY_ID,
} from '../scene/advertising/adSlotCatalog';
import {
  adAssignmentRepository,
  type AdAssignmentRepository,
} from '../storage/adAssignmentRepository';
import {
  campaignRepository,
  createSeedCampaigns,
  parsePlatformSnapshotJson,
  type CampaignRepository,
} from '../storage/campaignRepository';
import { STORAGE_SCHEMA_VERSION } from '../storage/storageAdapter';
import type {
  AdCampaign,
  AdCreativeAssignment,
  CampaignStatus,
  CoaPlatformSnapshot,
  UserRole,
} from '../types/advertising';
import type { StorageStatus } from '../types/app';

export interface EffectiveSlotDisplay {
  creative: AdCreativeAssignment;
  source: 'preview_campaign' | 'active_campaign' | 'slot_override' | 'default';
  campaignId?: string;
  campaignName?: string;
}

export interface AdvertisingState {
  activeRole: UserRole;
  selectedSlotId: string | null;
  hoveredSlotId: string | null;
  inspectorOpen: boolean;
  platformOpen: boolean;
  previewCampaignId: string | null;
  assignments: Record<string, AdCreativeAssignment>;
  campaigns: AdCampaign[];
  storageStatus: StorageStatus;
  lastError: string | null;
  lastNotice: string | null;

  setActiveRole: (role: UserRole) => void;
  setPlatformOpen: (open: boolean) => void;
  setPreviewCampaignId: (campaignId: string | null) => void;
  selectSlot: (slotId: string | null, openInspector?: boolean) => void;
  setHoveredSlot: (slotId: string | null) => void;
  setInspectorOpen: (open: boolean) => void;
  clearMessages: () => void;

  getEffectiveSlotDisplay: (slotId: string) => EffectiveSlotDisplay | null;
  getEffectiveCreative: (slotId: string) => AdCreativeAssignment | null;

  updateSlotCreative: (
    slotId: string,
    patch: Partial<Omit<AdCreativeAssignment, 'updatedAt'>>,
  ) => boolean;
  applyPresetToSlot: (slotId: string, presetId: string) => boolean;
  resetSlotAssignment: (slotId: string) => void;
  resetAllAssignments: () => void;

  createCampaign: (
    draft: CampaignDraftInput,
    mode?: 'draft' | 'submit',
  ) => { ok: boolean; campaign?: AdCampaign; error?: string };
  setCampaignStatus: (
    campaignId: string,
    nextStatus: CampaignStatus,
  ) => { ok: boolean; error?: string };
  deleteCampaign: (campaignId: string) => { ok: boolean; error?: string };

  exportPlatformJson: () => string;
  importPlatformJson: (rawJson: string) => { ok: boolean; error?: string };
  resetPlatformDatabase: () => { ok: boolean; error?: string };
  getStorageUsageBytes: () => number;
}

export function resolveSlotDisplay(
  slotId: string,
  assignments: Record<string, AdCreativeAssignment>,
  campaigns: readonly AdCampaign[],
  previewCampaignId: string | null,
): EffectiveSlotDisplay | null {
  const slot = AD_SLOT_BY_ID.get(slotId);
  if (!slot) {
    return null;
  }

  if (previewCampaignId) {
    const preview = campaigns.find(
      (c) => c.id === previewCampaignId && c.slotIds.includes(slotId),
    );
    if (preview) {
      return {
        creative: { ...preview.creative, updatedAt: preview.updatedAt },
        source: 'preview_campaign',
        campaignId: preview.id,
        campaignName: preview.name,
      };
    }
  }

  const activeCamp = campaigns.find(
    (c) => c.status === 'active' && c.slotIds.includes(slotId),
  );
  if (activeCamp) {
    return {
      creative: { ...activeCamp.creative, updatedAt: activeCamp.updatedAt },
      source: 'active_campaign',
      campaignId: activeCamp.id,
      campaignName: activeCamp.name,
    };
  }

  const override = assignments[slotId];
  if (override) {
    return {
      creative: override,
      source: 'slot_override',
    };
  }

  return {
    creative: { ...slot.defaultCreative, updatedAt: 'default' },
    source: 'default',
  };
}

export function createAdvertisingStore(
  repo: AdAssignmentRepository = adAssignmentRepository,
  campRepo: CampaignRepository = campaignRepository,
) {
  const available = repo.isAvailable();
  const hydratedAssignments = available ? repo.loadAssignments() : {};
  const hydratedSelected = available ? repo.loadSelectedSlotId() : null;
  const hydratedCampaigns = available
    ? campRepo.loadCampaigns()
    : createSeedCampaigns();
  const hydratedRole = available ? campRepo.loadRole() : 'operator';

  const validSelected =
    hydratedSelected && AD_SLOT_BY_ID.has(hydratedSelected)
      ? hydratedSelected
      : null;

  return create<AdvertisingState>((set, get) => ({
    activeRole: hydratedRole,
    selectedSlotId: validSelected,
    hoveredSlotId: null,
    inspectorOpen: validSelected !== null,
    platformOpen: false,
    previewCampaignId: null,
    assignments: hydratedAssignments,
    campaigns: hydratedCampaigns,
    storageStatus: available ? 'ready' : 'fallback',
    lastError: null,
    lastNotice: null,

    setActiveRole: (role) => {
      campRepo.saveRole(role);
      set({
        activeRole: role,
        lastError: null,
        lastNotice: `Switched role to ${role}.`,
      });
    },

    setPlatformOpen: (open) => set({ platformOpen: open }),

    setPreviewCampaignId: (campaignId) =>
      set({ previewCampaignId: campaignId }),

    selectSlot: (slotId, openInspector = true) => {
      const nextId = slotId && AD_SLOT_BY_ID.has(slotId) ? slotId : null;
      const result = repo.saveSelectedSlotId(nextId);
      set({
        selectedSlotId: nextId,
        inspectorOpen: nextId !== null ? openInspector : get().inspectorOpen,
        storageStatus: result.ok ? 'ready' : 'fallback',
      });
    },

    setHoveredSlot: (slotId) => {
      set({ hoveredSlotId: slotId });
    },

    setInspectorOpen: (open) => set({ inspectorOpen: open }),

    clearMessages: () => set({ lastError: null, lastNotice: null }),

    getEffectiveSlotDisplay: (slotId) =>
      resolveSlotDisplay(
        slotId,
        get().assignments,
        get().campaigns,
        get().previewCampaignId,
      ),

    getEffectiveCreative: (slotId) =>
      resolveSlotDisplay(
        slotId,
        get().assignments,
        get().campaigns,
        get().previewCampaignId,
      )?.creative ?? null,

    updateSlotCreative: (slotId, patch) => {
      const perms = getRolePermissions(get().activeRole);
      if (!perms.canDirectEditSlot) {
        set({
          lastError: `Role "${get().activeRole}" cannot directly edit live slots. Switch to Operator or submit a campaign.`,
        });
        return false;
      }

      const slot = AD_SLOT_BY_ID.get(slotId);
      if (!slot) {
        return false;
      }
      const base = get().assignments[slotId] ?? {
        ...slot.defaultCreative,
        updatedAt: 'default',
      };
      const nextCreative: AdCreativeAssignment = {
        ...base,
        ...patch,
        updatedAt: new Date().toISOString(),
      };

      const creativeCheck = validateCreativePayload(nextCreative);
      if (!creativeCheck.ok) {
        set({
          storageStatus: nextCreative.imageDataUrl
            ? 'quota_warning'
            : get().storageStatus,
          lastError: creativeCheck.errors[0],
        });
        return false;
      }

      const nextAssignments: Record<string, AdCreativeAssignment> = {
        ...get().assignments,
        [slotId]: nextCreative,
      };
      const write = repo.saveAssignments(nextAssignments);
      if (!write.ok) {
        const isQuota =
          write.error === 'quota_exceeded' ||
          write.error === 'payload_too_large';
        set({
          storageStatus: isQuota ? 'quota_warning' : 'fallback',
          lastError:
            write.error === 'payload_too_large'
              ? 'Image exceeds 120 KB localStorage safety limit.'
              : write.error === 'quota_exceeded'
                ? 'Browser localStorage quota exceeded.'
                : 'Unable to persist to localStorage.',
        });
        return false;
      }

      set({
        assignments: nextAssignments,
        storageStatus: 'ready',
        lastError: null,
      });
      return true;
    },

    applyPresetToSlot: (slotId, presetId) => {
      const preset = AD_CREATIVE_PRESETS.find((p) => p.id === presetId);
      if (!preset) {
        return false;
      }
      return get().updateSlotCreative(slotId, {
        headline: preset.headline,
        subheadline: preset.subheadline,
        badge: preset.badge,
        accentColor: preset.accentColor,
        theme: preset.theme,
        imageDataUrl: undefined,
      });
    },

    resetSlotAssignment: (slotId) => {
      if (!getRolePermissions(get().activeRole).canDirectEditSlot) {
        set({
          lastError: `Role "${get().activeRole}" cannot reset live slots.`,
        });
        return;
      }
      const nextAssignments = { ...get().assignments };
      delete nextAssignments[slotId];
      const write = repo.saveAssignments(nextAssignments);
      set({
        assignments: nextAssignments,
        storageStatus: write.ok ? 'ready' : 'fallback',
        lastError: null,
      });
    },

    resetAllAssignments: () => {
      if (!getRolePermissions(get().activeRole).canDirectEditSlot) {
        set({
          lastError: `Role "${get().activeRole}" cannot reset all slot overrides.`,
        });
        return;
      }
      repo.clearAll();
      set({
        assignments: {},
        selectedSlotId: null,
        storageStatus: repo.isAvailable() ? 'ready' : 'fallback',
        lastError: null,
      });
    },

    createCampaign: (draft, mode = 'submit') => {
      const role = get().activeRole;
      const perms = getRolePermissions(role);
      if (!perms.canCreateCampaign) {
        const error = `Role "${role}" is read-only and cannot create campaigns.`;
        set({ lastError: error });
        return { ok: false, error };
      }

      const validation = validateCampaignDraft(draft, get().campaigns);
      if (!validation.ok) {
        const error = validation.errors[0];
        set({ lastError: error });
        return { ok: false, error };
      }

      const now = new Date().toISOString();
      const targetStatus: CampaignStatus =
        mode === 'draft'
          ? 'draft'
          : perms.canApproveOrPublish
            ? 'active'
            : 'pending_review';

      const newCampaign: AdCampaign = {
        id: `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: draft.name.trim(),
        advertiserName: draft.advertiserName.trim(),
        status: targetStatus,
        slotIds: [...draft.slotIds],
        startDate: draft.startDate,
        endDate: draft.endDate,
        estimatedBudgetIdr: estimateCampaignBudgetIdr(
          draft.slotIds,
          draft.startDate,
          draft.endDate,
        ),
        creative: { ...draft.creative },
        createdByRole: role,
        createdAt: now,
        updatedAt: now,
      };

      const nextCampaigns = [newCampaign, ...get().campaigns];
      const write = campRepo.saveCampaigns(nextCampaigns);
      if (!write.ok) {
        const error =
          write.error === 'quota_exceeded' ||
          write.error === 'payload_too_large'
            ? 'Browser localStorage quota exceeded while saving campaign.'
            : 'Unable to persist campaign to localStorage.';
        set({
          storageStatus:
            write.error === 'quota_exceeded' ||
            write.error === 'payload_too_large'
              ? 'quota_warning'
              : 'fallback',
          lastError: error,
        });
        return { ok: false, error };
      }

      set({
        campaigns: nextCampaigns,
        storageStatus: 'ready',
        lastError: null,
        lastNotice:
          targetStatus === 'active'
            ? `Campaign "${newCampaign.name}" published live to ${newCampaign.slotIds.length} slot(s).`
            : targetStatus === 'pending_review'
              ? `Campaign "${newCampaign.name}" submitted for Operator approval.`
              : `Campaign "${newCampaign.name}" saved as draft.`,
      });
      return { ok: true, campaign: newCampaign };
    },

    setCampaignStatus: (campaignId, nextStatus) => {
      const role = get().activeRole;
      const perms = getRolePermissions(role);
      const existing = get().campaigns.find((c) => c.id === campaignId);
      if (!existing) {
        return { ok: false, error: 'Campaign not found.' };
      }

      // Advertisers may only submit their own drafts for operator review
      const advertiserSubmittingOwnDraft =
        role === 'advertiser' &&
        existing.createdByRole === 'advertiser' &&
        existing.status === 'draft' &&
        nextStatus === 'pending_review';

      if (!perms.canApproveOrPublish && !advertiserSubmittingOwnDraft) {
        const error = `Role "${role}" is not permitted to change campaign status to "${nextStatus}".`;
        set({ lastError: error });
        return { ok: false, error };
      }

      if (nextStatus === 'active' || nextStatus === 'pending_review') {
        const check = validateCampaignDraft(
          {
            id: existing.id,
            name: existing.name,
            advertiserName: existing.advertiserName,
            slotIds: existing.slotIds,
            startDate: existing.startDate,
            endDate: existing.endDate,
            creative: existing.creative,
          },
          get().campaigns,
        );
        if (!check.ok) {
          set({ lastError: check.errors[0] });
          return { ok: false, error: check.errors[0] };
        }
      }

      const nextCampaigns = get().campaigns.map((c) =>
        c.id === campaignId
          ? { ...c, status: nextStatus, updatedAt: new Date().toISOString() }
          : c,
      );
      const write = campRepo.saveCampaigns(nextCampaigns);
      if (!write.ok) {
        const error = 'Failed to update campaign status in localStorage.';
        set({ storageStatus: 'fallback', lastError: error });
        return { ok: false, error };
      }

      set({
        campaigns: nextCampaigns,
        storageStatus: 'ready',
        lastError: null,
        lastNotice: `Campaign "${existing.name}" marked as ${nextStatus.replace('_', ' ')}.`,
      });
      return { ok: true };
    },

    deleteCampaign: (campaignId) => {
      const role = get().activeRole;
      const existing = get().campaigns.find((c) => c.id === campaignId);
      if (!existing) {
        return { ok: false, error: 'Campaign not found.' };
      }
      if (!canDeleteCampaign(role, existing)) {
        const error = `Role "${role}" cannot delete "${existing.name}".`;
        set({ lastError: error });
        return { ok: false, error };
      }

      const nextCampaigns = get().campaigns.filter((c) => c.id !== campaignId);
      const write = campRepo.saveCampaigns(nextCampaigns);
      if (!write.ok) {
        set({ storageStatus: 'fallback', lastError: 'Delete failed.' });
        return { ok: false, error: 'Delete failed.' };
      }

      set({
        campaigns: nextCampaigns,
        previewCampaignId:
          get().previewCampaignId === campaignId
            ? null
            : get().previewCampaignId,
        storageStatus: 'ready',
        lastError: null,
        lastNotice: `Deleted campaign "${existing.name}".`,
      });
      return { ok: true };
    },

    exportPlatformJson: () => {
      const snapshot: CoaPlatformSnapshot = {
        schemaVersion: STORAGE_SCHEMA_VERSION,
        project: 'City of Advertising (COA)',
        exportedAt: new Date().toISOString(),
        assignments: get().assignments,
        campaigns: get().campaigns,
      };
      return JSON.stringify(snapshot, null, 2);
    },

    importPlatformJson: (rawJson) => {
      const role = get().activeRole;
      if (!getRolePermissions(role).canExportImportReset) {
        const error = `Only Operator can import JSON backups (current role: ${role}).`;
        set({ lastError: error });
        return { ok: false, error };
      }

      const parsed = parsePlatformSnapshotJson(rawJson);
      if (!parsed.ok || !parsed.snapshot) {
        const error = parsed.error ?? 'Invalid snapshot.';
        set({ lastError: error });
        return { ok: false, error };
      }

      const w1 = repo.saveAssignments(parsed.snapshot.assignments);
      const w2 = campRepo.saveCampaigns(parsed.snapshot.campaigns);
      if (!w1.ok || !w2.ok) {
        const error = 'Failed to save imported data to localStorage (quota limit).';
        set({ storageStatus: 'quota_warning', lastError: error });
        return { ok: false, error };
      }

      set({
        assignments: parsed.snapshot.assignments,
        campaigns: parsed.snapshot.campaigns,
        previewCampaignId: null,
        storageStatus: 'ready',
        lastError: null,
        lastNotice: `Imported ${parsed.snapshot.campaigns.length} campaign(s) & ${Object.keys(parsed.snapshot.assignments).length} slot override(s).`,
      });
      return { ok: true };
    },

    resetPlatformDatabase: () => {
      const role = get().activeRole;
      if (!getRolePermissions(role).canExportImportReset) {
        const error = `Only Operator can reset platform data (current role: ${role}).`;
        set({ lastError: error });
        return { ok: false, error };
      }

      repo.clearAll();
      const seeded = createSeedCampaigns();
      campRepo.saveCampaigns(seeded);
      set({
        assignments: {},
        campaigns: seeded,
        selectedSlotId: null,
        previewCampaignId: null,
        storageStatus: 'ready',
        lastError: null,
        lastNotice: 'Reset localStorage advertising database to initial seed.',
      });
      return { ok: true };
    },

    getStorageUsageBytes: () => campRepo.estimateUsageBytes(),
  }));
}

export const useAdvertisingStore = createAdvertisingStore();
