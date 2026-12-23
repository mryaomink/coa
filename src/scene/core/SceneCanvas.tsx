import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { useAppStore } from '../../stores/useAppStore';
import {
  QUALITY_PROFILES,
  isWebGLSupported,
} from '../performance/qualityProfile';
import { CAMERA_PRESETS } from '../visual/visualTokens';
import { MinimalScene } from './MinimalScene';

export function SceneCanvas() {
  const qualityTier = useAppStore((s) => s.qualityTier);
  const profile = QUALITY_PROFILES[qualityTier];
  const webglAvailable = useMemo(() => isWebGLSupported(), []);

  const [contextLost, setContextLost] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);
  const initialCameraPos = useRef(
    CAMERA_PRESETS[useAppStore.getState().cameraPreset].position,
  );

  const handleCreated = useCallback(
    ({ gl, scene, camera }: { gl: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.Camera }) => {
      if (import.meta.env.DEV) {
        (window as unknown as Record<string, unknown>).__COA_DEBUG__ = { gl, scene, camera };
      }
      cleanupRef.current?.();

      const canvas = gl.domElement;
      const onContextLost = (event: Event) => {
        event.preventDefault();
        setContextLost(true);
      };
      const onContextRestored = () => {
        setContextLost(false);
      };

      canvas.addEventListener('webglcontextlost', onContextLost, false);
      canvas.addEventListener('webglcontextrestored', onContextRestored, false);

      cleanupRef.current = () => {
        canvas.removeEventListener('webglcontextlost', onContextLost, false);
        canvas.removeEventListener(
          'webglcontextrestored',
          onContextRestored,
          false,
        );
      };
    },
    [],
  );

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  if (!webglAvailable) {
    return (
      <div className="scene-fallback" role="alert">
        <h2>WebGL Not Supported</h2>
        <p>
          Your browser or GPU driver does not support WebGL. You can still
          manage advertising inventory, campaigns, and JSON backups using the{' '}
          <strong>Platform</strong> panel above.
        </p>
      </div>
    );
  }

  if (contextLost) {
    return (
      <div className="scene-fallback" role="alert">
        <h2>WebGL Context Lost</h2>
        <p>
          The 3D renderer context was interrupted. Waiting for restoration or
          reload the page.
        </p>
        <button type="button" onClick={() => window.location.reload()}>
          Reload Scene
        </button>
      </div>
    );
  }

  return (
    <div
      className="scene-viewport"
      role="region"
      aria-label="City of Advertising 3D interactive city viewport"
    >
      <Canvas
        shadows="percentage"
        dpr={profile.dprRange}
        camera={{
          position: initialCameraPos.current,
          fov: 50,
          near: 0.15,
          far: 320,
        }}
        gl={{
          antialias: profile.antialias,
          powerPreference: 'default',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
        }}
        onCreated={handleCreated}
      >
        <MinimalScene />
      </Canvas>
    </div>
  );
}
