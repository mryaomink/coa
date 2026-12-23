import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { EnvironmentPreset, GrayboxRenderMode } from '../../types/app';
import {
  WATER_FRAGMENT_SHADER,
  WATER_PALETTES,
  WATER_VERTEX_SHADER,
} from './riverWaterShaders';

/**
 * Lightweight single-pass custom GLSL river water surface (zero extra render passes,
 * animated waves, Fresnel reflections, bank foam & bridge light shimmer).
 */
export function RiverWaterSurface({
  position,
  width,
  length,
  environmentPreset,
  grayboxMode,
  livingAmbience,
}: {
  position: [number, number, number];
  width: number;
  length: number;
  environmentPreset: EnvironmentPreset;
  grayboxMode: GrayboxRenderMode;
  livingAmbience: boolean;
}) {
  const isClay = grayboxMode === 'clay';
  const palette = WATER_PALETTES[environmentPreset];

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uDeepColor: { value: new THREE.Color(WATER_PALETTES.dusk.deep) },
          uShallowColor: { value: new THREE.Color(WATER_PALETTES.dusk.shallow) },
          uSkyTint: { value: new THREE.Color(WATER_PALETTES.dusk.sky) },
          uFoamColor: { value: new THREE.Color(WATER_PALETTES.dusk.foam) },
          uGlowStrength: { value: WATER_PALETTES.dusk.glow },
        },
        vertexShader: WATER_VERTEX_SHADER,
        fragmentShader: WATER_FRAGMENT_SHADER,
      }),
    [],
  );

  useEffect(() => {
    material.uniforms.uDeepColor.value.set(palette.deep);
    material.uniforms.uShallowColor.value.set(palette.shallow);
    material.uniforms.uSkyTint.value.set(palette.sky);
    material.uniforms.uFoamColor.value.set(palette.foam);
    material.uniforms.uGlowStrength.value = palette.glow;
  }, [material, palette]);

  useEffect(() => () => material.dispose(), [material]);

  useFrame((_, delta) => {
    if (!livingAmbience) return;
    material.uniforms.uTime.value += Math.min(delta, 0.05);
  });

  if (isClay) {
    return (
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={position} receiveShadow>
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial color="#8f969e" roughness={0.9} />
      </mesh>
    );
  }

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={position}
      material={material}
    >
      <planeGeometry args={[width, length, 24, 64]} />
    </mesh>
  );
}
