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
        environmentIntensity={isClay ? 0.35 : isDark ? 0.85 : 0.76}
      >
        {/* Overhead tropical sky dome */}
        <Lightformer
          form="ring"
          intensity={environmentPreset === 'day' ? 1.9 : 1.55}
          color={config.hemiSky}
          scale={[42, 42, 1]}
          position={[0, 20, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        {/* Primary horizon key glow (sunset amber in dusk, crisp daylight in day) */}
        <Lightformer
          form="rect"
          intensity={environmentPreset === 'dusk' ? 2.6 : environmentPreset === 'day' ? 1.65 : 0.65}
          color={environmentPreset === 'dusk' ? '#ff9d57' : config.sunColor}
          scale={[44, 12, 1]}
          position={[-26, 7, 20]}
          target={[0, 0, 0]}
        />
        {/* Cool western Barabai River water-sky reflection bounce */}
        <Lightformer
          form="rect"
          intensity={environmentPreset === 'day' ? 1.15 : 1.65}
          color={environmentPreset === 'day' ? '#9bd0e8' : '#38bdf8'}
          scale={[24, 10, 1]}
          position={[-38, 4, 0]}
          target={[0, 0, 0]}
        />
        {/* Cool cyan, magenta & amber urban billboard reflection bounce for dusk/night wet asphalt */}
        {isDark && !isClay && (
          <>
            <Lightformer
              form="rect"
              intensity={2.9}
              color="#22d3ee"
              scale={[16, 8, 1]}
              position={[-16, 7, -14]}
              target={[0, 0, 0]}
            />
            <Lightformer
              form="rect"
              intensity={2.4}
              color="#f472b6"
              scale={[16, 8, 1]}
              position={[16, 8, -14]}
              target={[0, 0, 0]}
            />
            <Lightformer
              form="rect"
              intensity={2.6}
              color="#ffae52"
              scale={[18, 6, 1]}
              position={[12, 4, 14]}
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
              ? 0.14
              : 0.12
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
        color={environmentPreset === 'day' ? '#ffe7c4' : '#ffab66'}
        intensity={environmentPreset === 'day' ? 0.24 : environmentPreset === 'dusk' ? 0.34 : 0.22}
      />
    </>
  );
}
