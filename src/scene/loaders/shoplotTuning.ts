import type * as THREE from 'three';
import { getPbrTextureSet } from '../visual/pbrTextureFactory';
import { LIGHTING_PRESETS } from '../visual/visualTokens';
import type { EnvironmentPreset } from '../../types/app';
import { applyPbrMaps, clearPbrMaps } from './materialHelpers';

export interface TunableGlbPart {
  name: string;
  material: THREE.MeshStandardMaterial;
}

/**
 * Shared material tuning for the modular 2F shoplet shell (used by both the
 * standalone asset component and the GPU-instanced block collections).
 * In instanced mode, wall & awning colours are supplied per-instance via
 * InstancedMesh.instanceColor, so those material base colours are set white.
 */
export function tuneShoplotPart(
  part: TunableGlbPart,
  environmentPreset: EnvironmentPreset,
  instancedTint: boolean,
): void {
  const mat = part.material;
  const lighting = LIGHTING_PRESETS[environmentPreset];
  const shopGlow = getPbrTextureSet('shopInteriorGlow');
  const lower = part.name.toLowerCase();

  if (lower.startsWith('shoplot_shell')) {
    if (instancedTint) mat.color.set('#ffffff');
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
    if (instancedTint && lower.startsWith('front_awning')) {
      mat.color.set('#ffffff');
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
}

export function tuneRukoPitchedPart(
  part: TunableGlbPart,
  environmentPreset: EnvironmentPreset,
  instancedTint: boolean,
): void {
  const mat = part.material;
  const lighting = LIGHTING_PRESETS[environmentPreset];
  const shopGlow = getPbrTextureSet('shopInteriorGlow');
  const lower = part.name.toLowerCase();

  if (lower.startsWith('shoplot_shell')) {
    if (instancedTint) mat.color.set('#ffffff');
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
    if (instancedTint && lower.startsWith('front_awning')) {
      mat.color.set('#ffffff');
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
  } else if (lower.startsWith('shoplot_trim')) {
    applyPbrMaps(mat, 'plasterWeathered', 0.02);
  } else {
    applyPbrMaps(mat, 'plasterWeathered', 0.02);
  }
}
