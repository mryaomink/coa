import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { createSignTestTexture } from '../graybox/signTextureFactory';
import {
  getPbrTextureSet,
  type PbrMaterialKind,
} from '../visual/pbrTextureFactory';
import {
  LIGHTING_PRESETS,
  MATERIAL_TOKENS,
  WORLD_UNITS,
} from '../visual/visualTokens';
import { PHASE03_GLB_URLS, type AssetId } from './assetManifest';
import type { AdCreativeTheme } from '../../types/advertising';
import type { EnvironmentPreset, GrayboxRenderMode } from '../../types/app';

// Load GLBs lazily on mount (cached automatically by useGLTF) to keep boot RAM low.

interface BoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface BoundaryState {
  hasError: boolean;
}

class GlbErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.warn('[COA AssetLoader] Falling back to graybox:', error.message);
  }

  render(): ReactNode {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

export function SafeGlbMount({
  fallback,
  children,
}: {
  fallback: ReactNode;
  children: ReactNode;
}) {
  return (
    <GlbErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>{children}</Suspense>
    </GlbErrorBoundary>
  );
}

function cloneSceneWithClonedMaterials(
  source: THREE.Object3D,
  enableCastShadow = true,
): {
  root: THREE.Object3D;
  clonedMaterials: THREE.Material[];
} {
  const root = source.clone(true);
  const clonedMaterials: THREE.Material[] = [];

  root.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      node.castShadow = enableCastShadow;
      node.receiveShadow = true;
      if (Array.isArray(node.material)) {
        node.material = node.material.map((m) => {
          const copy = m.clone();
          clonedMaterials.push(copy);
          return copy;
        });
      } else if (node.material) {
        const copy = node.material.clone();
        clonedMaterials.push(copy);
        node.material = copy;
      }
    }
  });

  return { root, clonedMaterials };
}

function applyPbrMaps(
  mat: THREE.MeshStandardMaterial,
  kind: PbrMaterialKind,
  bumpScale = 0.04,
) {
  const tex = getPbrTextureSet(kind);
  if (!tex) return;
  mat.map = tex.map;
  mat.roughnessMap = tex.roughnessMap ?? null;
  mat.bumpMap = tex.bumpMap ?? null;
  mat.bumpScale = tex.bumpMap ? bumpScale : 0;
  mat.needsUpdate = true;
}

function clearPbrMaps(mat: THREE.MeshStandardMaterial) {
  mat.map = null;
  mat.roughnessMap = null;
  mat.bumpMap = null;
  mat.emissiveMap = null;
  mat.bumpScale = 0;
}

function applyClayOverride(mat: THREE.MeshStandardMaterial, accent = false) {
  const token = accent ? MATERIAL_TOKENS.clayAccent : MATERIAL_TOKENS.clayBuilding;
  clearPbrMaps(mat);
  mat.color.set(token.color);
  mat.emissive.set('#000000');
  mat.emissiveIntensity = 0;
  mat.roughness = token.roughness;
  mat.metalness = token.metalness;
  mat.needsUpdate = true;
}

export interface KioskGlbProps {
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

export function KioskGlbAsset({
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
}: KioskGlbProps) {
  const { scene } = useGLTF(PHASE03_GLB_URLS.ad_kiosk_vertical_01);
  const [w, h] = WORLD_UNITS.kioskSize;
  const isClay = grayboxMode === 'clay';
  const lighting = LIGHTING_PRESETS[environmentPreset];

  const screenTexture = useMemo(() => {
    if (isClay) {
      return null;
    }
    return createSignTestTexture({
      title,
      subtitle: subtitle ?? `${w.toFixed(2)} × ${h.toFixed(1)}m`,
      badge,
      accentColor,
      theme,
      imageDataUrl,
      screenWidthMeters: 1.18,
      screenHeightMeters: 2.14,
      flipY: false,
    });
  }, [accentColor, badge, h, imageDataUrl, isClay, subtitle, theme, title, w]);

  const { root, clonedMaterials } = useMemo(
    () => cloneSceneWithClonedMaterials(scene),
    [scene],
  );
  const pulseMatsRef = useRef<Array<{ mat: THREE.MeshStandardMaterial; base: number }>>([]);
  const pulsePhase = useMemo(() => (position[0] * 0.37 + position[2] * 0.23) % (Math.PI * 2), [position]);

  useEffect(() => {
    const pulseList: Array<{ mat: THREE.MeshStandardMaterial; base: number }> = [];
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mat = node.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;

      if (node.name.startsWith('screen_')) {
        const base = isClay ? 0 : lighting.adEmissiveIntensity * 1.15;
        mat.color.set(isClay ? '#d7dce2' : '#ffffff');
        mat.map = isClay ? null : screenTexture;
        mat.emissive.set(isClay ? '#000000' : '#ffffff');
        mat.emissiveMap = isClay ? null : screenTexture;
        mat.emissiveIntensity = base;
        mat.roughness = 0.62;
        mat.metalness = 0.0;
        mat.needsUpdate = true;
        if (!isClay && environmentPreset !== 'day') pulseList.push({ mat, base });
      } else if (
        node.name.startsWith('base_trim') ||
        node.name.startsWith('wifi_emitter_cap')
      ) {
        if (isClay) {
          applyClayOverride(mat, true);
        } else {
          const base =
            environmentPreset === 'day' ? 0.45 : lighting.adEmissiveIntensity * 1.4;
          mat.color.set(accentColor);
          mat.emissive.set(accentColor);
          mat.emissiveIntensity = base;
          mat.needsUpdate = true;
          if (environmentPreset !== 'day') pulseList.push({ mat, base });
        }
      } else if (isClay) {
        applyClayOverride(mat);
      } else {
        applyPbrMaps(mat, 'galvanizedSteel', 0.02);
      }
    });
    pulseMatsRef.current = pulseList;
  }, [accentColor, environmentPreset, isClay, lighting, root, screenTexture]);

  useFrame(({ clock }) => {
    const list = pulseMatsRef.current;
    if (list.length === 0) return;
    const wave = 1 + Math.sin(clock.elapsedTime * 2.1 + pulsePhase) * 0.14;
    for (let i = 0; i < list.length; i += 1) {
      list[i].mat.emissiveIntensity = list[i].base * wave;
    }
  });

  useEffect(() => () => screenTexture?.dispose(), [screenTexture]);
  useEffect(() => () => clonedMaterials.forEach((m) => m.dispose()), [clonedMaterials]);

  return <primitive object={root} position={position} rotation={[0, rotationY, 0]} />;
}

