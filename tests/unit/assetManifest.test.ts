import { describe, expect, it } from 'vitest';
import manifestJson from '../../public/assets/asset-manifest.json';
import {
  PHASE03_GLB_URLS,
  type AssetManifest,
} from '../../src/scene/loaders/assetManifest';

const manifest = manifestJson as unknown as AssetManifest;

describe('Hybrid Asset Manifest Contract (Block 01)', () => {
  it('enforces zero browser runtime dependency on production tools', () => {
    expect(manifest.project).toBe('City of Advertising (COA)');
    expect(manifest.runtimeBoundary.requiresScultaAtRuntime).toBe(false);
    expect(manifest.runtimeBoundary.requiresBlenderAtRuntime).toBe(false);
    expect(manifest.runtimeBoundary.requiresGeoMeshyAtRuntime).toBe(false);
    expect(manifest.licenseNotes.scultaMcp).toContain('GPL-3.0');
  });

  it('registers all 23 GLB assets (core + vehicles + landmarks + distinct building archetypes) with required handoff fields', () => {
    expect(manifest.assets).toHaveLength(23);

    const tuguMonument = manifest.assets.find(
      (a) => a.id === 'landmark_tugu_anggang_01',
    );
    expect(tuguMonument?.sourceProject.blenderFile).toBe(
      'production/blender/landmark_tugu_anggang_01.blend',
    );

    const heroKiosk = manifest.assets.find(
      (a) => a.id === 'ad_kiosk_vertical_01',
    );
    expect(heroKiosk?.pipelineStage).toBe('sculta_base_to_blender_refined');
    expect(heroKiosk?.sourceProject.blenderFile).toBe(
      'production/blender/ad_kiosk_vertical_01.blend',
    );

    const heroCorner = manifest.assets.find(
      (a) => a.id === 'building_corner_central_01',
    );
    expect(heroCorner?.pipelineStage).toBe('sculta_base_to_blender_refined');
    expect(heroCorner?.sourceProject.blenderFile).toBe(
      'production/blender/building_corner_central_01.blend',
    );

    for (const asset of manifest.assets) {
      expect(asset.id).toBeTruthy();
      expect(asset.license).toBeTruthy();
      expect(asset.provenance).toBeTruthy();
      expect(asset.pivot).toContain('(0, 0, 0)');
      expect(asset.materialSlots.length).toBeGreaterThan(0);
      expect(asset.triangleCount).toBeGreaterThan(0);
      expect(asset.fileSizeBytes).toBeGreaterThan(0);
      expect(PHASE03_GLB_URLS[asset.id]).toBe(asset.file);
    }
  });
});
