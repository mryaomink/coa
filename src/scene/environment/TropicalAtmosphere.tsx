import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useAppStore } from '../../stores/useAppStore';
import type { EnvironmentPreset } from '../../types/app';

interface SkyGradientPalette {
  zenith: string;
  mid: string;
  horizon: string;
  sunDisc: string;
  sunDir: [number, number, number];
  cloudColor: string;
  cloudOpacity: number;
  starOpacity: number;
  mountainColor: string;
  mountainFarColor: string;
  rainOpacity: number;
}

const SKY_PALETTES: Record<EnvironmentPreset, SkyGradientPalette> = {
  day: {
    zenith: '#2c73b8',
    mid: '#7eb7e6',
    horizon: '#d8ebf7',
    sunDisc: '#fff7de',
    sunDir: [0.48, 0.72, 0.42],
    cloudColor: '#f8fafc',
    cloudOpacity: 0.72,
    starOpacity: 0.0,
    mountainColor: '#48685c',
    mountainFarColor: '#6d8d94',
    rainOpacity: 0.0,
  },
  dusk: {
    zenith: '#0d192b',
    mid: '#1f324b',
    horizon: '#4a5568',
    sunDisc: '#ffb36b',
    sunDir: [-0.72, 0.24, 0.54],
    cloudColor: '#3b4a62',
    cloudOpacity: 0.58,
    starOpacity: 0.2,
    mountainColor: '#142333',
    mountainFarColor: '#1d3247',
    rainOpacity: 0.22,
  },
  night: {
    zenith: '#040914',
    mid: '#0b1629',
    horizon: '#162b42',
    sunDisc: '#9bc4ff',
    sunDir: [-0.52, 0.65, -0.45],
    cloudColor: '#17263d',
    cloudOpacity: 0.44,
    starOpacity: 0.72,
    mountainColor: '#0b1624',
    mountainFarColor: '#112236',
    rainOpacity: 0.28,
  },
};

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  varying vec3 vWorldDir;

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, 0.0, 1.0);
    vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.26, h));
    col = mix(col, uZenith, smoothstep(0.22, 0.85, h));

    float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
    col += uSunColor * pow(sunAmt, 20.0) * 0.24;
    col += uSunColor * smoothstep(0.996, 0.9992, sunAmt) * 0.55;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const CLOUD_SEEDS = [
  { x: -46, y: 42, z: -34, sx: 16, sy: 2.8, sz: 8.5, speed: 0.65 },
  { x: -12, y: 48, z: -48, sx: 22, sy: 3.4, sz: 10.0, speed: 0.5 },
  { x: 26, y: 44, z: -28, sx: 15, sy: 2.6, sz: 7.4, speed: 0.72 },
  { x: -38, y: 46, z: 22, sx: 18, sy: 3.0, sz: 8.8, speed: 0.58 },
  { x: 18, y: 50, z: 36, sx: 17, sy: 2.8, sz: 8.0, speed: 0.62 },
  { x: 52, y: 43, z: 4, sx: 20, sy: 3.1, sz: 9.2, speed: 0.54 },
] as const;

