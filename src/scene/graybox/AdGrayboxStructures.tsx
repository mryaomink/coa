import { useEffect, useMemo } from 'react';
import {
  LIGHTING_PRESETS,
  MATERIAL_TOKENS,
  WORLD_UNITS,
} from '../visual/visualTokens';
import {
  createSignTestTexture,
  type SignCardSpec,
} from './signTextureFactory';
import type { AdCreativeTheme } from '../../types/advertising';
import type { EnvironmentPreset, GrayboxRenderMode } from '../../types/app';

function useSignTexture(spec: SignCardSpec, enabled: boolean) {
  const {
    title,
    subtitle,
    badge,
    accentColor,
    theme,
    backgroundColor,
    imageDataUrl,
    screenWidthMeters,
    screenHeightMeters,
  } = spec;

  const texture = useMemo(() => {
    if (!enabled) {
      return null;
    }
    return createSignTestTexture({
      title,
      subtitle,
      badge,
      accentColor,
      theme,
      backgroundColor,
      imageDataUrl,
      screenWidthMeters,
      screenHeightMeters,
    });
  }, [
    enabled,
    accentColor,
    backgroundColor,
    badge,
    imageDataUrl,
    screenHeightMeters,
    screenWidthMeters,
    subtitle,
    theme,
    title,
  ]);

  useEffect(() => {
    return () => {
      texture?.dispose();
    };
  }, [texture]);

  return texture;
}

interface RooftopBillboardProps {
  position: [number, number, number];
  rotationY?: number;
  title: string;
  subtitle: string;
  badge: string;
  accentColor: string;
  theme?: AdCreativeTheme;
  imageDataUrl?: string;
  environmentPreset: EnvironmentPreset;
  grayboxMode: GrayboxRenderMode;
}

export function RooftopBillboardGraybox({
  position,
  rotationY = 0,
  title,
  subtitle,
  badge,
  accentColor,
  theme = 'dark_navy',
  imageDataUrl,
  environmentPreset,
  grayboxMode,
}: RooftopBillboardProps) {
  const [boardW, boardH, boardD] = WORLD_UNITS.rooftopBillboardSize;
  const screenW = boardW - 0.36;
  const screenH = boardH - 0.36;
  const legHeight = 2.1;
  const isClay = grayboxMode === 'clay';
  const emissiveIntensity = isClay
    ? 0
    : LIGHTING_PRESETS[environmentPreset].adEmissiveIntensity;

  const texture = useSignTexture(
    {
      title,
      subtitle,
      badge,
      accentColor,
      theme,
      imageDataUrl,
      screenWidthMeters: screenW,
      screenHeightMeters: screenH,
    },
    !isClay,
  );

  const steel = isClay
    ? MATERIAL_TOKENS.clayAccent
    : MATERIAL_TOKENS.galvanizedSteel;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Support truss legs */}
      {[-boardW * 0.34, 0, boardW * 0.34].map((x) => (
        <mesh
          key={x}
          position={[x, legHeight / 2, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[0.28, legHeight, 0.28]} />
          <meshStandardMaterial {...steel} />
        </mesh>
      ))}

      {/* Lower crossbeam & maintenance catwalk */}
      <mesh position={[0, legHeight - 0.15, 0.38]} castShadow receiveShadow>
        <boxGeometry args={[boardW + 0.45, 0.16, 0.78]} />
        <meshStandardMaterial {...steel} />
      </mesh>

      {/* Main steel cabinet housing */}
      <mesh
        position={[0, legHeight + boardH / 2, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[boardW, boardH, boardD]} />
        <meshStandardMaterial
          {...(isClay ? MATERIAL_TOKENS.clayBuilding : MATERIAL_TOKENS.darkSteel)}
        />
      </mesh>

      {/* Front LED display face (matte anti-glare roughness for clean typography) */}
      <mesh position={[0, legHeight + boardH / 2, boardD / 2 + 0.02]}>
        <planeGeometry args={[screenW, screenH]} />
        <meshStandardMaterial
          color={isClay ? '#d7dce2' : '#ffffff'}
          map={texture}
          emissive={isClay ? '#000000' : '#ffffff'}
          emissiveMap={texture}
          emissiveIntensity={emissiveIntensity}
          roughness={0.68}
          metalness={0.0}
        />
      </mesh>
    </group>
  );
}

interface SidewalkKioskProps {
  position: [number, number, number];
  rotationY?: number;
  title: string;
  subtitle?: string;
  badge?: string;
  accentColor: string;
  theme?: AdCreativeTheme;
  imageDataUrl?: string;
  environmentPreset: EnvironmentPreset;
  grayboxMode: GrayboxRenderMode;
}

