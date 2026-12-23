import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useAppStore } from '../../stores/useAppStore';
import { WORLD_UNITS } from '../visual/visualTokens';

interface NeonSignSpec {
  pos: [number, number, number];
  ry: number;
  w: number;
  h: number;
  color: string;
}

const curbH = WORLD_UNITS.curbHeight;

const NEON_FACADE_SIGNS: readonly NeonSignSpec[] = [
  // Central Corner Ruko (Asset 01) secondary piers & awning fascias
  { pos: [-15.2, curbH + 6.8, -5.82], ry: 0, w: 1.7, h: 3.4, color: '#f472b6' },
  { pos: [-15.2, curbH + 3.95, -5.82], ry: 0, w: 3.4, h: 0.72, color: '#fb923c' },
  { pos: [-10.8, curbH + 3.95, -5.82], ry: 0, w: 2.8, h: 0.72, color: '#22d3ee' },
  { pos: [-5.76, curbH + 6.8, -19.6], ry: Math.PI / 2, w: 1.6, h: 3.4, color: '#34d399' },
  { pos: [-5.76, curbH + 3.95, -12.6], ry: Math.PI / 2, w: 3.2, h: 0.72, color: '#a855f7' },
  { pos: [-5.76, curbH + 3.95, -18.2], ry: Math.PI / 2, w: 3.0, h: 0.72, color: '#22d3ee' },
  // SW Left Koi Building (Asset 02) awning & corner neon strips
  { pos: [-12.0, curbH + 3.95, 5.45], ry: Math.PI, w: 4.2, h: 0.76, color: '#f59e0b' },
  { pos: [-6.32, curbH + 3.95, 11.8], ry: Math.PI / 2, w: 3.8, h: 0.76, color: '#22d3ee' },
  { pos: [-16.2, curbH + 6.6, 5.45], ry: Math.PI, w: 2.2, h: 1.1, color: '#a855f7' },
  // NE Right Koi Building (Asset 03) awning & side neon strips
  { pos: [12.0, curbH + 3.95, -5.25], ry: 0, w: 4.2, h: 0.76, color: '#f472b6' },
  { pos: [6.05, curbH + 3.95, -11.8], ry: -Math.PI / 2, w: 3.8, h: 0.76, color: '#22d3ee' },
  { pos: [16.4, curbH + 6.6, -5.25], ry: 0, w: 2.4, h: 1.15, color: '#38bdf8' },
  // North Corridor Shophouses (-Z avenue depth)
  { pos: [-6.7, curbH + 5.8, -28.8], ry: Math.PI / 2, w: 2.4, h: 1.3, color: '#22d3ee' },
  { pos: [-6.7, curbH + 3.6, -29.2], ry: Math.PI / 2, w: 3.4, h: 0.68, color: '#fb923c' },
  { pos: [-6.9, curbH + 5.6, -40.2], ry: Math.PI / 2, w: 2.2, h: 1.2, color: '#f472b6' },
  { pos: [6.9, curbH + 5.8, -24.4], ry: -Math.PI / 2, w: 2.4, h: 1.3, color: '#a855f7' },
  { pos: [6.9, curbH + 3.6, -24.4], ry: -Math.PI / 2, w: 3.4, h: 0.68, color: '#34d399' },
  { pos: [6.9, curbH + 5.6, -36.0], ry: -Math.PI / 2, w: 2.2, h: 1.2, color: '#22d3ee' },
  // East & West flanking shophouses
  { pos: [24.6, curbH + 3.95, -6.5], ry: 0, w: 3.6, h: 0.72, color: '#fb923c' },
  { pos: [24.6, curbH + 6.2, -6.5], ry: 0, w: 2.4, h: 1.1, color: '#22d3ee' },
  // Northwest riverfront pitched ruko (relocated off the river sightline)
  { pos: [-22.5, curbH + 4.9, -43.95], ry: 0, w: 3.0, h: 1.0, color: '#22d3ee' },
  { pos: [-17.58, curbH + 3.6, -49.0], ry: Math.PI / 2, w: 2.6, h: 0.8, color: '#f472b6' },
  { pos: [11.6, curbH + 1.8, 8.42], ry: Math.PI, w: 3.2, h: 0.45, color: '#ef4444' },
  // Ground-floor warm under-awning arcade glow strips (Central Corner, SW & NE Koi)
  { pos: [-11.8, curbH + 3.05, -5.85], ry: 0, w: 6.8, h: 0.24, color: '#ffb347' },
  { pos: [-5.78, curbH + 3.05, -13.2], ry: Math.PI / 2, w: 6.4, h: 0.24, color: '#ffb347' },
  { pos: [-6.35, curbH + 3.05, 12.0], ry: Math.PI / 2, w: 6.2, h: 0.24, color: '#ff9f43' },
  { pos: [12.0, curbH + 3.05, -5.28], ry: 0, w: 6.2, h: 0.24, color: '#ffb347' },
];