export interface RooftopBillboardGlbProps {
  position: [number, number, number];
  rotationY?: number;
  scale?: [number, number, number];
  title: string;
  subtitle: string;
  badge: string;
  accentColor: string;
  theme?: AdCreativeTheme;
  imageDataUrl?: string;
  environmentPreset: EnvironmentPreset;
  grayboxMode: GrayboxRenderMode;
}

export function RooftopBillboardGlbAsset({
  position,
  rotationY = 0,
  scale = [1, 1, 1],
  title,
  subtitle,
  badge,
  accentColor,
  theme = 'dark_navy',
  imageDataUrl,
  environmentPreset,
  grayboxMode,
}: RooftopBillboardGlbProps) {
  const { scene } = useGLTF(PHASE03_GLB_URLS.ad_billboard_rooftop_01);
  const isClay = grayboxMode === 'clay';
  const lighting = LIGHTING_PRESETS[environmentPreset];

  const screenTexture = useMemo(() => {
    if (isClay) return null;
    return createSignTestTexture({
      title,
      subtitle,
      badge,
      accentColor,
      theme,
      imageDataUrl,
      screenWidthMeters: 9.6,
      screenHeightMeters: 4.8,
      flipY: false,
    });
  }, [accentColor, badge, imageDataUrl, isClay, subtitle, theme, title]);

  const { root, clonedMaterials } = useMemo(
    () => cloneSceneWithClonedMaterials(scene),
    [scene],
  );

  const rooftopPulseRef = useRef<Array<{ mat: THREE.MeshStandardMaterial; base: number }>>([]);
  const rooftopPhase = useMemo(() => (position[0] * 0.29 + position[2] * 0.41) % (Math.PI * 2), [position]);

  useEffect(() => {
    const pulseList: Array<{ mat: THREE.MeshStandardMaterial; base: number }> = [];
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mat = node.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;

      if (node.name.startsWith('billboard_screen')) {
        const base = isClay ? 0 : lighting.adEmissiveIntensity * 1.18;
        mat.color.set(isClay ? '#d7dce2' : '#ffffff');
        mat.map = isClay ? null : screenTexture;
        mat.emissive.set(isClay ? '#000000' : '#ffffff');
        mat.emissiveMap = isClay ? null : screenTexture;
        mat.emissiveIntensity = base;
        mat.roughness = 0.62;
        mat.metalness = 0.0;
        mat.needsUpdate = true;
        if (!isClay && environmentPreset !== 'day') pulseList.push({ mat, base });
      } else if (isClay) {
        applyClayOverride(mat, true);
      } else {
        applyPbrMaps(mat, 'galvanizedSteel', 0.025);
      }
    });
    rooftopPulseRef.current = pulseList;
  }, [environmentPreset, isClay, lighting, root, screenTexture]);

  useFrame(({ clock }) => {
    const list = rooftopPulseRef.current;
    if (list.length === 0) return;
    const wave = 1 + Math.sin(clock.elapsedTime * 1.85 + rooftopPhase) * 0.13;
    for (let i = 0; i < list.length; i += 1) {
      list[i].mat.emissiveIntensity = list[i].base * wave;
    }
  });

  useEffect(() => () => screenTexture?.dispose(), [screenTexture]);
  useEffect(() => () => clonedMaterials.forEach((m) => m.dispose()), [clonedMaterials]);

  return (
    <primitive
      object={root}
      position={position}
      rotation={[0, rotationY, 0]}
      scale={scale}
    />
  );
}

