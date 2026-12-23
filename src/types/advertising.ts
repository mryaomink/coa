export type AdFormatType =
  | 'rooftop_billboard'
  | 'roadside_billboard'
  | 'kiosk_vertical'
  | 'shop_sign';

export type AdCreativeTheme =
  | 'dark_navy'
  | 'tropical_emerald'
  | 'warm_sunset'
  | 'clean_light';

export type UserRole = 'operator' | 'advertiser' | 'viewer';

export type CampaignStatus =
  | 'draft'
  | 'pending_review'
  | 'active'
  | 'paused'
  | 'completed';

export interface AdCreativePayload {
  headline: string;
  subheadline: string;
  badge: string;
  accentColor: string;
  theme: AdCreativeTheme;
  /** Optional lightweight resized image data URL (guarded <= 120 KB for localStorage) */
  imageDataUrl?: string;
}

export interface AdCreativeAssignment extends AdCreativePayload {
  updatedAt: string;
}

export interface AdCampaign {
  id: string;
  name: string;
  advertiserName: string;
  status: CampaignStatus;
  slotIds: string[];
  /** ISO date YYYY-MM-DD */
  startDate: string;
  /** ISO date YYYY-MM-DD */
  endDate: string;
  estimatedBudgetIdr: number;
  creative: AdCreativePayload;
  createdByRole: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface CoaPlatformSnapshot {
  schemaVersion: number;
  project: string;
  exportedAt: string;
  assignments: Record<string, AdCreativeAssignment>;
  campaigns: AdCampaign[];
}

export interface AdCreativePreset {
  id: string;
  label: string;
  headline: string;
  subheadline: string;
  badge: string;
  accentColor: string;
  theme: AdCreativeTheme;
}

export interface AdSlotDefinition {
  /** Stable semantic slot ID independent of 3D mesh names */
  slotId: string;
  displayName: string;
  format: AdFormatType;
  formatLabel: string;
  districtId: string;
  blockId: string;
  buildingId?: string;
  dimensionsMeters: {
    width: number;
    height: number;
    depth?: number;
  };
  /** World-space mounting position */
  position: [number, number, number];
  rotationY: number;
  placementNote: string;
  defaultCreative: AdCreativePayload;
}
