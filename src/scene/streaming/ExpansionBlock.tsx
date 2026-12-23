import { useMemo } from 'react';
import { useAppStore } from '../../stores/useAppStore';
import {
  EXPANSION_BLOCK_LAYOUTS,
  type BlockId,
  type BlockLodState,
} from '../city/districtManifest';
import {
  InstancedGlbCollection,
  type ExtractedPart,
  type InstanceTransform,
} from '../environment/InstancedStreetscape';
import { SafeGlbMount } from '../loaders/HybridAssetModels';
import {
  tuneRukoPitchedPart,
  tuneShoplotPart,
} from '../loaders/shoplotTuning';
import { getPbrTextureSet } from '../visual/pbrTextureFactory';
import {
  LIGHTING_PRESETS,
  MATERIAL_TOKENS,
  WORLD_UNITS,
} from '../visual/visualTokens';

/**
 * Renders a progressively streamed commercial expansion block (Block 02 East
 * or Block 03 South) across 3 LOD states:
 * - 'unloaded': null (0 draw calls; base GLBs stay cached in useGLTF)
 * - 'lod_proxy': lightweight horizon silhouette proxy (5 draw calls, prevents popping)
 * - 'high': full modular GLB shophouses + GPU-instanced streetlamps, PLN & trees
 */
