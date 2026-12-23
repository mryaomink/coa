import { describe, expect, it } from 'vitest';
import {
  buildPlatformReport,
  estimateCampaignBudgetIdr,
} from '../../src/domain/adPermissions';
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

describe('Phase 09 Advertising Management Platform (RBAC, Scheduling, Reporting, JSON Backup)', () => {
  it('enforces advertiser -> operator approval workflow and persists campaigns across reloads', () => {
    const memory = createMemoryStorage();
    const adapter = new LocalStorageAdapter({ storage: memory });
    const adRepo = createAdAssignmentRepository(adapter);
    const campRepo = createCampaignRepository(adapter);

    const store = createAdvertisingStore(adRepo, campRepo);

    // 1. Viewer cannot create campaigns or edit slots
    store.getState().setActiveRole('viewer');
    const viewerAttempt = store.getState().createCampaign({
      name: 'Blocked Viewer Ad',
      advertiserName: 'Guest',
      slotIds: ['slot_rooftop_sw_01'],
      startDate: '2027-02-01',
      endDate: '2027-02-10',
      creative: {
        headline: 'HELLO',
        subheadline: 'TEST',
        badge: 'AD',
        accentColor: '#22d3ee',
        theme: 'dark_navy',
      },
    });
    expect(viewerAttempt.ok).toBe(false);

    // 2. Advertiser submits proposal -> enters pending_review (cannot self-approve)
    store.getState().setActiveRole('advertiser');
    const created = store.getState().createCampaign({
      name: 'Kopi Meratus Launch',
      advertiserName: 'Kopi Meratus UMKM',
      slotIds: ['slot_rooftop_sw_01', 'slot_kiosk_nw_01'],
      startDate: '2027-02-01',
      endDate: '2027-02-05',
      creative: {
        headline: 'KOPI MERATUS',
        subheadline: 'BARABAI ROASTERY',
        badge: 'NEW',
        accentColor: '#f59e0b',
        theme: 'warm_sunset',
      },
    });
    expect(created.ok).toBe(true);
    expect(created.campaign?.status).toBe('pending_review');
    expect(created.campaign?.estimatedBudgetIdr).toBe(
      estimateCampaignBudgetIdr(
        ['slot_rooftop_sw_01', 'slot_kiosk_nw_01'],
        '2027-02-01',
        '2027-02-05',
      ),
    );

    const selfApprove = store
      .getState()
      .setCampaignStatus(created.campaign!.id, 'active');
    expect(selfApprove.ok).toBe(false);

    // 3. Operator approves & publishes -> goes live on both targeted 3D slots immediately
    store.getState().setActiveRole('operator');
    const approved = store
      .getState()
      .setCampaignStatus(created.campaign!.id, 'active');
    expect(approved.ok).toBe(true);

    const liveDisplay = store
      .getState()
      .getEffectiveSlotDisplay('slot_rooftop_sw_01');
    expect(liveDisplay?.source).toBe('active_campaign');
    expect(liveDisplay?.creative.headline).toBe('KOPI MERATUS');

    // 4. Reload simulation confirms full persistence in localStorage
    const reloaded = createAdvertisingStore(adRepo, campRepo);
    expect(
      reloaded.getState().getEffectiveCreative('slot_kiosk_nw_01')?.headline,
    ).toBe('KOPI MERATUS');
  });

  it('detects schedule conflicts and rejects invalid dates or oversized images', () => {
    const memory = createMemoryStorage();
    const adapter = new LocalStorageAdapter({ storage: memory });
    const store = createAdvertisingStore(
      createAdAssignmentRepository(adapter),
      createCampaignRepository(adapter),
    );

    // Conflicts with seeded active campaign on slot_roadside_south_01 (2026-12-20..2027-01-05)
    const conflict = store.getState().createCampaign({
      name: 'Overlapping Promo',
      advertiserName: 'Brand X',
      slotIds: ['slot_roadside_south_01'],
      startDate: '2026-12-25',
      endDate: '2027-01-02',
      creative: {
        headline: 'CONFLICT',
        subheadline: 'SHOULD FAIL',
        badge: 'TEST',
        accentColor: '#22d3ee',
        theme: 'dark_navy',
      },
    });
    expect(conflict.ok).toBe(false);
    expect(conflict.error).toContain('Schedule conflict');

    // Invalid date range
    const badDates = store.getState().createCampaign({
      name: 'Bad Dates',
      advertiserName: 'Brand X',
      slotIds: ['slot_rooftop_ne_01'],
      startDate: '2027-03-10',
      endDate: '2027-03-01',
      creative: {
        headline: 'DATES',
        subheadline: 'INVALID',
        badge: 'TEST',
        accentColor: '#22d3ee',
        theme: 'dark_navy',
      },
    });
    expect(badDates.ok).toBe(false);

    // Oversized image data URL
    const hugeImg = store.getState().createCampaign({
      name: 'Huge Image',
      advertiserName: 'Brand X',
      slotIds: ['slot_rooftop_ne_01'],
      startDate: '2027-03-01',
      endDate: '2027-03-05',
      creative: {
        headline: 'BIG IMG',
        subheadline: 'TOO LARGE',
        badge: 'TEST',
        accentColor: '#22d3ee',
        theme: 'dark_navy',
        imageDataUrl: `data:image/jpeg;base64,${'X'.repeat(MAX_IMAGE_DATA_URL_BYTES + 200)}`,
      },
    });
    expect(hugeImg.ok).toBe(false);
    expect(hugeImg.error).toContain('120 KB');
  });

  it('supports validated JSON export/import, role-gated reset, and accurate reporting', () => {
    const memory = createMemoryStorage();
    const adapter = new LocalStorageAdapter({ storage: memory });
    const store = createAdvertisingStore(
      createAdAssignmentRepository(adapter),
      createCampaignRepository(adapter),
    );

    const report = buildPlatformReport(store.getState().campaigns);
    expect(report.totalSlots).toBe(22);
    expect(report.activeCampaigns).toBe(1);
    expect(report.pendingReviewCampaigns).toBe(1);
    expect(report.occupiedSlotCount).toBe(2);

    const exported = store.getState().exportPlatformJson();

    // Reject malformed JSON import
    const badImport = store.getState().importPlatformJson('{broken-json');
    expect(badImport.ok).toBe(false);

    // Reject advertiser attempting DB reset
    store.getState().setActiveRole('advertiser');
    expect(store.getState().resetPlatformDatabase().ok).toBe(false);

    // Operator can import valid snapshot cleanly
    store.getState().setActiveRole('operator');
    const goodImport = store.getState().importPlatformJson(exported);
    expect(goodImport.ok).toBe(true);
    expect(store.getState().resetPlatformDatabase().ok).toBe(true);
  });
});
