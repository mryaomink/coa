import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useAppStore } from '../../stores/useAppStore';
import { BARABAI_BLOCK_01 } from '../city/barabaiBlock01';
import {
  RiverBuoyGlbAsset,
  SafeGlbMount,
  VehicleGlbAsset,
} from '../loaders/HybridAssetModels';
import { mergeGeometriesWithMatrices } from '../loaders/glbMerge';
import { WORLD_UNITS } from '../visual/visualTokens';

interface TrafficVehicleSpec {
  id: string;
  kind: 'bus' | 'car' | 'bentor';
  axis: 'x' | 'z';
  direction: 1 | -1;
  laneOffset: number;
  startFraction: number;
  minLimit: number;
  maxLimit: number;
  speedMps: number;
  roundaboutRadius: number;
  color: string;
}

const TRAFFIC_SPECS: readonly TrafficVehicleSpec[] = [
  {
    id: 'veh_bus_ew_01',
    kind: 'bus',
    axis: 'x',
    direction: -1,
    laneOffset: -2.0,
    startFraction: 0.22,
    minLimit: -44,
    maxLimit: 32,
    speedMps: 4.4,
    roundaboutRadius: 4.45,
    color: '#dce5f0',
  },
  {
    id: 'veh_car_ew_01',
    kind: 'car',
    axis: 'x',
    direction: 1,
    laneOffset: 2.0,
    startFraction: 0.34,
    minLimit: -44,
    maxLimit: 32,
    speedMps: 5.8,
    roundaboutRadius: 4.25,
    color: '#38bdf8',
  },
  {
    id: 'veh_car_ns_01',
    kind: 'car',
    axis: 'z',
    direction: -1,
    laneOffset: 2.0,
    startFraction: 0.18,
    minLimit: -32,
    maxLimit: 32,
    speedMps: 5.4,
    roundaboutRadius: 4.25,
    color: '#e2e8f0',
  },
  {
    id: 'veh_bentor_ns_01',
    kind: 'bentor',
    axis: 'z',
    direction: 1,
    laneOffset: -1.9,
    startFraction: 0.62,
    minLimit: -32,
    maxLimit: 32,
    speedMps: 5.2,
    roundaboutRadius: 4.1,
    color: '#10b981',
  },
  {
    id: 'veh_bentor_ew_02',
    kind: 'bentor',
    axis: 'x',
    direction: -1,
    laneOffset: -2.2,
    startFraction: 0.72,
    minLimit: -44,
    maxLimit: 32,
    speedMps: 5.0,
    roundaboutRadius: 4.1,
    color: '#f59e0b',
  },
];

/**
 * Builds a silky-smooth C2 Catmull-Rom roundabout spline for a vehicle path
 * that glides along its straight lane, smoothly enters the wide circular
 * Bundaran roundabout arc (radius 4.1..4.45m, >1m clear of Tugu curb!),
 * and exits cleanly back onto the opposite straight corridor.
 */
function buildRoundaboutSpline(spec: TrafficVehicleSpec): {
  curve: THREE.CatmullRomCurve3;
  length: number;
} {
  const start = spec.direction === 1 ? spec.minLimit : spec.maxLimit;
  const end = spec.direction === 1 ? spec.maxLimit : spec.minLimit;
  const lane = spec.laneOffset;

  // Open 4-way intersection: vehicles glide smoothly straight across their lanes
  const localWaypoints: Array<[number, number]> = [
    [start, lane],
    [(start + 0) * 0.5, lane],
    [0, lane],
    [(end + 0) * 0.5, lane],
    [end, lane],
  ];

  const pts = localWaypoints.map(([along, lat]) =>
    spec.axis === 'x'
      ? new THREE.Vector3(along, 0.02, lat)
      : new THREE.Vector3(lat, 0.02, along),
  );

  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.45);
  return { curve, length: curve.getLength() };
}

