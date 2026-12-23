import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

interface FrondCluster {
  x: number;
  y: number;
  z: number;
  scale: number;
  count: number;
  seed: number;
}

/**
 * Near-camera tropical banana / palm frond clusters that frame the bottom and
 * sides of the hero composition, adding foreground depth and scale separation
 * against the hazy Meratus backdrop. Rendered as ONE GPU-instanced draw call
 * with per-instance colour shading, no shadows and no raycast cost.
 */
const CLUSTERS: readonly FrondCluster[] = [
  // Tall rain-forest palm crowns peeking into the lower-left, lower-right and
  // bottom edges of the hero framing, throwing soft foreground silhouettes
  // against the warm shopfronts across the intersection.
  { x: 15.4, y: 7.9, z: 23.4, scale: 1.45, count: 8, seed: 2.7 },
  { x: 24.6, y: 8.1, z: 17.0, scale: 1.6, count: 9, seed: 4.1 },
  { x: 25.2, y: 7.3, z: 10.4, scale: 1.55, count: 8, seed: 8.9 },
  { x: 22.8, y: 9.3, z: 24.2, scale: 1.25, count: 6, seed: 1.3 },
];

function createFrondGeometry(): THREE.BufferGeometry {
  const segments = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const halfWidth = Math.sin(Math.min(1, t * 0.96) * Math.PI) * 0.42 + 0.012;
    const arch = 0.3 + Math.sin(t * Math.PI) * 0.4 - t * t * 1.05;
    const z = t * 2.75;
    positions.push(-halfWidth, arch, z, halfWidth, arch, z);
    uvs.push(0, t, 1, t);
    if (i < segments) {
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
}

export function ForegroundFoliage({
  isClay,
  isDark,
}: {
  isClay: boolean;
  isDark: boolean;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => createFrondGeometry(), []);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const totalFronds = useMemo(
    () => CLUSTERS.reduce((sum, c) => sum + c.count, 0),
    [],
  );

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    let idx = 0;
    const darkGreen = new THREE.Color(isClay ? '#8f969e' : '#1d3a26');
    const midGreen = new THREE.Color(isClay ? '#a5adb5' : '#2f5a32');
    const rimGreen = new THREE.Color(isClay ? '#b7bcc2' : '#41703c');

    for (const cluster of CLUSTERS) {
      for (let i = 0; i < cluster.count; i += 1) {
        const angle =
          (i / cluster.count) * Math.PI * 2 +
          Math.sin(cluster.seed * 3.1 + i * 1.7) * 0.35;
        const s =
          cluster.scale * (0.78 + 0.36 * Math.abs(Math.sin(cluster.seed + i * 2.3)));
        dummy.position.set(
          cluster.x + Math.sin(angle) * 0.3 * cluster.scale,
          cluster.y + 0.1 * s,
          cluster.z + Math.cos(angle) * 0.3 * cluster.scale,
        );
        dummy.rotation.set(
          -0.18 - 0.28 * Math.abs(Math.sin(cluster.seed * 1.4 + i)),
          angle,
          0.16 * Math.sin(i * 1.9 + cluster.seed),
        );
        dummy.scale.set(s, s, s * (0.9 + 0.22 * Math.sin(i * 2.7)));
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);

        const shade = (i + cluster.seed) % 3;
        color.copy(
          shade === 0 ? darkGreen : shade === 1 ? midGreen : rimGreen,
        );
        if (isDark && !isClay) color.multiplyScalar(shade === 2 ? 0.72 : 0.55);
        mesh.setColorAt(idx, color);
        idx += 1;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
    mesh.computeBoundingSphere();
  }, [isClay, isDark]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, undefined, totalFronds]}
      name="foreground_foliage"
      castShadow={false}
      receiveShadow={false}
      raycast={() => null}
      frustumCulled={false}
    >
      <meshStandardMaterial
        color="#ffffff"
        roughness={0.74}
        metalness={0.0}
        side={THREE.DoubleSide}
      />
    </instancedMesh>
  );
}