export interface RoadsideBillboardGlbProps {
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

export function RoadsideBillboardGlbAsset({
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
}: RoadsideBillboardGlbProps) {
  const { scene } = useGLTF(PHASE03_GLB_URLS.ad_billboard_roadside_01);
  const isClay = grayboxMode === 'clay';
  const lighting = LIGHTING_PRESETS[environmentPreset];

  const screenTexture = useMemo(() => {
    if (isClay) return null;
    return createSignTestTexture({
      title,
      subtitle,
      badge,
      accentColor,
      theme,
      imageDataUrl,
      screenWidthMeters: 6.04,
      screenHeightMeters: 3.04,
      flipY: false,
    });
  }, [accentColor, badge, imageDataUrl, isClay, subtitle, theme, title]);

  const { root, clonedMaterials } = useMemo(
    () => cloneSceneWithClonedMaterials(scene),
    [scene],
  );

  const roadsidePulseRef = useRef<Array<{ mat: THREE.MeshStandardMaterial; base: number }>>([]);
  const roadsidePhase = useMemo(() => (position[0] * 0.31 + position[2] * 0.19) % (Math.PI * 2), [position]);

  useEffect(() => {
    const pulseList: Array<{ mat: THREE.MeshStandardMaterial; base: number }> = [];
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mat = node.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;

      if (node.name.startsWith('roadside_screen')) {
        const base = isClay ? 0 : lighting.adEmissiveIntensity * 1.18;
        mat.color.set(isClay ? '#d7dce2' : '#ffffff');
        mat.map = isClay ? null : screenTexture;
        mat.emissive.set(isClay ? '#000000' : '#ffffff');
        mat.emissiveMap = isClay ? null : screenTexture;
        mat.emissiveIntensity = base;
        mat.roughness = 0.62;
        mat.metalness = 0.0;
        mat.needsUpdate = true;
        if (!isClay && environmentPreset !== 'day') pulseList.push({ mat, base });
      } else if (isClay) {
        applyClayOverride(mat, true);
      } else {
        applyPbrMaps(mat, 'galvanizedSteel', 0.025);
      }
    });
    roadsidePulseRef.current = pulseList;
  }, [environmentPreset, isClay, lighting, root, screenTexture]);

  useFrame(({ clock }) => {
    const list = roadsidePulseRef.current;
    if (list.length === 0) return;
    const wave = 1 + Math.sin(clock.elapsedTime * 1.95 + roadsidePhase) * 0.13;
    for (let i = 0; i < list.length; i += 1) {
      list[i].mat.emissiveIntensity = list[i].base * wave;
    }
  });

  useEffect(() => () => screenTexture?.dispose(), [screenTexture]);
  useEffect(() => () => clonedMaterials.forEach((m) => m.dispose()), [clonedMaterials]);

  return <primitive object={root} position={position} rotation={[0, rotationY, 0]} />;
}

export interface StreetLampGlbProps {
  position: [number, number, number];
  rotationY?: number;
  environmentPreset: EnvironmentPreset;
  grayboxMode: GrayboxRenderMode;
}

export function StreetLampGlbAsset({
  position,
  rotationY = 0,
  environmentPreset,
  grayboxMode,
}: StreetLampGlbProps) {
  const { scene } = useGLTF(PHASE03_GLB_URLS.street_lamp_tropical_01);
  const isClay = grayboxMode === 'clay';
  const practical = isClay
    ? 0
    : LIGHTING_PRESETS[environmentPreset].practicalLightIntensity;

  const { root, clonedMaterials } = useMemo(
    () => cloneSceneWithClonedMaterials(scene),
    [scene],
  );

  useEffect(() => {
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mat = node.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      if (node.name.startsWith('lamp_lens')) {
        mat.color.set(practical > 0 ? '#ffe5b4' : '#cbd5e1');
        mat.emissive.set(practical > 0 ? '#ffba6b' : '#000000');
        mat.emissiveIntensity = practical * 2.6;
        mat.needsUpdate = true;
      } else if (isClay) {
        applyClayOverride(mat, true);
      } else {
        applyPbrMaps(mat, 'galvanizedSteel', 0.02);
      }
    });
  }, [isClay, practical, root]);

  useEffect(() => () => clonedMaterials.forEach((m) => m.dispose()), [clonedMaterials]);

  return <primitive object={root} position={position} rotation={[0, rotationY, 0]} />;
}

export interface ShoplotShellGlbProps {
  position: [number, number, number];
  rotationY?: number;
  scale?: [number, number, number];
  wallColor?: string;
  awningColor?: string;
  environmentPreset: EnvironmentPreset;
  grayboxMode: GrayboxRenderMode;
}

