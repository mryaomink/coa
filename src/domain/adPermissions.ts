import {
  AD_SLOT_BY_ID,
  AD_SLOT_CATALOG,
} from '../scene/advertising/adSlotCatalog';
import { MAX_IMAGE_DATA_URL_BYTES } from '../storage/adAssignmentRepository';
import type {
  AdCampaign,
  AdCreativePayload,
  AdFormatType,
  CampaignStatus,
  UserRole,
} from '../types/advertising';

export const DAILY_RATE_IDR_BY_FORMAT: Record<AdFormatType, number> = {
  rooftop_billboard: 1_500_000,
  roadside_billboard: 950_000,
  kiosk_vertical: 450_000,
  shop_sign: 350_000,
};

export interface RolePermissions {
  canBrowse: boolean;
  canDirectEditSlot: boolean;
  canCreateCampaign: boolean;
  canApproveOrPublish: boolean;
  canPauseOrResume: boolean;
  canDeleteAnyCampaign: boolean;
  canExportImportReset: boolean;
}

export function getRolePermissions(role: UserRole): RolePermissions {
  if (role === 'operator') {
    return {
      canBrowse: true,
      canDirectEditSlot: true,
      canCreateCampaign: true,
      canApproveOrPublish: true,
      canPauseOrResume: true,
      canDeleteAnyCampaign: true,
      canExportImportReset: true,
    };
  }
  if (role === 'advertiser') {
    return {
      canBrowse: true,
      canDirectEditSlot: false,
      canCreateCampaign: true,
      canApproveOrPublish: false,
      canPauseOrResume: false,
      canDeleteAnyCampaign: false,
      canExportImportReset: false,
    };
  }
  return {
    canBrowse: true,
    canDirectEditSlot: false,
    canCreateCampaign: false,
    canApproveOrPublish: false,
    canPauseOrResume: false,
    canDeleteAnyCampaign: false,
    canExportImportReset: false,
  };
}

export function canDeleteCampaign(role: UserRole, campaign: AdCampaign): boolean {
  if (role === 'operator') {
    return true;
  }
  if (
    role === 'advertiser' &&
    campaign.createdByRole === 'advertiser' &&
    (campaign.status === 'draft' || campaign.status === 'pending_review')
  ) {
    return true;
  }
  return false;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function computeCampaignDays(startDate: string, endDate: string): number {
  if (!ISO_DATE_RE.test(startDate) || !ISO_DATE_RE.test(endDate)) {
    return 0;
  }
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) {
    return 0;
  }
  return Math.floor((end - start) / 86_400_000) + 1;
}

export function estimateCampaignBudgetIdr(
  slotIds: readonly string[],
  startDate: string,
  endDate: string,
): number {
  const days = computeCampaignDays(startDate, endDate);
  if (days <= 0) {
    return 0;
  }
  let dailyTotal = 0;
  for (const id of slotIds) {
    const slot = AD_SLOT_BY_ID.get(id);
    if (slot) {
      dailyTotal += DAILY_RATE_IDR_BY_FORMAT[slot.format];
    }
  }
  return dailyTotal * days;
}

export interface ValidationOutcome {
  ok: boolean;
  errors: string[];
}

export function validateCreativePayload(
  creative: AdCreativePayload,
): ValidationOutcome {
  const errors: string[] = [];
  if (!creative.headline.trim()) {
    errors.push('Headline is required.');
  } else if (creative.headline.trim().length > 28) {
    errors.push('Headline must be 28 characters or fewer.');
  }
  if (creative.subheadline.trim().length > 40) {
    errors.push('Subheadline must be 40 characters or fewer.');
  }
  if (!HEX_COLOR_RE.test(creative.accentColor)) {
    errors.push('Accent color must be a valid 6-digit hex code.');
  }
  if (
    creative.imageDataUrl &&
    creative.imageDataUrl.length > MAX_IMAGE_DATA_URL_BYTES
  ) {
    errors.push('Image exceeds 120 KB localStorage safety limit.');
  }
  return { ok: errors.length === 0, errors };
}

const BLOCKING_STATUSES: ReadonlySet<CampaignStatus> = new Set([
  'active',
  'pending_review',
]);

