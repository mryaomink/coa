import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BARABAI_BLOCK_01 } from '../city/barabaiBlock01';
import { useAppStore } from '../../stores/useAppStore';
import { PHASE03_GLB_URLS, type AssetId } from '../loaders/assetManifest';
import { getMergedGlbParts } from '../loaders/glbMerge';
import { getPbrTextureSet } from '../visual/pbrTextureFactory';
import {
  LIGHTING_PRESETS,
  MATERIAL_TOKENS,
  WORLD_UNITS,
} from '../visual/visualTokens';
import type { EnvironmentPreset, GrayboxRenderMode } from '../../types/app';

export interface InstanceTransform {
  position: [number, number, number];
  rotationY: number;
  scale?: number | [number, number, number];
  /** Primary per-instance tint (e.g. shoplet wall colour) */
  color?: string;
  /** Secondary per-instance tint (e.g. shoplet awning colour) */
  awningColor?: string;
}

export interface ExtractedPart {
  name: string;
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  localMatrix: THREE.Matrix4;
  originalColor: THREE.Color;
  originalEmissive: THREE.Color;
  originalRoughness: number;
  originalMetalness: number;
}

export type InstancedTextureMode = 'auto' | 'none' | 'galvanized' | 'foliage';

/**
 * Extracts merged same-material sub-meshes from a cached GLB and renders N
 * placements via GPU InstancedMesh. Updates shared cloned materials in-place
 * on environment/clay changes without rebuilding geometry or replacing city
 * models.
 */
