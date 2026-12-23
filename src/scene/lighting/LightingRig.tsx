import { Environment, Lightformer } from '@react-three/drei';
import { useAppStore } from '../../stores/useAppStore';
import { QUALITY_PROFILES } from '../performance/qualityProfile';
import { LIGHTING_PRESETS } from '../visual/visualTokens';

/**
 * Lightweight physically-based tropical lighting rig:
 * - 64px offline procedural IBL (<Environment> + <Lightformer>, baked once per preset)
 *   for wet asphalt, galvanized steel trusses, river water & shopfront glazing reflections.
 * - Multi-layer directional key + cool rim + warm urban street bounce
 *   (zero extra offscreen render targets like ContactShadows, keeping GPU/VRAM low).
 */
export function LightingRig() {
  const environmentPreset = useAppStore((state) => state.environmentPreset);
  const qualityTier = useAppStore((state) => state.qualityTier);
  const grayboxMode = useAppStore((state) => state.grayboxMode);
  const config = LIGHTING_PRESETS[environmentPreset];
  const shadowSize = QUALITY_PROFILES[qualityTier].shadowMapSize;
  const isClay = grayboxMode === 'clay';
  const isDark = environmentPreset !== 'day';

  return (
    <>
      <color attach="background" args={[config.background]} />
      <fog attach="fog" args={[config.fog, config.fogNear, config.fogFar]} />

      {/* 64px Procedural IBL Environment (4x lower VRAM than 128px, baked once per preset) */}
      <Environment
        key={environmentPreset}
        resolution={64}
        frames={1}
        environmentIntensity={
          isClay
            ? 0.35
            : environmentPreset === 'day'
              ? 0.74
              : environmentPreset === 'dusk'
                ? 0.62
                : 0.52
        }
      >
        {/* Overhead cool blue-hour sky dome (dominant reflection on wet asphalt) */}
        <Lightformer
          form="ring"
          intensity={
            environmentPreset === 'day'
              ? 1.65
              : environmentPreset === 'dusk'
                ? 1.18
                : 0.88
          }
          color={config.hemiSky}
          scale={[44, 44, 1]}
          position={[0, 21, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        {/* Restrained horizon key glow (warm sunset accent in dusk, crisp daylight in day) */}
        <Lightformer
          form="rect"
          intensity={
            environmentPreset === 'dusk'
              ? 1.42
              : environmentPreset === 'day'
                ? 1.45
                : 0.44
          }
          color={environmentPreset === 'dusk' ? '#ff9550' : config.sunColor}
          scale={[38, 9, 1]}
          position={[-28, 6, 22]}
          target={[0, 0, 0]}
        />
        {/* Cool western Barabai River water-sky reflection bounce */}
        <Lightformer
          form="rect"
          intensity={environmentPreset === 'day' ? 1.0 : 0.96}
          color={environmentPreset === 'day' ? '#9bd0e8' : '#3aa8df'}
          scale={[22, 8, 1]}
          position={[-38, 4, 0]}
          target={[0, 0, 0]}
        />
        {/* Low-intensity cyan, magenta & amber urban billboard bounce for dusk/night wet asphalt */}
        {isDark && !isClay && (
          <>
            <Lightformer
              form="rect"
              intensity={1.38}
              color="#22d3ee"
              scale={[12, 5, 1]}
              position={[-17, 6, -14]}
              target={[0, 0, 0]}
            />
            <Lightformer
              form="rect"
              intensity={1.12}
              color="#f472b6"
              scale={[12, 5, 1]}
              position={[16, 7, -14]}
              target={[0, 0, 0]}
            />
            <Lightformer
              form="rect"
              intensity={1.46}
              color="#ff9e4a"
              scale={[14, 4.5, 1]}
              position={[12, 3.5, 14]}
              target={[0, 0, 0]}
            />
          </>
        )}
      </Environment>

      <ambientLight
        color={config.hemiSky}
        intensity={
          environmentPreset === 'day'
            ? 0.18
            : environmentPreset === 'dusk'
              ? 0.08
              : 0.07
        }
      />

      <hemisphereLight
        args={[config.hemiSky, config.hemiGround, config.hemiIntensity]}
      />

      <directionalLight
        castShadow
        position={config.sunPosition}
        color={config.sunColor}
        intensity={config.sunIntensity}
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-camera-near={2}
        shadow-camera-far={160}
        shadow-camera-left={-52}
        shadow-camera-right={52}
        shadow-camera-top={52}
        shadow-camera-bottom={-52}
        shadow-bias={-0.0003}
        shadow-normalBias={0.028}
        shadow-radius={2.5}
      />

      {/* Cool back-left architectural rim light separating silhouettes from sky/fog */}
      <directionalLight
        position={[-26, 18, -24]}
        color={config.rimColor}
        intensity={config.rimIntensity}
      />

      {/* Subtle warm urban street-level fill light adding relief to pilasters, cornices & awnings */}
      <directionalLight
        position={[24, 9, 26]}
        color={environmentPreset === 'day' ? '#ffe7c4' : '#ffb070'}
        intensity={environmentPreset === 'day' ? 0.24 : environmentPreset === 'dusk' ? 0.4 : 0.26}
      />
    </>
  );
}
