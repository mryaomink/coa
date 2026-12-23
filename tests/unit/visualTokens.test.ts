import { describe, expect, it } from 'vitest';
import {
  CAMERA_PRESETS,
  CAMERA_PRESET_ORDER,
  LIGHTING_PRESETS,
  WORLD_UNITS,
} from '../../src/scene/visual/visualTokens';

describe('visualTokens', () => {
  it('defines consistent 1 unit = 1 meter world proportions', () => {
    expect(WORLD_UNITS.metersPerUnit).toBe(1);
    expect(WORLD_UNITS.roadWidth).toBeGreaterThan(WORLD_UNITS.laneWidth * 2);
    expect(WORLD_UNITS.curbHeight).toBeGreaterThan(0);
    expect(WORLD_UNITS.rooftopBillboardSize[0]).toBeGreaterThan(
      WORLD_UNITS.kioskSize[0],
    );
  });

  it('provides human-scale street-level and elevated bird-eye camera presets', () => {
    expect(CAMERA_PRESET_ORDER).toEqual([
      'birdsEye',
      'cornerHero',
      'streetLevel',
      'riverEdge',
    ]);
    expect(CAMERA_PRESETS.streetLevel.position[1]).toBeCloseTo(
      1.7 + WORLD_UNITS.curbHeight,
      2,
    );
    // Reference-matched high three-quarter aerial framing: looks down over the
    // foreground intersection, river bend and shophouse sprawl toward the skyline.
    expect(CAMERA_PRESETS.birdsEye.position[1]).toBeGreaterThan(30);
    expect(CAMERA_PRESETS.birdsEye.position[1]).toBeLessThan(50);
  });

  it('scales emissive and practical lighting progressively from day to night', () => {
    expect(LIGHTING_PRESETS.day.practicalLightIntensity).toBe(0);
    expect(LIGHTING_PRESETS.dusk.practicalLightIntensity).toBeGreaterThan(0);
    expect(LIGHTING_PRESETS.night.practicalLightIntensity).toBeGreaterThan(
      LIGHTING_PRESETS.dusk.practicalLightIntensity,
    );
    expect(LIGHTING_PRESETS.night.adEmissiveIntensity).toBeGreaterThan(
      LIGHTING_PRESETS.day.adEmissiveIntensity,
    );
  });
});