/**
 * Phase 1 Visual Fidelity Pass:
 * GPU-instanced cyber-tropical facade neon signs + additive night glow halos
 * (2 draw calls total, zero extra dependencies, zero CPU churn).
 */
export function NeonFacadeAccents() {
  const environmentPreset = useAppStore((s) => s.environmentPreset);
  const grayboxMode = useAppStore((s) => s.grayboxMode);
  const isClay = grayboxMode === 'clay';
  const isDark = environmentPreset !== 'day';

  const signRef = useRef<THREE.InstancedMesh>(null);
  const haloRef = useRef<THREE.InstancedMesh>(null);

  const haloTexture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      2,
      size / 2,
      size / 2,
      size / 2,
    );
    grad.addColorStop(0, 'rgba(255,255,255,0.65)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.22)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => () => haloTexture?.dispose(), [haloTexture]);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    if (signRef.current) {
      NEON_FACADE_SIGNS.forEach((s, idx) => {
        dummy.position.set(...s.pos);
        dummy.rotation.set(0, s.ry, 0);
        dummy.scale.set(s.w, s.h, 0.14);
        dummy.updateMatrix();
        signRef.current!.setMatrixAt(idx, dummy.matrix);
        color.set(isClay ? '#9aa2ab' : s.color);
        signRef.current!.setColorAt(idx, color);
      });
      signRef.current.instanceMatrix.needsUpdate = true;
      if (signRef.current.instanceColor) {
        signRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (haloRef.current) {
      NEON_FACADE_SIGNS.forEach((s, idx) => {
        const fwdX = Math.sin(s.ry) * 0.18;
        const fwdZ = Math.cos(s.ry) * 0.18;
        dummy.position.set(s.pos[0] + fwdX, s.pos[1], s.pos[2] + fwdZ);
        dummy.rotation.set(0, s.ry, 0);
        dummy.scale.set(s.w * 2.1, s.h * 2.4, 1);
        dummy.updateMatrix();
        haloRef.current!.setMatrixAt(idx, dummy.matrix);
        color.set(s.color);
        haloRef.current!.setColorAt(idx, color);
      });
      haloRef.current.instanceMatrix.needsUpdate = true;
      if (haloRef.current.instanceColor) {
        haloRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, [isClay]);

  if (isClay) {
    return null;
  }

  return (
    <group name="neon_facade_accents">
      <instancedMesh
        ref={signRef}
        args={[undefined, undefined, NEON_FACADE_SIGNS.length]}
        castShadow={false}
        receiveShadow={false}
        raycast={() => null}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial
          color="#ffffff"
          toneMapped={false}
          transparent
          opacity={isDark ? 0.92 : 0.45}
        />
      </instancedMesh>

      {isDark && (
        <instancedMesh
          ref={haloRef}
          args={[undefined, undefined, NEON_FACADE_SIGNS.length]}
          castShadow={false}
          receiveShadow={false}
          raycast={() => null}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            color="#ffffff"
            map={haloTexture}
            transparent
            opacity={environmentPreset === 'night' ? 0.36 : 0.24}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </instancedMesh>
      )}
    </group>
  );
}
