import * as THREE from 'three';

export interface MergedGlbPart {
  name: string;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

/**
 * Semantic keywords used to pick a representative node name when several
 * same-material primitives are merged. Material tuning hooks match on node
 * names, so representative names are chosen to keep tuned behaviours stable.
 */
const NAME_PRIORITY_TOKENS: readonly string[] = [
  'screen_',
  'base_trim',
  'wifi_emitter_cap',
  'lens_',
  'shopfront',
  'shop_bay',
  'eave_trim',
  'upper_windows',
  'front_awning',
  'shoplot_shell',
  'shoplot_trim',
  'wood_trim',
  'warm_lanterns',
  'dock_lantern',
  'bow_lantern',
  'beacon',
  'pole_led',
  'headlight',
  'taillight',
  'bus_windows',
  'lamp_lens',
  'accent',
  'body',
  'cabin',
  'windshield',
  'white_rim',
  'plinth',
  'capital',
  'lawn',
  'hedge',
  'cypress',
  'gold',
  'talons',
  'lantern',
  'window',
  'roof',
  'solar',
  'steel',
  'wood',
  'timber',
  'crossarm',
  'brace',
  'shaft',
  'deck',
  'road',
  'canopy',
];

function pickRepresentativeName(names: string[]): string {
  if (names.length === 1) return names[0];
  let best = names[0];
  let bestScore = Number.POSITIVE_INFINITY;
  for (const name of names) {
    const lower = name.toLowerCase();
    let score = Number.POSITIVE_INFINITY;
    for (let i = 0; i < NAME_PRIORITY_TOKENS.length; i += 1) {
      if (lower.includes(NAME_PRIORITY_TOKENS[i])) {
        score = i;
        break;
      }
    }
    if (score < bestScore) {
      bestScore = score;
      best = name;
    }
  }
  return best;
}

/**
 * Compact indexed geometry merge for the attribute layout used by all COA
 * GLBs (POSITION + NORMAL + TEXCOORD_0). Avoids pulling in heavy utilities
 * while collapsing dozens of exported primitives into one mesh per material.
 */
function mergeTransformedGeometries(
  geometries: THREE.BufferGeometry[],
): THREE.BufferGeometry | null {
  if (geometries.length === 0) return null;
  if (geometries.length === 1) return geometries[0];

  let totalVertices = 0;
  let totalIndices = 0;
  let hasUv = true;
  let hasNormal = true;

  for (const geo of geometries) {
    const pos = geo.getAttribute('position');
    if (!pos) return null;
    if (!geo.getAttribute('normal')) hasNormal = false;
    if (!geo.getAttribute('uv')) hasUv = false;
    const idx = geo.getIndex();
    totalVertices += pos.count;
    totalIndices += idx ? idx.count : pos.count;
  }

  const positions = new Float32Array(totalVertices * 3);
  const normals = hasNormal ? new Float32Array(totalVertices * 3) : null;
  const uvs = hasUv ? new Float32Array(totalVertices * 2) : null;
  const indices = new Uint32Array(totalIndices);

  let vertexOffset = 0;
  let indexOffset = 0;
  for (const geo of geometries) {
    const pos = geo.getAttribute('position');
    const nor = geo.getAttribute('normal');
    const uv = geo.getAttribute('uv');
    const idx = geo.getIndex();

    positions.set(pos.array as Float32Array, vertexOffset * 3);
    if (normals && nor) {
      normals.set(nor.array as Float32Array, vertexOffset * 3);
    }
    if (uvs && uv) {
      uvs.set(uv.array as Float32Array, vertexOffset * 2);
    }

    const count = idx ? idx.count : pos.count;
    for (let i = 0; i < count; i += 1) {
      const value = idx ? idx.getX(i) : i;
      indices[indexOffset + i] = value + vertexOffset;
    }
    vertexOffset += pos.count;
    indexOffset += count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  if (normals) {
    merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  } else {
    merged.computeVertexNormals();
  }
  if (uvs) {
    merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Merges primitive geometries with per-piece matrices applied. Takes ownership
 * of the input geometries and disposes them after merging.
 */
export function mergeGeometriesWithMatrices(
  entries: ReadonlyArray<{ geometry: THREE.BufferGeometry; matrix: THREE.Matrix4 }>,
): THREE.BufferGeometry | null {
  if (entries.length === 0) return null;
  const transformed = entries.map(({ geometry, matrix }) => {
    const geo = geometry.clone();
    geo.applyMatrix4(matrix);
    geometry.dispose();
    return geo;
  });
  if (transformed.length === 1) {
    return transformed[0];
  }
  const merged = mergeTransformedGeometries(transformed);
  if (merged) {
    transformed.forEach((geo) => geo.dispose());
    return merged;
  }
  // Defensive: keep the first transformed geometry if merge layout unsupported.
  transformed.slice(1).forEach((geo) => geo.dispose());
  return transformed[0];
}

const mergedPartsCache = new WeakMap<THREE.Object3D, MergedGlbPart[]>();

interface RawPart {
  name: string;
  geometry: THREE.BufferGeometry;
  matrixWorld: THREE.Matrix4;
  material: THREE.Material;
  attrsKey: string;
}

/**
 * Collapses a cached glTF scene into one mesh per shared material (preserving
 * per-node material tuning semantics through representative node names).
 * The result is cached per source scene so all cloned instances share merged
 * geometries and only clone materials.
 */
export function getMergedGlbParts(source: THREE.Object3D): MergedGlbPart[] {
  const cached = mergedPartsCache.get(source);
  if (cached) return cached;

  source.updateMatrixWorld(true);

  const groups = new Map<string, RawPart[]>();
  source.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const material = Array.isArray(node.material)
      ? node.material[0]
      : node.material;
    if (!material) return;
    const geometry = node.geometry as THREE.BufferGeometry;
    if (!geometry || !geometry.getAttribute('position')) return;
    const attrsKey = Object.keys(geometry.attributes).sort().join(',');
    const indexedKey = geometry.getIndex() ? 'i' : 'n';
    const key = `${material.uuid}|${attrsKey}|${indexedKey}`;
    const list = groups.get(key);
    const part: RawPart = {
      name: node.name || `mesh_${groups.size}`,
      geometry,
      matrixWorld: node.matrixWorld.clone(),
      material,
      attrsKey,
    };
    if (list) {
      list.push(part);
    } else {
      groups.set(key, [part]);
    }
  });

  const mergedParts: MergedGlbPart[] = [];
  for (const rawParts of groups.values()) {
    if (rawParts.length === 1) {
      const only = rawParts[0];
      const geo = only.geometry.clone();
      geo.applyMatrix4(only.matrixWorld);
      mergedParts.push({
        name: only.name,
        geometry: geo,
        material: only.material,
      });
      continue;
    }

    const transformed = rawParts.map((raw) => {
      const geo = raw.geometry.clone();
      geo.applyMatrix4(raw.matrixWorld);
      return geo;
    });

    const supportsMerge =
      !rawParts.some((raw) => !raw.attrsKey.includes('position')) &&
      rawParts.every((raw) => !raw.attrsKey.includes('color'));
    const mergedGeometry = supportsMerge
      ? mergeTransformedGeometries(transformed)
      : null;

    if (mergedGeometry && rawParts.length > 1) {
      transformed.forEach((geo) => geo.dispose());
      mergedParts.push({
        name: pickRepresentativeName(rawParts.map((p) => p.name)),
        geometry: mergedGeometry,
        material: rawParts[0].material,
      });
    } else {
      // Defensive fallback: keep primitives separate if merge is unsupported.
      rawParts.forEach((raw, idx) => {
        mergedParts.push({
          name: raw.name,
          geometry: transformed[idx],
          material: raw.material,
        });
      });
    }
  }

  mergedPartsCache.set(source, mergedParts);
  return mergedParts;
}
