import * as THREE from 'three';
import {
  getPbrTextureSet,
  type PbrMaterialKind,
} from '../visual/pbrTextureFactory';
import { MATERIAL_TOKENS } from '../visual/visualTokens';

export function applyPbrMaps(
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

export function clearPbrMaps(mat: THREE.MeshStandardMaterial) {
  mat.map = null;
  mat.roughnessMap = null;
  mat.bumpMap = null;
  mat.emissiveMap = null;
  mat.bumpScale = 0;
}

export function applyClayOverride(
  mat: THREE.MeshStandardMaterial,
  accent = false,
) {
  const token = accent ? MATERIAL_TOKENS.clayAccent : MATERIAL_TOKENS.clayBuilding;
  clearPbrMaps(mat);
  mat.color.set(token.color);
  mat.emissive.set('#000000');
  mat.emissiveIntensity = 0;
  mat.roughness = token.roughness;
  mat.metalness = token.metalness;
  mat.needsUpdate = true;
}