export function SidewalkKioskGraybox({
  position,
  rotationY = 0,
  title,
  subtitle,
  badge = 'COA KIOSK',
  accentColor,
  theme = 'dark_navy',
  imageDataUrl,
  environmentPreset,
  grayboxMode,
}: SidewalkKioskProps) {
  const [w, h, d] = WORLD_UNITS.kioskSize;
  const screenW = w - 0.16;
  const screenH = h * 0.72;
  const isClay = grayboxMode === 'clay';
  const emissiveIntensity = isClay
    ? 0
    : LIGHTING_PRESETS[environmentPreset].adEmissiveIntensity;

  const texture = useSignTexture(
    {
      title,
      subtitle: subtitle ?? `${w.toFixed(2)} × ${h.toFixed(1)}m`,
      badge,
      accentColor,
      theme,
      imageDataUrl,
      screenWidthMeters: screenW,
      screenHeightMeters: screenH,
    },
    !isClay,
  );

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Base plinth */}
      <mesh position={[0, 0.15, 0]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.2, 0.3, d + 0.2]} />
        <meshStandardMaterial
          {...(isClay ? MATERIAL_TOKENS.clayAccent : MATERIAL_TOKENS.darkSteel)}
        />
      </mesh>

      {/* Main vertical housing */}
      <mesh position={[0, h / 2 + 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h - 0.16, d]} />
        <meshStandardMaterial
          {...(isClay
            ? MATERIAL_TOKENS.clayBuilding
            : MATERIAL_TOKENS.galvanizedSteel)}
        />
      </mesh>

      {/* Angled solar cap */}
      <mesh position={[0, h + 0.12, 0]} rotation={[0.2, 0, 0]} castShadow>
        <boxGeometry args={[w + 0.16, 0.08, d + 0.34]} />
        <meshStandardMaterial
          {...(isClay ? MATERIAL_TOKENS.clayAccent : MATERIAL_TOKENS.solarPanel)}
        />
      </mesh>

      {/* Front and back display faces */}
      {[1, -1].map((side) => (
        <mesh
          key={side}
          position={[0, h * 0.56, side * (d / 2 + 0.015)]}
          rotation={[0, side === 1 ? 0 : Math.PI, 0]}
        >
          <planeGeometry args={[screenW, screenH]} />
          <meshStandardMaterial
            color={isClay ? '#d7dce2' : '#ffffff'}
            map={texture}
            emissive={isClay ? '#000000' : '#ffffff'}
            emissiveMap={texture}
            emissiveIntensity={emissiveIntensity}
            roughness={0.68}
            metalness={0.0}
          />
        </mesh>
      ))}
    </group>
  );
}

interface FacadeSignProps {
  position: [number, number, number];
  rotationY?: number;
  size: [number, number, number];
  title: string;
  subtitle: string;
  badge: string;
  accentColor: string;
  theme?: AdCreativeTheme;
  imageDataUrl?: string;
  environmentPreset: EnvironmentPreset;
  grayboxMode: GrayboxRenderMode;
}

export function FacadeSignGraybox({
  position,
  rotationY = 0,
  size,
  title,
  subtitle,
  badge,
  accentColor,
  theme = 'dark_navy',
  imageDataUrl,
  environmentPreset,
  grayboxMode,
}: FacadeSignProps) {
  const [w, h, d] = size;
  const screenW = Math.max(0.2, w - 0.16);
  const screenH = Math.max(0.2, h - 0.16);
  const isClay = grayboxMode === 'clay';
  const emissiveIntensity = isClay
    ? 0
    : LIGHTING_PRESETS[environmentPreset].adEmissiveIntensity * 0.95;

  const texture = useSignTexture(
    {
      title,
      subtitle,
      badge,
      accentColor,
      theme,
      imageDataUrl,
      screenWidthMeters: screenW,
      screenHeightMeters: screenH,
    },
    !isClay,
  );

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh castShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial
          {...(isClay ? MATERIAL_TOKENS.clayAccent : MATERIAL_TOKENS.darkSteel)}
        />
      </mesh>
      <mesh position={[0, 0, d / 2 + 0.015]}>
        <planeGeometry args={[screenW, screenH]} />
        <meshStandardMaterial
          color={isClay ? '#d7dce2' : '#ffffff'}
          map={texture}
          emissive={isClay ? '#000000' : '#ffffff'}
          emissiveMap={texture}
          emissiveIntensity={emissiveIntensity}
          roughness={0.68}
          metalness={0.0}
        />
      </mesh>
    </group>
  );
}
