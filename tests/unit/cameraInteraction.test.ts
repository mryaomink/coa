import { describe, expect, it } from 'vitest';
import { AD_SLOT_CATALOG } from '../../src/scene/advertising/adSlotCatalog';
import {
  BUILDING_AVOIDANCE_VOLUMES,
  COA_CAMERA_BOUNDS,
  clampTargetInPlace,
  constrainCameraPositionInPlace,
} from '../../src/scene/cameras/cameraBounds';
import {
  CITY_EXPLORER_ITEMS,
  computeAdSlotCameraPose,
} from '../../src/scene/city/poiCatalog';
import { createCameraStore } from '../../src/stores/useCameraStore';

describe('Phase 06 Camera Bounds, Avoidance & Guided Interaction', () => {
  it('clamps pan targets and camera coordinates inside sensible world bounds', () => {
    const target = { x: 999, y: -10, z: -999 };
    clampTargetInPlace(target);
    expect(target.x).toBe(COA_CAMERA_BOUNDS.targetMaxX);
    expect(target.y).toBe(COA_CAMERA_BOUNDS.targetMinY);
    expect(target.z).toBe(COA_CAMERA_BOUNDS.targetMinZ);

    const pos = { x: -200, y: 0.1, z: 200 };
    constrainCameraPositionInPlace(pos);
    expect(pos.x).toBe(COA_CAMERA_BOUNDS.minX);
    expect(pos.y).toBe(COA_CAMERA_BOUNDS.minY);
    expect(pos.z).toBe(COA_CAMERA_BOUNDS.maxZ);
  });

  it('pushes street-level camera positions cleanly outside solid building interiors', () => {
    const cornerVol = BUILDING_AVOIDANCE_VOLUMES[0];
    const insideBuilding = {
      x: (cornerVol.minX + cornerVol.maxX) / 2,
      y: 3.0,
      z: (cornerVol.minZ + cornerVol.maxZ) / 2,
    };

    constrainCameraPositionInPlace(insideBuilding);

    const stillInside =
      insideBuilding.y < cornerVol.maxY &&
      insideBuilding.x > cornerVol.minX &&
      insideBuilding.x < cornerVol.maxX &&
      insideBuilding.z > cornerVol.minZ &&
      insideBuilding.z < cornerVol.maxZ;
    expect(stillInside).toBe(false);
  });

  it('computes safe front-facing guided camera poses for all 13 ad slots', () => {
    for (const slot of AD_SLOT_CATALOG) {
      const pose = computeAdSlotCameraPose(slot);
      expect(pose.position[1]).toBeGreaterThanOrEqual(1.85);
      const dist = Math.hypot(
        pose.position[0] - pose.target[0],
        pose.position[2] - pose.target[2],
      );
      expect(dist).toBeGreaterThanOrEqual(5.0);
      expect(dist).toBeLessThanOrEqual(20.5);
    }
  });

  it('synchronizes district/block/POI/ad-slot selection and guided camera focus requests in useCameraStore', () => {
    const store = createCameraStore();
    expect(CITY_EXPLORER_ITEMS.length).toBeGreaterThanOrEqual(6);

    store.getState().selectCityItem('poi_warung_apam', true);
    expect(store.getState().selectedEntity?.kind).toBe('poi');
    expect(store.getState().selectedEntity?.id).toBe('poi_warung_apam');
    expect(store.getState().guidedRequest?.nonce).toBe(1);

    store.getState().selectAdSlotEntity('slot_rooftop_sw_01', true);
    expect(store.getState().selectedEntity?.kind).toBe('ad_slot');
    expect(store.getState().selectedEntity?.id).toBe('slot_rooftop_sw_01');
    expect(store.getState().guidedRequest?.nonce).toBe(2);

    store.getState().focusSelectedEntity();
    expect(store.getState().guidedRequest?.nonce).toBe(3);

    store.getState().clearSelection();
    expect(store.getState().selectedEntity).toBeNull();
  });
});
