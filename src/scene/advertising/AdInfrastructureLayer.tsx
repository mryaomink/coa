import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import {
  resolveSlotDisplay,
  useAdvertisingStore,
} from '../../stores/useAdvertisingStore';
import { useAppStore } from '../../stores/useAppStore';
import { useCameraStore } from '../../stores/useCameraStore';
import { useCityStore } from '../../stores/useCityStore';
import type { BlockId } from '../city/districtManifest';
import type { AdSlotDefinition } from '../../types/advertising';
import {
  FacadeSignGraybox,
  RooftopBillboardGraybox,
  SidewalkKioskGraybox,
} from '../graybox/AdGrayboxStructures';
import {
  KioskGlbAsset,
  RoadsideBillboardGlbAsset,
  RooftopBillboardGlbAsset,
  SafeGlbMount,
} from '../loaders/HybridAssetModels';
import { AD_SLOT_CATALOG } from './adSlotCatalog';

const SCANLINE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SCANLINE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uStrength;
  varying vec2 vUv;

  void main() {
    // LED sub-pixel rows + dot-matrix columns
    float rows = sin(vUv.y * 170.0) * 0.5 + 0.5;
    float cols = sin(vUv.x * 260.0) * 0.5 + 0.5;
    float pixel = smoothstep(0.2, 0.9, rows) * (0.58 + 0.42 * smoothstep(0.35, 0.9, cols));
    float scan = pixel * 0.042;
    // Slow diagonal refresh sweep across the panel
    float sweepPos = fract(uTime * 0.16);
    float band = exp(-pow((vUv.y + vUv.x * 0.22 - sweepPos * 1.3) * 8.0, 2.0)) * 0.1;
    // Soft inner edge glow framing the emissive glass
    float edge = (pow(abs(vUv.x - 0.5) * 2.0, 3.0) + pow(abs(vUv.y - 0.5) * 2.0, 3.0)) * 0.038;
    vec3 glow = vec3(0.58, 0.93, 1.0) * (scan + band + edge) * uStrength;
    gl_FragColor = vec4(glow, (scan + band + edge) * uStrength);
  }
