import { lazy, Suspense, useEffect, useMemo } from 'react';
import { type ThreeEvent } from '@react-three/fiber';
import { Grid } from '@react-three/drei';
import * as THREE from 'three';
import { useAppStore } from '../../stores/useAppStore';
import { useCameraStore } from '../../stores/useCameraStore';
import { BARABAI_BLOCK_01 } from '../city/barabaiBlock01';
import { POI_BY_BUILDING_ID } from '../city/poiCatalog';
import {
  InstancedGlbCollection,
  InstancedRoadDetails,
  InstancedStreetscape,
  type ExtractedPart,
  type InstanceTransform,
} from '../environment/InstancedStreetscape';
import { InstancedUrbanProps } from '../environment/InstancedUrbanProps';
import { RiverWaterSurface } from '../environment/RiverWaterSurface';
import { mergeGeometriesWithMatrices } from '../loaders/glbMerge';
import { applyPbrMaps } from '../loaders/materialHelpers';
const TropicalGrassField = lazy(() =>
  import('../environment/TropicalGrassField').then((m) => ({
    default: m.TropicalGrassField,
  })),
);
const NeonFacadeAccents = lazy(() =>
  import('../environment/NeonFacadeAccents').then((m) => ({
    default: m.NeonFacadeAccents,
  })),
);
const ForegroundFoliage = lazy(() =>
  import('../environment/ForegroundFoliage').then((m) => ({
    default: m.ForegroundFoliage,
  })),
);
import {
  BanjarComplexGlbAsset,
  CornerRukoGlbAsset,
  RiverBridgeGlbAsset,
  RiverJettyGlbAsset,
  RukoPitchedGlbAsset,
  SafeGlbMount,
  ShoplotShellGlbAsset,
  StreetLampGlbAsset,
  TuguAnggangGlbAsset,
  VehicleGlbAsset,
  WarungApamGlbAsset,
} from '../loaders/HybridAssetModels';
import { getPbrTextureSet } from '../visual/pbrTextureFactory';
import {
  LIGHTING_PRESETS,
  MATERIAL_TOKENS,
  WORLD_UNITS,
} from '../visual/visualTokens';
import type { EnvironmentPreset, GrayboxRenderMode } from '../../types/app';

function mergeBoxes(
  specs: ReadonlyArray<{
    size: [number, number, number];
    position: [number, number, number];
  }>,
): THREE.BufferGeometry | null {
  return mergeGeometriesWithMatrices(
    specs.map(({ size, position }) => ({
      geometry: new THREE.BoxGeometry(...size),
      matrix: new THREE.Matrix4().makeTranslation(...position),
    })),
  );
}

function pickMat(
  token: { color: string; roughness: number; metalness: number },
  clayToken: { color: string; roughness: number; metalness: number },
  mode: GrayboxRenderMode,
) {
  return mode === 'clay' ? clayToken : token;
}

function TropicalTreeGraybox({
  position,
  scale = 1,
  variant = 'ketapang',
  grayboxMode,
}: {
  position: [number, number, number];
  scale?: number;
  variant?: 'ketapang' | 'palm';
  grayboxMode: GrayboxRenderMode;
}) {
  const trunk = pickMat(
    MATERIAL_TOKENS.trunkBark,
    MATERIAL_TOKENS.clayAccent,
    grayboxMode,
  );
  const leafDark = pickMat(
    MATERIAL_TOKENS.foliageDeep,
    MATERIAL_TOKENS.clayBuilding,
    grayboxMode,
  );
  const leafMid = pickMat(
    MATERIAL_TOKENS.foliageMid,
    MATERIAL_TOKENS.clayBuilding,
    grayboxMode,
  );

  if (variant === 'palm') {
    return (
      <group position={position} scale={scale}>
        <mesh position={[0, 2.3, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.22, 4.6, 8]} />
          <meshStandardMaterial {...trunk} />
        </mesh>
        {[0, 1.05, 2.1, 3.14, 4.2, 5.25].map((angle) => (
          <mesh
            key={angle}
            position={[Math.cos(angle) * 0.95, 4.65, Math.sin(angle) * 0.95]}
            rotation={[0.35, -angle, 0]}
            castShadow
          >
            <boxGeometry args={[1.9, 0.14, 0.52]} />
            <meshStandardMaterial {...leafMid} />
          </mesh>
        ))}
      </group>
    );
  }

  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.55, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.32, 3.1, 8]} />
        <meshStandardMaterial {...trunk} />
      </mesh>
      <mesh position={[0, 3.6, 0]} castShadow receiveShadow>
        <dodecahedronGeometry args={[2.0, 1]} />
        <meshStandardMaterial {...leafDark} />
      </mesh>
      <mesh position={[0.9, 4.2, 0.5]} castShadow>
        <dodecahedronGeometry args={[1.45, 1]} />
        <meshStandardMaterial {...leafMid} />
      </mesh>
    </group>
  );
}

