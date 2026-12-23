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
  cloudShadeColor: string;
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
    cloudColor: '#ffffff',
    cloudShadeColor: '#c7d8e8',
    cloudOpacity: 0.72,
    starOpacity: 0.0,
    mountainColor: '#52766a',
    mountainFarColor: '#7d9aa1',
    rainOpacity: 0.0,
  },
  dusk: {
    zenith: '#1e344b',
    mid: '#345470',
    horizon: '#5a7a93',
    sunDisc: '#ffb36b',
    sunDir: [-0.72, 0.24, 0.54],
    cloudColor: '#7d99b2',
    cloudShadeColor: '#35516b',
    cloudOpacity: 0.82,
    starOpacity: 0.02,
    mountainColor: '#254b5b',
    mountainFarColor: '#335a75',
    rainOpacity: 0.24,
  },
  night: {
    zenith: '#040914',
    mid: '#0b1729',
    horizon: '#172b42',
    sunDisc: '#9bc4ff',
    sunDir: [-0.52, 0.65, -0.45],
    cloudColor: '#22344a',
    cloudShadeColor: '#0b1525',
    cloudOpacity: 0.6,
    starOpacity: 0.62,
    mountainColor: '#0b1721',
    mountainFarColor: '#13263a',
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
  uniform vec3 uCloudColor;
  uniform vec3 uCloudShadeColor;
  uniform float uCloudOpacity;
  uniform float uTime;
  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
  float fbm(vec2 p) {
    float amp = 0.5;
    float sum = 0.0;
    mat2 rot = mat2(1.6, 1.2, -1.2, 1.6);
    for (int i = 0; i < 5; i++) {
      sum += amp * noise2(p);
      p = rot * p;
      amp *= 0.5;
    }
    return sum;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, 0.0, 1.0);
    vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.085, h));
    col = mix(col, uZenith, smoothstep(0.085, 0.24, h));

    // Layered procedural storm clouds mapped onto a virtual sky plane,
    // naturally stretched toward the horizon.
    vec2 p = dir.xz / (max(dir.y, 0.0) + 0.075);
    p = p * 0.52 + vec2(uTime * 0.006, 0.0);
    vec2 warp = vec2(fbm(p * 0.9 + 1.3), fbm(p * 0.9 + 7.1));
    float d = fbm(p * 1.15 + warp * 1.7);
    float d2 = fbm(p * 2.9 + warp * 2.2 + 4.7);
    float cover = smoothstep(0.36, 0.66, d);
    float body = smoothstep(0.34, 0.7, d2 * 0.55 + d * 0.55);
    float rim = smoothstep(0.56, 0.82, d2) * smoothstep(0.42, 0.78, d);
    vec3 cloudCol = mix(uCloudShadeColor, uCloudColor, clamp(body * 0.78 + rim * 0.35, 0.0, 1.0));
    cloudCol += uSunColor * rim * 0.05;
    float hFade = smoothstep(0.0, 0.022, h) * (1.0 - smoothstep(0.2, 0.32, h) * 0.5);
    float alpha = clamp(cover * hFade * uCloudOpacity, 0.0, 0.92);
    col = mix(col, cloudCol, alpha);

    // Soft stormy horizon glow behind the far skyline
    float glow = exp(-pow((h - 0.018) * 16.0, 2.0));
    col = mix(col, uHorizon * 1.16, glow * 0.35);

    float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
    col += uSunColor * pow(sunAmt, 20.0) * 0.16;
    col += uSunColor * smoothstep(0.996, 0.9992, sunAmt) * 0.4;

    gl_FragColor = vec4(pow(col, vec3(0.4545)), 1.0);
  }
