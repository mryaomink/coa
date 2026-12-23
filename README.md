# City of Advertising (COA)

Navigable 3D commercial city experience inspired by Barabai, Hulu Sungai Tengah, South Kalimantan, with integrated digital advertising infrastructure.

## Stack (Locked)
- **UI & 3D Runtime:** React 19 + TypeScript + React Three Fiber (`@react-three/fiber`, `@react-three/drei`) + Three.js
- **State:** Zustand (durable UI & application intent only — never per-frame transforms)
- **Temporary Persistence:** Browser `localStorage` behind a typed, versioned adapter (`coa:v1:*`) ready for future backend replacement
- **Build & Test:** Vite + Vitest + ESLint

## Project Structure
```text
coa/
├── instructions/          # Project harness, architecture, visual bible, phase specs
├── referensi/             # Style & composition reference images (non-survey)
├── public/assets/         # Static runtime assets (GLB/textures in later phases)
├── src/
│   ├── app/               # Root application shell
│   ├── components/        # 2D React UI overlays & error boundary
│   ├── scene/             # 3D R3F scene modules (decoupled from 2D UI)
│   ├── storage/           # Swappable localStorage repository adapter (coa:v1:*)
│   ├── stores/            # Zustand stores (durable state only)
│   └── types/             # Shared TypeScript domain & UI types
└── tests/unit/            # Vitest unit tests
```

## Commands
```bash
npm run dev              # Start local Vite development server
npm run typecheck        # Run TypeScript strict type checking
npm run lint             # Run ESLint across src/ and tests/
npm run validate:assets  # Validate all 13 GLB binaries, UVs, and runtime boundaries
npm run test             # Run Vitest unit tests (39 tests across 11 suites)
npm run build            # Typecheck and create production bundle in dist/
npm run release:check    # Verify bundle budgets, lazy splitting, GLB payload & zero tool leaks
npm run preview          # Preview production build locally
```

## Phase Status
- **Active Phase:** Phase 10 — Optimization and Release (`READY_FOR_REVIEW`, v1.0.0 Release Candidate).
- **Delivered Capabilities (Phases 01–10):**
  - 3-block stylized tropical commercial district inspired by Barabai, Hulu Sungai Tengah (`STYLIZED_CONCEPT_NON_GIS`) with 13 shared glTF 2.0 GLB assets (`456.5 KB`), distance-based block streaming/LOD, GPU-instanced streetscape, Day/Dusk/Night atmosphere, and animated street/river ambience.
  - 19 interactive advertising slots across 4 formats, role-based campaign management platform (`Operator`, `Advertiser`, `Viewer`) with schedule conflict detection, IDR media reporting, and validated JSON backup/restore over versioned `localStorage` (`coa:v1:*`).
  - Phase 10 release hardening: adaptive `High` / `Balanced` rendering tiers (`src/scene/performance/qualityProfile.ts`), WebGL fallback UI (`src/scene/core/SceneCanvas.tsx`), lazy-loaded `CampaignPlatformDrawer`, raster upload & JSON prototype-pollution guards (`src/domain/uploadSecurity.ts`), accessibility & mobile-responsive HUD, automated `npm run release:check`, and [docs/release-checklist.md](docs/release-checklist.md).
- Reference images in `referensi/` are catalogued as **style and composition references only** (not GIS or photogrammetric survey data).
- Optional Phases 11–12 remain unauthorized unless explicitly approved. See `instructions/docs/phase-status.md`.
