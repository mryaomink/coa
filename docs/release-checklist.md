# City of Advertising (COA) — Release Readiness & Deployment Guide (v1.0)

This document records the Phase 10 optimization, security, accessibility, browser support, license provenance, deployment, monitoring, and rollback posture for **City of Advertising (COA)**.

## 1. Performance & Payload Budgets

| Metric | Target | Measured / Configured | Verification |
| --- | --- | --- | --- |
| App entry chunk (`dist/assets/index-*.js`) | `<= 160 KB` raw | `124.0 KB` raw (`31.9 KB` gzip) | `scripts/release-check.mjs` |
| Lazy Platform modal (`CampaignPlatformDrawer-*.js`) | Code-split out of initial paint | `12.4 KB` raw (`3.7 KB` gzip) loaded via `React.lazy` + `Suspense` | `src/components/HudOverlay.tsx` |
| Shared 3D GLB payload (13 assets, 3 blocks) | `<= 600 KB` total | `456.5 KB` (`467,392` bytes) across 13 glTF 2.0 `.glb` files | `npm run validate:assets` |
| Rendering quality tiers | Adaptive Desktop & Mobile | `High` (DPR 1–2, 2048px shadows) & `Balanced` (DPR 1–1.5, 1024px shadows, auto-detected on narrow viewports / `<= 4` cores) | `src/scene/performance/qualityProfile.ts` |
| District streaming & LOD | Distance-based mounting + hysteresis | 3 blocks (`block_barabai_01`, `block_barabai_02_east`, `block_barabai_03_south`), `near` / `mid` / `far` tiers, 19 semantic ad slots | `src/scene/streaming/blockStreaming.ts` |
| GPU instancing | Street props, foliage, road markings | `InstancedMesh` for lamps, light pools/cones, signals, PLN boxes, Ketapang/Palm trees, and 46 road markings | `src/scene/environment/InstancedStreetscape.tsx` |
| Frame-loop discipline | Zero React/Zustand churn per frame | All vehicle, river boat, cloud, camera damping, and beacon motion uses Three.js refs inside `useFrame`; HUD telemetry throttled to 1 Hz | `src/scene/performance/PerformanceProbe.tsx` |

### Draco / KTX2 Policy (Evaluated & Documented)
- All **13 shared GLB models** across the entire 3-block district total **456.5 KB** (`467,392` bytes) uncompressed (and transfer even smaller over HTTP gzip/Brotli).
- Loading a Draco WASM decoder (~180 KB) + client decode latency yields **negative net benefit** at v1.0 scale.
- **Re-evaluation threshold:** Enable `EXT_meshopt_compression` / Draco + KTX2 Basis Universal once total district GLB payload exceeds **2.5 MB** or texture-heavy architectural packs are introduced in future phases.

---

## 2. Browser & Device Verification Matrix

COA targets WebGL 2 / WebGL 1 capable browsers with graceful fallback UI on unsupported environments:

| Platform | Target Browsers | Default Quality Tier | Verification Focus |
| --- | --- | --- | --- |
| Desktop macOS / Windows | Chrome (latest), Edge (latest), Safari 17+, Firefox (latest) | `High` (`Balanced` if `<= 4` CPU cores) | 60 FPS cruise target, Day/Dusk/Night transitions, keyboard shortcuts (`1–4`, `WASD`, `F`, `Esc`), Platform CRUD |
| Mobile / Tablet | iOS Safari 17+, Android Chrome (latest) | `Balanced` (auto-selected when `innerWidth <= 900`) | Touch orbit/zoom, responsive bottom HUD (`@media (max-width: 768px)`), drawer legibility, thermal/DPR cap `1.5` |
| No-WebGL / Headless | Software / WebGL-disabled browser | Fallback UI | `isWebGLSupported()` renders accessible recovery notice without crashing |

---

## 3. Accessibility & Resilience

- **WebGL Pre-flight & Context Loss:**
  - `SceneCanvas.tsx` runs `isWebGLSupported()` before mounting `<Canvas>` and renders a clean fallback card with guidance if WebGL is unavailable.
  - `webglcontextlost` and `webglcontextrestored` events are handled gracefully with a one-click reload option, wrapped in `SceneErrorBoundary`.
- **Keyboard & Screen Reader Support:**
  - Viewport exposed as `<section role="region" aria-label="City of Advertising 3D viewport">`.
  - Live HUD status announcements via `.sr-only` + `aria-live="polite"`.
  - `CampaignPlatformDrawer` sets `role="dialog" aria-modal="true"` and closes on `Escape`.
  - `prefers-reduced-motion: reduce` disables CSS transitions/animations in `src/app/App.css`.
- **`localStorage` Quota, Migration & Backup Resilience:**
  - All keys are namespaced and versioned under `coa:v1:*` behind the swappable `StorageAdapter` interface (`src/storage/storageAdapter.ts`).
  - Older preference payloads gracefully upgrade missing fields (`qualityTier`, `livingAmbience`, `assetSourceMode`) without resetting user settings.
  - Quota exhaustion triggers a non-destructive `quota_warning` state and preserves in-memory session state.
  - Full JSON snapshot **Export / Import / Reset** is available in **Platform → Reports & Data** for offline backup and cross-device migration.