`;

const sharedScanlineMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uStrength: { value: 0 },
  },
  vertexShader: SCANLINE_VERTEX_SHADER,
  fragmentShader: SCANLINE_FRAGMENT_SHADER,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});

function ScreenScanlineOverlay({ slot }: { slot: AdSlotDefinition }) {
  const environmentPreset = useAppStore((s) => s.environmentPreset);
  const grayboxMode = useAppStore((s) => s.grayboxMode);
  const active = environmentPreset !== 'day' && grayboxMode !== 'clay';

  if (!active) {
    return null;
  }

  const { width, height, depth = 0.24 } = slot.dimensionsMeters;
  let cy = 0;
  let zOff = depth * 0.5 + 0.03;
  let w = width * 0.96;
  let h = height * 0.94;

  if (slot.format === 'rooftop_billboard') {
    cy = 4.7 * (height / 5.2);
    zOff = 0.27;
  } else if (slot.format === 'roadside_billboard') {
    cy = 3.6 + height / 2;
    zOff = 0.25;
  } else if (slot.format === 'kiosk_vertical') {
    cy = height * 0.56;
    zOff = depth * 0.5 + 0.03;
    w = width * 0.88;
    h = height * 0.62;
  }

  return (
    <mesh
      position={[0, cy, zOff]}
      material={sharedScanlineMaterial}
      raycast={() => null}
    >
      <planeGeometry args={[w, h]} />
    </mesh>
  );
}

// --- Shared additive glow & floating label helpers (dependency-free) ---

let cachedRadialGlowTexture: THREE.CanvasTexture | null = null;

function getRadialGlowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedRadialGlowTexture) return cachedRadialGlowTexture;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.04,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0, 'rgba(255,255,255,0.92)');
  grad.addColorStop(0.42, 'rgba(255,255,255,0.42)');
  grad.addColorStop(0.75, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedRadialGlowTexture = tex;
  return tex;
}

const labelTextureCache = new Map<string, THREE.CanvasTexture | null>();

function getSlotLabelTexture(
  title: string,
  subtitle: string,
  accentColor: string,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const key = `${title}|${subtitle}|${accentColor}`;
  const existing = labelTextureCache.get(key);
  if (existing !== undefined) return existing;

  const width = 640;
  const height = 152;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    labelTextureCache.set(key, null);
    return null;
  }

  // Rounded dark glass pill
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(7, 13, 24, 0.9)';
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(8, 12, width - 16, height - 24, 44);
  ctx.fill();
  ctx.stroke();

  // Accent status LED
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(56, height / 2, 14, 0, Math.PI * 2);
  ctx.fill();

  // Title (fit to width)
  let titleSize = 52;
  const maxTitleW = width - 150;
  while (titleSize > 22) {
    ctx.font = `800 ${titleSize}px Inter, system-ui, -apple-system, sans-serif`;
    if (ctx.measureText(title).width <= maxTitleW) break;
    titleSize -= 3;
  }
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 92, 58, maxTitleW);

  // Subtitle (format + interaction hint)
  ctx.fillStyle = accentColor;
  ctx.font = `700 28px Inter, system-ui, -apple-system, sans-serif`;
  ctx.fillText(subtitle.toUpperCase(), 92, 108, maxTitleW);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  labelTextureCache.set(key, tex);
  return tex;
}

function getScreenFaceLayout(slot: AdSlotDefinition) {
  const { width, height, depth = 0.24 } = slot.dimensionsMeters;
  if (slot.format === 'rooftop_billboard') {
    return {
      cy: 4.7 * (height / 5.2),
      zOff: 0.3,
      w: width,
      h: height,
    };
  }
  if (slot.format === 'roadside_billboard') {
    return { cy: 3.6 + height / 2, zOff: 0.29, w: width, h: height };
  }
  if (slot.format === 'kiosk_vertical') {
    return {
      cy: height * 0.56,
      zOff: depth * 0.5 + 0.06,
      w: width * 0.88,
      h: height * 0.62,
    };
  }
  return { cy: 0, zOff: depth * 0.5 + 0.05, w: width * 0.94, h: height * 0.92 };
}

function SelectionOutline({
  slot,
  isSelected,
  isHovered,
  accentColor,
}: {
  slot: AdSlotDefinition;
  isSelected: boolean;
  isHovered: boolean;
  accentColor: string;
}) {
  const { width, height, depth = 0.4 } = slot.dimensionsMeters;

  // Vertical center offset depends on format pivot
  let centerY = 0;
  let boxW = width + 0.28;
  let boxH = height + 0.28;
  let boxD = depth + 0.28;

  if (slot.format === 'rooftop_billboard') {
    centerY = 4.7 * (height / 5.2);
  } else if (slot.format === 'roadside_billboard') {
    centerY = 3.6 + height / 2;
  } else if (slot.format === 'kiosk_vertical') {
    centerY = height * 0.56;
    boxW = width + 0.22;
    boxH = height * 0.8 + 0.22;
    boxD = depth + 0.22;
  }

  // Clean perimeter-only edges (no diagonal triangle wireframe across display face)
  const edgesGeometry = useMemo(() => {
    const box = new THREE.BoxGeometry(boxW, boxH, boxD);
    const edges = new THREE.EdgesGeometry(box);
    box.dispose();
    return edges;
  }, [boxD, boxH, boxW]);

  useEffect(() => () => edgesGeometry.dispose(), [edgesGeometry]);

  const glowTexture = useMemo(() => getRadialGlowTexture(), []);
  const labelTexture = useMemo(
    () =>
      isSelected || isHovered
        ? getSlotLabelTexture(slot.displayName, slot.formatLabel, accentColor)
        : null,
    [accentColor, isHovered, isSelected, slot.displayName, slot.formatLabel],
  );

  const lineMatRef = useRef<THREE.LineBasicMaterial>(null);
  const glowMatRef = useRef<THREE.MeshBasicMaterial>(null);

  useFrame(({ clock }) => {
    if (!isSelected && !isHovered) return;
    const pulse = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 3.1);
    if (lineMatRef.current) {
      lineMatRef.current.opacity = isSelected
        ? 0.7 + pulse * 0.28
        : 0.38 + pulse * 0.18;
    }
    if (glowMatRef.current) {
      glowMatRef.current.opacity = isSelected
        ? 0.46 + pulse * 0.18
        : 0.24 + pulse * 0.1;
    }
  });

  if (!isSelected && !isHovered) {
    return null;
  }
  const color = isSelected ? accentColor : '#f8fafc';
  const face = getScreenFaceLayout(slot);
  const labelWidth = Math.min(Math.max(boxW * 0.95, 3.4), 7.8);
  const labelY = centerY + boxH / 2 + 0.6;

  return (
    <group>
      {/* Soft additive glow bleeding off the lit screen face */}
      {glowTexture && (
        <mesh position={[0, centerY, face.zOff + 0.015]} renderOrder={3}>
          <planeGeometry args={[face.w * 1.24, face.h * 1.24]} />
          <meshBasicMaterial
            ref={glowMatRef}
            map={glowTexture}
            color={color}
            transparent
            opacity={isSelected ? 0.48 : 0.28}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
            toneMapped={false}
          />
        </mesh>
      )}

      {/* Pulsing perimeter outline */}
      <lineSegments position={[0, centerY, 0]} geometry={edgesGeometry}>
        <lineBasicMaterial
          ref={lineMatRef}
          color={color}
          transparent
          opacity={isSelected ? 0.9 : 0.5}
          depthWrite={false}
          toneMapped={false}
        />
      </lineSegments>

      {/* Floating label badge above the selected / hovered slot */}
      {labelTexture && (
        <sprite
          position={[0, labelY, 0]}
          scale={[labelWidth, labelWidth * (152 / 640), 1]}
          renderOrder={12}
        >
          <spriteMaterial
            map={labelTexture}
            transparent
            depthTest={false}
            depthWrite={false}
            opacity={isSelected ? 1 : 0.88}
            toneMapped={false}
          />
        </sprite>
      )}
    </group>
  );
}

/**
 * High-tier only: single-draw-call additive bloom field across every active ad
 * screen at dusk/night. Uses per-instance accent colour so each display bleeds
 * a subtle colour-matched halo onto the street without a post-processing pass.
 */
function AdScreenBloomField() {
  const qualityTier = useAppStore((s) => s.qualityTier);
  const environmentPreset = useAppStore((s) => s.environmentPreset);
  const grayboxMode = useAppStore((s) => s.grayboxMode);
  const blockStates = useCityStore((s) => s.blockStates);
  const assignments = useAdvertisingStore((s) => s.assignments);
  const campaigns = useAdvertisingStore((s) => s.campaigns);
  const previewCampaignId = useAdvertisingStore((s) => s.previewCampaignId);

  const active =
    qualityTier === 'high' &&
    environmentPreset !== 'day' &&
    grayboxMode !== 'clay';

  const slots = useMemo(
    () =>
      AD_SLOT_CATALOG.filter(
        (slot) => blockStates[slot.blockId as BlockId] === 'high',
      ),
    [blockStates],
  );

  const glowTexture = useMemo(() => getRadialGlowTexture(), []);
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const parent = new THREE.Object3D();
    const local = new THREE.Object3D();
    const color = new THREE.Color();

    slots.forEach((slot, idx) => {
      const override = assignments[slot.slotId];
      const display = resolveSlotDisplay(
        slot.slotId,
        override ? { [slot.slotId]: override } : {},
        campaigns,
        previewCampaignId,
      );
      const accent =
        display?.creative.accentColor ?? slot.defaultCreative.accentColor;
      const face = getScreenFaceLayout(slot);
      parent.position.set(...slot.position);
      parent.rotation.set(0, slot.rotationY, 0);
      parent.updateMatrix();
      local.position.set(0, face.cy, face.zOff + 0.02);
      local.rotation.set(0, 0, 0);
      local.scale.set(face.w * 1.32, face.h * 1.32, 1);
      local.updateMatrix();
      dummy.matrix.multiplyMatrices(parent.matrix, local.matrix);
      mesh.setMatrixAt(idx, dummy.matrix);
      mesh.setColorAt(idx, color.set(accent));
    });
    mesh.count = active ? slots.length : 0;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
    mesh.computeBoundingSphere();
  }, [active, assignments, campaigns, previewCampaignId, slots]);

  if (!active || slots.length === 0) {
    return null;
  }

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, slots.length]}
      frustumCulled={false}
      raycast={() => null}
      renderOrder={2}
    >
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        map={glowTexture}
        color="#ffffff"
        transparent
        opacity={0.5}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        side={THREE.DoubleSide}
        toneMapped={false}
      />
    </instancedMesh>
  );
}

function AdSlotInstance({ slot }: { slot: AdSlotDefinition }) {
  const environmentPreset = useAppStore((s) => s.environmentPreset);
  const grayboxMode = useAppStore((s) => s.grayboxMode);
  const useGlb = useAppStore((s) => s.assetSourceMode === 'glb');

  // Granular subscriptions: updates only when this slot's override or targeting campaign changes
  const override = useAdvertisingStore((s) => s.assignments[slot.slotId]);
  const campaigns = useAdvertisingStore((s) => s.campaigns);
  const previewCampaignId = useAdvertisingStore((s) => s.previewCampaignId);
  const isSelected = useAdvertisingStore(
    (s) => s.selectedSlotId === slot.slotId,
  );
  const isHovered = useAdvertisingStore((s) => s.hoveredSlotId === slot.slotId);
  const selectSlot = useAdvertisingStore((s) => s.selectSlot);
  const setHoveredSlot = useAdvertisingStore((s) => s.setHoveredSlot);

  const effectiveDisplay = resolveSlotDisplay(
    slot.slotId,
    override ? { [slot.slotId]: override } : {},
    campaigns,
    previewCampaignId,
  );
  const creative = effectiveDisplay?.creative ?? {
    ...slot.defaultCreative,
    updatedAt: 'default',
  };

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta > 5) {
      return;
    }
    selectSlot(slot.slotId, true);
    useCameraStore.getState().selectAdSlotEntity(slot.slotId);
  };

  const handlePointerOver = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    setHoveredSlot(slot.slotId);
  };

  const handlePointerOut = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    if (useAdvertisingStore.getState().hoveredSlotId === slot.slotId) {
      setHoveredSlot(null);
    }
  };

  const renderSlotVisual = () => {
    if (slot.format === 'rooftop_billboard') {
      const graybox = (
        <RooftopBillboardGraybox
          position={[0, 0, 0]}
          rotationY={0}
          title={creative.headline}
          subtitle={creative.subheadline}
          badge={creative.badge}
          accentColor={creative.accentColor}
          theme={creative.theme}
          imageDataUrl={creative.imageDataUrl}
          environmentPreset={environmentPreset}
          grayboxMode={grayboxMode}
        />
      );
      if (!useGlb) return graybox;
      const roofScale: [number, number, number] = [
        slot.dimensionsMeters.width / 10.0,
        slot.dimensionsMeters.height / 5.2,
        1,
      ];
      return (
        <SafeGlbMount fallback={graybox}>
          <RooftopBillboardGlbAsset
            position={[0, 0, 0]}
            rotationY={0}
            scale={roofScale}
            title={creative.headline}
            subtitle={creative.subheadline}
            badge={creative.badge}
            accentColor={creative.accentColor}
            theme={creative.theme}
            imageDataUrl={creative.imageDataUrl}
            environmentPreset={environmentPreset}
            grayboxMode={grayboxMode}
          />
        </SafeGlbMount>
      );
    }

    if (slot.format === 'roadside_billboard') {
      const fallback = (
        <group>
          <mesh position={[-1.55, 1.8, 0]} castShadow>
            <cylinderGeometry args={[0.2, 0.2, 3.6, 12]} />
            <meshStandardMaterial color="#47525e" metalness={0.78} roughness={0.48} />
          </mesh>
          <mesh position={[1.55, 1.8, 0]} castShadow>
            <cylinderGeometry args={[0.2, 0.2, 3.6, 12]} />
            <meshStandardMaterial color="#47525e" metalness={0.78} roughness={0.48} />
          </mesh>
          <FacadeSignGraybox
            position={[0, 5.3, 0]}
            rotationY={0}
            size={[6.4, 3.4, 0.42]}
            title={creative.headline}
            subtitle={creative.subheadline}
            badge={creative.badge}
            accentColor={creative.accentColor}
            theme={creative.theme}
            imageDataUrl={creative.imageDataUrl}
            environmentPreset={environmentPreset}
            grayboxMode={grayboxMode}
          />
        </group>
      );
      if (!useGlb) return fallback;
      return (
        <SafeGlbMount fallback={fallback}>
          <RoadsideBillboardGlbAsset
            position={[0, 0, 0]}
            rotationY={0}
            title={creative.headline}
            subtitle={creative.subheadline}
            badge={creative.badge}
            accentColor={creative.accentColor}
            theme={creative.theme}
            imageDataUrl={creative.imageDataUrl}
            environmentPreset={environmentPreset}
            grayboxMode={grayboxMode}
          />
        </SafeGlbMount>
      );
    }

    if (slot.format === 'kiosk_vertical') {
      const graybox = (
        <SidewalkKioskGraybox
          position={[0, 0, 0]}
          rotationY={0}
          title={creative.headline}
          subtitle={creative.subheadline}
          badge={creative.badge}
          accentColor={creative.accentColor}
          theme={creative.theme}
          imageDataUrl={creative.imageDataUrl}
          environmentPreset={environmentPreset}
          grayboxMode={grayboxMode}
        />
      );
      if (!useGlb) return graybox;
      return (
        <SafeGlbMount fallback={graybox}>
          <KioskGlbAsset
            position={[0, 0, 0]}
            rotationY={0}
            title={creative.headline}
            subtitle={creative.subheadline}
            badge={creative.badge}
            accentColor={creative.accentColor}
            theme={creative.theme}
            imageDataUrl={creative.imageDataUrl}
            environmentPreset={environmentPreset}
            grayboxMode={grayboxMode}
          />
        </SafeGlbMount>
      );
    }

    return (
      <FacadeSignGraybox
        position={[0, 0, 0]}
        rotationY={0}
        size={[
          slot.dimensionsMeters.width,
          slot.dimensionsMeters.height,
          slot.dimensionsMeters.depth ?? 0.24,
        ]}
        title={creative.headline}
        subtitle={creative.subheadline}
        badge={creative.badge}
        accentColor={creative.accentColor}
        theme={creative.theme}
        imageDataUrl={creative.imageDataUrl}
        environmentPreset={environmentPreset}
        grayboxMode={grayboxMode}
      />
    );
  };

  return (
    <group
      name={slot.slotId}
      position={slot.position}
      rotation={[0, slot.rotationY, 0]}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {renderSlotVisual()}
      <ScreenScanlineOverlay slot={slot} />
      <SelectionOutline
        slot={slot}
        isSelected={isSelected}
        isHovered={isHovered}
        accentColor={creative.accentColor}
      />
    </group>
  );
}

/**
 * Decoupled Phase 05 Advertising Infrastructure Layer.
 * Renders all 13 semantic ad slots independently of city building geometry so
 * creatives update live and persist to localStorage without rebuilding city meshes.
 */
export function AdInfrastructureLayer() {
  const hoveredSlotId = useAdvertisingStore((s) => s.hoveredSlotId);
  const blockStates = useCityStore((s) => s.blockStates);
  const environmentPreset = useAppStore((s) => s.environmentPreset);
  const grayboxMode = useAppStore((s) => s.grayboxMode);
  const livingAmbience = useAppStore((s) => s.livingAmbience);

  useEffect(() => {
    sharedScanlineMaterial.uniforms.uStrength.value =
      grayboxMode === 'clay'
        ? 0
        : environmentPreset === 'night'
          ? 1.08
          : environmentPreset === 'dusk'
            ? 0.78
            : 0;
  }, [environmentPreset, grayboxMode]);

  useFrame((_, delta) => {
    if (!livingAmbience || environmentPreset === 'day' || grayboxMode === 'clay') {
      return;
    }
    sharedScanlineMaterial.uniforms.uTime.value += Math.min(delta, 0.05);
  });

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.body.style.cursor = hoveredSlotId ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hoveredSlotId]);

  return (
    <group name="advertising_infrastructure_layer">
      <AdScreenBloomField />
      {AD_SLOT_CATALOG.filter((slot) => {
        const state = blockStates[slot.blockId as BlockId];
        return state === 'high';
      }).map((slot) => (
        <AdSlotInstance key={slot.slotId} slot={slot} />
      ))}
    </group>
  );
}
