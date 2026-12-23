import {
  DISTRICT_MANIFEST,
  type BlockId,
  type BlockLodState,
  type DistrictBlockSpec,
} from '../city/districtManifest';

export interface PointXZ {
  x: number;
  z: number;
}

/**
 * Pure deterministic distance-based streaming & LOD evaluator with hysteresis
 * so camera motion near block boundaries never causes load/unload popping.
 */
export function evaluateBlockLodState(
  cameraPos: PointXZ,
  block: DistrictBlockSpec,
  previousState: BlockLodState,
  streamingEnabled: boolean,
  hysteresisMeters: number = DISTRICT_MANIFEST.hysteresisMeters,
): BlockLodState {
  if (!streamingEnabled) {
    return 'high';
  }

  const dist = Math.hypot(
    cameraPos.x - block.center[0],
    cameraPos.z - block.center[2],
  );

  // Core anchor block stays high or lod_proxy (never unloads completely)
  if (block.alwaysLoaded) {
    if (previousState === 'high') {
      return dist > block.lodHighMaxMeters + hysteresisMeters
        ? 'lod_proxy'
        : 'high';
    }
    return dist <= block.lodHighMaxMeters ? 'high' : 'lod_proxy';
  }

  if (previousState === 'high') {
    if (dist > block.lodProxyMaxMeters + hysteresisMeters) {
      return 'unloaded';
    }
    if (dist > block.lodHighMaxMeters + hysteresisMeters) {
      return 'lod_proxy';
    }
    return 'high';
  }

  if (previousState === 'lod_proxy') {
    if (dist <= block.lodHighMaxMeters) {
      return 'high';
    }
    if (dist > block.lodProxyMaxMeters + hysteresisMeters) {
      return 'unloaded';
    }
    return 'lod_proxy';
  }

  // previousState === 'unloaded'
  if (dist <= block.lodHighMaxMeters) {
    return 'high';
  }
  if (dist <= block.lodProxyMaxMeters) {
    return 'lod_proxy';
  }
  return 'unloaded';
}

export function evaluateDistrictStreaming(
  cameraPos: PointXZ,
  previous: Record<BlockId, BlockLodState>,
  streamingEnabled: boolean,
): { next: Record<BlockId, BlockLodState>; changed: boolean } {
  const next = { ...previous };
  let changed = false;

  for (const block of DISTRICT_MANIFEST.blocks) {
    const prevState = previous[block.blockId];
    const nextState = evaluateBlockLodState(
      cameraPos,
      block,
      prevState,
      streamingEnabled,
    );
    if (nextState !== prevState) {
      next[block.blockId] = nextState;
      changed = true;
    }
  }

  return { next, changed };
}