---

## 4. Security & Upload Hardening

Implemented in `src/domain/uploadSecurity.ts`, `src/components/AdSlotInspector.tsx`, and `src/storage/campaignRepository.ts`:

- **Creative Image Upload Guard (`validateImageUploadFile`):**
  - Strict MIME allowlist: `image/png`, `image/jpeg`, `image/webp` only.
  - Rejects `image/svg+xml`, `text/html`, and non-raster files to prevent stored SVG/script XSS.
  - Rejects empty (`0 byte`) files and raw files exceeding **5 MB**.
  - Accepted images are decoded and re-encoded via HTML `<canvas>` (stripping metadata/EXIF) and capped at **120 KB** data URL size before persisting to `localStorage`.
- **JSON Backup Import Guard (`validateJsonBackupPayload` & `parsePlatformSnapshotJson`):**
  - Rejects empty payloads, payloads exceeding **1 MB**, invalid `schemaVersion`, unknown `slotId` references, invalid campaign creative payloads, and any JSON containing prototype-pollution keys (`"__proto__"`, `"constructor"`, `"prototype"`).
- **Client-Side RBAC Disclosure:**
  - `Operator` / `Advertiser` / `Viewer` role switching enforces domain workflow rules in the prototype UI (`src/domain/adPermissions.ts`). When migrating from temporary `localStorage` to a backend API in a future release, enforce identical role checks server-side with authenticated session tokens.

---

## 5. Privacy, License & Provenance Audit

- **Privacy:** Zero third-party analytics, tracking pixels, cookies, or external network telemetry. All preferences, ad assignments, and campaigns remain 100% local in browser `localStorage` (`coa:v1:*`).
- **Production-Tool License Boundary (GPL-3.0 Isolation):**
  - **Sculta MCP** (GPL-3.0) and **Blender 5.3.1** (GPL-3.0) are **authoring-time tools only**.
  - Zero Sculta, Blender, or GeoMeshy packages or scripts exist in `package.json` runtime dependencies or in `dist/` bundles (enforced automatically by `npm run validate:assets` and `npm run release:check`).
  - Runtime browser dependencies are MIT/ISC-compatible (`react`, `react-dom`, `three`, `@react-three/fiber`, `@react-three/drei`, `zustand`).
- **Geographic & Visual Provenance:**
  - `public/assets/district-manifest.json` explicitly declares `geographicFidelity: "STYLIZED_CONCEPT_NON_GIS"`.
  - Images in `referensi/` are catalogued in `instructions/docs/visual-bible.md` strictly as stylized artistic references inspired by Barabai, Hulu Sungai Tengah, South Kalimantan — not GIS or survey geometry.

---

## 6. Deployment, Caching, Monitoring & Rollback

### Static Hosting & HTTP Headers
Build artifacts are emitted to `dist/` via `npm run build` and can be hosted on any static CDN (Cloudflare Pages, Firebase Hosting, Netlify, Vercel, or Nginx):

- **`/assets/*` (hashed JS/CSS chunks):** `Cache-Control: public, max-age=31536000, immutable`
- **`/assets/models/*.glb` & `/assets/*.json`:** `Cache-Control: public, max-age=86400, must-revalidate`
- **`/index.html`:** `Cache-Control: no-cache`
- **Recommended Security Headers:**
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Content-Security-Policy`: `default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self';`

### Client Error & Performance Monitoring Hook Points
- `SceneErrorBoundary` (`src/components/SceneErrorBoundary.tsx`) captures React/R3F render crashes — attach Sentry/Cloudflare RUM reporting inside `componentDidCatch`.
- `PerformanceProbe` (`src/scene/performance/PerformanceProbe.tsx`) publishes 1 Hz FPS, draw-call, and triangle snapshots to `useAppStore.perfSnapshot`.
- WebGL context loss events are handled inside `SceneCanvas.tsx`.

### Release & Rollback Procedure
1. **Pre-release gate (must all pass with zero errors):**
   ```bash
   npm run validate:assets && npm run typecheck && npm run lint && npm run test && npm run build && npm run release:check
   ```
2. **Deploy:** Publish immutable `dist/` directory to static hosting with release tag `v1.0.0`.
3. **Smoke check post-deploy:** Verify `/`, WebGL scene mount, 13 GLB loads (HTTP 200), Day/Dusk/Night toggle, High/Balanced toggle, slot click + campaign publish, and zero browser console errors.
4. **Rollback:** Because `dist/` is stateless and `localStorage` keys are schema-versioned (`coa:v1:*`), immediately re-point the CDN/hosting alias to the previous release artifact. Any future breaking schema change MUST bump `STORAGE_SCHEMA_VERSION` (`v2`) with a non-destructive read-migrator so rolling back never corrupts existing `coa:v1:*` records.