export function ShoplotShellGlbAsset({
  position,
  rotationY = 0,
  scale = [1, 1, 1],
  wallColor,
  awningColor,
  environmentPreset,
  grayboxMode,
}: ShoplotShellGlbProps) {
  const { scene } = useGLTF(PHASE03_GLB_URLS.building_shoplot_shell_01);
  const isClay = grayboxMode === 'clay';
  const lighting = LIGHTING_PRESETS[environmentPreset];

  const { root, clonedMaterials } = useMemo(
    () => cloneSceneWithClonedMaterials(scene),
    [scene],
  );

  useEffect(() => {
    const shopGlow = getPbrTextureSet('shopInteriorGlow');
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mat = node.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      if (isClay) {
        applyClayOverride(mat);
        return;
      }
      const lower = node.name.toLowerCase();
      if (lower.startsWith('shoplot_shell')) {
        if (wallColor) mat.color.set(wallColor);
        applyPbrMaps(mat, 'plasterWeathered', 0.025);
      } else if (lower.startsWith('shoplot_trim')) {
        applyPbrMaps(mat, 'plasterWeathered', 0.02);
      } else if (lower.startsWith('upper_windows')) {
        clearPbrMaps(mat);
        mat.color.set('#1b2a3b');
        mat.emissive.set(lighting.practicalLightIntensity > 0 ? '#2b425c' : '#000000');
        mat.emissiveIntensity = lighting.practicalLightIntensity * 0.25;
        mat.roughness = 0.08;
        mat.metalness = 0.86;
        mat.needsUpdate = true;
      } else if (lower.includes('solar')) {
        clearPbrMaps(mat);
        mat.roughness = 0.2;
        mat.metalness = 0.72;
        mat.needsUpdate = true;
      } else if (lower.includes('steel')) {
        applyPbrMaps(mat, 'galvanizedSteel', 0.02);
      } else if (
        lower.startsWith('front_awning') ||
        lower.includes('roof') ||
        lower.includes('parapet')
      ) {
        if (lower.startsWith('front_awning') && awningColor) {
          mat.color.set(awningColor);
        }
        applyPbrMaps(mat, 'corrugatedRoofRust', 0.04);
      } else if (lower.startsWith('shopfront_glazing')) {
        mat.color.set('#ffffff');
        mat.map = shopGlow?.map ?? null;
        mat.emissive.set('#ffb86c');
        mat.emissiveMap = shopGlow?.emissiveMap ?? null;
        mat.emissiveIntensity =
          lighting.practicalLightIntensity > 0
            ? lighting.practicalLightIntensity * 0.85
            : 0.12;
        mat.roughness = 0.22;
        mat.metalness = 0.15;
        mat.needsUpdate = true;
      } else {
        applyPbrMaps(mat, 'plasterWeathered', 0.02);
      }
    });
  }, [awningColor, isClay, lighting, root, wallColor]);

  useEffect(() => () => clonedMaterials.forEach((m) => m.dispose()), [clonedMaterials]);

  return (
    <primitive
      object={root}
      position={position}
      rotation={[0, rotationY, 0]}
      scale={scale}
    />
  );
}

export function CornerRukoGlbAsset({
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
  const { scene } = useGLTF(PHASE03_GLB_URLS.building_corner_central_01);
  const isClay = grayboxMode === 'clay';
  const lighting = LIGHTING_PRESETS[environmentPreset];

  const { root, clonedMaterials } = useMemo(
    () => cloneSceneWithClonedMaterials(scene),
    [scene],
  );

  useEffect(() => {
    const shopGlow = getPbrTextureSet('shopInteriorGlow');
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mat = node.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      if (isClay) {
        applyClayOverride(mat);
        return;
      }
      const lower = node.name.toLowerCase();
      if (lower.startsWith('shopfront_')) {
        mat.color.set('#ffffff');
        mat.map = shopGlow?.map ?? null;
        mat.emissive.set('#ffb86c');
        mat.emissiveMap = shopGlow?.emissiveMap ?? null;
        mat.emissiveIntensity =
          lighting.practicalLightIntensity > 0
            ? lighting.practicalLightIntensity * 0.92
            : 0.14;
        mat.roughness = 0.22;
        mat.metalness = 0.15;
        mat.needsUpdate = true;
      } else if (lower.startsWith('upper_windows')) {
        clearPbrMaps(mat);
        mat.color.set('#1b2a3b');
        mat.emissive.set(lighting.practicalLightIntensity > 0 ? '#2b425c' : '#000000');
        mat.emissiveIntensity = lighting.practicalLightIntensity * 0.28;
        mat.roughness = 0.08;
        mat.metalness = 0.86;
        mat.needsUpdate = true;
      } else if (
        lower.includes('roof_corrugated') ||
        lower.includes('awning')
      ) {
        applyPbrMaps(mat, 'corrugatedRoofRust', 0.04);
      } else if (lower.includes('solar')) {
        clearPbrMaps(mat);
        mat.roughness = 0.2;
        mat.metalness = 0.72;
        mat.needsUpdate = true;
      } else if (lower.includes('steel') || lower.includes('tank') || lower.includes('frame')) {
        applyPbrMaps(mat, 'galvanizedSteel', 0.02);
      } else {
        applyPbrMaps(mat, 'plasterWeathered', 0.025);
      }
    });
  }, [isClay, lighting, root]);

  useEffect(() => () => clonedMaterials.forEach((m) => m.dispose()), [clonedMaterials]);

  return <primitive object={root} position={position} rotation={[0, rotationY, 0]} />;
}