`;

// Storm cloud bank spanning the visible upper-sky strip of the high
// three-quarter hero camera (far north, above the skyline & Meratus ridge).

function ridgeHash(i: number): number {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function ridgeProfile(x: number, phase: number, isFar: boolean): number {
  // Broad rolling massif with left-biased height envelope, medium foothills
  // and fine irregular forest treeline detail (no regular sawtooth).
  const broad =
    Math.sin(x * 0.0075 + phase) * 0.36 +
    Math.sin(x * 0.0148 + phase * 1.9 + 0.8) * 0.24 +
    Math.sin(x * 0.029 + phase * 0.7 + 2.1) * 0.16 +
    Math.abs(Math.sin(x * 0.0052 + phase * 0.6)) * 0.3;
  const medium =
    Math.sin(x * 0.061 + phase * 2.2) * 0.07 +
    Math.sin(x * 0.113 + phase * 1.3 + 1.1) * 0.045;
  const fine =
    Math.sin(x * 0.29 + phase * 3.0) * 0.022 +
    Math.sin(x * 0.53 + phase * 1.7) * 0.013 +
    (ridgeHash(Math.floor(x * 0.9)) - 0.5) * (isFar ? 0.012 : 0.02);
  // Left side (west, negative x) taller mountain mass, lower toward the east
  const env = 1.16 - 0.44 * (0.5 + 0.5 * Math.max(-1, Math.min(1, (x + 60) / 420)));
  return Math.max(0.06, (broad + 0.44) * env + medium + fine);
}

/** Distant undulating Meratus ridge strip with organic forested silhouette. */
function buildMeratusRidgeGeometry(
  z: number,
  baseHeight: number,
  peakAmp: number,
  phase: number,
  isFar: boolean,
): THREE.BufferGeometry {
  const segments = 260;
  const x0 = -620;
  const x1 = 460;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i += 1) {
    const x = x0 + (i / segments) * (x1 - x0);
    const topY = Math.max(7, baseHeight + ridgeProfile(x, phase, isFar) * peakAmp);
    const midY = topY * 0.45;
    const topShade =
      0.9 + Math.sin(x * 0.19 + phase * 2.6) * 0.07 + Math.sin(x * 0.47 + phase) * 0.045;
    positions.push(x, -10, z, x, midY, z, x, topY, z);
    // Base is hazier/lighter, top darker forested canopy
    colors.push(1.26, 1.26, 1.26, 1.06, 1.06, 1.06, topShade, topShade, topShade);
    if (i < segments) {
      const a = i * 3;
      indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
      indices.push(a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const RAIN_DROP_COUNT = 260;

/**
 * Procedural tropical sky dome + layered Pegunungan Meratus silhouette +
 * instanced drifting storm clouds + subtle evening tropical rain streaks.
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
          uCloudColor: { value: new THREE.Color(SKY_PALETTES.dusk.cloudColor) },
          uCloudShadeColor: {
            value: new THREE.Color(SKY_PALETTES.dusk.cloudShadeColor),
          },
          uCloudOpacity: { value: SKY_PALETTES.dusk.cloudOpacity },
          uTime: { value: 0 },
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
    skyMaterial.uniforms.uCloudColor.value.set(palette.cloudColor);
    skyMaterial.uniforms.uCloudShadeColor.value.set(palette.cloudShadeColor);
    skyMaterial.uniforms.uCloudOpacity.value = palette.cloudOpacity;
  }, [palette, skyMaterial]);

  useEffect(() => () => skyMaterial.dispose(), [skyMaterial]);

  const meratusNearGeo = useMemo(
    () => buildMeratusRidgeGeometry(-158, 26, 10.5, 0.4, false),
    [],
  );
  const meratusFarGeo = useMemo(
    () => buildMeratusRidgeGeometry(-188, 34, 12.5, 2.1, true),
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
      x: ((i * 37.3) % 72) - 36,
      y: ((i * 11.7) % 30) + 1,
      z: ((i * 53.1) % 72) - 36,
      speed: 19 + (i % 7) * 1.8,
    })),
  );
  const rainDummyRef = useRef(new THREE.Object3D());

  useFrame((_, delta) => {
    const dt = livingAmbience ? Math.min(delta, 0.05) : 0;
    if (dt > 0) skyMaterial.uniforms.uTime.value += dt;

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
        <sphereGeometry args={[320, 24, 16]} />
      </mesh>

      {/* Pegunungan Meratus 2-layer silhouette strips behind the skyline */}
      {!isClay && (
        <>
          <mesh geometry={meratusFarGeo} renderOrder={-9}>
            <meshBasicMaterial
              color={palette.mountainFarColor}
              vertexColors
              toneMapped={false}
              side={THREE.DoubleSide}
              fog={false}
            />
          </mesh>
          <mesh geometry={meratusNearGeo} renderOrder={-8}>
            <meshBasicMaterial
              color={palette.mountainColor}
              vertexColors
              toneMapped={false}
              side={THREE.DoubleSide}
              fog={false}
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
