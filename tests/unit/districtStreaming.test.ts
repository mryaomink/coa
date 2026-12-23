import { describe, expect, it } from 'vitest';
import districtJson from '../../public/assets/district-manifest.json';
import {
  DISTRICT_MANIFEST,
  EXPANSION_BLOCK_LAYOUTS,
} from '../../src/scene/city/districtManifest';
import {
  evaluateBlockLodState,
  evaluateDistrictStreaming,
} from '../../src/scene/streaming/blockStreaming';
import {
  INITIAL_BLOCK_STATES,
  createCityStore,
} from '../../src/stores/useCityStore';

describe('Phase 08 District Expansion, LOD & Hysteresis Streaming', () => {
  it('maintains aligned district manifest metadata with honest non-GIS provenance', () => {
    expect(districtJson.geographicFidelity).toBe('STYLIZED_CONCEPT_NON_GIS');
    expect(DISTRICT_MANIFEST.geographicFidelity).toBe(
      'STYLIZED_CONCEPT_NON_GIS',
    );
    expect(districtJson.blocks).toHaveLength(3);
    expect(DISTRICT_MANIFEST.blocks).toHaveLength(3);

    const ids = DISTRICT_MANIFEST.blocks.map((b) => b.blockId);
    expect(new Set(ids).size).toBe(3);
  });

  it('transitions blocks progressively across high -> lod_proxy -> unloaded with hysteresis anti-popping', () => {
    const eastBlock = DISTRICT_MANIFEST.blocks.find(
      (b) => b.blockId === 'block_barabai_02_east',
    )!;

    // Close to east block -> high
    expect(
      evaluateBlockLodState({ x: 46, z: 10 }, eastBlock, 'unloaded', true),
    ).toBe('high');

    // Inside hysteresis band (92m < 96m <= 100m) stays high when coming from high
    expect(
      evaluateBlockLodState({ x: 46, z: 96 }, eastBlock, 'high', true),
    ).toBe('high');

    // Beyond high + hysteresis (102m > 100m) drops cleanly to lod_proxy
    expect(
      evaluateBlockLodState({ x: 46, z: 102 }, eastBlock, 'high', true),
    ).toBe('lod_proxy');

    // Beyond proxy + hysteresis (162m > 158m) unloads cleanly
    expect(
      evaluateBlockLodState({ x: 46, z: 162 }, eastBlock, 'lod_proxy', true),
    ).toBe('unloaded');

    // Core block never unloads completely even at extreme distance
    const coreBlock = DISTRICT_MANIFEST.blocks[0];
    expect(
      evaluateBlockLodState({ x: 300, z: 300 }, coreBlock, 'high', true),
    ).toBe('lod_proxy');
  });

  it('forces all blocks to high when progressive streaming is disabled', () => {
    const { next } = evaluateDistrictStreaming(
      { x: 200, z: 200 },
      INITIAL_BLOCK_STATES,
      false,
    );
    expect(next).toEqual({
      block_barabai_01: 'high',
      block_barabai_02_east: 'high',
      block_barabai_03_south: 'high',
    });

    const store = createCityStore();
    store.getState().setStreamingEnabled(false);
    expect(store.getState().blockStates.block_barabai_02_east).toBe('high');
    expect(store.getState().blockStates.block_barabai_03_south).toBe('high');
  });

  it('keeps expansion block trees clear of expansion shophouse footprints', () => {
    for (const layout of Object.values(EXPANSION_BLOCK_LAYOUTS)) {
      for (const tree of layout.trees) {
        const radius =
          (tree.assetId === 'tree_tropical_ketapang_01' ? 2.95 : 2.15) *
          tree.scale;
        for (const shop of layout.shoplots) {
          const minX = shop.position[0] - 5.55;
          const maxX = shop.position[0] + 5.55;
          const minZ = shop.position[2] - 5.35;
          const maxZ = shop.position[2] + 5.35;
          const cx = Math.max(minX, Math.min(tree.position[0], maxX));
          const cz = Math.max(minZ, Math.min(tree.position[2], maxZ));
          const clearance = Math.hypot(
            tree.position[0] - cx,
            tree.position[2] - cz,
          );
          expect(
            clearance,
            `${tree.id} collides with ${shop.id}`,
          ).toBeGreaterThanOrEqual(radius + 0.15);
        }
      }
    }
  });
});