export function InstancedGlbCollection({
  assetId,
  instances,
  grayboxMode,
  clayAccent = false,
  castShadow = false,
  onTuneMaterial,
  textureMode = 'auto',
  tint,
}: {
  assetId: AssetId;
  instances: readonly InstanceTransform[];
  grayboxMode: GrayboxRenderMode;
  clayAccent?: boolean;
  castShadow?: boolean;
  onTuneMaterial?: (part: ExtractedPart) => void;
  textureMode?: InstancedTextureMode;
  tint?: {
    primaryPrefixes: readonly string[];
    secondaryPrefixes?: readonly string[];
  };
}) {
  const { scene } = useGLTF(PHASE03_GLB_URLS[assetId]);
  const meshRefs = useRef<Array<THREE.InstancedMesh | null>>([]);
  const isClay = grayboxMode === 'clay';

  const parts = useMemo<ExtractedPart[]>(() => {
    const merged = getMergedGlbParts(scene);
    const extracted: ExtractedPart[] = [];
    for (const part of merged) {
      if (!(part.material instanceof THREE.MeshStandardMaterial)) continue;
      const cloned = part.material.clone();
      extracted.push({
        name: part.name,
        geometry: part.geometry,
        material: cloned,
        localMatrix: new THREE.Matrix4(),
        originalColor: cloned.color.clone(),
        originalEmissive: cloned.emissive.clone(),
        originalRoughness: cloned.roughness,
        originalMetalness: cloned.metalness,
      });
    }
    return extracted;
  }, [scene]);

  useEffect(() => {
    return () => {
      parts.forEach((p) => p.material.dispose());
    };
  }, [parts]);

  // Apply instance matrices (and optional per-instance tints) once per placement array
  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const finalMat = new THREE.Matrix4();
    const tintColor = new THREE.Color();

    parts.forEach((part, partIdx) => {
      const instMesh = meshRefs.current[partIdx];
      if (!instMesh) return;
      const lower = part.name.toLowerCase();
      const primary = tint
        ? tint.primaryPrefixes.some((p) => lower.startsWith(p))
        : false;
      const secondary = tint
        ? (tint.secondaryPrefixes?.some((p) => lower.startsWith(p)) ?? false)
        : false;

      instances.forEach((inst, idx) => {
        dummy.position.set(...inst.position);
        dummy.rotation.set(0, inst.rotationY, 0);
        if (Array.isArray(inst.scale)) {
          dummy.scale.set(...inst.scale);
        } else {
          const s = inst.scale ?? 1;
          dummy.scale.set(s, s, s);
        }
        dummy.updateMatrix();
        finalMat.multiplyMatrices(dummy.matrix, part.localMatrix);
        instMesh.setMatrixAt(idx, finalMat);

        if (tint && (primary || secondary)) {
          if (isClay) {
            tintColor.set('#ffffff');
          } else if (primary) {
            tintColor.set(inst.color ?? '#ffffff');
          } else {
            tintColor.set(inst.awningColor ?? '#ffffff');
          }
          instMesh.setColorAt(idx, tintColor);
        }
      });
      instMesh.instanceMatrix.needsUpdate = true;
      if (instMesh.instanceColor) {
        instMesh.instanceColor.needsUpdate = true;
      }
      instMesh.computeBoundingSphere();
    });
  }, [instances, isClay, parts, tint]);

  // Update PBR & emissive material properties in-place without rebuilding meshes
  useEffect(() => {
    const clayToken = clayAccent
      ? MATERIAL_TOKENS.clayAccent
      : MATERIAL_TOKENS.clayBuilding;
    for (const part of parts) {
      if (isClay) {
        part.material.map = null;
        part.material.roughnessMap = null;
        part.material.bumpMap = null;
        part.material.bumpScale = 0;
        part.material.color.set(clayToken.color);
        part.material.emissive.set('#000000');
        part.material.emissiveIntensity = 0;
        part.material.roughness = clayToken.roughness;
        part.material.metalness = clayToken.metalness;
      } else {
        part.material.color.copy(part.originalColor);
        part.material.emissive.copy(part.originalEmissive);
        part.material.roughness = part.originalRoughness;
        part.material.metalness = part.originalMetalness;
        const lower = part.name.toLowerCase();
        const mode =
          textureMode === 'auto'
            ? assetId.startsWith('tree_')
              ? 'foliage'
              : 'galvanized'
            : textureMode;
        if (mode === 'none') {
          part.material.map = null;
          part.material.roughnessMap = null;
          part.material.bumpMap = null;
          part.material.emissiveMap = null;
          part.material.bumpScale = 0;
        } else if (mode === 'foliage') {
          const tex = getPbrTextureSet(
            lower.includes('trunk') || lower.includes('bark') || lower.includes('stem')
              ? 'foliageBark'
              : 'foliageLeaf',
          );
          if (tex) {
            part.material.map = tex.map;
            part.material.bumpMap = tex.bumpMap ?? null;
            part.material.bumpScale = 0.045;
          }
        } else if (!lower.includes('lens')) {
          const tex = getPbrTextureSet('galvanizedSteel');
          if (tex) {
            part.material.map = tex.map;
            part.material.roughnessMap = tex.roughnessMap ?? null;
            part.material.bumpMap = tex.bumpMap ?? null;
            part.material.bumpScale = 0.02;
          }
        }
        onTuneMaterial?.(part);
      }
      part.material.needsUpdate = true;
    }
  }, [assetId, clayAccent, isClay, onTuneMaterial, parts, textureMode]);

  if (instances.length === 0) {
    return null;
  }

  return (
    <group name={`instanced_${assetId}`}>
      {parts.map((part, idx) => (
        <instancedMesh
          key={`${assetId}_${part.name}_${idx}`}
          ref={(el) => {
            meshRefs.current[idx] = el;
          }}
          args={[part.geometry, part.material, instances.length]}
          castShadow={castShadow}
          receiveShadow
        />
      ))}
    </group>
  );
}

/**
 * Low-cost practical streetlamp light pools & soft volumetric cones active at Dusk/Night.
 * Always mounted (toggled via `visible`) so instance matrices are guaranteed initialized
 * even if the user starts in Day mode and switches to Dusk/Night later.
 */
