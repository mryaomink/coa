import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  DAILY_RATE_IDR_BY_FORMAT,
  buildPlatformReport,
  canDeleteCampaign,
  computeCampaignDays,
  estimateCampaignBudgetIdr,
  formatIdr,
  getRolePermissions,
} from '../domain/adPermissions';
import {
  AD_ACCENT_SWATCHES,
  AD_CREATIVE_PRESETS,
  AD_SLOT_CATALOG,
} from '../scene/advertising/adSlotCatalog';
import { useAdvertisingStore } from '../stores/useAdvertisingStore';
import { useCameraStore } from '../stores/useCameraStore';
import type {
  AdCreativeTheme,
  AdFormatType,
  UserRole,
} from '../types/advertising';

type PlatformTab = 'inventory' | 'campaigns' | 'create' | 'reports';

const ROLES: readonly { id: UserRole; label: string }[] = [
  { id: 'operator', label: 'Operator' },
  { id: 'advertiser', label: 'Advertiser' },
  { id: 'viewer', label: 'Viewer' },
];

const THEME_OPTIONS: readonly { id: AdCreativeTheme; label: string }[] = [
  { id: 'dark_navy', label: 'Dark Navy' },
  { id: 'tropical_emerald', label: 'Emerald' },
  { id: 'warm_sunset', label: 'Sunset' },
  { id: 'clean_light', label: 'Light' },
];