function StreetLampGraybox({
  position,
  rotationY = 0,
  environmentPreset,
  grayboxMode,
}: {
  position: [number, number, number];
  rotationY?: number;
  environmentPreset: EnvironmentPreset;
  grayboxMode: GrayboxRenderMode;
}) {
  const practical =
    grayboxMode === 'clay'
      ? 0
      : LIGHTING_PRESETS[environmentPreset].practicalLightIntensity;
  const steel = pickMat(
    MATERIAL_TOKENS.galvanizedSteel,
    MATERIAL_TOKENS.clayAccent,
    grayboxMode,
  );

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 2.8, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.11, 5.6, 8]} />
        <meshStandardMaterial {...steel} />
      </mesh>
      <mesh position={[0.75, 5.45, 0]} rotation={[0, 0, -0.18]} castShadow>
        <boxGeometry args={[1.6, 0.08, 0.08]} />
        <meshStandardMaterial {...steel} />
      </mesh>
      <mesh position={[1.45, 5.26, 0]}>
        <boxGeometry args={[0.45, 0.12, 0.24]} />
        <meshStandardMaterial
          color={practical > 0 ? '#ffe5b4' : '#cbd5e1'}
          emissive={practical > 0 ? '#ffba6b' : '#000000'}
          emissiveIntensity={practical * 2.2}
          roughness={0.35}
        />
      </mesh>
    </group>
  );
}