function InstancedLampGlowCones({
  environmentPreset,
  grayboxMode,
}: {
  environmentPreset: EnvironmentPreset;
  grayboxMode: GrayboxRenderMode;
}) {
  const qualityTier = useAppStore((s) => s.qualityTier);
  const practical =
    grayboxMode === 'clay'
      ? 0
      : LIGHTING_PRESETS[environmentPreset].practicalLightIntensity;
  const coneRef = useRef<THREE.InstancedMesh>(null);
  const poolRef = useRef<THREE.InstancedMesh>(null);
  const bloomRef = useRef<THREE.InstancedMesh>(null);

  // Soft radial falloff texture so streetlamp ground pools blend smoothly onto wet asphalt
  const softPoolTexture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255, 212, 138, 0.72)');
    grad.addColorStop(0.42, 'rgba(255, 198, 112, 0.26)');
    grad.addColorStop(1, 'rgba(255, 198, 112, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => () => softPoolTexture?.dispose(), [softPoolTexture]);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const lamps = BARABAI_BLOCK_01.streetLamps;

    if (coneRef.current) {
      lamps.forEach((lamp, idx) => {
        // Local luminaire head (+1.68, +5.45, 0) rotated around Y by lamp.rotationY
        const cos = Math.cos(lamp.rotationY);
        const sin = Math.sin(lamp.rotationY);
        const wx = lamp.position[0] + 1.68 * cos;
        const wz = lamp.position[2] - 1.68 * sin;
        dummy.position.set(wx, lamp.position[1] + 2.8, wz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        coneRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      coneRef.current.instanceMatrix.needsUpdate = true;
    }

    if (poolRef.current) {
      lamps.forEach((lamp, idx) => {
        const cos = Math.cos(lamp.rotationY);
        const sin = Math.sin(lamp.rotationY);
        const wx = lamp.position[0] + 1.68 * cos;
        const wz = lamp.position[2] - 1.68 * sin;
        dummy.position.set(wx, 0.044, wz);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        poolRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      poolRef.current.instanceMatrix.needsUpdate = true;
    }

    if (bloomRef.current) {
      lamps.forEach((lamp, idx) => {
        const cos = Math.cos(lamp.rotationY);
        const sin = Math.sin(lamp.rotationY);
        const wx = lamp.position[0] + 1.68 * cos;
        const wz = lamp.position[2] - 1.68 * sin;
        dummy.position.set(wx, lamp.position[1] + 5.32, wz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bloomRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      bloomRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [practical]);

  const active = practical > 0;
  const bloomActive = active && qualityTier === 'high';

  // Camera-facing additive halo sprites (High tier only, dusk/night)
  useFrame((state) => {
    const bloom = bloomRef.current;
    if (!bloom || !bloomActive) return;
    const dummy = new THREE.Object3D();
    const lamps = BARABAI_BLOCK_01.streetLamps;
    for (let idx = 0; idx < lamps.length; idx += 1) {
      const lamp = lamps[idx];
      const cos = Math.cos(lamp.rotationY);
      const sin = Math.sin(lamp.rotationY);
      dummy.position.set(
        lamp.position[0] + 1.68 * cos,
        lamp.position[1] + 5.32,
        lamp.position[2] - 1.68 * sin,
      );
      dummy.quaternion.copy(state.camera.quaternion);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bloom.setMatrixAt(idx, dummy.matrix);
    }
    bloom.instanceMatrix.needsUpdate = true;
  });

  return (
    <group name="instanced_lamp_practicals" visible={active}>
      {/* Soft radial-gradient warm light pools directly beneath each streetlamp head */}
      <instancedMesh
        ref={poolRef}
        args={[undefined, undefined, BARABAI_BLOCK_01.streetLamps.length]}
        raycast={() => null}
      >
        <planeGeometry args={[6.4, 6.4]} />
        <meshBasicMaterial
          color="#ffd28a"
          map={softPoolTexture}
          transparent
          opacity={practical * 0.42}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </instancedMesh>

      {/* Ultra-subtle volumetric haze cone from luminaire down to pavement */}
      <instancedMesh
        ref={coneRef}
        args={[undefined, undefined, BARABAI_BLOCK_01.streetLamps.length]}
        raycast={() => null}
      >
        <coneGeometry args={[2.3, 5.2, 16, 1, true]} />
        <meshBasicMaterial
          color="#ffcb80"
          transparent
          opacity={practical * 0.032}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </instancedMesh>

      {/* High-tier only: soft additive bloom halos around each lamp head */}
      <instancedMesh
        ref={bloomRef}
        args={[undefined, undefined, BARABAI_BLOCK_01.streetLamps.length]}
        visible={bloomActive}
        frustumCulled={false}
        raycast={() => null}
        renderOrder={2}
      >
        <planeGeometry args={[3.6, 3.6]} />
        <meshBasicMaterial
          map={softPoolTexture}
          color="#ffd7a0"
          transparent
          opacity={Math.min(0.62, practical * 0.48)}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
}

/**
 * Instanced road markings (28 crosswalk stripes + 12 dashed lane markings + 6 drainage grates)
 * batched into just 3 GPU draw calls instead of 46 individual meshes.
 */
export function InstancedRoadDetails({
  environmentPreset,
  grayboxMode,
}: {
  environmentPreset: EnvironmentPreset;
  grayboxMode: GrayboxRenderMode;
}) {
  const isClay = grayboxMode === 'clay';
  const isDark = environmentPreset !== 'day';

  const crosswalkRef = useRef<THREE.InstancedMesh>(null);
  const dashRef = useRef<THREE.InstancedMesh>(null);
  const grateRef = useRef<THREE.InstancedMesh>(null);

  const crosswalkCount = 28;
  const dashCount = 19;
  const grateCount = BARABAI_BLOCK_01.drainageGrates.length;

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();

    if (crosswalkRef.current) {
      const offsets = [-2.7, -1.8, -0.9, 0, 0.9, 1.8, 2.7];
      let idx = 0;
      for (const offset of offsets) {
        // North & South crosswalks cleanly outside the 12.4m Bundaran roundabout plaza (y=0.030, zero z-fight)
        for (const z of [-8.6, 8.6]) {
          dummy.position.set(offset, 0.03, z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(0.46, 0.006, 2.8);
          dummy.updateMatrix();
          crosswalkRef.current.setMatrixAt(idx++, dummy.matrix);
        }
        // East & West crosswalks
        for (const x of [-8.6, 8.6]) {
          dummy.position.set(x, 0.03, offset);
          dummy.rotation.set(0, Math.PI / 2, 0);
          dummy.scale.set(0.46, 0.006, 2.8);
          dummy.updateMatrix();
          crosswalkRef.current.setMatrixAt(idx++, dummy.matrix);
        }
      }
      crosswalkRef.current.instanceMatrix.needsUpdate = true;
    }

    if (dashRef.current) {
      const positions = [-26, -20, -14, 14, 20, 26];
      let idx = 0;
      for (const p of positions) {
        dummy.position.set(p, 0.026, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(2.6, 0.005, 0.16);
        dummy.updateMatrix();
        dashRef.current.setMatrixAt(idx++, dummy.matrix);

        dummy.position.set(0, 0.026, p);
        dummy.rotation.set(0, Math.PI / 2, 0);
        dummy.scale.set(2.6, 0.005, 0.16);
        dummy.updateMatrix();
        dashRef.current.setMatrixAt(idx++, dummy.matrix);
      }
      // Extended north corridor (-Z), south corridor (+Z), and west bridge approach (-X)
      for (const pz of [-50, -44, -38, -32, 32]) {
        dummy.position.set(0, 0.026, pz);
        dummy.rotation.set(0, Math.PI / 2, 0);
        dummy.scale.set(2.6, 0.005, 0.16);
        dummy.updateMatrix();
        dashRef.current.setMatrixAt(idx++, dummy.matrix);
      }
      for (const px of [-54, -48]) {
        dummy.position.set(px, 0.026, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(2.6, 0.005, 0.16);
        dummy.updateMatrix();
        dashRef.current.setMatrixAt(idx++, dummy.matrix);
      }
      dashRef.current.instanceMatrix.needsUpdate = true;
    }

    if (grateRef.current) {
      BARABAI_BLOCK_01.drainageGrates.forEach((grate, idx) => {
        dummy.position.set(
          grate.position[0],
          WORLD_UNITS.curbHeight + 0.008,
          grate.position[2],
        );
        dummy.rotation.set(0, grate.rotationY, 0);
        dummy.scale.set(1.4, 0.018, 0.42);
        dummy.updateMatrix();
        grateRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      grateRef.current.instanceMatrix.needsUpdate = true;
    }
  }, []);

  const steel = isClay
    ? MATERIAL_TOKENS.clayAccent
    : MATERIAL_TOKENS.galvanizedSteel;

  return (
    <group name="instanced_road_details">
      <instancedMesh
        ref={crosswalkRef}
        args={[undefined, undefined, crosswalkCount]}
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color={isClay ? '#d4d9df' : isDark ? '#38bdf8' : '#e2e8f0'}
          emissive={isDark && !isClay ? '#06b6d4' : '#000000'}
          emissiveIntensity={isDark && !isClay ? 1.35 : 0}
          roughness={isDark ? 0.32 : 0.76}
        />
      </instancedMesh>

      <instancedMesh
        ref={dashRef}
        args={[undefined, undefined, dashCount]}
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color={isClay ? '#cfd5dc' : '#e2e8f0'}
          roughness={0.72}
        />
      </instancedMesh>

      <instancedMesh
        ref={grateRef}
        args={[undefined, undefined, grateCount]}
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial {...steel} />
      </instancedMesh>
    </group>
  );
}

/**
 * GPU-instanced streetscape layer batching all repeated Block 01 GLB props:
 * - 6 streetlamps + 6 practical evening glow cones
 * - 4 traffic signal posts
 * - 2 PLN roadside substations
 * - 4 tropical Ketapang shade trees + 5 tropical palms
 */
export function InstancedStreetscape({
  environmentPreset,
  grayboxMode,
}: {
  environmentPreset: EnvironmentPreset;
  grayboxMode: GrayboxRenderMode;
}) {
  const practical = LIGHTING_PRESETS[environmentPreset].practicalLightIntensity;

  const lampInstances = useMemo<InstanceTransform[]>(
    () =>
      BARABAI_BLOCK_01.streetLamps.map((l) => ({
        position: l.position,
        rotationY: l.rotationY,
      })),
    [],
  );

  const signalInstances = useMemo<InstanceTransform[]>(
    () =>
      BARABAI_BLOCK_01.trafficSignals.map((s) => ({
        position: s.position,
        rotationY: s.rotationY,
      })),
    [],
  );

  const plnInstances = useMemo<InstanceTransform[]>(
    () =>
      BARABAI_BLOCK_01.utilityProps.map((p) => ({
        position: p.position,
        rotationY: p.rotationY,
      })),
    [],
  );

  const ketapangInstances = useMemo<InstanceTransform[]>(
    () =>
      BARABAI_BLOCK_01.trees
        .filter((t) => t.assetId === 'tree_tropical_ketapang_01')
        .map((t) => ({
          position: t.position,
          rotationY: t.rotationY,
          scale: t.scale,
        })),
    [],
  );

  const palmInstances = useMemo<InstanceTransform[]>(
    () =>
      BARABAI_BLOCK_01.trees
        .filter((t) => t.assetId === 'tree_tropical_palm_01')
        .map((t) => ({
          position: t.position,
          rotationY: t.rotationY,
          scale: t.scale,
        })),
    [],
  );

  const tuneLampMaterial = useMemo(
    () => (part: ExtractedPart) => {
      if (part.name.startsWith('lamp_lens')) {
        part.material.color.set(practical > 0 ? '#ffe5b4' : '#cbd5e1');
        part.material.emissive.set(practical > 0 ? '#ffba6b' : '#000000');
        part.material.emissiveIntensity = practical * 2.2;
      }
    },
    [practical],
  );

  const tuneSignalMaterial = useMemo(
    () => (part: ExtractedPart) => {
      const boost = environmentPreset === 'day' ? 0.65 : 1.75;
      if (part.name.startsWith('lens_green')) {
        part.material.emissiveIntensity = boost;
      } else if (part.name.startsWith('lens_red')) {
        part.material.emissiveIntensity = boost * 0.4;
      } else if (part.name.startsWith('lens_amber')) {
        part.material.emissiveIntensity = 0.08;
      }
    },
    [environmentPreset],
  );

  return (
    <group name="instanced_streetscape_block_01">
      <InstancedGlbCollection
        assetId="street_lamp_tropical_01"
        instances={lampInstances}
        grayboxMode={grayboxMode}
        clayAccent
        onTuneMaterial={tuneLampMaterial}
      />
      <InstancedLampGlowCones
        environmentPreset={environmentPreset}
        grayboxMode={grayboxMode}
      />
      <InstancedGlbCollection
        assetId="prop_traffic_signal_01"
        instances={signalInstances}
        grayboxMode={grayboxMode}
        clayAccent
        onTuneMaterial={tuneSignalMaterial}
      />
      <InstancedGlbCollection
        assetId="prop_pln_substation_01"
        instances={plnInstances}
        grayboxMode={grayboxMode}
        clayAccent
      />
      <InstancedGlbCollection
        assetId="tree_tropical_ketapang_01"
        instances={ketapangInstances}
        grayboxMode={grayboxMode}
      />
      <InstancedGlbCollection
        assetId="tree_tropical_palm_01"
        instances={palmInstances}
        grayboxMode={grayboxMode}
      />
    </group>
  );
}
