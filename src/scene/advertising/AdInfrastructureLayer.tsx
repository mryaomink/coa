import { useEffect, useMemo } from 'react';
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
    float lines = sin(vUv.y * 140.0) * 0.5 + 0.5;
    float scan = smoothstep(0.35, 0.95, lines) * 0.032;
    float sweepPos = fract(uTime * 0.14);
    float band = exp(-pow((vUv.y + vUv.x * 0.25 - sweepPos * 1.35) * 9.0, 2.0)) * 0.075;
    vec3 glow = vec3(0.55, 0.92, 1.0) * (scan + band) * uStrength;
    gl_FragColor = vec4(glow, (scan + band) * uStrength);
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

function SelectionOutline({
  slot,
  isSelected,
  isHovered,
}: {
  slot: AdSlotDefinition;
  isSelected: boolean;
  isHovered: boolean;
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

  if (!isSelected && !isHovered) {
    return null;
  }
  const color = isSelected ? '#38bdf8' : '#f8fafc';

  return (
    <lineSegments position={[0, centerY, 0]} geometry={edgesGeometry}>
      <lineBasicMaterial
        color={color}
        transparent
        opacity={isSelected ? 0.9 : 0.45}
      />
    </lineSegments>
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
          ? 0.95
          : environmentPreset === 'dusk'
            ? 0.65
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
      {AD_SLOT_CATALOG.filter((slot) => {
        const state = blockStates[slot.blockId as BlockId];
        return state === 'high';
      }).map((slot) => (
        <AdSlotInstance key={slot.slotId} slot={slot} />
      ))}
    </group>
  );
}