/** Builds a continuous undulating Pegunungan Meratus horizon ridge ring. */
function buildMeratusRidgeGeometry(
  radius: number,
  segments: number,
  baseHeight: number,
  peakAmp: number,
  phase: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i += 1) {
    const theta = (i / segments) * Math.PI * 2;
    const x = Math.cos(theta) * radius;
    const z = Math.sin(theta) * radius;

    // Layered sinusoidal ridge profile mimicking Meratus mountains in referensi
    const ridge =
      Math.sin(theta * 5 + phase) * 0.45 +
      Math.sin(theta * 11 + phase * 1.7) * 0.3 +
      Math.cos(theta * 19 + phase * 0.6) * 0.15 +
      0.55;
    const topY = Math.max(4, baseHeight + ridge * peakAmp);

    positions.push(x, -2.5, z);
    positions.push(x, topY, z);
  }

  for (let i = 0; i < segments; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const RAIN_DROP_COUNT = 260;

/**
 * Procedural tropical sky dome + layered Pegunungan Meratus silhouette +
 * instanced drifting clouds + subtle evening tropical rain streaks.
 */
export function TropicalAtmosphere() {
  const environmentPreset = useAppStore((s) => s.environmentPreset);
  const livingAmbience = useAppStore((s) => s.livingAmbience);
  const rainEnabled = useAppStore((s) => s.rainEnabled);
  const grayboxMode = useAppStore((s) => s.grayboxMode);
  const palette = SKY_PALETTES[environmentPreset];
  const isClay = grayboxMode === 'clay';
  const showRain = rainEnabled && !isClay;

  const skyMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uZenith: { value: new THREE.Color(SKY_PALETTES.dusk.zenith) },
          uMid: { value: new THREE.Color(SKY_PALETTES.dusk.mid) },
          uHorizon: { value: new THREE.Color(SKY_PALETTES.dusk.horizon) },
          uSunColor: { value: new THREE.Color(SKY_PALETTES.dusk.sunDisc) },
          uSunDir: {
            value: new THREE.Vector3(...SKY_PALETTES.dusk.sunDir).normalize(),
          },
        },
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
      }),
    [],
  );

  useEffect(() => {
    skyMaterial.uniforms.uZenith.value.set(palette.zenith);
    skyMaterial.uniforms.uMid.value.set(palette.mid);
    skyMaterial.uniforms.uHorizon.value.set(palette.horizon);
    skyMaterial.uniforms.uSunColor.value.set(palette.sunDisc);
    skyMaterial.uniforms.uSunDir.value.set(...palette.sunDir).normalize();
  }, [palette, skyMaterial]);

  useEffect(() => () => skyMaterial.dispose(), [skyMaterial]);

  // Pegunungan Meratus 2-layer mountain horizon silhouettes
  const meratusNearGeo = useMemo(
    () => buildMeratusRidgeGeometry(122, 96, 5.5, 11.5, 0.4),
    [],
  );
  const meratusFarGeo = useMemo(
    () => buildMeratusRidgeGeometry(148, 96, 10.5, 16.0, 2.1),
    [],
  );

  useEffect(
    () => () => {
      meratusNearGeo.dispose();
      meratusFarGeo.dispose();
    },
    [meratusFarGeo, meratusNearGeo],
  );

  // Deterministic star points
  const starGeometry = useMemo(() => {
    const count = 160;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const theta = ((i * 137.508) % 360) * (Math.PI / 180);
      const phi = 0.24 + (((i * 29.3) % 100) / 100) * 1.15;
      const radius = 152;
      positions[i * 3] = Math.cos(theta) * Math.cos(phi) * radius;
      positions[i * 3 + 1] = Math.sin(phi) * radius;
      positions[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * radius;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  useEffect(() => () => starGeometry.dispose(), [starGeometry]);

  // Subtle tropical rain drizzle streaks (instanced thin slanted quads)
  const rainMeshRef = useRef<THREE.InstancedMesh>(null);
  const rainStateRef = useRef<
    Array<{ x: number; y: number; z: number; speed: number }>
  >(
    Array.from({ length: RAIN_DROP_COUNT }, (_, i) => ({
      x: (((i * 37.3) % 72) - 36),
      y: ((i * 11.7) % 30) + 1,
      z: (((i * 53.1) % 72) - 36),
      speed: 19 + (i % 7) * 1.8,
    })),
  );
  const rainDummyRef = useRef(new THREE.Object3D());

  // Instanced tropical clouds drifting smoothly inside useFrame
  const cloudMeshRef = useRef<THREE.InstancedMesh>(null);
  const cloudDummyRef = useRef(new THREE.Object3D());
  const cloudXRef = useRef<number[]>(CLOUD_SEEDS.map((c) => c.x));

  useFrame((_, delta) => {
    const dt = livingAmbience ? Math.min(delta, 0.1) : 0;

    const cloudMesh = cloudMeshRef.current;
    if (cloudMesh) {
      const dummy = cloudDummyRef.current;
      const xs = cloudXRef.current;
      for (let i = 0; i < CLOUD_SEEDS.length; i += 1) {
        const c = CLOUD_SEEDS[i];
        xs[i] += c.speed * dt;
        if (xs[i] > 88) {
          xs[i] = -88;
        }
        dummy.position.set(xs[i], c.y, c.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(c.sx, c.sy, c.sz);
        dummy.updateMatrix();
        cloudMesh.setMatrixAt(i, dummy.matrix);
      }
      cloudMesh.instanceMatrix.needsUpdate = true;
    }

    const rainMesh = rainMeshRef.current;
    if (rainMesh && showRain) {
      const dummy = rainDummyRef.current;
      const drops = rainStateRef.current;
      for (let i = 0; i < drops.length; i += 1) {
        const d = drops[i];
        d.y -= d.speed * dt;
        d.x += 1.4 * dt;
        if (d.y < 0.2) {
          d.y = 30;
          d.x = ((i * 37.3) % 72) - 36;
        }
        dummy.position.set(d.x, d.y, d.z);
        dummy.rotation.set(0, 0, -0.07);
        dummy.scale.set(0.009, 0.85, 0.009);
        dummy.updateMatrix();
        rainMesh.setMatrixAt(i, dummy.matrix);
      }
      rainMesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group name="tropical_atmosphere">
      <mesh material={skyMaterial} renderOrder={-10}>
        <sphereGeometry args={[175, 24, 16]} />
      </mesh>

      {/* Pegunungan Meratus silhouette rings framing Barabai */}
      {!isClay && (
        <>
          <mesh geometry={meratusFarGeo} renderOrder={-9}>
            <meshBasicMaterial
              color={palette.mountainFarColor}
              side={THREE.DoubleSide}
              fog
            />
          </mesh>
          <mesh geometry={meratusNearGeo} renderOrder={-8}>
            <meshBasicMaterial
              color={palette.mountainColor}
              side={THREE.DoubleSide}
              fog
            />
          </mesh>
        </>
      )}

      {palette.starOpacity > 0 && (
        <points geometry={starGeometry}>
          <pointsMaterial
            color="#dbeafe"
            size={0.9}
            sizeAttenuation
            transparent
            opacity={palette.starOpacity}
            depthWrite={false}
          />
        </points>
      )}

      <instancedMesh
        ref={cloudMeshRef}
        args={[undefined, undefined, CLOUD_SEEDS.length]}
        frustumCulled={false}
      >
        <dodecahedronGeometry args={[1, 1]} />
        <meshBasicMaterial
          color={palette.cloudColor}
          transparent
          opacity={palette.cloudOpacity}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Optional subtle tropical rain drizzle (off by default; toggled via HUD Rain button) */}
      <instancedMesh
        ref={rainMeshRef}
        args={[undefined, undefined, RAIN_DROP_COUNT]}
        visible={showRain}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial
          color="#bae6fd"
          transparent
          opacity={0.16}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}
