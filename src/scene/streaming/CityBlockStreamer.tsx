import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useCityStore } from '../../stores/useCityStore';
import { evaluateDistrictStreaming } from './blockStreaming';
import { ExpansionBlock } from './ExpansionBlock';

const STREAM_CHECK_INTERVAL_SECONDS = 0.25;

/**
 * Progressive district streamer & LOD orchestrator.
 * Samples camera XZ position at 4 Hz inside useFrame and updates Zustand ONLY
 * when a block crosses a hysteresis LOD threshold (zero frame churn).
 */
export function CityBlockStreamer() {
  const blockStates = useCityStore((s) => s.blockStates);
  const streamingEnabled = useCityStore((s) => s.streamingEnabled);
  const accumRef = useRef(0);

  useFrame(({ camera }, delta) => {
    accumRef.current += Math.min(delta, 0.2);
    if (accumRef.current < STREAM_CHECK_INTERVAL_SECONDS) {
      return;
    }
    accumRef.current = 0;

    const current = useCityStore.getState();
    const { next, changed } = evaluateDistrictStreaming(
      { x: camera.position.x, z: camera.position.z },
      current.blockStates,
      current.streamingEnabled,
    );
    if (changed) {
      current.setBlockStates(next);
    }
  });

  return (
    <group
      name="district_expansion_streamer"
      userData={{ streamingEnabled }}
    >
      <ExpansionBlock
        blockId="block_barabai_02_east"
        lodState={blockStates.block_barabai_02_east}
      />
      <ExpansionBlock
        blockId="block_barabai_03_south"
        lodState={blockStates.block_barabai_03_south}
      />
    </group>
  );
}