function OverheadPowerCables({ isClay }: { isClay: boolean }) {
  const cableGeometry = useMemo(() => {
    const spans: Array<[THREE.Vector3, THREE.Vector3, number]> = [
      // North-side overhead lines (NW pole x=-21.05 <-> NE pole x=19.2)
      [new THREE.Vector3(-21.05, 7.36, -5.41), new THREE.Vector3(19.2, 7.36, -5.41), 0.76],
      [new THREE.Vector3(-21.05, 7.36, -3.89), new THREE.Vector3(19.2, 7.36, -3.89), 0.76],
      [new THREE.Vector3(-21.05, 6.52, -5.21), new THREE.Vector3(19.2, 6.52, -5.21), 0.88],
      // South-side overhead lines (SW pole x=-21.05 <-> SE pole x=19.2)
      [new THREE.Vector3(-21.05, 7.36, 5.41), new THREE.Vector3(19.2, 7.36, 5.41), 0.76],
      [new THREE.Vector3(-21.05, 7.36, 3.89), new THREE.Vector3(19.2, 7.36, 3.89), 0.76],
      [new THREE.Vector3(-21.05, 6.52, 5.21), new THREE.Vector3(19.2, 6.52, 5.21), 0.88],
    ];

    const segments = 18;
    const positions: number[] = [];
    for (const [start, end, sag] of spans) {
      for (let i = 0; i < segments; i += 1) {
        const t0 = i / segments;
        const t1 = (i + 1) / segments;
        const p0 = new THREE.Vector3().lerpVectors(start, end, t0);
        const p1 = new THREE.Vector3().lerpVectors(start, end, t1);
        p0.y -= Math.sin(t0 * Math.PI) * sag;
        p1.y -= Math.sin(t1 * Math.PI) * sag;
        positions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    return geo;
  }, []);

  useEffect(() => () => cableGeometry.dispose(), [cableGeometry]);

  return (
    <lineSegments geometry={cableGeometry} raycast={() => null}>
      <lineBasicMaterial
        color={isClay ? '#7d858f' : '#18202c'}
        transparent
        opacity={0.72}
      />
    </lineSegments>
  );
}

/**
 * Phase 07 First Commercial Block (block_barabai_01).
 * Composes 12 validated hybrid Sculta+Blender GLB assets with stable semantic IDs,
 * modular shophouse variants, local streetscape details (drainage grates, manholes,
 * traffic signals, PLN substations, tropical trees/palms), and instant Graybox compare.
 */
export function BarabaiGrayboxBlock() {
  const environmentPreset = useAppStore((s) => s.environmentPreset);
  const grayboxMode = useAppStore((s) => s.grayboxMode);
  const assetSourceMode = useAppStore((s) => s.assetSourceMode);
  const livingAmbience = useAppStore((s) => s.livingAmbience);
  const showGrid = useAppStore((s) => s.showGrid);
  const selectedEntity = useCameraStore((s) => s.selectedEntity);

  const asphaltTex = useMemo(() => getPbrTextureSet('wetAsphalt'), []);
  const sidewalkTex = useMemo(() => getPbrTextureSet('sidewalkTiles'), []);
  const tactileTex = useMemo(() => getPbrTextureSet('tactileYellow'), []);
  const riverbankTex = useMemo(() => getPbrTextureSet('riverbankConcrete'), []);

  const roadW = WORLD_UNITS.roadWidth;
  const curbH = WORLD_UNITS.curbHeight;

  // Static architectural pieces merged per shared material into single draw calls.
  const roadGeo = useMemo(
    () =>
      mergeBoxes([
        { size: [63.8, 0.02, roadW], position: [1.1, 0.002, 0] },
        { size: [45.4, 0.02, roadW], position: [-67.1, 0.002, 0] },
        { size: [roadW, 0.02, 94], position: [0, 0.005, -13.0] },
      ]),
    [roadW],
  );
  const manholeGeo = useMemo(
    () =>
      mergeGeometriesWithMatrices(
        ([[-10.5, -2.9], [11.0, 2.9], [2.9, -12.0]] as const).map(([mx, mz]) => ({
          geometry: new THREE.CylinderGeometry(0.38, 0.38, 0.012, 16),
          matrix: new THREE.Matrix4().makeTranslation(mx, 0.018, mz),
        })),
      ),
    [],
  );
  const sidewalkGeo = useMemo(
    () =>
      mergeBoxes(
        (
          [
            [-18.6, -23.25, 24.8, 38.5],
            [-5.1, -24.35, 2.2, 36.3],
            [14.6, -18.0, 16.8, 28.0],
            [5.1, -19.1, 2.2, 25.8],
            [-18.6, 13.0, 24.8, 18.0],
            [-5.1, 14.1, 2.2, 15.8],
            [14.6, 13.0, 16.8, 18.0],
            [5.1, 14.1, 2.2, 15.8],
          ] as const
        ).map(([sx, sz, sw, sd]) => ({
          size: [sw, curbH, sd] as [number, number, number],
          position: [sx, curbH / 2, sz] as [number, number, number],
        })),
      ),
    [curbH],
  );
  const tactileGeo = useMemo(
    () =>
      mergeBoxes(
        (
          [
            [-18.6, -4.55, 24.2, 0.32],
            [14.6, -4.55, 16.2, 0.32],
            [-18.6, 4.55, 24.2, 0.32],
            [14.6, 4.55, 16.2, 0.32],
          ] as const
        ).map(([x, z, w, d]) => ({
          size: [w, 0.016, d] as [number, number, number],
          position: [x, curbH + 0.008, z] as [number, number, number],
        })),
      ),
    [curbH],
  );
  const riverbankGeo = useMemo(
    () =>
      mergeBoxes(
        (
          [
            [5.6, -26.625, 42.75],
            [5.6, 26.625, 42.75],
            [-8.2, -26.625, 42.75],
            [-8.2, 26.625, 42.75],
          ] as const
        ).map(([wx, wz, wlen]) => ({
          size: [1.1, 2.3, wlen] as [number, number, number],
          position: [wx, -1.0, wz] as [number, number, number],
        })),
      ),
    [],
  );
  const gantryGeo = useMemo(
    () =>
      mergeBoxes([
        { size: [0.26, 5.6, 0.26], position: [0, 2.8, -4.45] },
        { size: [0.26, 5.6, 0.26], position: [0, 2.8, 4.45] },
        { size: [0.32, 0.28, 9.2], position: [0, 5.55, 0] },
        { size: [0.22, 0.16, 8.9], position: [0, 5.05, 0] },
      ]),
    [],
  );

  useEffect(
    () => () => {
      roadGeo?.dispose();
      manholeGeo?.dispose();
      sidewalkGeo?.dispose();
      tactileGeo?.dispose();
      riverbankGeo?.dispose();
      gantryGeo?.dispose();
    },
    [roadGeo, manholeGeo, sidewalkGeo, tactileGeo, riverbankGeo, gantryGeo],
  );

  const stiltHouseInstances = useMemo<InstanceTransform[]>(
    () =>
      BARABAI_BLOCK_01.riverStiltHouses.map((house) => ({
        position: house.position,
        rotationY: house.rotationY,
        scale: house.scale ?? 1,
      })),
    [],
  );
  const utilityPoleInstances = useMemo<InstanceTransform[]>(
    () =>
      BARABAI_BLOCK_01.utilityPoles.map((pole) => ({
        position: pole.position,
        rotationY: pole.rotationY,
      })),
    [],
  );
  const lighting = LIGHTING_PRESETS[environmentPreset];
  const practical = lighting.practicalLightIntensity;

  const tuneStiltHouse = useMemo(
    () => (part: ExtractedPart) => {
      const lower = part.name.toLowerCase();
      if (lower.includes('roof')) {
        applyPbrMaps(part.material, 'corrugatedRoofRust', 0.045);
      } else if (lower.includes('lantern')) {
        part.material.emissive.set('#ffae42');
        part.material.emissiveIntensity = practical > 0 ? 2.0 : 0.2;
        part.material.needsUpdate = true;
      } else if (lower.includes('window')) {
        part.material.emissive.set('#ffb85c');
        part.material.emissiveIntensity = practical > 0 ? 0.65 : 0.1;
        part.material.needsUpdate = true;
      } else {
        applyPbrMaps(part.material, 'woodTimber', 0.045);
      }
    },
    [practical],
  );
  const tuneUtilityPole = useMemo(
    () => (part: ExtractedPart) => {
      const lower = part.name.toLowerCase();
      if (lower.includes('pole_led')) {
        part.material.emissive.set('#22d3ee');
        part.material.emissiveIntensity = practical > 0 ? practical * 2.4 : 0.4;
        part.material.needsUpdate = true;
      } else if (lower.includes('shaft')) {
        applyPbrMaps(part.material, 'plasterWeathered', 0.03);
      } else if (lower.includes('crossarm') || lower.includes('brace')) {
        applyPbrMaps(part.material, 'galvanizedSteel', 0.02);
      }
    },
    [practical],
  );

  const handleBuildingClick = (
    event: ThreeEvent<MouseEvent>,
    buildingId: string,
  ) => {
    event.stopPropagation();
    if (event.delta > 5) {
      return;
    }
    const poi = POI_BY_BUILDING_ID.get(buildingId);
    if (poi) {
      useCameraStore.getState().selectCityItem(poi.id);
    }
  };

  const isClay = grayboxMode === 'clay';
  const isDark = environmentPreset !== 'day';
  const useGlb = assetSourceMode === 'glb';

  const asphalt = pickMat(
    isDark ? MATERIAL_TOKENS.asphaltNight : MATERIAL_TOKENS.asphaltDay,
    MATERIAL_TOKENS.clayGround,
    grayboxMode,
  );
  const sidewalk = pickMat(
    MATERIAL_TOKENS.sidewalk,
    MATERIAL_TOKENS.clayBuilding,
    grayboxMode,
  );
  const plasterWarm = pickMat(
    MATERIAL_TOKENS.plasterWarm,
    MATERIAL_TOKENS.clayBuilding,
    grayboxMode,
  );
  const plasterCream = pickMat(
    MATERIAL_TOKENS.plasterCream,
    MATERIAL_TOKENS.clayBuilding,
    grayboxMode,
  );
  const concreteCool = pickMat(
    MATERIAL_TOKENS.concreteCool,
    MATERIAL_TOKENS.clayBuilding,
    grayboxMode,
  );
  const roofRust = pickMat(
    MATERIAL_TOKENS.roofRust,
    MATERIAL_TOKENS.clayAccent,
    grayboxMode,
  );
  const roofSlate = pickMat(
    MATERIAL_TOKENS.roofSlate,
    MATERIAL_TOKENS.clayAccent,
    grayboxMode,
  );
  const awningTeal = pickMat(
    MATERIAL_TOKENS.awningTeal,
    MATERIAL_TOKENS.clayAccent,
    grayboxMode,
  );
  const steel = pickMat(
    MATERIAL_TOKENS.galvanizedSteel,
    MATERIAL_TOKENS.clayAccent,
    grayboxMode,
  );
  const tactile = pickMat(
    MATERIAL_TOKENS.tactileYellow,
    MATERIAL_TOKENS.clayAccent,
    grayboxMode,
  );

  return (
    <group name={BARABAI_BLOCK_01.blockId}>
      {/* Ground plane with river cut-out lives in HorizonBackdrop (single mesh) */}
      <Suspense fallback={null}>
        <TropicalGrassField
          environmentPreset={environmentPreset}
          grayboxMode={grayboxMode}
          livingAmbience={livingAmbience}
        />
        <NeonFacadeAccents />
        <ForegroundFoliage isClay={isClay} isDark={isDark} />
      </Suspense>

      {showGrid && (
        <Grid
          position={[0, 0.025, 0]}
          args={[72, 72]}
          cellSize={1}
          cellThickness={0.45}
          cellColor={isDark ? '#32445f' : '#6f8191'}
          sectionSize={4}
          sectionThickness={1}
          sectionColor={isDark ? '#4d6c96' : '#4a6073'}
          fadeDistance={62}
          fadeStrength={1.6}
          infiniteGrid={false}
        />
      )}

      {/* ==================== 4-WAY SINGLE-PASS PBR WET ASPHALT INTERSECTION ==================== */}
      <group name="road_network_01">
        {/* Single merged wet-asphalt sheet spanning both avenues & the west bridge approach */}
        {roadGeo && (
          <mesh geometry={roadGeo} receiveShadow>
            <meshStandardMaterial
              {...asphalt}
              color={isClay ? asphalt.color : isDark ? '#727c88' : '#8a919b'}
              map={isClay ? null : asphaltTex?.map}
              roughnessMap={isClay ? null : asphaltTex?.roughnessMap}
              bumpMap={isClay ? null : asphaltTex?.bumpMap}
              bumpScale={0.022}
              roughness={isClay ? asphalt.roughness : isDark ? 0.28 : 0.78}
              metalness={isClay ? 0 : isDark ? 0.28 : 0.04}
            />
          </mesh>
        )}

        {/* GPU-instanced crosswalk stripes, center lane dashes, and storm drainage grates */}
        <InstancedRoadDetails
          environmentPreset={environmentPreset}
          grayboxMode={grayboxMode}
        />
        {manholeGeo && (
          <mesh geometry={manholeGeo} receiveShadow>
            <meshStandardMaterial {...steel} />
          </mesh>
        )}
      </group>

      {/* ==================== 4 RAISED SIDEWALK QUADRANTS (FLARED FOR WIDE ROUNDABOUT) ==================== */}
      <group name="sidewalks_01">
        {sidewalkGeo && (
          <mesh geometry={sidewalkGeo} receiveShadow>
            <meshStandardMaterial
              {...sidewalk}
              color={isClay ? sidewalk.color : '#b8b6af'}
              map={isClay ? null : sidewalkTex?.map}
              roughnessMap={isClay ? null : sidewalkTex?.roughnessMap}
              bumpMap={isClay ? null : sidewalkTex?.bumpMap}
              bumpScale={0.015}
            />
          </mesh>
        )}
        {tactileGeo && (
          <mesh geometry={tactileGeo} receiveShadow>
            <meshStandardMaterial
              {...tactile}
              map={isClay ? null : tactileTex?.map}
              bumpMap={isClay ? null : tactileTex?.bumpMap}
              bumpScale={0.025}
            />
          </mesh>
        )}
      </group>

      {/* ==================== NW: CENTRAL CORNER RUKO (HERO BLENDER GLB) ==================== */}
      <group
        name={BARABAI_BLOCK_01.heroCornerBuilding.id}
        position={BARABAI_BLOCK_01.heroCornerBuilding.position}
        onClick={(e) =>
          handleBuildingClick(e, BARABAI_BLOCK_01.heroCornerBuilding.id)
        }
      >
        {selectedEntity?.id === 'poi_central_corner' && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
            <ringGeometry args={[7.4, 7.85, 36]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.85} />
          </mesh>
        )}
        {useGlb ? (
          <SafeGlbMount
            fallback={
              <mesh position={[0, 5.3, 0]} castShadow receiveShadow>
                <boxGeometry args={[11.6, 10.6, 11.2]} />
                <meshStandardMaterial {...plasterWarm} />
              </mesh>
            }
          >
            <CornerRukoGlbAsset
              position={[0, 0, 0]}
              environmentPreset={environmentPreset}
              grayboxMode={grayboxMode}
            />
          </SafeGlbMount>
        ) : (
          <>
            <mesh position={[0, 5.3, 0]} castShadow receiveShadow>
              <boxGeometry args={[11.6, 10.6, 11.2]} />
              <meshStandardMaterial {...plasterWarm} />
            </mesh>
            <mesh
              position={[4.6, 5.4, 4.4]}
              rotation={[0, Math.PI / 4, 0]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[4.4, 10.8, 3.4]} />
              <meshStandardMaterial {...plasterCream} />
            </mesh>
            <mesh position={[0, 10.95, 0]} castShadow receiveShadow>
              <boxGeometry args={[11.9, 0.7, 11.5]} />
              <meshStandardMaterial {...roofRust} />
            </mesh>
          </>
        )}
      </group>

      {/* ==================== NW INNER: TRADITIONAL BANJAR ROOF COMPLEX ==================== */}
      <group
        name={BARABAI_BLOCK_01.traditionalComplex.id}
        position={BARABAI_BLOCK_01.traditionalComplex.position}
        onClick={(e) =>
          handleBuildingClick(e, BARABAI_BLOCK_01.traditionalComplex.id)
        }
      >
        {selectedEntity?.id === 'poi_banjar_complex' && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
            <ringGeometry args={[5.4, 5.8, 32]} />
            <meshBasicMaterial color="#f59e0b" transparent opacity={0.85} />
          </mesh>
        )}
        {useGlb ? (
          <SafeGlbMount
            fallback={
              <mesh position={[0, 4.4, 0]} castShadow receiveShadow>
                <boxGeometry args={[7.4, 8.8, 7.4]} />
                <meshStandardMaterial {...plasterCream} />
              </mesh>
            }
          >
            <BanjarComplexGlbAsset
              position={[0, 0, 0]}
              environmentPreset={environmentPreset}
              grayboxMode={grayboxMode}
            />
          </SafeGlbMount>
        ) : (
          <>
            <mesh position={[0, 4.4, 0]} castShadow receiveShadow>
              <boxGeometry args={[7.4, 8.8, 7.4]} />
              <meshStandardMaterial {...plasterCream} />
            </mesh>
            <mesh
              position={[0, 9.8, 0]}
              rotation={[0, Math.PI / 4, 0]}
              castShadow
            >
              <coneGeometry args={[6.1, 2.4, 4]} />
              <meshStandardMaterial {...roofRust} />
            </mesh>
            <mesh
              position={[0, 11.9, 0]}
              rotation={[0, Math.PI / 4, 0]}
              castShadow
            >
              <coneGeometry args={[3.7, 2.6, 4]} />
              <meshStandardMaterial {...roofRust} />
            </mesh>
          </>
        )}
      </group>

      {/* ==================== MODULAR 2F SHOPHOUSE VARIANTS (SW, NE, SE) ==================== */}
      {BARABAI_BLOCK_01.modularShoplots.map((shop) => (
        <group key={shop.id} name={shop.id} position={shop.position}>
          {useGlb ? (
            <SafeGlbMount
              fallback={
                <mesh position={[0, 3.9, 0]} castShadow receiveShadow>
                  <boxGeometry args={[10.8, 7.8, 10.4]} />
                  <meshStandardMaterial {...concreteCool} />
                </mesh>
              }
            >
              {shop.assetId === 'building_ruko_pitched_01' ? (
                <RukoPitchedGlbAsset
                  position={[0, 0, 0]}
                  rotationY={shop.rotationY}
                  scale={shop.scale}
                  wallColor={shop.wallColor}
                  awningColor={shop.awningColor}
                  environmentPreset={environmentPreset}
                  grayboxMode={grayboxMode}
                />
              ) : (
                <ShoplotShellGlbAsset
                  position={[0, 0, 0]}
                  rotationY={shop.rotationY}
                  scale={shop.scale}
                  wallColor={shop.wallColor}
                  awningColor={shop.awningColor}
                  environmentPreset={environmentPreset}
                  grayboxMode={grayboxMode}
                />
              )}
            </SafeGlbMount>
          ) : (
            <>
              <mesh position={[0, 3.9, 0]} castShadow receiveShadow>
                <boxGeometry args={[10.8, 7.8, 10.4]} />
                <meshStandardMaterial {...concreteCool} />
              </mesh>
              <mesh position={[0, 8.05, 0]} castShadow receiveShadow>
                <boxGeometry args={[11.1, 0.5, 10.7]} />
                <meshStandardMaterial {...roofSlate} />
              </mesh>
              <mesh
                position={[0, 3.45, shop.rotationY === 0 ? 5.8 : -5.8]}
                rotation={[shop.rotationY === 0 ? 0.2 : -0.2, 0, 0]}
                castShadow
              >
                <boxGeometry args={[10.6, 0.12, 1.5]} />
                <meshStandardMaterial {...awningTeal} />
              </mesh>
            </>
          )}
        </group>
      ))}

      {/* ==================== SE CORNER: WARUNG & GEROBAK APAM BARABAI ==================== */}
      <group
        name={BARABAI_BLOCK_01.warungAnchor.id}
        position={BARABAI_BLOCK_01.warungAnchor.position}
        onClick={(e) =>
          handleBuildingClick(e, BARABAI_BLOCK_01.warungAnchor.id)
        }
      >
        {selectedEntity?.id === 'poi_warung_apam' && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
            <ringGeometry args={[2.75, 3.05, 28]} />
            <meshBasicMaterial color="#f59e0b" transparent opacity={0.85} />
          </mesh>
        )}
        {useGlb ? (
          <SafeGlbMount
            fallback={
              <mesh position={[0, 1.45, 0]} castShadow receiveShadow>
                <boxGeometry args={[3.8, 2.9, 3.4]} />
                <meshStandardMaterial {...plasterWarm} />
              </mesh>
            }
          >
            <WarungApamGlbAsset
              position={[0, 0, 0]}
              rotationY={BARABAI_BLOCK_01.warungAnchor.rotationY}
              environmentPreset={environmentPreset}
              grayboxMode={grayboxMode}
            />
          </SafeGlbMount>
        ) : (
          <mesh position={[0, 1.45, 0]} castShadow receiveShadow>
            <boxGeometry args={[3.8, 2.9, 3.4]} />
            <meshStandardMaterial {...plasterWarm} />
          </mesh>
        )}
      </group>

      {/* ==================== WEST RIVER CANAL & TRUSS BRIDGE GLB ==================== */}
      <group
        name={BARABAI_BLOCK_01.riverBridge.id}
        position={BARABAI_BLOCK_01.riverBridge.position}
        onClick={(e) =>
          handleBuildingClick(e, BARABAI_BLOCK_01.riverBridge.id)
        }
      >
        {selectedEntity?.id === 'poi_river_bridge' && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
            <ringGeometry args={[6.8, 7.2, 36]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.85} />
          </mesh>
        )}
        <RiverWaterSurface
          position={[-1.15, WORLD_UNITS.waterSurfaceY, 0]}
          width={16}
          length={96}
          environmentPreset={environmentPreset}
          grayboxMode={grayboxMode}
          livingAmbience={livingAmbience}
        />

        {/* Single merged concrete riverbank retaining wall shell (split around bridge opening) */}
        {riverbankGeo && (
          <mesh geometry={riverbankGeo} receiveShadow>
            <meshStandardMaterial
              {...concreteCool}
              color={isClay ? concreteCool.color : '#b4bcc2'}
              map={isClay ? null : riverbankTex?.map}
              roughnessMap={isClay ? null : riverbankTex?.roughnessMap}
              bumpMap={isClay ? null : riverbankTex?.bumpMap}
              bumpScale={0.04}
            />
          </mesh>
        )}

        {useGlb ? (
          <SafeGlbMount
            fallback={
              <mesh position={[0, -0.18, 0]} castShadow receiveShadow>
                <boxGeometry args={[12.8, 0.36, roadW + 2.4]} />
                <meshStandardMaterial {...steel} />
              </mesh>
            }
          >
            <group position={[-1.15, 0, 0]} scale={[1.22, 1, 1]}>
              <RiverBridgeGlbAsset
                position={[0, 0, 0]}
                environmentPreset={environmentPreset}
                grayboxMode={grayboxMode}
              />
            </group>
          </SafeGlbMount>
        ) : (
          <mesh
            position={[-1.15, -0.18, 0]}
            scale={[1.22, 1, 1]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[12.8, 0.36, roadW + 2.4]} />
            <meshStandardMaterial {...steel} />
          </mesh>
        )}
        {/* Reference-matched magenta/cyan truss edge + under-deck accent lights */}
        {isDark && !isClay && (
          <group position={[-1.15, 0, 0]} scale={[1.22, 1, 1]} raycast={() => null}>
            <mesh position={[0, 2.75, roadW / 2 + 1.15]}>
              <boxGeometry args={[12.4, 0.16, 0.14]} />
              <meshBasicMaterial color="#f472b6" toneMapped={false} />
            </mesh>
            <mesh position={[0, 2.75, -(roadW / 2 + 1.15)]}>
              <boxGeometry args={[12.4, 0.16, 0.14]} />
              <meshBasicMaterial color="#c084fc" toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.72, roadW / 2 + 0.96]}>
              <boxGeometry args={[11.8, 0.12, 0.1]} />
              <meshBasicMaterial color="#22d3ee" toneMapped={false} />
            </mesh>
          </group>
        )}
      </group>

      {/* ==================== GPU-INSTANCED LAMPS, SIGNALS, TREES & PROPS ==================== */}
      <group name="street_furniture_and_vegetation_block_01">
        {useGlb ? (
          <SafeGlbMount
            fallback={
              <>
                {BARABAI_BLOCK_01.trees.map((tree) => (
                  <TropicalTreeGraybox
                    key={tree.id}
                    position={tree.position}
                    scale={tree.scale}
                    variant={
                      tree.assetId === 'tree_tropical_palm_01'
                        ? 'palm'
                        : 'ketapang'
                    }
                    grayboxMode={grayboxMode}
                  />
                ))}
                {BARABAI_BLOCK_01.streetLamps.map((lamp) => (
                  <StreetLampGlbAsset
                    key={lamp.id}
                    position={lamp.position}
                    rotationY={lamp.rotationY}
                    environmentPreset={environmentPreset}
                    grayboxMode={grayboxMode}
                  />
                ))}
              </>
            }
          >
            <InstancedStreetscape
              environmentPreset={environmentPreset}
              grayboxMode={grayboxMode}
            />
          </SafeGlbMount>
        ) : (
          <>
            {BARABAI_BLOCK_01.trees.map((tree) => (
              <TropicalTreeGraybox
                key={tree.id}
                position={tree.position}
                scale={tree.scale}
                variant={
                  tree.assetId === 'tree_tropical_palm_01'
                    ? 'palm'
                    : 'ketapang'
                }
                grayboxMode={grayboxMode}
              />
            ))}
            {BARABAI_BLOCK_01.streetLamps.map((lamp) => (
              <StreetLampGraybox
                key={lamp.id}
                position={lamp.position}
                rotationY={lamp.rotationY}
                environmentPreset={environmentPreset}
                grayboxMode={grayboxMode}
              />
            ))}
          </>
        )}

        <InstancedUrbanProps
          environmentPreset={environmentPreset}
          grayboxMode={grayboxMode}
        />

        {/* Overhead Steel Truss Road Gantry Portal spanning West Avenue (hosts slot_gantry_west_01, matching hero reference) */}
        <group name="west_road_gantry_portal" position={[-14.8, curbH, 0]}>
          {gantryGeo && (
            <mesh geometry={gantryGeo} castShadow={false}>
              <meshStandardMaterial {...steel} />
            </mesh>
          )}
        </group>

        {/* Warm commercial arcade + riverside bridge & jetty practical point lights */}
        {lighting.practicalLightIntensity > 0 && !isClay && (
          <>
            <pointLight
              position={[-6.2, 3.8, -6.2]}
              color="#ffaa4c"
              intensity={lighting.practicalLightIntensity * 42}
              distance={26}
              decay={2}
            />
            <pointLight
              position={[7.2, 3.6, 6.8]}
              color="#ffb45c"
              intensity={lighting.practicalLightIntensity * 32}
              distance={22}
              decay={2}
            />
            <pointLight
              position={[-38.35, 4.8, 0.0]}
              color="#ffd28a"
              intensity={lighting.practicalLightIntensity * 48}
              distance={30}
              decay={2}
            />
            <pointLight
              position={[-33.2, 2.2, 13.5]}
              color="#ffba66"
              intensity={lighting.practicalLightIntensity * 36}
              distance={24}
              decay={2}
            />
          </>
        )}
      </group>

      {/* ==================== PASS 3 ICONIC BARABAI LANDMARKS & URBAN PROPS ==================== */}
      <group name="barabai_iconic_props_pass3">
        {/* Taman Tugu Burung Anggang — West Riverfront Landmark Park (Asset 09) */}
        <group
          name={BARABAI_BLOCK_01.tuguMonument.id}
          position={BARABAI_BLOCK_01.tuguMonument.position}
          onClick={(e) =>
            handleBuildingClick(e, BARABAI_BLOCK_01.tuguMonument.id)
          }
        >
          {/* Circular stone park plaza centered directly under Tugu */}
          <mesh position={[0, 0.06, 0]} receiveShadow>
            <cylinderGeometry args={[2.55, 2.65, 0.14, 40]} />
            <meshStandardMaterial
              color={isClay ? MATERIAL_TOKENS.clayBuilding.color : '#b8c0c8'}
              map={isClay ? null : sidewalkTex?.map}
              roughness={0.82}
            />
          </mesh>
          {isDark && !isClay && (
            <pointLight
              position={[1.8, 1.6, 1.8]}
              color="#ffd199"
              intensity={environmentPreset === 'night' ? 14 : 9}
              distance={14}
              decay={2}
            />
          )}
          {selectedEntity?.id.startsWith('poi_tugu') && (
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
              <ringGeometry args={[2.35, 2.62, 40]} />
              <meshBasicMaterial color="#22d3ee" transparent opacity={0.85} />
            </mesh>
          )}
          {useGlb && (
            <SafeGlbMount fallback={null}>
              <TuguAnggangGlbAsset
                position={[0, 0.12, 0]}
                rotationY={BARABAI_BLOCK_01.tuguMonument.rotationY}
                scale={BARABAI_BLOCK_01.tuguMonument.scale}
                environmentPreset={environmentPreset}
                grayboxMode={grayboxMode}
              />
            </SafeGlbMount>
          )}
        </group>

        {/* Floating Timber River Dock & Kelotok Jetty / Lanting (Asset 14 & 22) */}
        <group
          name={BARABAI_BLOCK_01.riverJetty.id}
          position={BARABAI_BLOCK_01.riverJetty.position}
          onClick={(e) =>
            handleBuildingClick(e, BARABAI_BLOCK_01.riverJetty.id)
          }
        >
          {selectedEntity?.id === 'poi_river_jetty' && (
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.45, 0]}>
              <ringGeometry args={[3.2, 3.55, 32]} />
              <meshBasicMaterial color="#f59e0b" transparent opacity={0.85} />
            </mesh>
          )}
          {useGlb && (
            <SafeGlbMount fallback={null}>
              <RiverJettyGlbAsset
                position={[0, 0, 0]}
                rotationY={BARABAI_BLOCK_01.riverJetty.rotationY}
                environmentPreset={environmentPreset}
                grayboxMode={grayboxMode}
              />
            </SafeGlbMount>
          )}
        </group>

        {/* GPU-instanced riverside traditional wooden stilt houses & PLN utility poles */}
        {useGlb && (
          <SafeGlbMount fallback={null}>
            <InstancedGlbCollection
              assetId="building_house_banjar_stilt_01"
              instances={stiltHouseInstances}
              grayboxMode={grayboxMode}
              textureMode="none"
              castShadow
              onTuneMaterial={tuneStiltHouse}
            />
            <InstancedGlbCollection
              assetId="prop_utility_pole_pln_01"
              instances={utilityPoleInstances}
              grayboxMode={grayboxMode}
              clayAccent
              textureMode="none"
              onTuneMaterial={tuneUtilityPole}
            />
          </SafeGlbMount>
        )}
        {useGlb && <OverheadPowerCables isClay={isClay} />}

        {/* Parked Electric Bentor waiting near Warung Apam Barabai (Asset 11) */}
        {useGlb && (
          <group
            name={BARABAI_BLOCK_01.parkedBentor.id}
            position={BARABAI_BLOCK_01.parkedBentor.position}
            rotation={[0, BARABAI_BLOCK_01.parkedBentor.rotationY, 0]}
          >
            <SafeGlbMount fallback={null}>
              <VehicleGlbAsset
                assetId="vehicle_bentor_barabai_01"
                bodyColor="#14b8a6"
                isNight={isDark}
                grayboxMode={grayboxMode}
              />
            </SafeGlbMount>
          </group>
        )}
      </group>
    </group>
  );
}
