import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { WORLD_UNITS } from '../visual/visualTokens';
import type { EnvironmentPreset, GrayboxRenderMode } from '../../types/app';

const curbH = WORLD_UNITS.curbHeight;

interface TransformItem {
  x: number;
  y: number;
  z: number;
  ry?: number;
  sx?: number;
  sy?: number;
  sz?: number;
}

/**
 * Lightweight GPU-instanced urban & riverbank dressing inspired by Part 1 & Part 3
 * asset breakdown sheets (Asset 08, 19, 20, 21, 24):
 * - Riverbank retaining-wall metal handrails (with bridge & jetty gaps)
 * - Sidewalk potted tropical planters (concrete pot + layered foliage)
 * - Intersection corner safety bollards & yellow reflective bands
 * - Pedestrian crosswalk warning signposts (yellow diamond)
 * - Civic roadside waste bins
 *
 * Uses pure InstancedMesh with castShadow=false for near-zero CPU/GPU/VRAM impact.
 */
export function InstancedUrbanProps({
  environmentPreset,
  grayboxMode,
}: {
  environmentPreset: EnvironmentPreset;
  grayboxMode: GrayboxRenderMode;
}) {
  const isClay = grayboxMode === 'clay';
  const isDark = environmentPreset !== 'day';

  const postRef = useRef<THREE.InstancedMesh>(null);
  const railRef = useRef<THREE.InstancedMesh>(null);
  const planterPotRef = useRef<THREE.InstancedMesh>(null);
  const planterBushRef = useRef<THREE.InstancedMesh>(null);
  const bollardRef = useRef<THREE.InstancedMesh>(null);
  const bollardBandRef = useRef<THREE.InstancedMesh>(null);
  const binRef = useRef<THREE.InstancedMesh>(null);
  const signPoleRef = useRef<THREE.InstancedMesh>(null);
  const signBoardRef = useRef<THREE.InstancedMesh>(null);

  const data = useMemo(() => {
    // 1. Riverbank metal handrail posts & top rails (east x=-31.25, west x=-45.15)
    const posts: TransformItem[] = [];
    const rails: TransformItem[] = [];
    const addSpan = (x: number, z0: number, z1: number) => {
      const length = z1 - z0;
      const steps = Math.max(2, Math.round(length / 3.2));
      for (let i = 0; i <= steps; i++) {
        const z = z0 + (length * i) / steps;
        posts.push({ x, y: 0.52, z });
      }
      rails.push({ x, y: 0.92, z: (z0 + z1) / 2, sz: length });
      rails.push({ x, y: 0.54, z: (z0 + z1) / 2, sz: length });
    };
    // East bank (gap for bridge -5.6..5.6 and jetty gangway access 11.0..16.0)
    addSpan(-31.25, -44, -5.8);
    addSpan(-31.25, 5.8, 11.0);
    addSpan(-31.25, 16.0, 44);
    // West bank (gap for bridge -5.6..5.6)
    addSpan(-45.15, -44, -5.8);
    addSpan(-45.15, 5.8, 44);

    // 2. Curated sidewalk potted tropical planters (clear of kiosks, awnings, and vehicles)
    const planters: TransformItem[] = [
      { x: -23.8, y: curbH, z: -4.85 },
      { x: -27.4, y: curbH, z: -4.85 },
      { x: 6.8, y: curbH, z: 12.2 },
      { x: 15.8, y: curbH, z: 5.2 },
      { x: -30.2, y: curbH, z: -22.2 },
      { x: -30.2, y: curbH, z: 8.2 },
    ];

    // 3. Flared corner pedestrian safety bollards
    const bollards: TransformItem[] = [
      { x: -7.5, y: curbH, z: -4.35 },
      { x: -4.35, y: curbH, z: -7.6 },
      { x: 8.2, y: curbH, z: -4.35 },
      { x: 4.35, y: curbH, z: -7.6 },
      { x: -7.6, y: curbH, z: 4.35 },
      { x: -4.35, y: curbH, z: 7.6 },
      { x: 7.6, y: curbH, z: 4.35 },
      { x: 4.35, y: curbH, z: 7.6 },
    ];

    // 4. Restrained civic sidewalk waste bins (4 key corners)
    const bins: TransformItem[] = [
      { x: -21.8, y: curbH, z: -4.85 },
      { x: 16.8, y: curbH, z: -4.85 },
      { x: -16.8, y: curbH, z: 4.85 },
      { x: 15.6, y: curbH, z: 4.85 },
    ];

    // 5. Yellow diamond pedestrian crosswalk & bridge approach warning signs
    const signs: TransformItem[] = [
      { x: -8.75, y: curbH, z: -4.32, ry: Math.PI / 2 },
      { x: 10.8, y: curbH, z: 4.35, ry: -Math.PI / 2 },
      { x: 4.35, y: curbH, z: -10.8, ry: Math.PI },
      { x: -4.35, y: curbH, z: 10.8, ry: 0 },
      { x: -29.2, y: curbH, z: -4.35, ry: Math.PI / 2 },
      { x: -46.0, y: 0, z: 4.35, ry: -Math.PI / 2 },
      { x: -4.35, y: curbH, z: -26.5, ry: 0 },
      { x: 4.35, y: curbH, z: -26.5, ry: Math.PI },
    ];

    return { posts, rails, planters, bollards, bins, signs };
  }, []);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const apply = (
      mesh: THREE.InstancedMesh | null,
      items: TransformItem[],
      yOffset = 0,
      rx = 0,
      rz = 0,
    ) => {
      if (!mesh) return;
      items.forEach((it, idx) => {
        dummy.position.set(it.x, it.y + yOffset, it.z);
        dummy.rotation.set(rx, it.ry ?? 0, rz);
        dummy.scale.set(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };

    apply(postRef.current, data.posts);
    apply(railRef.current, data.rails);
    apply(planterPotRef.current, data.planters, 0.24);
    apply(planterBushRef.current, data.planters, 0.72);
    apply(bollardRef.current, data.bollards, 0.42);
    apply(bollardBandRef.current, data.bollards, 0.68);
    apply(binRef.current, data.bins, 0.42);
    apply(signPoleRef.current, data.signs, 1.35);
    apply(signBoardRef.current, data.signs, 2.55, 0, Math.PI / 4);
  }, [data]);

  return (
    <group name="instanced_urban_props">
      {/* Riverbank galvanized steel handrail posts */}
      <instancedMesh
        ref={postRef}
        args={[undefined, undefined, data.posts.length]}
        castShadow={false}
        receiveShadow={false}
      >
        <boxGeometry args={[0.08, 0.96, 0.08]} />
        <meshStandardMaterial
          color={isClay ? '#8f969e' : '#586575'}
          roughness={0.48}
          metalness={0.72}
        />
      </instancedMesh>

      {/* Riverbank horizontal steel rails */}
      <instancedMesh
        ref={railRef}
        args={[undefined, undefined, data.rails.length]}
        castShadow={false}
        receiveShadow={false}
      >
        <boxGeometry args={[0.06, 0.06, 1]} />
        <meshStandardMaterial
          color={isClay ? '#9aa2ab' : '#6b7a8c'}
          roughness={0.44}
          metalness={0.76}
        />
      </instancedMesh>

      {/* Sidewalk concrete planter pots */}
      <instancedMesh
        ref={planterPotRef}
        args={[undefined, undefined, data.planters.length]}
        castShadow={false}
        receiveShadow
      >
        <cylinderGeometry args={[0.38, 0.3, 0.48, 8]} />
        <meshStandardMaterial
          color={isClay ? '#b7bcc2' : '#8a9198'}
          roughness={0.86}
        />
      </instancedMesh>

      {/* Sidewalk planter tropical shrub canopy */}
      <instancedMesh
        ref={planterBushRef}
        args={[undefined, undefined, data.planters.length]}
        castShadow={false}
        receiveShadow
      >
        <icosahedronGeometry args={[0.42, 0]} />
        <meshStandardMaterial
          color={isClay ? '#8f969e' : isDark ? '#355c3c' : '#3f6e44'}
          roughness={0.82}
        />
      </instancedMesh>

      {/* Corner safety bollards */}
      <instancedMesh
        ref={bollardRef}
        args={[undefined, undefined, data.bollards.length]}
        castShadow={false}
        receiveShadow={false}
      >
        <cylinderGeometry args={[0.08, 0.095, 0.84, 8]} />
        <meshStandardMaterial
          color={isClay ? '#9aa2ab' : '#3b444f'}
          roughness={0.48}
          metalness={0.68}
        />
      </instancedMesh>

      {/* Yellow reflective bollard collar bands */}
      <instancedMesh
        ref={bollardBandRef}
        args={[undefined, undefined, data.bollards.length]}
        castShadow={false}
        receiveShadow={false}
      >
        <cylinderGeometry args={[0.086, 0.086, 0.14, 8]} />
        <meshStandardMaterial
          color={isClay ? '#bfc6ce' : '#eab308'}
          emissive={isDark && !isClay ? '#ca8a04' : '#000000'}
          emissiveIntensity={isDark && !isClay ? 0.55 : 0}
          roughness={0.35}
        />
      </instancedMesh>

      {/* Civic sidewalk cylindrical waste bins */}
      <instancedMesh
        ref={binRef}
        args={[undefined, undefined, data.bins.length]}
        castShadow={false}
        receiveShadow={false}
      >
        <cylinderGeometry args={[0.21, 0.19, 0.82, 12]} />
        <meshStandardMaterial
          color={isClay ? '#8f969e' : '#2d5a4c'}
          roughness={0.62}
          metalness={0.28}
        />
      </instancedMesh>

      {/* Pedestrian warning sign poles */}
      <instancedMesh
        ref={signPoleRef}
        args={[undefined, undefined, data.signs.length]}
        castShadow={false}
        receiveShadow={false}
      >
        <cylinderGeometry args={[0.04, 0.045, 2.7, 6]} />
        <meshStandardMaterial
          color={isClay ? '#9aa2ab' : '#586575'}
          roughness={0.45}
          metalness={0.78}
        />
      </instancedMesh>

      {/* Pedestrian warning yellow diamond boards */}
      <instancedMesh
        ref={signBoardRef}
        args={[undefined, undefined, data.signs.length]}
        castShadow={false}
        receiveShadow={false}
      >
        <boxGeometry args={[0.56, 0.56, 0.05]} />
        <meshStandardMaterial
          color={isClay ? '#bfc6ce' : '#f59e0b'}
          emissive={isDark && !isClay ? '#b45309' : '#000000'}
          emissiveIntensity={isDark && !isClay ? 0.35 : 0}
          roughness={0.38}
        />
      </instancedMesh>
    </group>
  );
}