export function BanjarComplexGlbAsset({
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
  const { scene } = useGLTF(PHASE03_GLB_URLS.building_traditional_banjar_01);
  const isClay = grayboxMode === 'clay';
  const lighting = LIGHTING_PRESETS[environmentPreset];

  const { root, clonedMaterials } = useMemo(
    () => cloneSceneWithClonedMaterials(scene),
    [scene],
  );

  useEffect(() => {
    const shopGlow = getPbrTextureSet('shopInteriorGlow');
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mat = node.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      if (isClay) {
        applyClayOverride(mat);
        return;
      }
      const lower = node.name.toLowerCase();
      if (lower.startsWith('eave_trim')) {
        mat.color.set('#ffbd59');
        mat.emissive.set('#ff9e2c');
        mat.emissiveIntensity = lighting.roofTrimEmissive * 1.65;
        mat.needsUpdate = true;
      } else if (lower.startsWith('shop_bay')) {
        mat.color.set('#ffffff');
        mat.map = shopGlow?.map ?? null;
        mat.emissive.set('#ffb35c');
        mat.emissiveMap = shopGlow?.emissiveMap ?? null;
        mat.emissiveIntensity =
          lighting.practicalLightIntensity > 0
            ? lighting.practicalLightIntensity * 1.1
            : 0.14;
        mat.needsUpdate = true;
      } else if (lower.startsWith('upper_windows')) {
        clearPbrMaps(mat);
        mat.color.set('#1b2a3b');
        mat.emissive.set(lighting.practicalLightIntensity > 0 ? '#2b425c' : '#000000');
        mat.emissiveIntensity = lighting.practicalLightIntensity * 0.28;
        mat.roughness = 0.08;
        mat.metalness = 0.86;
        mat.needsUpdate = true;
      } else if (lower.includes('roof')) {
        applyPbrMaps(mat, 'corrugatedRoofRust', 0.06);
      } else if (lower.includes('wood') || lower.includes('pillar') || lower.includes('timber')) {
        applyPbrMaps(mat, 'woodTimber', 0.04);
      } else {
        applyPbrMaps(mat, 'plasterWeathered', 0.05);
      }
    });
  }, [isClay, lighting, root]);

  useEffect(() => () => clonedMaterials.forEach((m) => m.dispose()), [clonedMaterials]);

  return <primitive object={root} position={position} rotation={[0, rotationY, 0]} />;
}

export function WarungApamGlbAsset({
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
  const { scene } = useGLTF(PHASE03_GLB_URLS.building_warung_apam_01);
  const isClay = grayboxMode === 'clay';
  const lighting = LIGHTING_PRESETS[environmentPreset];

  const { root, clonedMaterials } = useMemo(
    () => cloneSceneWithClonedMaterials(scene),
    [scene],
  );

  useEffect(() => {
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mat = node.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      if (isClay) {
        applyClayOverride(mat);
        return;
      }
      const lower = node.name.toLowerCase();
      if (lower.startsWith('warm_lanterns')) {
        mat.color.set('#ffd080');
        mat.emissive.set('#ffae42');
        mat.emissiveIntensity =
          environmentPreset === 'day'
            ? 0.35
            : lighting.practicalLightIntensity * 2.4;
        mat.needsUpdate = true;
      } else if (lower.includes('roof') || lower.includes('canopy')) {
        applyPbrMaps(mat, 'corrugatedRoofRust', 0.055);
      } else {
        applyPbrMaps(mat, 'woodTimber', 0.045);
      }
    });
  }, [environmentPreset, isClay, lighting, root]);

  useEffect(() => () => clonedMaterials.forEach((m) => m.dispose()), [clonedMaterials]);

  return <primitive object={root} position={position} rotation={[0, rotationY, 0]} />;
}

export function RiverBridgeGlbAsset({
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
  const { scene } = useGLTF(PHASE03_GLB_URLS.bridge_river_truss_01);
  const isClay = grayboxMode === 'clay';
  const lighting = LIGHTING_PRESETS[environmentPreset];

  const { root, clonedMaterials } = useMemo(
    () => cloneSceneWithClonedMaterials(scene),
    [scene],
  );

  useEffect(() => {
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mat = node.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      if (isClay) {
        applyClayOverride(mat, true);
        return;
      }
      const lower = node.name.toLowerCase();
      if (lower.startsWith('bridge_accent')) {
        // Signature magenta-violet luminous bridge edge strip from referensi Asset 05
        mat.color.set('#f0abfc');
        mat.emissive.set('#e879f9');
        mat.emissiveIntensity =
          lighting.practicalLightIntensity > 0
            ? lighting.practicalLightIntensity * 1.95
            : 0.22;
        mat.needsUpdate = true;
      } else if (lower.includes('deck') || lower.includes('road')) {
        applyPbrMaps(mat, 'wetAsphalt', 0.03);
      } else {
        applyPbrMaps(mat, 'galvanizedSteel', 0.03);
      }
    });
  }, [isClay, lighting, root]);

  useEffect(() => () => clonedMaterials.forEach((m) => m.dispose()), [clonedMaterials]);

  return <primitive object={root} position={position} rotation={[0, rotationY, 0]} />;
}

