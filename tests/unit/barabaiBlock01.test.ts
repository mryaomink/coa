import { describe, expect, it } from 'vitest';
import { AD_SLOT_CATALOG } from '../../src/scene/advertising/adSlotCatalog';
import { BARABAI_BLOCK_01 } from '../../src/scene/city/barabaiBlock01';
import { EXPANSION_BLOCK_LAYOUTS } from '../../src/scene/city/districtManifest';
import { PHASE03_GLB_URLS } from '../../src/scene/loaders/assetManifest';

function dist2D(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
): number {
  return Math.hypot(a[0] - b[0], a[2] - b[2]);
}

describe('BARABAI_BLOCK_01 stable semantic data model', () => {
  it('assigns globally unique stable IDs across all buildings, props, trees, and drainage grates', () => {
    const allIds = [
      BARABAI_BLOCK_01.districtId,
      BARABAI_BLOCK_01.blockId,
      BARABAI_BLOCK_01.heroCornerBuilding.id,
      BARABAI_BLOCK_01.traditionalComplex.id,
      BARABAI_BLOCK_01.warungAnchor.id,
      BARABAI_BLOCK_01.riverBridge.id,
      ...BARABAI_BLOCK_01.modularShoplots.map((b) => b.id),
      ...BARABAI_BLOCK_01.streetLamps.map((p) => p.id),
      ...BARABAI_BLOCK_01.trafficSignals.map((p) => p.id),
      ...BARABAI_BLOCK_01.utilityProps.map((p) => p.id),
      ...BARABAI_BLOCK_01.trees.map((t) => t.id),
      ...BARABAI_BLOCK_01.drainageGrates.map((g) => g.id),
    ];

    expect(new Set(allIds).size).toBe(allIds.length);
    expect(allIds.length).toBeGreaterThanOrEqual(25);
  });

  it('references only valid registered GLB asset IDs for all placed entities', () => {
    const assetIds = [
      BARABAI_BLOCK_01.heroCornerBuilding.assetId,
      BARABAI_BLOCK_01.traditionalComplex.assetId,
      BARABAI_BLOCK_01.warungAnchor.assetId,
      BARABAI_BLOCK_01.riverBridge.assetId,
      ...BARABAI_BLOCK_01.modularShoplots.map((b) => b.assetId),
      ...BARABAI_BLOCK_01.streetLamps.map((p) => p.assetId),
      ...BARABAI_BLOCK_01.trafficSignals.map((p) => p.assetId),
      ...BARABAI_BLOCK_01.utilityProps.map((p) => p.assetId),
      ...BARABAI_BLOCK_01.trees.map((t) => t.assetId),
    ];

    for (const id of assetIds) {
      expect(PHASE03_GLB_URLS[id]).toMatch(/^\/assets\/models\/.+\.glb$/);
    }
  });

  it('maintains clear spatial separation between freestanding billboards/kiosks, trees, and traffic signals', () => {
    const roadsideBillboards = AD_SLOT_CATALOG.filter(
      (s) => s.format === 'roadside_billboard',
    );
    const kiosks = AD_SLOT_CATALOG.filter((s) => s.format === 'kiosk_vertical');

    for (const board of roadsideBillboards) {
      for (const tree of BARABAI_BLOCK_01.trees) {
        expect(
          dist2D(board.position, tree.position),
          `${board.slotId} too close to ${tree.id}`,
        ).toBeGreaterThanOrEqual(5.5);
      }
    }

    for (const kiosk of kiosks) {
      for (const tree of BARABAI_BLOCK_01.trees) {
        expect(
          dist2D(kiosk.position, tree.position),
          `${kiosk.slotId} too close to ${tree.id}`,
        ).toBeGreaterThanOrEqual(3.5);
      }
      for (const sig of BARABAI_BLOCK_01.trafficSignals) {
        expect(
          dist2D(kiosk.position, sig.position),
          `${kiosk.slotId} too close to ${sig.id}`,
        ).toBeGreaterThanOrEqual(2.0);
      }
    }
  });

  it('prevents tree canopies and buildings from colliding with any building footprint AABB across all blocks', () => {
    // Exact GLB-derived world AABBs (minX, maxX, minZ, maxZ) for all Block 01 buildings (including L-wings & awnings)
    const buildingAABBs: Array<{
      id: string;
      minX: number;
      maxX: number;
      minZ: number;
      maxZ: number;
    }> = [
      {
        id: `${BARABAI_BLOCK_01.heroCornerBuilding.id}_south_wing`,
        minX: -20.69,
        maxX: -9.2,
        minZ: -12.25,
        maxZ: -4.61,
      },
      {
        id: `${BARABAI_BLOCK_01.heroCornerBuilding.id}_north_wing`,
        minX: -12.05,
        maxX: -4.61,
        minZ: -23.77,
        maxZ: -5.91,
      },
      {
        id: BARABAI_BLOCK_01.traditionalComplex.id,
        minX: BARABAI_BLOCK_01.traditionalComplex.position[0] - 4.45,
        maxX: BARABAI_BLOCK_01.traditionalComplex.position[0] + 4.45,
        minZ: BARABAI_BLOCK_01.traditionalComplex.position[2] - 4.45,
        maxZ: BARABAI_BLOCK_01.traditionalComplex.position[2] + 4.45,
      },
      {
        id: BARABAI_BLOCK_01.warungAnchor.id,
        minX: BARABAI_BLOCK_01.warungAnchor.position[0] - 2.25,
        maxX: BARABAI_BLOCK_01.warungAnchor.position[0] + 2.25,
        minZ: BARABAI_BLOCK_01.warungAnchor.position[2] - 2.08,
        maxZ: BARABAI_BLOCK_01.warungAnchor.position[2] + 2.08,
      },
      ...BARABAI_BLOCK_01.modularShoplots.map((b) => {
        const sx = b.scale?.[0] ?? 1;
        const sz = b.scale?.[2] ?? 1;
        const hw = (b.assetId === 'building_shoplot_shell_01' ? 6.59 : 5.8) * sx;
        const hd = (b.assetId === 'building_shoplot_shell_01' ? 6.51 : 6.11) * sz;
        const rotated90 = Math.abs(Math.sin(b.rotationY)) > 0.7;
        const ex = rotated90 ? hd : hw;
        const ez = rotated90 ? hw : hd;
        return {
          id: b.id,
          minX: b.position[0] - ex,
          maxX: b.position[0] + ex,
          minZ: b.position[2] - ez,
          maxZ: b.position[2] + ez,
        };
      }),
      ...BARABAI_BLOCK_01.riverStiltHouses.map((b) => {
        const sx = b.scale?.[0] ?? 1;
        const sz = b.scale?.[2] ?? 1;
        return {
          id: b.id,
          minX: b.position[0] - 4.55 * sz,
          maxX: b.position[0] + 4.55 * sz,
          minZ: b.position[2] - 3.98 * sx,
          maxZ: b.position[2] + 3.98 * sx,
        };
      }),
    ];

    // Verify zero pairwise overlap between separate buildings
    for (let i = 0; i < buildingAABBs.length; i += 1) {
      for (let j = i + 1; j < buildingAABBs.length; j += 1) {
        const a = buildingAABBs[i];
        const b = buildingAABBs[j];
        if (
          a.id.startsWith(BARABAI_BLOCK_01.heroCornerBuilding.id) &&
          b.id.startsWith(BARABAI_BLOCK_01.heroCornerBuilding.id)
        ) {
          continue;
        }
        const overlapX = a.minX < b.maxX && a.maxX > b.minX;
        const overlapZ = a.minZ < b.maxZ && a.maxZ > b.minZ;
        expect(
          overlapX && overlapZ,
          `Building ${a.id} overlaps ${b.id}`,
        ).toBe(false);
      }
    }

    for (const tree of BARABAI_BLOCK_01.trees) {
      const canopyRadius =
        (tree.assetId === 'tree_tropical_ketapang_01' ? 2.97 : 2.24) *
        tree.scale;

      for (const bldg of buildingAABBs) {
        const clampedX = Math.max(
          bldg.minX,
          Math.min(tree.position[0], bldg.maxX),
        );
        const clampedZ = Math.max(
          bldg.minZ,
          Math.min(tree.position[2], bldg.maxZ),
        );
        const clearance = Math.hypot(
          tree.position[0] - clampedX,
          tree.position[2] - clampedZ,
        );
        expect(
          clearance,
          `${tree.id} canopy (r=${canopyRadius.toFixed(2)}m) collides with ${bldg.id} (clearance=${clearance.toFixed(2)}m)`,
        ).toBeGreaterThanOrEqual(canopyRadius + 0.15);
      }
    }

    // Also verify both Koi rooftop billboards face southward (+Z component > 0) toward intersection & hero camera
    const swRoof = AD_SLOT_CATALOG.find((s) => s.slotId === 'slot_rooftop_sw_01')!;
    const neRoof = AD_SLOT_CATALOG.find((s) => s.slotId === 'slot_rooftop_ne_01')!;
    expect(Math.sin(swRoof.rotationY)).toBeGreaterThan(0.3);
    expect(Math.cos(swRoof.rotationY)).toBeGreaterThan(0.3);
    expect(Math.sin(neRoof.rotationY)).toBeLessThan(-0.3);
    expect(Math.cos(neRoof.rotationY)).toBeGreaterThan(0.3);
    expect(Object.keys(EXPANSION_BLOCK_LAYOUTS)).toHaveLength(2);
  });

  it('mounts NW corner ruko signs cleanly on solid piers without overlapping south upper windows', () => {
    const bladeNw = AD_SLOT_CATALOG.find((s) => s.slotId === 'slot_blade_nw_01');
    const cornerHero = AD_SLOT_CATALOG.find(
      (s) => s.slotId === 'slot_facade_corner_01',
    );
    const pasarFascia = AD_SLOT_CATALOG.find(
      (s) => s.slotId === 'slot_fascia_pasar_01',
    );

    expect(bladeNw).toBeDefined();
    expect(cornerHero).toBeDefined();
    expect(pasarFascia).toBeDefined();

    // South facade east window ends at x = -11.50; chamfer corner starts at x = -8.24
    const bladeLeftX = bladeNw!.position[0] - bladeNw!.dimensionsMeters.width / 2;
    const bladeRightX = bladeNw!.position[0] + bladeNw!.dimensionsMeters.width / 2;
    expect(bladeLeftX).toBeGreaterThan(-11.4);
    expect(bladeRightX).toBeLessThan(-8.3);

    // Chamfered corner face width is 3.17 m; corner hero & fascia must fit cleanly inside it
    expect(cornerHero!.dimensionsMeters.width).toBeLessThanOrEqual(3.15);
    expect(pasarFascia!.dimensionsMeters.width).toBeLessThanOrEqual(3.15);
  });

  it('maintains clear spacing between PLN utility poles, streetlamps, traffic signals, and Tugu monument', () => {
    for (const pole of BARABAI_BLOCK_01.utilityPoles) {
      for (const lamp of BARABAI_BLOCK_01.streetLamps) {
        expect(
          dist2D(pole.position, lamp.position),
          `${pole.id} too close to ${lamp.id}`,
        ).toBeGreaterThanOrEqual(4.0);
      }
      for (const sig of BARABAI_BLOCK_01.trafficSignals) {
        expect(
          dist2D(pole.position, sig.position),
          `${pole.id} too close to ${sig.id}`,
        ).toBeGreaterThanOrEqual(4.0);
      }
    }

    // Tugu Burung Anggang sits in the West Riverfront Park clear of roads, river rails, and stilt houses
    expect(BARABAI_BLOCK_01.tuguMonument.position[0]).toBeLessThan(-44);
    for (const sig of BARABAI_BLOCK_01.trafficSignals) {
      expect(
        dist2D(BARABAI_BLOCK_01.tuguMonument.position, sig.position),
      ).toBeGreaterThanOrEqual(6.0);
    }

    // Parked Bentor & SE Kiosk must NEVER overlap Warung Apam Barabai (x: 5.35..9.85, z: 6.12..10.28)
    const bentorX = BARABAI_BLOCK_01.parkedBentor.position[0];
    const bentorMinX = bentorX - 1.15;
    expect(bentorMinX).toBeGreaterThan(10.5);

    const kioskSe = AD_SLOT_CATALOG.find((s) => s.slotId === 'slot_kiosk_se_01');
    expect(kioskSe).toBeDefined();
    expect(
      dist2D(kioskSe!.position, BARABAI_BLOCK_01.warungAnchor.position),
    ).toBeGreaterThanOrEqual(4.5);
  });
});
