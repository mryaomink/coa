import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { EnvironmentPreset, GrayboxRenderMode } from '../../types/app';

const GRASS_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uWindAmp;
  varying float vTip;

  void main() {
    vTip = clamp(position.y / 0.42, 0.0, 1.0);
    vec4 worldPos = instanceMatrix * vec4(position, 1.0);
    float sway = sin(uTime * 1.85 + worldPos.x * 0.45 + worldPos.z * 0.35) * uWindAmp * vTip * vTip;
    worldPos.x += sway;
    worldPos.z += sway * 0.5;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const GRASS_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uTipColor;
  varying float vTip;

  void main() {
    vec3 col = mix(uBaseColor, uTipColor, smoothstep(0.05, 0.95, vTip));
    gl_FragColor = vec4(col, 1.0);
  }
`;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Lightweight 1-draw-call GPU-instanced Three.js grasswork for open Barabai
 * riverbanks and outer green verges (strictly clear of roads, sidewalks,
 * buildings, and the sunken Barabai River canal).
 */
export function TropicalGrassField({
  environmentPreset,
  grayboxMode,
  livingAmbience,
}: {
  environmentPreset: EnvironmentPreset;
  grayboxMode: GrayboxRenderMode;
  livingAmbience: boolean;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const isClay = grayboxMode === 'clay';

  const bladeGeo = useMemo(() => {
    const geo = new THREE.ConeGeometry(0.055, 0.42, 3, 1);
    geo.translate(0, 0.21, 0);
    return geo;
  }, []);

  const grassMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uWindAmp: { value: 0.08 },
          uBaseColor: { value: new THREE.Color('#2d4a26') },
          uTipColor: { value: new THREE.Color('#5a8742') },
        },
        vertexShader: GRASS_VERTEX_SHADER,
        fragmentShader: GRASS_FRAGMENT_SHADER,
      }),
    [],
  );

  useEffect(() => {
    if (isClay) {
      grassMat.uniforms.uBaseColor.value.set('#6d757e');
      grassMat.uniforms.uTipColor.value.set('#969ea8');
    } else if (environmentPreset === 'day') {
      grassMat.uniforms.uBaseColor.value.set('#35562b');
      grassMat.uniforms.uTipColor.value.set('#6e9d4f');
    } else if (environmentPreset === 'dusk') {
      grassMat.uniforms.uBaseColor.value.set('#1e3326');
      grassMat.uniforms.uTipColor.value.set('#3f6142');
    } else {
      grassMat.uniforms.uBaseColor.value.set('#142622');
      grassMat.uniforms.uTipColor.value.set('#2b4a3d');
    }
    grassMat.uniforms.uWindAmp.value = livingAmbience ? 0.08 : 0.0;
  }, [environmentPreset, grassMat, isClay, livingAmbience]);

  useEffect(() => {
    return () => {
      bladeGeo.dispose();
      grassMat.dispose();
    };
  }, [bladeGeo, grassMat]);

  const count = 1600;

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const rand = mulberry32(42019);
    const dummy = new THREE.Object3D();

    // Clean open grass patches outside roads (|x|<5, |z|<5), sidewalks & river (-43.5..-31.0)
    const patches: ReadonlyArray<[number, number, number, number]> = [
      // West riverbank grass bank (x = -54..-43.8, clear of road |z|<5.2 & houses)
      [-54, -44.2, -32, -19],
      [-54, -44.2, 19, 32],
      // East riverbank verge & north green strip
      [-30.5, -19.5, -34, -24],
      [-30.5, -18.5, 20, 32],
      // NE & SE outer green verges
      [8, 28, -32, -21],
      [7, 29, 20, 31],
    ];

    let placed = 0;
    let attempts = 0;
    while (placed < count && attempts < count * 4) {
      attempts += 1;
      const p = patches[placed % patches.length];
      const x = p[0] + rand() * (p[1] - p[0]);
      const z = p[2] + rand() * (p[3] - p[2]);
      dummy.position.set(x, -0.05, z);
      dummy.rotation.set((rand() - 0.5) * 0.18, rand() * Math.PI * 2, (rand() - 0.5) * 0.18);
      const s = 0.75 + rand() * 0.75;
      dummy.scale.set(s, 0.8 + rand() * 0.65, s);
      dummy.updateMatrix();
      mesh.setMatrixAt(placed, dummy.matrix);
      placed += 1;
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  useFrame((_, delta) => {
    if (!livingAmbience) return;
    grassMat.uniforms.uTime.value += Math.min(delta, 0.05);
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[bladeGeo, grassMat, count]}
      castShadow={false}
      receiveShadow={false}
      raycast={() => null}
      frustumCulled={false}
    />
  );
}