export function TrafficSignalGlbAsset({
  position,
  rotationY = 0,
  signalPhase = 'green',
  environmentPreset,
  grayboxMode,
}: {
  position: [number, number, number];
  rotationY?: number;
  signalPhase?: 'green' | 'red';
  environmentPreset: EnvironmentPreset;
  grayboxMode: GrayboxRenderMode;
}) {
  const { scene } = useGLTF(PHASE03_GLB_URLS.prop_traffic_signal_01);
  const isClay = grayboxMode === 'clay';
  const emissiveBoost = environmentPreset === 'day' ? 0.75 : 2.1;

  const { root, clonedMaterials } = useMemo(
    () => cloneSceneWithClonedMaterials(scene),
    [scene],
  );

  useEffect(() => {
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mat = node.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      if (isClay) {
        applyClayOverride(mat, true);
        return;
      }
      if (node.name.startsWith('lens_red')) {
        mat.emissiveIntensity = signalPhase === 'red' ? emissiveBoost : 0.08;
        mat.needsUpdate = true;
      } else if (node.name.startsWith('lens_amber')) {
        mat.emissiveIntensity = 0.08;
        mat.needsUpdate = true;
      } else if (node.name.startsWith('lens_green')) {
        mat.emissiveIntensity = signalPhase === 'green' ? emissiveBoost : 0.08;
        mat.needsUpdate = true;
      } else {
        applyPbrMaps(mat, 'galvanizedSteel', 0.02);
      }
    });
  }, [emissiveBoost, isClay, root, signalPhase]);

  useEffect(() => () => clonedMaterials.forEach((m) => m.dispose()), [clonedMaterials]);

  return <primitive object={root} position={position} rotation={[0, rotationY, 0]} />;
}

export function StaticModularGlbAsset({
  assetId,
  position,
  rotationY = 0,
  scale = 1,
  grayboxMode,
}: {
  assetId: AssetId;
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
  grayboxMode: GrayboxRenderMode;
}) {
  const { scene } = useGLTF(PHASE03_GLB_URLS[assetId]);
  const isClay = grayboxMode === 'clay';

  const { root, clonedMaterials } = useMemo(
    () => cloneSceneWithClonedMaterials(scene),
    [scene],
  );

  useEffect(() => {
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mat = node.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      if (isClay) {
        applyClayOverride(mat);
      } else if (assetId.startsWith('tree_')) {
        const lower = node.name.toLowerCase();
        if (lower.includes('trunk') || lower.includes('bark') || lower.includes('stem')) {
          applyPbrMaps(mat, 'foliageBark', 0.05);
        } else {
          applyPbrMaps(mat, 'foliageLeaf', 0.04);
        }
      } else {
        applyPbrMaps(mat, 'galvanizedSteel', 0.025);
      }
    });
  }, [assetId, isClay, root]);

  useEffect(() => () => clonedMaterials.forEach((m) => m.dispose()), [clonedMaterials]);

  return (
    <primitive
      object={root}
      position={position}
      rotation={[0, rotationY, 0]}
      scale={scale}
    />
  );
}

export function VehicleGlbAsset({
  assetId,
  bodyColor,
  isNight,
  grayboxMode,
}: {
  assetId:
    | 'vehicle_bus_barabai_01'
    | 'vehicle_sedan_city_01'
    | 'vehicle_bentor_barabai_01'
    | 'vehicle_kelotok_barabai_01';
  bodyColor?: string;
  isNight: boolean;
  grayboxMode: GrayboxRenderMode;
}) {
  const { scene } = useGLTF(PHASE03_GLB_URLS[assetId]);
  const isClay = grayboxMode === 'clay';

  const { root, clonedMaterials } = useMemo(
    () => cloneSceneWithClonedMaterials(scene, false),
    [scene],
  );

  useEffect(() => {
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mat = node.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;

      if (isClay) {
        applyClayOverride(mat, true);
        return;
      }

      const lower = node.name.toLowerCase();
      if (lower.includes('headlight')) {
        mat.color.set('#fff8dc');
        mat.emissive.set(isNight ? '#fff0bd' : '#000000');
        mat.emissiveIntensity = isNight ? 1.6 : 0;
        mat.needsUpdate = true;
      } else if (lower.includes('taillight')) {
        mat.color.set('#ef4444');
        mat.emissive.set(isNight ? '#ef4444' : '#000000');
        mat.emissiveIntensity = isNight ? 1.5 : 0;
        mat.needsUpdate = true;
      } else if (lower.includes('bus_windows')) {
        mat.emissive.set(isNight ? '#fde68a' : '#000000');
        mat.emissiveIntensity = isNight ? 0.65 : 0;
        mat.needsUpdate = true;
      } else if (lower.includes('bow_lantern')) {
        mat.color.set('#ffe49e');
        mat.emissive.set('#ffae42');
        mat.emissiveIntensity = isNight ? 1.4 : 0.2;
        mat.needsUpdate = true;
      } else if (lower.includes('accent')) {
        mat.emissive.set('#22d3ee');
        mat.emissiveIntensity = isNight ? 0.65 : 0.15;
        mat.needsUpdate = true;
      } else if (
        bodyColor &&
        (lower === 'car_body' || lower === 'car_cabin' || lower === 'bentor_body' || lower === 'bus_body')
      ) {
        mat.color.set(bodyColor);
        mat.needsUpdate = true;
      } else if (lower.includes('kelotok_hull') || lower.includes('kelotok_bench') || lower.includes('kelotok_post')) {
        applyPbrMaps(mat, 'woodTimber', 0.04);
      }
    });
  }, [bodyColor, isClay, isNight, root]);

  useEffect(() => () => clonedMaterials.forEach((m) => m.dispose()), [clonedMaterials]);

  return <primitive object={root} />;
}