export function rangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart <= bEnd && aEnd >= bStart;
}

export interface CampaignDraftInput {
  id?: string;
  name: string;
  advertiserName: string;
  slotIds: string[];
  startDate: string;
  endDate: string;
  creative: AdCreativePayload;
}

export function validateCampaignDraft(
  draft: CampaignDraftInput,
  existingCampaigns: readonly AdCampaign[],
): ValidationOutcome {
  const errors: string[] = [];

  if (!draft.name.trim()) {
    errors.push('Campaign name is required.');
  }
  if (!draft.advertiserName.trim()) {
    errors.push('Advertiser name is required.');
  }
  if (draft.slotIds.length === 0) {
    errors.push('Select at least one advertising slot.');
  }
  for (const slotId of draft.slotIds) {
    if (!AD_SLOT_BY_ID.has(slotId)) {
      errors.push(`Unknown slot ID: ${slotId}`);
    }
  }

  const days = computeCampaignDays(draft.startDate, draft.endDate);
  if (days <= 0) {
    errors.push('End date must be on or after start date (YYYY-MM-DD).');
  }

  const creativeCheck = validateCreativePayload(draft.creative);
  errors.push(...creativeCheck.errors);

  if (days > 0) {
    for (const other of existingCampaigns) {
      if (other.id === draft.id || !BLOCKING_STATUSES.has(other.status)) {
        continue;
      }
      if (!rangesOverlap(draft.startDate, draft.endDate, other.startDate, other.endDate)) {
        continue;
      }
      const overlappingSlots = draft.slotIds.filter((s) =>
        other.slotIds.includes(s),
      );
      if (overlappingSlots.length > 0) {
        errors.push(
          `Schedule conflict on ${overlappingSlots.join(', ')} with "${other.name}" (${other.startDate} to ${other.endDate}).`,
        );
      }
    }
  }

  return { ok: errors.length === 0, errors };
}

export interface PlatformReportSummary {
  totalSlots: number;
  occupiedSlotCount: number;
  occupancyRatePct: number;
  activeCampaigns: number;
  pendingReviewCampaigns: number;
  totalActiveBudgetIdr: number;
  byFormat: Array<{
    format: AdFormatType;
    label: string;
    total: number;
    occupied: number;
  }>;
}

export function buildPlatformReport(
  campaigns: readonly AdCampaign[],
): PlatformReportSummary {
  const activeCampaigns = campaigns.filter((c) => c.status === 'active');
  const pendingReviewCampaigns = campaigns.filter(
    (c) => c.status === 'pending_review',
  );

  const occupiedSlots = new Set<string>();
  let totalActiveBudgetIdr = 0;

  for (const campaign of activeCampaigns) {
    totalActiveBudgetIdr += campaign.estimatedBudgetIdr;
    for (const slotId of campaign.slotIds) {
      occupiedSlots.add(slotId);
    }
  }

  const formatMeta: Array<{ format: AdFormatType; label: string }> = [
    { format: 'rooftop_billboard', label: 'Rooftop Frames' },
    { format: 'roadside_billboard', label: 'Roadside Pipe Frames' },
    { format: 'kiosk_vertical', label: 'Sidewalk Kiosks' },
    { format: 'shop_sign', label: 'Shop-Mounted Signs' },
  ];

  const byFormat = formatMeta.map((meta) => {
    const slots = AD_SLOT_CATALOG.filter((s) => s.format === meta.format);
    const occupied = slots.filter((s) => occupiedSlots.has(s.slotId)).length;
    return {
      format: meta.format,
      label: meta.label,
      total: slots.length,
      occupied,
    };
  });

  const totalSlots = AD_SLOT_CATALOG.length;
  const occupiedSlotCount = occupiedSlots.size;

  return {
    totalSlots,
    occupiedSlotCount,
    occupancyRatePct:
      totalSlots > 0 ? Math.round((occupiedSlotCount / totalSlots) * 100) : 0,
    activeCampaigns: activeCampaigns.length,
    pendingReviewCampaigns: pendingReviewCampaigns.length,
    totalActiveBudgetIdr,
    byFormat,
  };
}

export function formatIdr(amount: number): string {
  return `Rp ${amount.toLocaleString('id-ID')}`;
}