export function CampaignPlatformDrawer() {
  const platformOpen = useAdvertisingStore((s) => s.platformOpen);
  const activeRole = useAdvertisingStore((s) => s.activeRole);
  const campaigns = useAdvertisingStore((s) => s.campaigns);
  const previewCampaignId = useAdvertisingStore((s) => s.previewCampaignId);
  const lastError = useAdvertisingStore((s) => s.lastError);
  const lastNotice = useAdvertisingStore((s) => s.lastNotice);

  const setPlatformOpen = useAdvertisingStore((s) => s.setPlatformOpen);
  const setActiveRole = useAdvertisingStore((s) => s.setActiveRole);
  const setPreviewCampaignId = useAdvertisingStore(
    (s) => s.setPreviewCampaignId,
  );
  const selectSlot = useAdvertisingStore((s) => s.selectSlot);
  const createCampaign = useAdvertisingStore((s) => s.createCampaign);
  const setCampaignStatus = useAdvertisingStore((s) => s.setCampaignStatus);
  const deleteCampaign = useAdvertisingStore((s) => s.deleteCampaign);
  const exportPlatformJson = useAdvertisingStore((s) => s.exportPlatformJson);
  const importPlatformJson = useAdvertisingStore((s) => s.importPlatformJson);
  const resetPlatformDatabase = useAdvertisingStore(
    (s) => s.resetPlatformDatabase,
  );
  const getStorageUsageBytes = useAdvertisingStore(
    (s) => s.getStorageUsageBytes,
  );

  const [tab, setTab] = useState<PlatformTab>('campaigns');
  const [formatFilter, setFormatFilter] = useState<AdFormatType | 'all'>('all');

  // New Campaign Scheduler state
  const [campName, setCampName] = useState('');
  const [advertiserName, setAdvertiserName] = useState('');
  const [startDate, setStartDate] = useState('2027-01-12');
  const [endDate, setEndDate] = useState('2027-01-25');
  const [selectedSlots, setSelectedSlots] = useState<string[]>([
    'slot_rooftop_sw_01',
  ]);
  const [headline, setHeadline] = useState('PROMO BARABAI');
  const [subheadline, setSubheadline] = useState('DISKON SPESIAL UMKM');
  const [badge, setBadge] = useState('CAMPAIGN');
  const [accentColor, setAccentColor] = useState<string>('#22d3ee');
  const [theme, setTheme] = useState<AdCreativeTheme>('dark_navy');

  const importFileRef = useRef<HTMLInputElement | null>(null);

  const perms = getRolePermissions(activeRole);
  const report = useMemo(() => buildPlatformReport(campaigns), [campaigns]);

  useEffect(() => {
    if (!platformOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPlatformOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [platformOpen, setPlatformOpen]);

  const activeCampaignBySlot = useMemo(() => {
    const map = new Map<string, string>();
    for (const camp of campaigns) {
      if (camp.status === 'active') {
        for (const sid of camp.slotIds) {
          map.set(sid, camp.name);
        }
      }
    }
    return map;
  }, [campaigns]);

  if (!platformOpen) {
    return null;
  }

  const filteredSlots =
    formatFilter === 'all'
      ? AD_SLOT_CATALOG
      : AD_SLOT_CATALOG.filter((s) => s.format === formatFilter);

  const scheduledDays = computeCampaignDays(startDate, endDate);
  const estimatedBudget = estimateCampaignBudgetIdr(
    selectedSlots,
    startDate,
    endDate,
  );
  const storageKb = (getStorageUsageBytes() / 1024).toFixed(1);

  const toggleSlotPick = (slotId: string) => {
    setSelectedSlots((prev) =>
      prev.includes(slotId)
        ? prev.filter((id) => id !== slotId)
        : [...prev, slotId],
    );
  };

  const handleSubmitCampaign = (mode: 'draft' | 'submit') => {
    const res = createCampaign(
      {
        name: campName,
        advertiserName,
        slotIds: selectedSlots,
        startDate,
        endDate,
        creative: {
          headline,
          subheadline,
          badge,
          accentColor,
          theme,
        },
      },
      mode,
    );
    if (res.ok) {
      setCampName('');
      setAdvertiserName('');
      setTab('campaigns');
    }
  };

  const handleDownloadBackup = () => {
    const json = exportPlatformJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `coa-ad-platform-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const text = await file.text();
    importPlatformJson(text);
  };

  const handleJumpToSlot = (slotId: string) => {
    selectSlot(slotId, true);
    useCameraStore.getState().selectAdSlotEntity(slotId, true);
    setPlatformOpen(false);
  };

  return (
    <section
      className="platform-modal"
      role="dialog"
      aria-modal="true"
      aria-label="City of Advertising management platform"
    >
      <div className="platform-header">
        <div>
          <h2>COA Advertising Platform</h2>
          <p className="ad-inspector-sub">
            Local-first campaign &amp; inventory management (
            <code>localStorage</code> adapter)
          </p>
        </div>

        <div className="platform-header-right">
          <div className="hud-segment" role="group" aria-label="Active user role">
            {ROLES.map((r) => (
              <button
                key={r.id}
                type="button"
                className={
                  activeRole === r.id ? 'hud-btn hud-btn-active' : 'hud-btn'
                }
                aria-pressed={activeRole === r.id}
                onClick={() => setActiveRole(r.id)}
              >
                {r.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="hud-btn"
            onClick={() => setPlatformOpen(false)}
            aria-label="Close advertising platform"
          >
            ✕
          </button>
        </div>
      </div>

      <nav className="platform-tabs" aria-label="Platform sections">
        {(
          [
            { id: 'campaigns', label: `Campaigns (${campaigns.length})` },
            { id: 'inventory', label: `Inventory (${AD_SLOT_CATALOG.length})` },
            { id: 'create', label: '+ Schedule Campaign' },
            { id: 'reports', label: 'Reports & JSON Data' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            className={
              tab === t.id ? 'platform-tab platform-tab-active' : 'platform-tab'
            }
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {lastError && <p className="ad-error">{lastError}</p>}
      {lastNotice && !lastError && <p className="ad-notice">{lastNotice}</p>}

      <div className="platform-content">
        {/* ==================== TAB 1: CAMPAIGNS ==================== */}
        {tab === 'campaigns' && (
          <div className="platform-list">
            {campaigns.length === 0 ? (
              <p className="ad-empty">No campaigns scheduled yet.</p>
            ) : (
              campaigns.map((camp) => {
                const isPreviewing = previewCampaignId === camp.id;
                return (
                  <article key={camp.id} className="campaign-card">
                    <div className="campaign-card-top">
                      <div>
                        <strong>{camp.name}</strong>
                        <span className="campaign-advertiser">
                          {camp.advertiserName} · {camp.startDate} →{' '}
                          {camp.endDate}
                        </span>
                      </div>
                      <span
                        className={`campaign-status campaign-status-${camp.status}`}
                      >
                        {camp.status.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="campaign-meta">
                      <span>
                        Slots ({camp.slotIds.length}):{' '}
                        <code>{camp.slotIds.join(', ')}</code>
                      </span>
                      <span>
                        Headline: <strong>{camp.creative.headline}</strong> ·{' '}
                        {formatIdr(camp.estimatedBudgetIdr)}
                      </span>
                    </div>

                    <div className="campaign-actions">
                      <button
                        type="button"
                        className={
                          isPreviewing ? 'hud-btn hud-btn-active' : 'hud-btn'
                        }
                        onClick={() => {
                          setPreviewCampaignId(isPreviewing ? null : camp.id);
                          if (!isPreviewing && camp.slotIds[0]) {
                            useCameraStore
                              .getState()
                              .selectAdSlotEntity(camp.slotIds[0], true);
                          }
                        }}
                      >
                        {isPreviewing ? 'Stop 3D Preview' : 'Preview in 3D'}
                      </button>

                      {perms.canApproveOrPublish &&
                        (camp.status === 'pending_review' ||
                          camp.status === 'draft' ||
                          camp.status === 'paused') && (
                          <button
                            type="button"
                            className="hud-btn hud-btn-active"
                            onClick={() => setCampaignStatus(camp.id, 'active')}
                          >
                            {camp.status === 'paused'
                              ? 'Resume'
                              : 'Approve & Publish'}
                          </button>
                        )}

                      {perms.canPauseOrResume && camp.status === 'active' && (
                        <button
                          type="button"
                          className="hud-btn"
                          onClick={() => setCampaignStatus(camp.id, 'paused')}
                        >
                          Pause
                        </button>
                      )}

                      {activeRole === 'advertiser' &&
                        camp.createdByRole === 'advertiser' &&
                        camp.status === 'draft' && (
                          <button
                            type="button"
                            className="hud-btn hud-btn-active"
                            onClick={() =>
                              setCampaignStatus(camp.id, 'pending_review')
                            }
                          >
                            Submit for Review
                          </button>
                        )}

                      {canDeleteCampaign(activeRole, camp) && (
                        <button
                          type="button"
                          className="hud-link-btn"
                          onClick={() => deleteCampaign(camp.id)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        )}

        {/* ==================== TAB 2: INVENTORY ==================== */}
        {tab === 'inventory' && (
          <div className="platform-list">
            <div className="platform-filter-row">
              {(
                [
                  { id: 'all', label: 'All (19)' },
                  { id: 'rooftop_billboard', label: 'Rooftop' },
                  { id: 'roadside_billboard', label: 'Roadside Pipe' },
                  { id: 'kiosk_vertical', label: 'Kiosk' },
                  { id: 'shop_sign', label: 'Shop Sign' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={
                    formatFilter === f.id ? 'hud-btn hud-btn-active' : 'hud-btn'
                  }
                  onClick={() => setFormatFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="inventory-grid">
              {filteredSlots.map((slot) => {
                const activeCamp = activeCampaignBySlot.get(slot.slotId);
                return (
                  <div key={slot.slotId} className="inventory-card">
                    <div className="inventory-card-top">
                      <strong>{slot.displayName}</strong>
                      <span
                        className={
                          activeCamp
                            ? 'campaign-status campaign-status-active'
                            : 'campaign-status campaign-status-draft'
                        }
                      >
                        {activeCamp ? 'Booked' : 'Available'}
                      </span>
                    </div>
                    <div className="inventory-card-meta">
                      <code>{slot.slotId}</code> ·{' '}
                      {slot.dimensionsMeters.width}×
                      {slot.dimensionsMeters.height}m ·{' '}
                      {formatIdr(DAILY_RATE_IDR_BY_FORMAT[slot.format])}/day
                    </div>
                    {activeCamp && (
                      <div className="inventory-booked-note">
                        Active: {activeCamp}
                      </div>
                    )}
                    <button
                      type="button"
                      className="hud-link-btn"
                      onClick={() => handleJumpToSlot(slot.slotId)}
                    >
                      Inspect &amp; Fly in 3D →
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: NEW CAMPAIGN ==================== */}
        {tab === 'create' && (
          <div className="platform-form">
            {!perms.canCreateCampaign ? (
              <p className="ad-empty">
                Role <strong>Viewer</strong> is read-only. Switch to{' '}
                <strong>Advertiser</strong> (to submit proposals) or{' '}
                <strong>Operator</strong> (to publish directly).
              </p>
            ) : (
              <>
                <div className="platform-form-row">
                  <label className="ad-field">
                    <span className="ad-label">Campaign Name</span>
                    <input
                      className="ad-input"
                      placeholder="e.g. Promo Ramadan Barabai"
                      value={campName}
                      onChange={(e) => setCampName(e.target.value)}
                    />
                  </label>
                  <label className="ad-field">
                    <span className="ad-label">Advertiser / Brand</span>
                    <input
                      className="ad-input"
                      placeholder="e.g. Kopi Meratus HST"
                      value={advertiserName}
                      onChange={(e) => setAdvertiserName(e.target.value)}
                    />
                  </label>
                </div>

                <div className="platform-form-row">
                  <label className="ad-field">
                    <span className="ad-label">Start Date</span>
                    <input
                      type="date"
                      className="ad-input"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </label>
                  <label className="ad-field">
                    <span className="ad-label">End Date</span>
                    <input
                      type="date"
                      className="ad-input"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </label>
                </div>

                <div className="ad-field">
                  <span className="ad-label">
                    Target Slots ({selectedSlots.length} selected ·{' '}
                    {scheduledDays} days · Est. {formatIdr(estimatedBudget)})
                  </span>
                  <div className="slot-picker-grid">
                    {AD_SLOT_CATALOG.map((slot) => {
                      const checked = selectedSlots.includes(slot.slotId);
                      return (
                        <label
                          key={slot.slotId}
                          className={
                            checked
                              ? 'slot-chip slot-chip-active'
                              : 'slot-chip'
                          }
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSlotPick(slot.slotId)}
                          />
                          <span>{slot.displayName}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="ad-field">
                  <span className="ad-label">Quick Fill Creative Preset</span>
                  <div className="ad-preset-grid">
                    {AD_CREATIVE_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="ad-preset-btn"
                        onClick={() => {
                          setHeadline(p.headline);
                          setSubheadline(p.subheadline);
                          setBadge(p.badge);
                          setAccentColor(p.accentColor);
                          setTheme(p.theme);
                        }}
                      >
                        <span
                          className="ad-swatch-dot"
                          style={{ backgroundColor: p.accentColor }}
                        />
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="platform-form-row">
                  <label className="ad-field">
                    <span className="ad-label">Headline (max 28)</span>
                    <input
                      className="ad-input"
                      maxLength={28}
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                    />
                  </label>
                  <label className="ad-field">
                    <span className="ad-label">Subheadline (max 40)</span>
                    <input
                      className="ad-input"
                      maxLength={40}
                      value={subheadline}
                      onChange={(e) => setSubheadline(e.target.value)}
                    />
                  </label>
                  <label className="ad-field">
                    <span className="ad-label">Badge</span>
                    <input
                      className="ad-input"
                      maxLength={18}
                      value={badge}
                      onChange={(e) => setBadge(e.target.value)}
                    />
                  </label>
                </div>

                <div className="platform-form-row">
                  <div className="ad-swatch-row">
                    {AD_ACCENT_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        className={
                          accentColor === hex
                            ? 'ad-swatch ad-swatch-active'
                            : 'ad-swatch'
                        }
                        style={{ backgroundColor: hex }}
                        onClick={() => setAccentColor(hex)}
                      />
                    ))}
                  </div>
                  <div className="ad-theme-row">
                    {THEME_OPTIONS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        className={
                          theme === t.id ? 'hud-btn hud-btn-active' : 'hud-btn'
                        }
                        onClick={() => setTheme(t.id)}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="campaign-actions">
                  <button
                    type="button"
                    className="hud-btn hud-btn-active"
                    onClick={() => handleSubmitCampaign('submit')}
                  >
                    {perms.canApproveOrPublish
                      ? 'Publish Campaign Live'
                      : 'Submit for Operator Review'}
                  </button>
                  <button
                    type="button"
                    className="hud-btn"
                    onClick={() => handleSubmitCampaign('draft')}
                  >
                    Save as Draft
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* ==================== TAB 4: REPORTS & DATA ==================== */}
        {tab === 'reports' && (
          <div className="platform-list">
            <div className="report-kpi-grid">
              <div className="report-kpi">
                <span>Occupancy Rate</span>
                <strong>
                  {report.occupancyRatePct}% ({report.occupiedSlotCount}/
                  {report.totalSlots})
                </strong>
              </div>
              <div className="report-kpi">
                <span>Active Campaigns</span>
                <strong>{report.activeCampaigns}</strong>
              </div>
              <div className="report-kpi">
                <span>Pending Review</span>
                <strong>{report.pendingReviewCampaigns}</strong>
              </div>
              <div className="report-kpi">
                <span>Active Media Value</span>
                <strong>{formatIdr(report.totalActiveBudgetIdr)}</strong>
              </div>
            </div>

            <div className="ad-meta-card">
              <strong>Occupancy by Format</strong>
              {report.byFormat.map((row) => (
                <div key={row.format} className="ad-meta-row">
                  <span>{row.label}</span>
                  <code>
                    {row.occupied}/{row.total} booked
                  </code>
                </div>
              ))}
            </div>

            <div className="ad-meta-card">
              <div className="ad-meta-row">
                <strong>Temporary Database (localStorage)</strong>
                <code>{storageKb} KB / ~5,120 KB</code>
              </div>
              <p className="ad-meta-note">
                Stored under versioned <code>coa:v1:*</code> keys behind
                swappable repository adapters ready for future backend API
                migration.
              </p>
              <div className="campaign-actions">
                <button
                  type="button"
                  className="hud-btn hud-btn-active"
                  onClick={handleDownloadBackup}
                >
                  Export JSON Backup
                </button>

                <input
                  ref={importFileRef}
                  type="file"
                  accept="application/json,.json"
                  className="ad-file-hidden"
                  onChange={handleImportFile}
                />
                <button
                  type="button"
                  className="hud-btn"
                  disabled={!perms.canExportImportReset}
                  title={
                    perms.canExportImportReset
                      ? 'Import validated COA JSON snapshot'
                      : 'Operator role required'
                  }
                  onClick={() => importFileRef.current?.click()}
                >
                  Import JSON
                </button>

                <button
                  type="button"
                  className="hud-link-btn"
                  disabled={!perms.canExportImportReset}
                  onClick={() => resetPlatformDatabase()}
                >
                  Reset DB to Seed
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