export function TuguAnggangGlbAsset({
  position,
  rotationY = 0,
  scale = 1,
  environmentPreset,
  grayboxMode,
}: {
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
  environmentPreset: EnvironmentPreset;
  grayboxMode: GrayboxRenderMode;
}) {
  const { scene } = useGLTF(PHASE03_GLB_URLS.landmark_tugu_anggang_01);
  const isClay = grayboxMode === 'clay';
  const isDark = environmentPreset !== 'day';

  const { root, clonedMaterials } = useMemo(
    () => cloneSceneWithClonedMaterials(scene),
    [scene],
  );

  useEffect(() => {
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mat = node.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      if (isClay) {
        applyClayOverride(mat);
        return;
      }
      const lower = node.name.toLowerCase();
      if (
        lower.includes('plinth') ||
        lower.includes('capital') ||
        lower.includes('white_rim')
      ) {
        applyPbrMaps(mat, 'plasterWeathered', 0.02);
      } else if (
        lower.includes('lawn') ||
        lower.includes('hedge') ||
        lower.includes('cypress')
      ) {
        applyPbrMaps(mat, 'foliageLeaf', 0.03);
      } else if (lower.includes('gold') || lower.includes('talons')) {
        mat.emissive.set(isDark ? '#6b5018' : '#000000');
        mat.emissiveIntensity = isDark ? 0.18 : 0;
        mat.needsUpdate = true;
      }
    });
  }, [isClay, isDark, root]);

  useEffect(() => () => clonedMaterials.forEach((m) => m.dispose()), [clonedMaterials]);

  return (
    <primitive
      object={root}
      position={position}
      rotation={[0, rotationY, 0]}
      scale={scale}
    />
  );
}

export function RiverJettyGlbAsset({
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
  const { scene } = useGLTF(PHASE03_GLB_URLS.prop_river_jetty_01);
  const isClay = grayboxMode === 'clay';
  const practical = LIGHTING_PRESETS[environmentPreset].practicalLightIntensity;

  const { root, clonedMaterials } = useMemo(
    () => cloneSceneWithClonedMaterials(scene),
    [scene],
  );

  useEffect(() => {
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mat = node.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      if (isClay) {
        applyClayOverride(mat);
        return;
      }
      const lower = node.name.toLowerCase();
      if (lower.includes('dock_lantern')) {
        mat.color.set('#ffe299');
        mat.emissive.set('#ffae42');
        mat.emissiveIntensity = practical > 0 ? practical * 2.5 : 0.25;
        mat.needsUpdate = true;
      } else if (
        lower.includes('deck') ||
        lower.includes('gangway') ||
        lower.includes('bollard') ||
        lower.includes('post')
      ) {
        applyPbrMaps(mat, 'woodTimber', 0.045);
      } else if (lower.includes('charger')) {
        applyPbrMaps(mat, 'galvanizedSteel', 0.025);
      }
    });
  }, [isClay, practical, root]);

  useEffect(() => () => clonedMaterials.forEach((m) => m.dispose()), [clonedMaterials]);

  return <primitive object={root} position={position} rotation={[0, rotationY, 0]} />;
}

export function RiverBuoyGlbAsset({
  environmentPreset,
  grayboxMode,
}: {
  environmentPreset: EnvironmentPreset;
  grayboxMode: GrayboxRenderMode;
}) {
  const { scene } = useGLTF(PHASE03_GLB_URLS.prop_river_buoy_01);
  const isClay = grayboxMode === 'clay';
  const practical = LIGHTING_PRESETS[environmentPreset].practicalLightIntensity;

  const { root, clonedMaterials } = useMemo(
    () => cloneSceneWithClonedMaterials(scene, false),
    [scene],
  );

  useEffect(() => {
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mat = node.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      if (isClay) {
        applyClayOverride(mat, true);
        return;
      }
      if (node.name.toLowerCase().includes('beacon')) {
        mat.color.set('#67e8f9');
        mat.emissive.set('#22d3ee');
        mat.emissiveIntensity = practical > 0 ? practical * 2.8 : 0.45;
        mat.needsUpdate = true;
      }
    });
  }, [isClay, practical, root]);

  useEffect(() => () => clonedMaterials.forEach((m) => m.dispose()), [clonedMaterials]);

  return <primitive object={root} />;
}

