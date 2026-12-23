import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useAppStore } from '../../stores/useAppStore';
import { RiverBridgeGlbAsset, SafeGlbMount } from '../loaders/HybridAssetModels';
import { getPbrTextureSet } from '../visual/pbrTextureFactory';
import { WORLD_UNITS } from '../visual/visualTokens';
import {
  WATER_FRAGMENT_SHADER,
  WATER_PALETTES,
  WATER_VERTEX_SHADER,
} from './riverWaterShaders';

const SKYLINE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying float vHeightT;

  void main() {
    vUv = uv;
    vHeightT = uv.y;
    vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vWorldNormal = normalize(mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SKYLINE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uTopColor;
  uniform float uLitStrength;
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying float vHeightT;

  float hash11(float p) {
    return fract(sin(p * 127.1) * 43758.5453);
  }

  void main() {
    // Smooth atmospheric vertical gradient (blends base into misty horizon)
    vec3 col = mix(uBaseColor, uTopColor, smoothstep(0.05, 0.95, vHeightT));
    float isSide = step(abs(vWorldNormal.y), 0.5);

    // Restrained, soft horizontal floor light bands (clean & non-noisy at distance)
    float bandId = floor(vUv.y * 10.0);
    float bandUv = fract(vUv.y * 10.0);
    float softBand = smoothstep(0.28, 0.5, bandUv) * smoothstep(0.76, 0.52, bandUv);
    float rnd = hash11(bandId + floor(vUv.x * 3.0) * 1.7);
    float lit = step(0.68, rnd) * softBand * isSide * smoothstep(0.22, 0.45, vHeightT) * smoothstep(0.96, 0.8, vHeightT);

    vec3 warmTint = vec3(0.95, 0.80, 0.56);
    vec3 coolTint = vec3(0.56, 0.84, 0.98);
    vec3 winCol = mix(warmTint, coolTint, step(0.82, rnd));

    col += winCol * lit * uLitStrength * 0.32;
    gl_FragColor = vec4(col, 1.0);
  }
`;

interface TowerSpec {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  accent: string;
}

const SKYLINE_TOWERS: readonly TowerSpec[] = [
  // Clean focal high-rise cluster behind the Meratus foothills (slender & distant)
  { x: -12, z: -124, w: 4.8, h: 18, d: 4.8, accent: '#7dd3fc' },
  { x: -3, z: -128, w: 5.4, h: 25, d: 5.4, accent: '#38bdf8' },
  { x: 6, z: -126, w: 4.6, h: 20, d: 4.6, accent: '#c4b5fd' },
  { x: 15, z: -130, w: 5.8, h: 30, d: 5.6, accent: '#38bdf8' },
  { x: 25, z: -124, w: 4.8, h: 19, d: 4.8, accent: '#fde68a' },
  // Flanking NE cluster
  { x: 48, z: -116, w: 5.0, h: 16, d: 5.0, accent: '#7dd3fc' },
  { x: 58, z: -112, w: 5.2, h: 19, d: 5.0, accent: '#fde68a' },
  { x: 68, z: -108, w: 4.6, h: 14, d: 4.6, accent: '#c4b5fd' },
  // Flanking NW riverfront cluster
  { x: -52, z: -116, w: 4.4, h: 20, d: 4.4, accent: '#f9a8d4' },
  { x: -42, z: -120, w: 5.0, h: 15, d: 4.8, accent: '#7dd3fc' },
  { x: -28, z: -124, w: 4.8, h: 14, d: 4.8, accent: '#38bdf8' },
  { x: -62, z: -110, w: 4.8, h: 13, d: 4.6, accent: '#7dd3fc' },
];

interface PeakSpec {
  x: number;
  z: number;
  rx: number;
  h: number;
  rz: number;
}

const MERATUS_BACK_PEAKS: readonly PeakSpec[] = [
  { x: -110, z: -124, rx: 46, h: 28, rz: 30 },
  { x: -64, z: -134, rx: 52, h: 36, rz: 34 },
  { x: -12, z: -138, rx: 56, h: 42, rz: 36 },
  { x: 44, z: -136, rx: 58, h: 46, rz: 38 },
  { x: 96, z: -126, rx: 50, h: 34, rz: 34 },
  { x: -136, z: -76, rx: 38, h: 24, rz: 48 },
  { x: 128, z: -72, rx: 40, h: 26, rz: 48 },
];

const MERATUS_FRONT_HILLS: readonly PeakSpec[] = [
  { x: -86, z: -96, rx: 34, h: 14, rz: 24 },
  { x: -46, z: -108, rx: 32, h: 13, rz: 22 },
  { x: -4, z: -116, rx: 38, h: 16, rz: 24 },
  { x: 34, z: -112, rx: 34, h: 15, rz: 22 },
  { x: 76, z: -100, rx: 36, h: 17, rz: 24 },
];

/**
 * Ultra-lightweight horizon backdrop recreating the Barabai hero shot depth:
 * - Layered Meratus mountain silhouettes melting softly into atmospheric fog
 * - GPU-instanced distant high-rise skyline with soft emissive crown bands (Dusk/Night)
 * - 2 delicate additive sky searchlights (Dusk/Night only)
 * - Extended curved north Barabai River reach + 2nd reused river truss bridge
 *
 * Zero extra GLB bytes, castShadow=false everywhere, negligible CPU/GPU/VRAM cost.
 */
export function HorizonBackdrop() {
  const environmentPreset = useAppStore((s) => s.environmentPreset);
  const grayboxMode = useAppStore((s) => s.grayboxMode);
  const livingAmbience = useAppStore((s) => s.livingAmbience);
  const useGlb = useAppStore((s) => s.assetSourceMode === 'glb');

  const isClay = grayboxMode === 'clay';
  const isDark = environmentPreset !== 'day';

  const bgWallTex = useMemo(() => getPbrTextureSet('plasterWeathered'), []);
  const bgRoofTex = useMemo(() => getPbrTextureSet('corrugatedRoofRust'), []);
  const bgBarkTex = useMemo(() => getPbrTextureSet('foliageBark'), []);
  const bgLeafTex = useMemo(() => getPbrTextureSet('foliageLeaf'), []);

  const backPeakRef = useRef<THREE.InstancedMesh>(null);
  const frontHillRef = useRef<THREE.InstancedMesh>(null);
  const towerRef = useRef<THREE.InstancedMesh>(null);
  const crownRef = useRef<THREE.InstancedMesh>(null);
  const bgHouseWallRef = useRef<THREE.InstancedMesh>(null);
  const bgHouseRoofRef = useRef<THREE.InstancedMesh>(null);
  const jungleTrunkRef = useRef<THREE.InstancedMesh>(null);
  const jungleLeafRef = useRef<THREE.InstancedMesh>(null);

  // Procedural deterministic background kampung houses & dense tropical canopy (0 extra GLBs, castShadow=false)
  const bgData = useMemo(() => {
    const houses: Array<{ x: number; z: number; w: number; h: number; d: number; ry: number }> = [
      // Distant West bank kampung (strictly x <= -58, clear of river canal & GLB stilt houses)
      { x: -62, z: -22, w: 6.4, h: 4.8, d: 6.2, ry: 0.05 },
      { x: -68, z: -12, w: 7.2, h: 5.2, d: 6.8, ry: -0.04 },
      { x: -70, z: 12, w: 6.8, h: 4.6, d: 6.2, ry: -0.05 },
      { x: -62, z: 24, w: 7.4, h: 5.0, d: 6.6, ry: 0.06 },
      { x: -68, z: 20, w: 6.2, h: 4.4, d: 6.0, ry: 0.0 },
      { x: -60, z: -34, w: 6.6, h: 4.8, d: 6.0, ry: -0.06 },
      { x: -58, z: -48, w: 6.8, h: 5.0, d: 6.2, ry: 0.0 },
      // Distant North commercial corridor behind Block 01 GLB shophouses (z <= -56)
      { x: -13, z: -58, w: 8.2, h: 6.4, d: 7.4, ry: 0.0 },
      { x: 14, z: -58, w: 8.0, h: 6.0, d: 7.4, ry: 0.02 },
      { x: 28, z: -56, w: 7.6, h: 5.8, d: 7.0, ry: -0.04 },
    ];

    // Dense tropical rainforest canopy along riverbanks, river bend & outer village perimeter
    const trees: Array<{ x: number; z: number; s: number }> = [
      // Dense riverbend canopy + iconic large trembesi/banyan cluster framing 2nd bridge & Meratus foothills
      { x: -48.5, z: -49, s: 2.4 }, { x: -51.5, z: -54, s: 2.6 }, { x: -46.5, z: -57, s: 2.2 },
      { x: -46, z: -59, s: 1.5 }, { x: -49, z: -65, s: 1.8 }, { x: -44, z: -72, s: 1.7 },
      { x: -39, z: -78, s: 1.9 }, { x: -24, z: -59, s: 1.6 }, { x: -23, z: -66, s: 1.8 },
      { x: -19, z: -74, s: 2.0 }, { x: -12, z: -76, s: 1.8 }, { x: -4, z: -78, s: 1.7 },
      { x: 8, z: -72, s: 1.9 },   { x: 20, z: -70, s: 1.8 },  { x: 32, z: -68, s: 1.7 },
      { x: 44, z: -64, s: 1.9 },  { x: 54, z: -54, s: 1.6 },  { x: 58, z: -38, s: 1.7 },
      // West bank lush tropical canopy behind stilt houses (clear of west road z=+-4)
      { x: -55, z: -27, s: 1.4 }, { x: -62, z: -24, s: 1.6 }, { x: -70, z: -8, s: 1.5 },
      { x: -70, z: 10, s: 1.6 },  { x: -62, z: 24, s: 1.5 },
      { x: -52, z: 34, s: 1.6 },  { x: -46, z: 30, s: 1.3 },  { x: -46, z: -19, s: 1.2 },
      // East bank & outer corridor framing (clear of Block 02, Block 03 & river canal)
      { x: -27, z: -48, s: 1.4 }, { x: -28, z: -54, s: 1.4 },
      { x: 54, z: -36, s: 1.5 },  { x: 56, z: 32, s: 1.5 },   { x: 28, z: 46, s: 1.5 },
    ];
    return { houses, trees };
  }, []);

  // Curved north river water channel extending from z=-48 past the 2nd bridge (-52) to z=-114
  const curvedRiverGeo = useMemo(() => {
    const segs = 24;
    const width = 11.5;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const z = -47.5 - t * 66.0;
      // Smooth organic bend right past the 2nd bridge (z=-52) toward Meratus foothills
      const bend = t > 0.08 ? Math.pow((t - 0.08) / 0.92, 1.65) * 19.5 : 0;
      const cx = -37.2 + bend;
      positions.push(cx - width / 2, WORLD_UNITS.waterSurfaceY + 0.01, z);
      positions.push(cx + width / 2, WORLD_UNITS.waterSurfaceY + 0.01, z);
      uvs.push(0, t);
      uvs.push(1, t);
      if (i < segs) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }, []);

  const waterMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uDeepColor: { value: new THREE.Color(WATER_PALETTES.day.deep) },
          uShallowColor: { value: new THREE.Color(WATER_PALETTES.day.shallow) },
          uSkyTint: { value: new THREE.Color(WATER_PALETTES.day.sky) },
          uFoamColor: { value: new THREE.Color(WATER_PALETTES.day.foam) },
          uGlowStrength: { value: WATER_PALETTES.day.glow },
        },
        vertexShader: WATER_VERTEX_SHADER,
        fragmentShader: WATER_FRAGMENT_SHADER,
        side: THREE.DoubleSide,
      }),
    [],
  );

  const skylineMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uBaseColor: { value: new THREE.Color('#16243a') },
          uTopColor: { value: new THREE.Color('#274060') },
          uLitStrength: { value: 0.0 },
        },
        vertexShader: SKYLINE_VERTEX_SHADER,
        fragmentShader: SKYLINE_FRAGMENT_SHADER,
      }),
    [],
  );

  useEffect(() => {
    const p = WATER_PALETTES[environmentPreset];
    waterMat.uniforms.uDeepColor.value.set(isClay ? '#6f7982' : p.deep);
    waterMat.uniforms.uShallowColor.value.set(isClay ? '#8f969e' : p.shallow);
    waterMat.uniforms.uSkyTint.value.set(isClay ? '#aeb6be' : p.sky);
    waterMat.uniforms.uFoamColor.value.set(isClay ? '#bfc6ce' : p.foam);
    waterMat.uniforms.uGlowStrength.value = isClay ? 0 : p.glow;

    if (isClay) {
      skylineMat.uniforms.uBaseColor.value.set('#969ea6');
      skylineMat.uniforms.uTopColor.value.set('#b7bcc2');
      skylineMat.uniforms.uLitStrength.value = 0.0;
    } else if (environmentPreset === 'day') {
      skylineMat.uniforms.uBaseColor.value.set('#7b93aa');
      skylineMat.uniforms.uTopColor.value.set('#9ab4c9');
      skylineMat.uniforms.uLitStrength.value = 0.0;
    } else if (environmentPreset === 'dusk') {
      skylineMat.uniforms.uBaseColor.value.set('#22324a');
      skylineMat.uniforms.uTopColor.value.set('#375173');
      skylineMat.uniforms.uLitStrength.value = 0.65;
    } else {
      skylineMat.uniforms.uBaseColor.value.set('#101d32');
      skylineMat.uniforms.uTopColor.value.set('#203759');
      skylineMat.uniforms.uLitStrength.value = 0.92;
    }
  }, [environmentPreset, isClay, skylineMat, waterMat]);

  useEffect(
    () => () => {
      curvedRiverGeo.dispose();
      waterMat.dispose();
      skylineMat.dispose();
    },
    [curvedRiverGeo, skylineMat, waterMat],
  );

  useFrame((_, delta) => {
    if (!livingAmbience || isClay) return;
    waterMat.uniforms.uTime.value += Math.min(delta, 0.05);
  });

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();

    if (backPeakRef.current) {
      MERATUS_BACK_PEAKS.forEach((p, idx) => {
        dummy.position.set(p.x, p.h * 0.42 - 2.0, p.z);
        dummy.rotation.set(0, idx * 0.4, 0);
        dummy.scale.set(p.rx, p.h, p.rz);
        dummy.updateMatrix();
        backPeakRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      backPeakRef.current.instanceMatrix.needsUpdate = true;
    }

    if (frontHillRef.current) {
      MERATUS_FRONT_HILLS.forEach((p, idx) => {
        dummy.position.set(p.x, p.h * 0.42 - 1.5, p.z);
        dummy.rotation.set(0, idx * 0.65, 0);
        dummy.scale.set(p.rx, p.h, p.rz);
        dummy.updateMatrix();
        frontHillRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      frontHillRef.current.instanceMatrix.needsUpdate = true;
    }

    if (towerRef.current && crownRef.current) {
      SKYLINE_TOWERS.forEach((tw, idx) => {
        dummy.position.set(tw.x, tw.h / 2 - 0.1, tw.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(tw.w, tw.h, tw.d);
        dummy.updateMatrix();
        towerRef.current!.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(tw.x, tw.h - 0.55, tw.z);
        dummy.scale.set(tw.w + 0.12, 0.55, tw.d + 0.12);
        dummy.updateMatrix();
        crownRef.current!.setMatrixAt(idx, dummy.matrix);
        crownRef.current!.setColorAt(idx, new THREE.Color(tw.accent));
      });
      towerRef.current.instanceMatrix.needsUpdate = true;
      crownRef.current.instanceMatrix.needsUpdate = true;
      if (crownRef.current.instanceColor) {
        crownRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (bgHouseWallRef.current && bgHouseRoofRef.current) {
      bgData.houses.forEach((h, idx) => {
        dummy.position.set(h.x, h.h / 2 - 0.06, h.z);
        dummy.rotation.set(0, h.ry, 0);
        dummy.scale.set(h.w, h.h, h.d);
        dummy.updateMatrix();
        bgHouseWallRef.current!.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(h.x, h.h + 0.65, h.z);
        dummy.rotation.set(0, h.ry + Math.PI / 4, 0);
        dummy.scale.set(h.w * 0.78, 1.55, h.d * 0.78);
        dummy.updateMatrix();
        bgHouseRoofRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      bgHouseWallRef.current.instanceMatrix.needsUpdate = true;
      bgHouseRoofRef.current.instanceMatrix.needsUpdate = true;
    }

    if (jungleTrunkRef.current && jungleLeafRef.current) {
      bgData.trees.forEach((tr, idx) => {
        dummy.position.set(tr.x, 1.8 * tr.s, tr.z);
        dummy.rotation.set(0, idx * 0.7, 0);
        dummy.scale.set(0.32 * tr.s, 3.6 * tr.s, 0.32 * tr.s);
        dummy.updateMatrix();
        jungleTrunkRef.current!.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(tr.x, 4.1 * tr.s, tr.z);
        dummy.rotation.set(0.1 * (idx % 3), idx * 0.9, 0);
        dummy.scale.set(2.8 * tr.s, 2.2 * tr.s, 2.6 * tr.s);
        dummy.updateMatrix();
        jungleLeafRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      jungleTrunkRef.current.instanceMatrix.needsUpdate = true;
      jungleLeafRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [bgData]);

  const mountainBackColor = isClay
    ? '#9aa2ab'
    : environmentPreset === 'day'
      ? '#7c9fad'
      : environmentPreset === 'dusk'
        ? '#2d415f'
        : '#15253e';

  const mountainFrontColor = isClay
    ? '#879099'
    : environmentPreset === 'day'
      ? '#628574'
      : environmentPreset === 'dusk'
        ? '#253949'
        : '#122234';

  return (
    <group name="horizon_backdrop">
      {/* Layered Meratus Mountain Range Silhouettes */}
      <instancedMesh
        ref={backPeakRef}
        args={[undefined, undefined, MERATUS_BACK_PEAKS.length]}
        castShadow={false}
        receiveShadow={false}
        raycast={() => null}
      >
        <coneGeometry args={[1, 1, 7]} />
        <meshStandardMaterial
          color={mountainBackColor}
          roughness={0.96}
          metalness={0.0}
        />
      </instancedMesh>

      <instancedMesh
        ref={frontHillRef}
        args={[undefined, undefined, MERATUS_FRONT_HILLS.length]}
        castShadow={false}
        receiveShadow={false}
        raycast={() => null}
      >
        <coneGeometry args={[1, 1, 7]} />
        <meshStandardMaterial
          color={mountainFrontColor}
          roughness={0.95}
          metalness={0.0}
        />
      </instancedMesh>

      {/* Distant High-Rise Skyline with procedural lit window GLSL shader (1 draw call!) */}
      <instancedMesh
        ref={towerRef}
        args={[undefined, undefined, SKYLINE_TOWERS.length]}
        material={skylineMat}
        castShadow={false}
        receiveShadow={false}
        raycast={() => null}
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>

      {/* Soft Glowing Skyline Crown Bands (active Dusk/Night) */}
      <instancedMesh
        ref={crownRef}
        args={[undefined, undefined, SKYLINE_TOWERS.length]}
        visible={isDark && !isClay}
        castShadow={false}
        receiveShadow={false}
        raycast={() => null}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={environmentPreset === 'night' ? 0.38 : 0.24}
        />
      </instancedMesh>

      {/* 2 Thin Atmospheric Sky Searchlights rising from the distant skyline (Dusk/Night only) */}
      {isDark && !isClay && (
        <group name="skyline_searchlights">
          <mesh
            position={[10, 56, -112]}
            rotation={[0.08, 0, -0.22]}
            raycast={() => null}
          >
            <coneGeometry args={[7.5, 92, 16, 1, true]} />
            <meshBasicMaterial
              color="#7dd3fc"
              transparent
              opacity={environmentPreset === 'night' ? 0.06 : 0.035}
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <mesh
            position={[-7, 52, -108]}
            rotation={[-0.05, 0, 0.25]}
            raycast={() => null}
          >
            <coneGeometry args={[6.8, 86, 16, 1, true]} />
            <meshBasicMaterial
              color="#c4b5fd"
              transparent
              opacity={environmentPreset === 'night' ? 0.05 : 0.03}
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        </group>
      )}

      {/* Extended Curved North Barabai River Channel sharing live GLSL water shader */}
      <mesh
        geometry={curvedRiverGeo}
        material={waterMat}
        receiveShadow={false}
        raycast={() => null}
      />

      {/* 2nd Distant River Truss Bridge reusing cached GLB (0 extra KB!) */}
      <group position={[-37.2, 0, -52.0]}>
        {useGlb ? (
          <SafeGlbMount fallback={null}>
            <RiverBridgeGlbAsset
              position={[0, 0, 0]}
              environmentPreset={environmentPreset}
              grayboxMode={grayboxMode}
            />
          </SafeGlbMount>
        ) : (
          <mesh position={[0, -0.18, 0]}>
            <boxGeometry args={[12.8, 0.4, 9.6]} />
            <meshStandardMaterial color={isClay ? '#8f969e' : '#47525e'} />
          </mesh>
        )}

        {/* Signature red/magenta illuminated trim bar along 2nd bridge (Dusk/Night, matching hero shot) */}
        {isDark && !isClay && (
          <mesh position={[0, 0.35, 4.95]} raycast={() => null}>
            <boxGeometry args={[12.6, 0.24, 0.16]} />
            <meshBasicMaterial color="#f43f5e" />
          </mesh>
        )}
      </group>

      {/* Background Kampung & Shophouse Clusters closing empty terrain (2 InstancedMesh draw calls) */}
      <instancedMesh
        ref={bgHouseWallRef}
        args={[undefined, undefined, bgData.houses.length]}
        castShadow={false}
        receiveShadow={false}
        raycast={() => null}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color={isClay ? '#b7bcc2' : isDark ? '#545b66' : '#a8a298'}
          map={isClay ? null : bgWallTex?.map}
          roughnessMap={isClay ? null : bgWallTex?.roughnessMap}
          bumpMap={isClay ? null : bgWallTex?.bumpMap}
          bumpScale={0.02}
          roughness={0.88}
        />
      </instancedMesh>
      <instancedMesh
        ref={bgHouseRoofRef}
        args={[undefined, undefined, bgData.houses.length]}
        castShadow={false}
        receiveShadow={false}
        raycast={() => null}
      >
        <coneGeometry args={[1, 1, 4]} />
        <meshStandardMaterial
          color={isClay ? '#687482' : isDark ? '#4d322c' : '#6b4539'}
          map={isClay ? null : bgRoofTex?.map}
          roughnessMap={isClay ? null : bgRoofTex?.roughnessMap}
          bumpMap={isClay ? null : bgRoofTex?.bumpMap}
          bumpScale={0.03}
          roughness={0.68}
          metalness={0.28}
        />
      </instancedMesh>

      {/* Dense Lush Tropical Rainforest Canopy along riverbanks & foothills (2 InstancedMesh draw calls) */}
      <instancedMesh
        ref={jungleTrunkRef}
        args={[undefined, undefined, bgData.trees.length]}
        castShadow={false}
        receiveShadow={false}
        raycast={() => null}
      >
        <cylinderGeometry args={[0.8, 1.2, 1, 6]} />
        <meshStandardMaterial
          color={isClay ? '#687482' : '#4a382b'}
          map={isClay ? null : bgBarkTex?.map}
          bumpMap={isClay ? null : bgBarkTex?.bumpMap}
          bumpScale={0.04}
          roughness={0.92}
        />
      </instancedMesh>
      <instancedMesh
        ref={jungleLeafRef}
        args={[undefined, undefined, bgData.trees.length]}
        castShadow={false}
        receiveShadow={false}
        raycast={() => null}
      >
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial
          color={isClay ? '#8f969e' : isDark ? '#214229' : '#35663b'}
          map={isClay ? null : bgLeafTex?.map}
          bumpMap={isClay ? null : bgLeafTex?.bumpMap}
          bumpScale={0.035}
          roughness={0.85}
        />
      </instancedMesh>

      {/* Two Mid-Rise Background Commercial & Telecom Towers matching hero reference midground */}
      <group name="midground_telecom_towers">
        {/* North-Center Twin-Billboard Commercial Tower (behind Asset 01 & NW corridor, clear of z=-45) */}
        <group position={[-11.5, 0, -51.5]}>
          <mesh position={[0, 9.0, 0]} raycast={() => null}>
            <boxGeometry args={[9.4, 18.0, 8.6]} />
            <meshStandardMaterial
              color={isClay ? '#9aa2ab' : isDark ? '#243449' : '#8d99a6'}
              roughness={0.86}
            />
          </mesh>
          <mesh position={[0, 19.3, 0]} raycast={() => null}>
            <boxGeometry args={[5.8, 2.6, 5.4]} />
            <meshStandardMaterial
              color={isClay ? '#879099' : isDark ? '#1c293b' : '#778390'}
              roughness={0.84}
            />
          </mesh>
          <mesh position={[0, 23.5, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.08, 0.22, 5.8, 6]} />
            <meshStandardMaterial
              color={isClay ? '#8f969e' : '#586575'}
              metalness={0.72}
              roughness={0.45}
            />
          </mesh>
          {!isClay && (
            <>
              <mesh position={[-2.1, 12.2, 4.38]} raycast={() => null}>
                <planeGeometry args={[3.4, 6.8]} />
                <meshBasicMaterial
                  color={isDark ? '#22d3ee' : '#0284c7'}
                  transparent
                  opacity={isDark ? 0.88 : 0.65}
                />
              </mesh>
              <mesh position={[2.2, 12.2, 4.38]} raycast={() => null}>
                <planeGeometry args={[3.2, 6.8]} />
                <meshBasicMaterial
                  color={isDark ? '#f472b6' : '#db2777'}
                  transparent
                  opacity={isDark ? 0.86 : 0.62}
                />
              </mesh>
            </>
          )}
        </group>

        {/* North-East Stepped Radio & Neon Tower (right-midground of hero reference) */}
        <group position={[32.5, 0, -40.0]}>
          <mesh position={[0, 10.2, 0]} raycast={() => null}>
            <boxGeometry args={[9.0, 20.4, 8.8]} />
            <meshStandardMaterial
              color={isClay ? '#9aa2ab' : isDark ? '#223146' : '#949ea8'}
              roughness={0.86}
            />
          </mesh>
          <mesh position={[0, 21.8, 0]} raycast={() => null}>
            <boxGeometry args={[5.4, 2.8, 5.4]} />
            <meshStandardMaterial
              color={isClay ? '#879099' : isDark ? '#1a2638' : '#7b8692'}
              roughness={0.84}
            />
          </mesh>
          <mesh position={[0, 26.8, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.08, 0.28, 7.2, 6]} />
            <meshStandardMaterial
              color={isClay ? '#8f969e' : '#586575'}
              metalness={0.75}
              roughness={0.42}
            />
          </mesh>
          {!isClay && (
            <mesh position={[-1.8, 13.0, 4.48]} raycast={() => null}>
              <planeGeometry args={[2.2, 9.2]} />
              <meshBasicMaterial
                color={isDark ? '#e879f9' : '#c026d3'}
                transparent
                opacity={isDark ? 0.85 : 0.6}
              />
            </mesh>
          )}
        </group>
      </group>
    </group>
  );
}
