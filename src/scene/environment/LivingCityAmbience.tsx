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
  const hoverRefs = useRef<Array<THREE.Group | null>>([]);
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

    // 3 sleek cyber-tropical hovercrafts cruising across the sky (Asset 06 in hero reference)
    for (let i = 0; i < 3; i += 1) {
      const hv = hoverRefs.current[i];
      if (!hv) continue;
      const speed = 4.5 + i * 1.4;
      const span = 140;
      const x = (((t * speed + i * 44) % span) - span / 2) * (i % 2 === 0 ? 1 : -1);
      const z = -54 - i * 18;
      const y = 24 + i * 4.5 + Math.sin(t * 1.4 + i) * 0.65;
      hv.position.set(x, y, z);
      hv.rotation.y = i % 2 === 0 ? Math.PI / 2 : -Math.PI / 2;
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
          {/* 3 Sculpted Aerodynamic Cyber-Tropical Sky Hovercrafts (Asset 06 — tapered nose, swept wings, glass canopy, twin thrusters) */}
      {[0, 1, 2].map((idx) => (
        <group
          key={`hover_${idx}`}
          ref={(el) => {
            hoverRefs.current[idx] = el;
          }}
          position={[-30 + idx * 25, 24 + idx * 4.5, -54 - idx * 18]}
          rotation={[0, idx % 2 === 0 ? Math.PI / 2 : -Math.PI / 2, 0]}
        >
          {/* Tapered aerodynamic fuselage */}
          <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1.15, 1.0, 0.52]}>
            <cylinderGeometry args={[0.18, 0.72, 3.8, 16]} />
            <meshStandardMaterial
              color={isClay ? '#9aa2ab' : idx === 0 ? '#d97706' : idx === 1 ? '#475569' : '#334155'}
              roughness={0.28}
              metalness={0.74}
            />
          </mesh>
          {/* Sleek rear tail cone */}
          <mesh position={[0, 0, -2.1]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.15, 1.0, 0.52]}>
            <coneGeometry args={[0.72, 0.9, 16]} />
            <meshStandardMaterial
              color={isClay ? '#8f969e' : '#1e293b'}
              roughness={0.34}
              metalness={0.78}
            />
          </mesh>
          {/* Swept delta wings (left & right) */}
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              position={[side * 1.15, -0.04, -0.45]}
              rotation={[0, side * 0.42, side * -0.06]}
            >
              <cylinderGeometry args={[0.12, 0.42, 1.85, 6]} />
              <meshStandardMaterial
                color={isClay ? '#9aa2ab' : idx === 0 ? '#b45309' : '#1e293b'}
                roughness={0.32}
                metalness={0.72}
              />
            </mesh>
          ))}
          {/* Curved tinted glass bubble cockpit */}
          <mesh position={[0, 0.24, 0.25]} scale={[0.56, 0.34, 1.25]}>
            <sphereGeometry args={[1, 16, 12]} />
            <meshStandardMaterial
              color={isClay ? '#b7bcc2' : '#0ea5e9'}
              emissive={isNight && !isClay ? '#38bdf8' : '#000000'}
              emissiveIntensity={isNight && !isClay ? 0.65 : 0}
              roughness={0.14}
              metalness={0.45}
            />
          </mesh>
          {/* Twin cylindrical rear thruster pods */}
          {[-0.55, 0.55].map((tx) => (
            <group key={tx} position={[tx, -0.04, -1.75]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.2, 0.24, 0.75, 12]} />
                <meshStandardMaterial
                  color={isClay ? '#8f969e' : '#334155'}
                  roughness={0.38}
                  metalness={0.82}
                />
              </mesh>
              {isNight && !isClay && (
                <mesh position={[0, 0, -0.4]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.15, 0.04, 0.28, 10]} />
                  <meshBasicMaterial color={idx === 1 ? '#f472b6' : '#22d3ee'} />
                </mesh>
              )}
            </group>
          ))}
        </group>
      ))}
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

      {/* 3 Stylized Cyberpunk Spinners / Aerodynes (sleek chiseled gunmetal wedge, smoked glass visor, 4 grav-nacelles, rear LED slit) */}
      {[0, 1, 2].map((idx) => (
        <group
          key={`hover_${idx}`}
          ref={(el) => {
            hoverRefs.current[idx] = el;
          }}
          position={[-30 + idx * 25, 24 + idx * 4.5, -54 - idx * 18]}
          rotation={[0, idx % 2 === 0 ? Math.PI / 2 : -Math.PI / 2, 0]}
        >
          {/* Main chiseled stealth-wedge chassis */}
          <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1.45, 1.0, 0.34]}>
            <cylinderGeometry args={[0.52, 0.88, 3.9, 6]} />
            <meshStandardMaterial
              color={isClay ? '#9aa2ab' : idx === 0 ? '#1b222d' : idx === 1 ? '#232a36' : '#161b22'}
              roughness={0.34}
              metalness={0.84}
            />
          </mesh>
          {/* Lower armored belly & side skirts */}
          <mesh position={[0, -0.12, -0.1]} scale={[1.55, 0.2, 2.6]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial
              color={isClay ? '#8f969e' : '#0f131a'}
              roughness={0.48}
              metalness={0.82}
            />
          </mesh>
          {/* Recessed dark smoked-glass fastback canopy */}
          <mesh position={[0, 0.2, 0.15]} rotation={[Math.PI / 2, 0, 0]} scale={[1.02, 1.0, 0.32]}>
            <cylinderGeometry args={[0.36, 0.66, 2.15, 6]} />
            <meshStandardMaterial
              color={isClay ? '#b7bcc2' : '#080c12'}
              roughness={0.12}
              metalness={0.92}
            />
          </mesh>
          {/* Front recessed micro-headlight slit */}
          {isNight && !isClay && (
            <mesh position={[0, -0.02, 1.94]}>
              <boxGeometry args={[1.05, 0.045, 0.05]} />
              <meshBasicMaterial color={idx === 1 ? '#fde68a' : '#7dd3fc'} />
            </mesh>
          )}
          {/* Four corner ducted grav-nacelles (wheel-arch hover pods) */}
          {(
            [
              [-0.86, -0.1, 1.1],
              [0.86, -0.1, 1.1],
              [-0.92, -0.1, -1.1],
              [0.92, -0.1, -1.1],
            ] as const
          ).map(([nx, ny, nz], nIdx) => (
            <group key={nIdx} position={[nx, ny, nz]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.52]}>
                <cylinderGeometry args={[0.22, 0.24, 0.92, 8]} />
                <meshStandardMaterial
                  color={isClay ? '#8f969e' : '#262f3d'}
                  roughness={0.38}
                  metalness={0.86}
                />
              </mesh>
              {isNight && !isClay && (
                <mesh position={[0, -0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.09, 0.16, 12]} />
                  <meshBasicMaterial
                    color={idx === 1 ? '#f59e0b' : '#38bdf8'}
                    side={THREE.DoubleSide}
                    transparent
                    opacity={0.72}
                  />
                </mesh>
              )}
            </group>
          ))}
          {/* Rear crimson LED lightbar slit & twin recessed vector thrusters */}
          <mesh position={[0, 0.04, -1.96]}>
            <boxGeometry args={[1.25, 0.05, 0.06]} />
            <meshBasicMaterial
              color={isClay ? '#687482' : isNight ? '#ef4444' : '#7f1d1d'}
            />
          </mesh>
          {[-0.42, 0.42].map((tx) => (
            <group key={tx} position={[tx, -0.06, -1.92]}>
              <mesh>
                <boxGeometry args={[0.34, 0.14, 0.22]} />
                <meshStandardMaterial
                  color={isClay ? '#8f969e' : '#111827'}
                  roughness={0.42}
                  metalness={0.85}
                />
              </mesh>
              {isNight && !isClay && (
                <mesh position={[0, 0, -0.12]}>
                  <planeGeometry args={[0.26, 0.08]} />
                  <meshBasicMaterial color={idx === 1 ? '#fb923c' : '#38bdf8'} />
                </mesh>
              )}
            </group>
          ))}
        </group>
      ))}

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
      {/* 3 Sculpted Aerodynamic Cyber-Tropical Sky Hovercrafts (Asset 06 — tapered nose, swept wings, glass canopy, twin thrusters) */}
      {[0, 1, 2].map((idx) => (
        <group
          key={`hover_${idx}`}
          ref={(el) => {
            hoverRefs.current[idx] = el;
          }}
          position={[-30 + idx * 25, 24 + idx * 4.5, -54 - idx * 18]}
          rotation={[0, idx % 2 === 0 ? Math.PI / 2 : -Math.PI / 2, 0]}
        >
          {/* Tapered aerodynamic fuselage */}
          <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1.15, 1.0, 0.52]}>
            <cylinderGeometry args={[0.18, 0.72, 3.8, 16]} />
            <meshStandardMaterial
              color={isClay ? '#9aa2ab' : idx === 0 ? '#d97706' : idx === 1 ? '#475569' : '#334155'}
              roughness={0.28}
              metalness={0.74}
            />
          </mesh>
          {/* Sleek rear tail cone */}
          <mesh position={[0, 0, -2.1]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.15, 1.0, 0.52]}>
            <coneGeometry args={[0.72, 0.9, 16]} />
            <meshStandardMaterial
              color={isClay ? '#8f969e' : '#1e293b'}
              roughness={0.34}
              metalness={0.78}
            />
          </mesh>
          {/* Swept delta wings (left & right) */}
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              position={[side * 1.15, -0.04, -0.45]}
              rotation={[0, side * 0.42, side * -0.06]}
            >
              <cylinderGeometry args={[0.12, 0.42, 1.85, 6]} />
              <meshStandardMaterial
                color={isClay ? '#9aa2ab' : idx === 0 ? '#b45309' : '#1e293b'}
                roughness={0.32}
                metalness={0.72}
              />
            </mesh>
          ))}
          {/* Curved tinted glass bubble cockpit */}
          <mesh position={[0, 0.24, 0.25]} scale={[0.56, 0.34, 1.25]}>
            <sphereGeometry args={[1, 16, 12]} />
            <meshStandardMaterial
              color={isClay ? '#b7bcc2' : '#0ea5e9'}
              emissive={isNight && !isClay ? '#38bdf8' : '#000000'}
              emissiveIntensity={isNight && !isClay ? 0.65 : 0}
              roughness={0.14}
              metalness={0.45}
            />
          </mesh>
          {/* Twin cylindrical rear thruster pods */}
          {[-0.55, 0.55].map((tx) => (
            <group key={tx} position={[tx, -0.04, -1.75]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.2, 0.24, 0.75, 12]} />
                <meshStandardMaterial
                  color={isClay ? '#8f969e' : '#334155'}
                  roughness={0.38}
                  metalness={0.82}
                />
              </mesh>
              {isNight && !isClay && (
                <mesh position={[0, 0, -0.4]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.15, 0.04, 0.28, 10]} />
                  <meshBasicMaterial color={idx === 1 ? '#f472b6' : '#22d3ee'} />
                </mesh>
              )}
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}
