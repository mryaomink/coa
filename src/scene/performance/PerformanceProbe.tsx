import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useAppStore } from '../../stores/useAppStore';

const SAMPLE_INTERVAL_SECONDS = 1.0;

/**
 * Throttled Phase 04 performance baseline sampler.
 * Accumulates frames purely inside refs and reports to Zustand at most once per
 * second (never per frame) to avoid React render churn.
 */
export function PerformanceProbe() {
  const framesRef = useRef(0);
  const elapsedRef = useRef(0);

  useFrame(({ gl }, delta) => {
    framesRef.current += 1;
    elapsedRef.current += Math.min(delta, 0.25);

    if (elapsedRef.current >= SAMPLE_INTERVAL_SECONDS) {
      const fps = Math.round(framesRef.current / elapsedRef.current);
      useAppStore.getState().setPerfSnapshot({
        fps,
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
      });
      framesRef.current = 0;
      elapsedRef.current = 0;
    }
  });

  return null;
}