export function ExpansionBlock({
  blockId,
  lodState,
}: {
  blockId: Exclude<BlockId, 'block_barabai_01'>;
  lodState: BlockLodState;
}) {
  const environmentPreset = useAppStore((s) => s.environmentPreset);
  const grayboxMode = useAppStore((s) => s.grayboxMode);
  const useGlb = useAppStore((s) => s.assetSourceMode === 'glb');

  const layout = EXPANSION_BLOCK_LAYOUTS[blockId];
  const isClay = grayboxMode === 'clay';
  const isDark = environmentPreset !== 'day';
  const practical = LIGHTING_PRESETS[environmentPreset].practicalLightIntensity;

  const asphaltTex = useMemo(() => getPbrTextureSet('wetAsphalt'), []);
  const sidewalkTex = useMemo(() => getPbrTextureSet('sidewalkTiles'), []);
  const tactileTex = useMemo(() => getPbrTextureSet('tactileYellow'), []);

  const lampInstances = useMemo<InstanceTransform[]>(
    () =>
      layout.streetLamps.map((l) => ({
        position: l.position,
        rotationY: l.rotationY,
      })),
    [layout.streetLamps],
  );

  const plnInstances = useMemo<InstanceTransform[]>(
    () =>
      layout.utilityProps.map((p) => ({
        position: p.position,
        rotationY: p.rotationY,
      })),
    [layout.utilityProps],
  );

  const ketapangInstances = useMemo<InstanceTransform[]>(
    () =>
      layout.trees
        .filter((t) => t.assetId === 'tree_tropical_ketapang_01')
        .map((t) => ({
          position: t.position,
          rotationY: t.rotationY,
          scale: t.scale,
        })),
    [layout.trees],
  );

  const palmInstances = useMemo<InstanceTransform[]>(
    () =>
      layout.trees
        .filter((t) => t.assetId === 'tree_tropical_palm_01')
        .map((t) => ({
          position: t.position,
          rotationY: t.rotationY,
          scale: t.scale,
        })),
    [layout.trees],
  );

  const shellInstances = useMemo<InstanceTransform[]>(
    () =>
      layout.shoplots
        .filter((shop) => shop.assetId === 'building_shoplot_shell_01')
        .map((shop) => ({
          position: shop.position,
          rotationY: shop.rotationY,
          scale: shop.scale ?? 1,
          color: shop.wallColor,
          awningColor: shop.awningColor,
        })),
    [layout.shoplots],
  );

  const rukoInstances = useMemo<InstanceTransform[]>(
    () =>
      layout.shoplots
        .filter((shop) => shop.assetId === 'building_ruko_pitched_01')
        .map((shop) => ({
          position: shop.position,
          rotationY: shop.rotationY,
          scale: shop.scale ?? 1,
          color: shop.wallColor,
          awningColor: shop.awningColor,
        })),
    [layout.shoplots],
  );

  const tuneShoplot = useMemo(
    () => (part: ExtractedPart) =>
      tuneShoplotPart(part, environmentPreset, true),
    [environmentPreset],
  );

  const tuneRuko = useMemo(
    () => (part: ExtractedPart) =>
      tuneRukoPitchedPart(part, environmentPreset, true),
    [environmentPreset],
  );

  const shoplotTint = useMemo(
    () => ({
      primaryPrefixes: ['shoplot_shell'],
      secondaryPrefixes: ['front_awning'],
    }),
    [],
  );

  const tuneLamp = useMemo(
    () => (part: { name: string; material: { color: { set: (v: string) => void }; emissive: { set: (v: string) => void }; emissiveIntensity: number } }) => {
      if (part.name.startsWith('lamp_lens')) {
        part.material.color.set(practical > 0 ? '#ffe5b4' : '#cbd5e1');
        part.material.emissive.set(practical > 0 ? '#ffba6b' : '#000000');
        part.material.emissiveIntensity = practical * 2.2;
      }
    },
    [practical],
  );

  if (lodState === 'unloaded') {
    return null;
  }

  const roadW = WORLD_UNITS.roadWidth;
  const curbH = WORLD_UNITS.curbHeight;
  const isEast = layout.roadAxis === 'x';

  const asphalt = isClay
    ? MATERIAL_TOKENS.clayGround
    : isDark
      ? MATERIAL_TOKENS.asphaltNight
      : MATERIAL_TOKENS.asphaltDay;
  const sidewalk = isClay
    ? MATERIAL_TOKENS.clayBuilding
    : MATERIAL_TOKENS.sidewalk;
  const tactile = isClay
    ? MATERIAL_TOKENS.clayAccent
    : MATERIAL_TOKENS.tactileYellow;

  // Lightweight LOD proxy silhouette (distant horizon continuity without popping)
  if (lodState === 'lod_proxy') {
    return (
      <group name={`${blockId}_lod_proxy`}>
        <mesh
          position={isEast ? [50.5, 0.002, 0] : [0, 0.005, 50.0]}
          receiveShadow
        >
          <boxGeometry
            args={isEast ? [35.0, 0.02, roadW] : [roadW, 0.02, 32.0]}
          />
          <meshStandardMaterial
            {...asphalt}
            color={isClay ? asphalt.color : isDark ? '#727c88' : '#8a919b'}
          />
        </mesh>
        {layout.proxyVolumes.map((vol) => (
          <group key={vol.id} position={vol.position}>
            <mesh castShadow={false} receiveShadow>
              <boxGeometry args={vol.size} />
              <meshStandardMaterial
                color={isClay ? MATERIAL_TOKENS.clayBuilding.color : vol.color}
                roughness={0.88}
                metalness={0.0}
              />
            </mesh>
            {/* Parapet roof cap matching high-LOD roofline so transitions never pop harshly */}
            <mesh position={[0, vol.size[1] / 2 + 0.18, 0]} castShadow={false}>
              <boxGeometry args={[vol.size[0] + 0.25, 0.36, vol.size[2] + 0.25]} />
              <meshStandardMaterial
                color={
                  isClay
                    ? MATERIAL_TOKENS.clayAccent.color
                    : MATERIAL_TOKENS.roofRust.color
                }
                roughness={0.72}
                metalness={0.22}
              />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  // Full HIGH detail block (reuses cached modular GLBs + GPU instancing)
  return (
    <group name={blockId}>
      {/* Roadway extension (trimmed flush against Block 01 roads to guarantee zero z-fighting) */}
      <mesh
        position={isEast ? [50.5, 0.002, 0] : [0, 0.005, 50.0]}
        receiveShadow
      >
        <boxGeometry
          args={isEast ? [35.0, 0.02, roadW] : [roadW, 0.02, 32.0]}
        />
        <meshStandardMaterial
          {...asphalt}
          color={isClay ? asphalt.color : isDark ? '#727c88' : '#8a919b'}
          map={isClay ? null : asphaltTex?.map}
          roughnessMap={isClay ? null : asphaltTex?.roughnessMap}
          bumpMap={isClay ? null : asphaltTex?.bumpMap}
          bumpScale={0.01}
          roughness={isClay ? asphalt.roughness : isDark ? 0.54 : 0.78}
          metalness={isClay ? 0 : isDark ? 0.14 : 0.04}
        />
      </mesh>

      {/* Dual raised sidewalks + yellow tactile guides (seamless join with Block 01) */}
      {isEast ? (
        <>
          <mesh position={[44.75, curbH / 2, -13]} receiveShadow>
            <boxGeometry args={[43.5, curbH, 18]} />
            <meshStandardMaterial
              {...sidewalk}
              color={isClay ? sidewalk.color : '#b8b6af'}
              map={isClay ? null : sidewalkTex?.map}
              roughnessMap={isClay ? null : sidewalkTex?.roughnessMap}
              bumpMap={isClay ? null : sidewalkTex?.bumpMap}
              bumpScale={0.015}
            />
          </mesh>
          <mesh position={[44.75, curbH / 2, 13]} receiveShadow>
            <boxGeometry args={[43.5, curbH, 18]} />
            <meshStandardMaterial
              {...sidewalk}
              color={isClay ? sidewalk.color : '#b8b6af'}
              map={isClay ? null : sidewalkTex?.map}
              roughnessMap={isClay ? null : sidewalkTex?.roughnessMap}
              bumpMap={isClay ? null : sidewalkTex?.bumpMap}
              bumpScale={0.015}
            />
          </mesh>
          <mesh position={[44.75, curbH + 0.008, -4.55]} receiveShadow>
            <boxGeometry args={[42.8, 0.016, 0.32]} />
            <meshStandardMaterial
              {...tactile}
              map={isClay ? null : tactileTex?.map}
              bumpMap={isClay ? null : tactileTex?.bumpMap}
              bumpScale={0.025}
            />
          </mesh>
          <mesh position={[44.75, curbH + 0.008, 4.55]} receiveShadow>
            <boxGeometry args={[42.8, 0.016, 0.32]} />
            <meshStandardMaterial
              {...tactile}
              map={isClay ? null : tactileTex?.map}
              bumpMap={isClay ? null : tactileTex?.bumpMap}
              bumpScale={0.025}
            />
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[-12.5, curbH / 2, 43.25]} receiveShadow>
            <boxGeometry args={[17, curbH, 42.5]} />
            <meshStandardMaterial
              {...sidewalk}
              color={isClay ? sidewalk.color : '#b8b6af'}
              map={isClay ? null : sidewalkTex?.map}
              roughnessMap={isClay ? null : sidewalkTex?.roughnessMap}
              bumpMap={isClay ? null : sidewalkTex?.bumpMap}
              bumpScale={0.015}
            />
          </mesh>
          <mesh position={[13.5, curbH / 2, 43.25]} receiveShadow>
            <boxGeometry args={[19, curbH, 42.5]} />
            <meshStandardMaterial
              {...sidewalk}
              color={isClay ? sidewalk.color : '#b8b6af'}
              map={isClay ? null : sidewalkTex?.map}
              roughnessMap={isClay ? null : sidewalkTex?.roughnessMap}
              bumpMap={isClay ? null : sidewalkTex?.bumpMap}
              bumpScale={0.015}
            />
          </mesh>
          <mesh position={[-4.55, curbH + 0.008, 43.25]} receiveShadow>
            <boxGeometry args={[0.32, 0.016, 41.8]} />
            <meshStandardMaterial
              {...tactile}
              map={isClay ? null : tactileTex?.map}
              bumpMap={isClay ? null : tactileTex?.bumpMap}
              bumpScale={0.025}
            />
          </mesh>
          <mesh position={[4.55, curbH + 0.008, 43.25]} receiveShadow>
            <boxGeometry args={[0.32, 0.016, 41.8]} />
            <meshStandardMaterial
              {...tactile}
              map={isClay ? null : tactileTex?.map}
              bumpMap={isClay ? null : tactileTex?.bumpMap}
              bumpScale={0.025}
            />
          </mesh>
        </>
      )}

      {/* Modular 2F Shophouse GLB Variants — GPU-instanced per asset type with per-building wall & awning tints */}
      {useGlb ? (
        <SafeGlbMount
          fallback={
            <group name={`${blockId}_shoplot_fallback`}>
              {layout.shoplots.map((shop) => (
                <mesh
                  key={shop.id}
                  position={[
                    shop.position[0],
                    shop.position[1] + 3.9 * (shop.scale?.[1] ?? 1),
                    shop.position[2],
                  ]}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[10.8, 7.8, 10.4]} />
                  <meshStandardMaterial
                    color={shop.wallColor ?? MATERIAL_TOKENS.plasterWarm.color}
                    roughness={0.88}
                  />
                </mesh>
              ))}
            </group>
          }
        >
          {shellInstances.length > 0 && (
            <InstancedGlbCollection
              assetId="building_shoplot_shell_01"
              instances={shellInstances}
              grayboxMode={grayboxMode}
              textureMode="none"
              castShadow
              tint={shoplotTint}
              onTuneMaterial={tuneShoplot}
            />
          )}
          {rukoInstances.length > 0 && (
            <InstancedGlbCollection
              assetId="building_ruko_pitched_01"
              instances={rukoInstances}
              grayboxMode={grayboxMode}
              textureMode="none"
              castShadow
              tint={shoplotTint}
              onTuneMaterial={tuneRuko}
            />
          )}
        </SafeGlbMount>
      ) : (
        layout.shoplots.map((shop) => (
          <mesh
            key={shop.id}
            position={[
              shop.position[0],
              shop.position[1] + 3.9 * (shop.scale?.[1] ?? 1),
              shop.position[2],
            ]}
            rotation={[0, shop.rotationY, 0]}
            scale={shop.scale ?? [1, 1, 1]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[10.8, 7.8, 10.4]} />
            <meshStandardMaterial
              color={
                isClay
                  ? MATERIAL_TOKENS.clayBuilding.color
                  : (shop.wallColor ?? MATERIAL_TOKENS.plasterWarm.color)
              }
              roughness={0.88}
            />
          </mesh>
        ))
      )}

      {/* GPU-instanced streetlamps, PLN box & tropical trees for this expansion block */}
      {useGlb && (
        <SafeGlbMount fallback={null}>
          <InstancedGlbCollection
            assetId="street_lamp_tropical_01"
            instances={lampInstances}
            grayboxMode={grayboxMode}
            clayAccent
            onTuneMaterial={tuneLamp}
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
        </SafeGlbMount>
      )}
    </group>
  );
}