function VehicleVisual({
  kind,
  color,
  isNight,
  isClay,
  useGlb,
}: {
  kind: 'bus' | 'car' | 'bentor';
  color: string;
  isNight: boolean;
  isClay: boolean;
  useGlb: boolean;
}) {
  const assetId =
    kind === 'bus'
      ? 'vehicle_bus_barabai_01'
      : kind === 'car'
        ? 'vehicle_sedan_city_01'
        : 'vehicle_bentor_barabai_01';

  const beamZ = kind === 'bus' ? 5.8 : kind === 'car' ? 3.8 : 2.35;
  const beamW = kind === 'bus' ? 2.2 : kind === 'car' ? 1.85 : 1.15;
  const beamL = kind === 'bus' ? 3.8 : kind === 'car' ? 3.1 : 2.4;
  const scale = kind === 'bus' ? 0.88 : 1.0;

  const fallback = (
    <mesh position={[0, 0.75, 0]} castShadow>
      <boxGeometry
        args={
          kind === 'bus'
            ? [2.1, 2.0, 7.2]
            : kind === 'car'
              ? [1.8, 1.2, 4.2]
              : [1.2, 1.5, 2.2]
        }
      />
      <meshStandardMaterial color={isClay ? '#a5adb6' : color} roughness={0.45} />
    </mesh>
  );

  return (
    <group scale={scale}>
      {useGlb ? (
        <SafeGlbMount fallback={fallback}>
          <VehicleGlbAsset
            assetId={assetId}
            bodyColor={color}
            isNight={isNight}
            grayboxMode={isClay ? 'clay' : 'stylized'}
          />
        </SafeGlbMount>
      ) : (
        fallback
      )}

      {isNight && !isClay && (
        <mesh position={[0, 0.04, beamZ]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[beamW, beamL]} />
          <meshBasicMaterial
            color="#ffe8a3"
            transparent
            opacity={0.14}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
}

function composePieceMatrix(
  position: [number, number, number],
  rotation: [number, number, number],
  scale: [number, number, number],
): THREE.Matrix4 {
  const dummy = new THREE.Object3D();
  dummy.position.set(...position);
  dummy.rotation.set(...rotation);
  dummy.scale.set(...scale);
  dummy.updateMatrix();
  return dummy.matrix.clone();
}

interface GlowPiece {
  geometry: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  color: string;
}

function buildVertexColoredGlowGeometry(pieces: readonly GlowPiece[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const color = new THREE.Color();
  for (const piece of pieces) {
    const g = piece.geometry.index
      ? piece.geometry.toNonIndexed()
      : piece.geometry.clone();
    g.applyMatrix4(piece.matrix);
    const pos = g.getAttribute('position');
    color.set(piece.color);
    for (let i = 0; i < pos.count; i += 1) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      colors.push(color.r, color.g, color.b);
    }
    g.dispose();
    piece.geometry.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * 3 shared-geometry, shared-material Cyber-Tropical Spinner hovercrafts:
 * 1 hull mesh + 1 glass canopy mesh + 1 vertex-coloured LED glow mesh each
 * (9 draw calls total instead of ~40 per-craft parametric meshes).
 */
function HovercraftFleet({
  isNight,
  isClay,
  livingAmbience,
}: {
  isNight: boolean;
  isClay: boolean;
  livingAmbience: boolean;
}) {
  const groupRefs = useRef<Array<THREE.Group | null>>([]);

  const shared = useMemo(() => {
    const rX = [Math.PI / 2, 0, 0] as [number, number, number];

    const hullGeo = mergeGeometriesWithMatrices([
      {
        geometry: new THREE.CylinderGeometry(0.52, 0.88, 3.9, 6),
        matrix: composePieceMatrix([0, 0, 0], rX, [1.45, 1.0, 0.34]),
      },
      {
        geometry: new THREE.BoxGeometry(1, 1, 1),
        matrix: composePieceMatrix([0, -0.12, -0.1], [0, 0, 0], [1.55, 0.2, 2.6]),
      },
      ...(
        [
          [-0.86, -0.1, 1.1],
          [0.86, -0.1, 1.1],
          [-0.92, -0.1, -1.1],
          [0.92, -0.1, -1.1],
        ] as const
      ).map(([nx, ny, nz]) => ({
        geometry: new THREE.CylinderGeometry(0.22, 0.24, 0.92, 8),
        matrix: composePieceMatrix([nx, ny, nz], rX, [1, 1, 0.52]),
      })),
      ...(
        [
          [-0.42, -0.06, -1.92],
          [0.42, -0.06, -1.92],
        ] as const
      ).map(([tx, ty, tz]) => ({
        geometry: new THREE.BoxGeometry(0.34, 0.14, 0.22),
        matrix: composePieceMatrix([tx, ty, tz], [0, 0, 0], [1, 1, 1]),
      })),
    ]);

    const canopyGeo = mergeGeometriesWithMatrices([
      {
        geometry: new THREE.CylinderGeometry(0.36, 0.66, 2.15, 6),
        matrix: composePieceMatrix([0, 0.2, 0.15], rX, [1.02, 1.0, 0.32]),
      },
    ]);

    const glowPieces: GlowPiece[] = [
      {
        geometry: new THREE.BoxGeometry(1.05, 0.045, 0.05),
        matrix: composePieceMatrix([0, -0.02, 1.94], [0, 0, 0], [1, 1, 1]),
        color: '#7dd3fc',
      },
      ...(
        [
          [-0.86, -0.2, 1.1],
          [0.86, -0.2, 1.1],
          [-0.92, -0.2, -1.1],
          [0.92, -0.2, -1.1],
        ] as const
      ).map(([nx, ny, nz]) => ({
        geometry: new THREE.RingGeometry(0.09, 0.16, 12),
        matrix: composePieceMatrix([nx, ny, nz], rX, [1, 1, 1]),
        color: '#38bdf8',
      })),
      {
        geometry: new THREE.BoxGeometry(1.25, 0.05, 0.06),
        matrix: composePieceMatrix([0, 0.04, -1.96], [0, 0, 0], [1, 1, 1]),
        color: '#ef4444',
      },
      ...(
        [
          [-0.42, -0.06, -2.04],
          [0.42, -0.06, -2.04],
        ] as const
      ).map(([tx, ty, tz]) => ({
        geometry: new THREE.PlaneGeometry(0.26, 0.08),
        matrix: composePieceMatrix([tx, ty, tz], [0, 0, 0], [1, 1, 1]),
        color: '#38bdf8',
      })),
    ];
    const glowGeo = buildVertexColoredGlowGeometry(glowPieces);

    // Soft additive vapour trail streaming behind each hovercraft (local -Z)
    const trailGeo = new THREE.PlaneGeometry(2.4, 30, 1, 1);
    trailGeo.rotateX(-Math.PI / 2);
    trailGeo.translate(0, 0.02, -18.0);
    const trailMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color('#7dd3fc') },
        uOpacity: { value: 0.3 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float fade = pow(1.0 - vUv.y, 2.2);
          float core = smoothstep(0.0, 0.4, 1.0 - abs(vUv.x - 0.5) * 2.0);
          gl_FragColor = vec4(pow(uColor, vec3(0.4545)), fade * core * uOpacity);
        }
      `,
    });

    return {
      hullGeo,
      canopyGeo,
      glowGeo,
      trailGeo,
      trailMat,
      hullMat: new THREE.MeshStandardMaterial({
        color: '#1b222d',
        roughness: 0.34,
        metalness: 0.84,
      }),
      canopyMat: new THREE.MeshStandardMaterial({
        color: '#080c12',
        roughness: 0.12,
        metalness: 0.92,
      }),
      glowMat: new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    };
  }, []);

  useEffect(() => {
    return () => {
      shared.hullGeo?.dispose();
      shared.canopyGeo?.dispose();
      shared.glowGeo.dispose();
      shared.trailGeo.dispose();
      shared.trailMat.dispose();
      shared.hullMat.dispose();
      shared.canopyMat.dispose();
      shared.glowMat.dispose();
    };
  }, [shared]);

  useEffect(() => {
    shared.trailMat.uniforms.uOpacity.value = isClay
      ? 0
      : isNight
        ? 0.62
        : 0.46;
    shared.trailMat.uniforms.uColor.value.set(isNight ? '#7dd3fc' : '#9fe2ff');
  }, [isClay, isNight, shared]);

  useFrame((state) => {
    if (!livingAmbience) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < 3; i += 1) {
      const hv = groupRefs.current[i];
      if (!hv) continue;
      const speed = 4.2 + i * 1.1;
      const span = 180;
      const x = (((t * speed + i * 58) % span) - span / 2) * (i % 2 === 0 ? 1 : -1);
      const z = -74 - i * 11;
      const y = 33 + i * 3.2 + Math.sin(t * 1.4 + i) * 0.6;
      hv.position.set(x, y, z);
      hv.rotation.y = i % 2 === 0 ? Math.PI / 2 : -Math.PI / 2;
    }
  });

  if (!shared.hullGeo || !shared.canopyGeo) return null;
  const hullColor = isClay ? '#9aa2ab' : '#1b222d';
  const canopyColor = isClay ? '#b7bcc2' : '#080c12';

  return (
    <>
      {[0, 1, 2].map((idx) => (
        <group
          key={`hover_${idx}`}
          ref={(el) => {
            groupRefs.current[idx] = el;
          }}
          position={[-30 + idx * 25, 33 + idx * 3.2, -74 - idx * 11]}
          rotation={[0, idx % 2 === 0 ? Math.PI / 2 : -Math.PI / 2, 0]}
          scale={1.15}
        >
          <mesh
            geometry={shared.hullGeo!}
            material={shared.hullMat}
            raycast={() => null}
            onUpdate={(m) => {
              (m.material as THREE.MeshStandardMaterial).color.set(hullColor);
            }}
          />
          <mesh
            geometry={shared.canopyGeo!}
            material={shared.canopyMat}
            raycast={() => null}
            onUpdate={(m) => {
              (m.material as THREE.MeshStandardMaterial).color.set(canopyColor);
            }}
          />
          {!isClay && (
            <mesh
              geometry={shared.trailGeo}
              material={shared.trailMat}
              raycast={() => null}
            />
          )}
          {!isClay && (
            <mesh
              geometry={shared.glowGeo}
              material={shared.glowMat}
              raycast={() => null}
            />
          )}
        </group>
      ))}
    </>
  );
}

/**
 * Living Barabai street & river ambience powered by Blender 5.3.1 sculpted GLBs:
 * - Vehicles glide smoothly along centripetal Catmull-Rom roundabout curves around Bundaran Tugu
 * - Wooden solar-canopy kelotok water taxi & bobbing solar river buoys
 * All per-frame motion uses zero-allocation Three.js refs & THREE.Timer inside useFrame.
 */
export function LivingCityAmbience() {
  const environmentPreset = useAppStore((s) => s.environmentPreset);
  const grayboxMode = useAppStore((s) => s.grayboxMode);
  const assetSourceMode = useAppStore((s) => s.assetSourceMode);
  const livingAmbience = useAppStore((s) => s.livingAmbience);

  const isClay = grayboxMode === 'clay';
  const isNight = environmentPreset !== 'day';
  const useGlb = assetSourceMode === 'glb';

  const splines = useMemo(
    () => TRAFFIC_SPECS.map((spec) => buildRoundaboutSpline(spec)),
    [],
  );

  const vehicleRefs = useRef<Array<THREE.Group | null>>([]);
  const distRef = useRef<number[]>(
    TRAFFIC_SPECS.map((v, i) => v.startFraction * splines[i].length),
  );
  const posScratch = useRef(new THREE.Vector3());
  const tanScratch = useRef(new THREE.Vector3());

  const boatRef = useRef<THREE.Group | null>(null);
  const boat2Ref = useRef<THREE.Group | null>(null);
  const boatZRef = useRef<number>(-8);
  const boat2ZRef = useRef<number>(-34);
  const buoyRefs = useRef<Array<THREE.Group | null>>([]);
  const timerRef = useRef<THREE.Timer | null>(null);

  useEffect(() => {
    const timer = new THREE.Timer();
    if (typeof document !== 'undefined') {
      timer.connect(document);
    }
    timerRef.current = timer;
    return () => {
      timer.dispose();
      timerRef.current = null;
    };
  }, []);

  useFrame((_, delta) => {
    if (!livingAmbience) {
      return;
    }
    const timer = timerRef.current;
    timer?.update();
    const dt = Math.min(delta, 0.1);
    const t = timer ? timer.getElapsed() : 0;
    const cyclePhase = Math.floor(t / 8.0) % 2;

    const pt = posScratch.current;
    const tan = tanScratch.current;

    for (let i = 0; i < TRAFFIC_SPECS.length; i += 1) {
      const spec = TRAFFIC_SPECS[i];
      const group = vehicleRefs.current[i];
      if (!group) continue;

      const { curve, length } = splines[i];
      let d = distRef.current[i];
      const u = Math.min(0.999, Math.max(0.001, d / length));
      curve.getPointAt(u, pt);

      const isGreen =
        (spec.axis === 'x' && cyclePhase === 0) ||
        (spec.axis === 'z' && cyclePhase === 1);
      const coord = spec.axis === 'x' ? pt.x : pt.z;

      // Yield cleanly just before the 8.6m crosswalk when cross-axis has green
      const approachingYieldLine =
        !isGreen &&
        ((spec.direction === 1 && coord > -12.8 && coord < -10.4) ||
          (spec.direction === -1 && coord < 12.8 && coord > 10.4));

      if (!approachingYieldLine) {
        d += spec.speedMps * dt;
        if (d >= length) {
          d -= length;
        }
        distRef.current[i] = d;
      }

      const nextU = Math.min(0.999, Math.max(0.001, d / length));
      curve.getPointAt(nextU, pt);
      curve.getTangentAt(nextU, tan);

      group.position.copy(pt);
      // Subtle real-world road suspension micro-heave while moving
      if (!approachingYieldLine) {
        group.position.y += Math.sin(t * 10.0 + i * 1.7) * 0.012;
      }
      // Forward axis of sculpted vehicle GLBs is +Z => atan2(tan.x, tan.z) aligns smoothly along curve
      group.rotation.y = Math.atan2(tan.x, tan.z);
    }

    // Two wooden solar-canopy kelotok riverboats gliding smoothly along west-center channel (x=-39.2, clear of east jetty & buoys)
    const boat = boatRef.current;
    if (boat) {
      boatZRef.current += 1.55 * dt;
      if (boatZRef.current > 42) {
        boatZRef.current = -46;
      }
      boat.position.set(
        -39.2,
        WORLD_UNITS.waterSurfaceY + 0.02 + Math.sin(t * 2.1) * 0.04,
        boatZRef.current,
      );
      boat.rotation.z = Math.sin(t * 1.6) * 0.03;
    }

    const boat2 = boat2Ref.current;
    if (boat2) {
      boat2ZRef.current -= 1.35 * dt;
      if (boat2ZRef.current < -46) {
        boat2ZRef.current = 42;
      }
      boat2.position.set(
        -40.8,
        WORLD_UNITS.waterSurfaceY + 0.02 + Math.sin(t * 1.85 + 1.4) * 0.04,
        boat2ZRef.current,
      );
      boat2.rotation.y = Math.PI;
      boat2.rotation.z = Math.sin(t * 1.5 + 1.1) * 0.03;
    }

    // Gentle bobbing on the 2 solar river buoys
    for (let i = 0; i < BARABAI_BLOCK_01.riverBuoys.length; i += 1) {
      const buoy = buoyRefs.current[i];
      if (!buoy) continue;
      buoy.position.y =
        WORLD_UNITS.waterSurfaceY + 0.02 + Math.sin(t * 1.9 + i * 2.1) * 0.05;
      buoy.rotation.z = Math.sin(t * 1.4 + i) * 0.06;
    }

  });

  return (
    <group name="living_city_ambience">
      {TRAFFIC_SPECS.map((spec, idx) => (
        <group
          key={spec.id}
          name={spec.id}
          ref={(el) => {
            vehicleRefs.current[idx] = el;
          }}
        >
          <VehicleVisual
            kind={spec.kind}
            color={spec.color}
            isNight={isNight}
            isClay={isClay}
            useGlb={useGlb}
          />
    </group>
      ))}

      {/* Sculpted South Kalimantan wooden kelotok water taxis (Asset 10 — northbound & southbound lanes) */}
      <group
        name="river_kelotok_01"
        ref={boatRef}
        position={[-39.2, WORLD_UNITS.waterSurfaceY + 0.02, -8]}
      >
        {useGlb ? (
          <SafeGlbMount fallback={null}>
            <VehicleGlbAsset
              assetId="vehicle_kelotok_barabai_01"
              isNight={isNight}
              grayboxMode={grayboxMode}
            />
          </SafeGlbMount>
        ) : (
          <mesh position={[0, 0.25, 0]} castShadow>
            <boxGeometry args={[1.55, 0.42, 5.4]} />
            <meshStandardMaterial
              color={isClay ? '#9ea5ad' : '#6b472d'}
              roughness={0.85}
            />
          </mesh>
        )}
      </group>

      <group
        name="river_kelotok_02"
        ref={boat2Ref}
        position={[-40.8, WORLD_UNITS.waterSurfaceY + 0.02, -34]}
        rotation={[0, Math.PI, 0]}
      >
        {useGlb ? (
          <SafeGlbMount fallback={null}>
            <VehicleGlbAsset
              assetId="vehicle_kelotok_barabai_01"
              isNight={isNight}
              grayboxMode={grayboxMode}
            />
          </SafeGlbMount>
        ) : (
          <mesh position={[0, 0.25, 0]}>
            <boxGeometry args={[1.55, 0.42, 5.4]} />
            <meshStandardMaterial
              color={isClay ? '#9ea5ad' : '#6b472d'}
              roughness={0.85}
            />
          </mesh>
        )}
      </group>


      {/* Bobbing Solar River Buoys & Channel Markers (Asset 23) */}
      {BARABAI_BLOCK_01.riverBuoys.map((buoy, idx) => (
        <group
          key={buoy.id}
          name={buoy.id}
          ref={(el) => {
            buoyRefs.current[idx] = el;
          }}
          position={buoy.position}
          rotation={[0, buoy.rotationY, 0]}
        >
          {useGlb && (
            <SafeGlbMount fallback={null}>
              <RiverBuoyGlbAsset
                environmentPreset={environmentPreset}
                grayboxMode={grayboxMode}
              />
            </SafeGlbMount>
          )}
        </group>
      ))}
      <HovercraftFleet isNight={isNight} isClay={isClay} livingAmbience={livingAmbience} />
    </group>
  );
}
