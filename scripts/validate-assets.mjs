import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(PROJECT_ROOT, 'public/assets/asset-manifest.json');

const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

if (
  manifest.runtimeBoundary?.requiresScultaAtRuntime !== false ||
  manifest.runtimeBoundary?.requiresBlenderAtRuntime !== false
) {
  throw new Error('Runtime boundary violation: production tools must not be required at runtime.');
}

const pkg = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'package.json'), 'utf8'));
for (const dep of Object.keys(pkg.dependencies ?? {})) {
  if (/sculta|blender|geomeshy/i.test(dep)) {
    throw new Error(`Forbidden runtime dependency detected in package.json: ${dep}`);
  }
}

let validated = 0;
for (const asset of manifest.assets) {
  const diskPath = path.join(PROJECT_ROOT, 'public', asset.file);
  if (!fs.existsSync(diskPath)) {
    throw new Error(`Missing GLB file: ${diskPath}`);
  }

  const buf = fs.readFileSync(diskPath);
  if (buf.byteLength !== asset.fileSizeBytes) {
    throw new Error(
      `Size mismatch for ${asset.id}: manifest=${asset.fileSizeBytes}, disk=${buf.byteLength}`,
    );
  }

  const magic = buf.readUInt32LE(0);
  const version = buf.readUInt32LE(4);
  const declaredLen = buf.readUInt32LE(8);
  const jsonLen = buf.readUInt32LE(12);
  const jsonType = buf.readUInt32LE(16);

  if (magic !== 0x46546c67 || version !== 2 || declaredLen !== buf.byteLength || jsonType !== 0x4e4f534a) {
    throw new Error(`Invalid GLB header/chunk in ${asset.id}`);
  }

  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  if (!Array.isArray(gltf.meshes) || gltf.meshes.length === 0) {
    throw new Error(`No meshes found in ${asset.id}`);
  }
  if (!Array.isArray(gltf.materials) || gltf.materials.length === 0) {
    throw new Error(`No materials found in ${asset.id}`);
  }

  for (const mesh of gltf.meshes) {
    for (const prim of mesh.primitives ?? []) {
      if (
        prim.attributes?.POSITION === undefined ||
        prim.attributes?.NORMAL === undefined ||
        prim.attributes?.TEXCOORD_0 === undefined
      ) {
        throw new Error(`Mesh "${mesh.name}" in ${asset.id} is missing POSITION/NORMAL/TEXCOORD_0`);
      }
    }
  }

  validated += 1;
  console.log(
    `[OK] ${asset.id} (${buf.byteLength} bytes, ${gltf.meshes.length} meshes, ${gltf.materials.length} mats, UVs verified)`,
  );
}

console.log(`Validated ${validated}/${manifest.assets.length} GLB assets + manifest contract.`);
