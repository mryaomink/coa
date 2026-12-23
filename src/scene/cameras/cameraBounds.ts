import { BARABAI_BLOCK_01 } from '../city/barabaiBlock01';
import { EXPANSION_BLOCK_LAYOUTS } from '../city/districtManifest';

export interface CameraWorldBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  targetMinX: number;
  targetMaxX: number;
  targetMinY: number;
  targetMaxY: number;
  targetMinZ: number;
  targetMaxZ: number;
}

export const COA_CAMERA_BOUNDS: CameraWorldBounds = {
  minX: -72,
  maxX: 110,
  minY: 1.55,
  maxY: 85,
  minZ: -68,
  maxZ: 110,
  targetMinX: -48,
  targetMaxX: 78,
  targetMinY: 0.6,
  targetMaxY: 18,
  targetMinZ: -44,
  targetMaxZ: 74,
};

export interface BuildingAvoidanceVolume {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}

const AVOIDANCE_PAD = 0.85;

/**
 * Lightweight analytical avoidance volumes around Block 01 primary buildings
 * so low street-level orbit/pan cannot clip inside solid building interiors.
 */
export const BUILDING_AVOIDANCE_VOLUMES: readonly BuildingAvoidanceVolume[] = [
  {
    id: BARABAI_BLOCK_01.heroCornerBuilding.id,
    minX: -17.6 - AVOIDANCE_PAD,
    maxX: -5.2 + AVOIDANCE_PAD,
    minZ: -17.8 - AVOIDANCE_PAD,
    maxZ: -5.4 + AVOIDANCE_PAD,
    maxY: 12.2,
  },
  {
    id: BARABAI_BLOCK_01.traditionalComplex.id,
    minX: -21.2 - AVOIDANCE_PAD,
    maxX: -13.6 + AVOIDANCE_PAD,
    minZ: -21.4 - AVOIDANCE_PAD,
    maxZ: -13.8 + AVOIDANCE_PAD,
    maxY: 13.8,
  },
  ...BARABAI_BLOCK_01.modularShoplots.map((shop) => ({
    id: shop.id,
    minX: shop.position[0] - 5.4 - AVOIDANCE_PAD,
    maxX: shop.position[0] + 5.4 + AVOIDANCE_PAD,
    minZ: shop.position[2] - 5.2 - AVOIDANCE_PAD,
    maxZ: shop.position[2] + 5.2 + AVOIDANCE_PAD,
    maxY: 8.6,
  })),
  ...Object.values(EXPANSION_BLOCK_LAYOUTS).flatMap((layout) =>
    layout.shoplots.map((shop) => ({
      id: shop.id,
      minX: shop.position[0] - 5.4 - AVOIDANCE_PAD,
      maxX: shop.position[0] + 5.4 + AVOIDANCE_PAD,
      minZ: shop.position[2] - 5.2 - AVOIDANCE_PAD,
      maxZ: shop.position[2] + 5.2 + AVOIDANCE_PAD,
      maxY: 8.6,
    })),
  ),
];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export interface MutableVec3Like {
  x: number;
  y: number;
  z: number;
}

/**
 * Clamps OrbitControls target inside sensible district exploration bounds
 * without allocating objects (safe inside useFrame).
 */
export function clampTargetInPlace(
  target: MutableVec3Like,
  bounds: CameraWorldBounds = COA_CAMERA_BOUNDS,
): void {
  target.x = clamp(target.x, bounds.targetMinX, bounds.targetMaxX);
  target.y = clamp(target.y, bounds.targetMinY, bounds.targetMaxY);
  target.z = clamp(target.z, bounds.targetMinZ, bounds.targetMaxZ);
}

/**
 * Clamps camera world position to safe sky/ground limits and gently pushes it
 * outside solid building volumes along the shortest exit axis (zero allocations).
 */
export function constrainCameraPositionInPlace(
  pos: MutableVec3Like,
  bounds: CameraWorldBounds = COA_CAMERA_BOUNDS,
  volumes: readonly BuildingAvoidanceVolume[] = BUILDING_AVOIDANCE_VOLUMES,
): void {
  pos.x = clamp(pos.x, bounds.minX, bounds.maxX);
  pos.y = clamp(pos.y, bounds.minY, bounds.maxY);
  pos.z = clamp(pos.z, bounds.minZ, bounds.maxZ);

  for (let i = 0; i < volumes.length; i += 1) {
    const v = volumes[i];
    if (
      pos.y < v.maxY &&
      pos.x > v.minX &&
      pos.x < v.maxX &&
      pos.z > v.minZ &&
      pos.z < v.maxZ
    ) {
      const dxMin = pos.x - v.minX;
      const dxMax = v.maxX - pos.x;
      const dzMin = pos.z - v.minZ;
      const dzMax = v.maxZ - pos.z;
      const dyTop = v.maxY - pos.y;
      const minPen = Math.min(dxMin, dxMax, dzMin, dzMax, dyTop);

      if (minPen === dxMin) {
        pos.x = v.minX;
      } else if (minPen === dxMax) {
        pos.x = v.maxX;
      } else if (minPen === dzMin) {
        pos.z = v.minZ;
      } else if (minPen === dzMax) {
        pos.z = v.maxZ;
      } else {
        pos.y = v.maxY;
      }
    }
  }
}