export function RukoPitchedGlbAsset({
  position,
  rotationY = 0,
  scale = [1, 1, 1],
  wallColor,
  awningColor,
  environmentPreset,
  grayboxMode,
}: ShoplotShellGlbProps) {
  const { scene } = useGLTF(PHASE03_GLB_URLS.building_ruko_pitched_01);
  const isClay = grayboxMode === 'clay';
  const lighting = LIGHTING_PRESETS[environmentPreset];

  const { root, clonedMaterials } = useMemo(
    () => cloneSceneWithClonedMaterials(scene),
    [scene],
  );

  useEffect(() => {
    const shopGlow = getPbrTextureSet('shopInteriorGlow');
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mat = node.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      if (isClay) {
        applyClayOverride(mat);
        return;
      }
      const lower = node.name.toLowerCase();
      if (lower.startsWith('shoplot_shell')) {
        if (wallColor) mat.color.set(wallColor);
        applyPbrMaps(mat, 'plasterWeathered', 0.025);
      } else if (lower.startsWith('wood_trim')) {
        applyPbrMaps(mat, 'woodTimber', 0.035);
      } else if (lower.startsWith('upper_windows')) {
        clearPbrMaps(mat);
        mat.color.set('#1b2a3b');
        mat.emissive.set(lighting.practicalLightIntensity > 0 ? '#2b425c' : '#000000');
        mat.emissiveIntensity = lighting.practicalLightIntensity * 0.25;
        mat.roughness = 0.08;
        mat.metalness = 0.86;
        mat.needsUpdate = true;
      } else if (lower.startsWith('front_awning') || lower.includes('roof')) {
        if (lower.startsWith('front_awning') && awningColor) {
          mat.color.set(awningColor);
        }
        applyPbrMaps(mat, 'corrugatedRoofRust', 0.04);
      } else if (lower.startsWith('shopfront_glazing')) {
        mat.color.set('#ffffff');
        mat.map = shopGlow?.map ?? null;
        mat.emissive.set('#ffb86c');
        mat.emissiveMap = shopGlow?.emissiveMap ?? null;
        mat.emissiveIntensity =
          lighting.practicalLightIntensity > 0
            ? lighting.practicalLightIntensity * 0.85
            : 0.12;
        mat.roughness = 0.22;
        mat.metalness = 0.15;
        mat.needsUpdate = true;
      } else {
        applyPbrMaps(mat, 'plasterWeathered', 0.02);
      }
    });
  }, [awningColor, isClay, lighting, root, wallColor]);

  useEffect(() => () => clonedMaterials.forEach((m) => m.dispose()), [clonedMaterials]);

  return (
    <primitive
      object={root}
      position={position}
      rotation={[0, rotationY, 0]}
      scale={scale}
    />
  );
}

export function HouseBanjarStiltGlbAsset({
  position,
  rotationY = 0,
  scale = [1, 1, 1],
  environmentPreset,
  grayboxMode,
}: {
  position: [number, number, number];
  rotationY?: number;
  scale?: [number, number, number];
  environmentPreset: EnvironmentPreset;
  grayboxMode: GrayboxRenderMode;
}) {
  const { scene } = useGLTF(PHASE03_GLB_URLS.building_house_banjar_stilt_01);
  const isClay = grayboxMode === 'clay';
  const lighting = LIGHTING_PRESETS[environmentPreset];

  const { root, clonedMaterials } = useMemo(
    () => cloneSceneWithClonedMaterials(scene),
    [scene],
  );

  useEffect(() => {
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mat = node.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      if (isClay) {
        applyClayOverride(mat);
        return;
      }
      const lower = node.name.toLowerCase();
      if (lower.includes('roof')) {
        applyPbrMaps(mat, 'corrugatedRoofRust', 0.045);
      } else if (lower.includes('lantern')) {
        mat.emissive.set('#ffae42');
        mat.emissiveIntensity = lighting.practicalLightIntensity > 0 ? 2.0 : 0.2;
        mat.needsUpdate = true;
      } else if (lower.includes('window')) {
        mat.emissive.set('#ffb85c');
        mat.emissiveIntensity = lighting.practicalLightIntensity > 0 ? 0.65 : 0.1;
        mat.needsUpdate = true;
      } else {
        applyPbrMaps(mat, 'woodTimber', 0.045);
      }
    });
  }, [isClay, lighting, root]);

  useEffect(() => () => clonedMaterials.forEach((m) => m.dispose()), [clonedMaterials]);

  return (
    <primitive
      object={root}
      position={position}
      rotation={[0, rotationY, 0]}
      scale={scale}
    />
  );
}

export function PlnUtilityPoleGlbAsset({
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
  const { scene } = useGLTF(PHASE03_GLB_URLS.prop_utility_pole_pln_01);
  const isClay = grayboxMode === 'clay';
  const practical = LIGHTING_PRESETS[environmentPreset].practicalLightIntensity;

  const { root, clonedMaterials } = useMemo(
    () => cloneSceneWithClonedMaterials(scene, false),
    [scene],
  );

  useEffect(() => {
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mat = node.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      if (isClay) {
        applyClayOverride(mat, true);
        return;
      }
      const lower = node.name.toLowerCase();
      if (lower.includes('pole_led')) {
        mat.emissive.set('#22d3ee');
        mat.emissiveIntensity = practical > 0 ? practical * 2.4 : 0.4;
        mat.needsUpdate = true;
      } else if (lower.includes('shaft')) {
        applyPbrMaps(mat, 'plasterWeathered', 0.03);
      } else if (lower.includes('crossarm') || lower.includes('brace')) {
        applyPbrMaps(mat, 'galvanizedSteel', 0.02);
      }
    });
  }, [isClay, practical, root]);

  useEffect(() => () => clonedMaterials.forEach((m) => m.dispose()), [clonedMaterials]);

  return <primitive object={root} position={position} rotation={[0, rotationY, 0]} />;
}
