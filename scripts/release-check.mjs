import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');

const MAX_TOTAL_GLB_BYTES = 2300 * 1024; // 2.3 MB budget across all 23 detailed GLBs
const MAX_APP_ENTRY_RAW_BYTES = 195 * 1024; // 195 KB raw budget for app entry chunk
const EXPECTED_BLOCKS = 3;

function fail(message) {
  console.error(`[RELEASE CHECK FAILED] ${message}`);
  process.exit(1);
}

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

// 1. Package runtime boundary audit
const pkg = JSON.parse(
  fs.readFileSync(path.join(PROJECT_ROOT, 'package.json'), 'utf8'),
);
for (const dep of Object.keys(pkg.dependencies ?? {})) {
  if (/sculta|blender|geomeshy/i.test(dep)) {
    fail(`Forbidden runtime dependency in package.json: ${dep}`);
  }
}

// 2. Asset manifest & GLB budget check
const assetManifestPath = path.join(
  PROJECT_ROOT,
  'public/assets/asset-manifest.json',
);
const assetManifest = JSON.parse(fs.readFileSync(assetManifestPath, 'utf8'));

if (
  assetManifest.runtimeBoundary?.requiresScultaAtRuntime !== false ||
  assetManifest.runtimeBoundary?.requiresBlenderAtRuntime !== false
) {
  fail('asset-manifest.json runtimeBoundary check failed.');
}

let totalGlbBytes = 0;
for (const asset of assetManifest.assets) {
  const diskPath = path.join(PROJECT_ROOT, 'public', asset.file);
  if (!fs.existsSync(diskPath)) {
    fail(`Missing GLB on disk: ${asset.file}`);
  }
  const buf = fs.readFileSync(diskPath);
  if (buf.byteLength !== asset.fileSizeBytes) {
    fail(
      `GLB size mismatch for ${asset.id}: manifest=${asset.fileSizeBytes}, disk=${buf.byteLength}`,
    );
  }
  if (buf.readUInt32LE(0) !== 0x46546c67 || buf.readUInt32LE(4) !== 2) {
    fail(`Invalid glTF 2.0 binary header in ${asset.id}`);
  }
  totalGlbBytes += buf.byteLength;
}

if (totalGlbBytes > MAX_TOTAL_GLB_BYTES) {
  fail(
    `Total GLB size ${formatKb(totalGlbBytes)} exceeds budget ${formatKb(MAX_TOTAL_GLB_BYTES)}.`,
  );
}

// 3. District manifest & non-GIS provenance check
const districtManifestPath = path.join(
  PROJECT_ROOT,
  'public/assets/district-manifest.json',
);
const districtManifest = JSON.parse(
  fs.readFileSync(districtManifestPath, 'utf8'),
);

if (districtManifest.geographicFidelity !== 'STYLIZED_CONCEPT_NON_GIS') {
  fail(
    `Unexpected geographicFidelity: ${districtManifest.geographicFidelity} (must be STYLIZED_CONCEPT_NON_GIS).`,
  );
}
if (!Array.isArray(districtManifest.blocks) || districtManifest.blocks.length !== EXPECTED_BLOCKS) {
  fail(
    `Expected ${EXPECTED_BLOCKS} district blocks, found ${districtManifest.blocks?.length ?? 0}.`,
  );
}

// 4. Production dist/ bundle & code-splitting checks
const distDir = path.join(PROJECT_ROOT, 'dist');
const distIndexPath = path.join(distDir, 'index.html');
const distAssetsDir = path.join(distDir, 'assets');

if (!fs.existsSync(distIndexPath) || !fs.existsSync(distAssetsDir)) {
  fail('Production build dist/ not found. Run "npm run build" before release:check.');
}

const jsFiles = fs
  .readdirSync(distAssetsDir)
  .filter((name) => name.endsWith('.js'))
  .sort();

const cssFiles = fs
  .readdirSync(distAssetsDir)
  .filter((name) => name.endsWith('.css'))
  .sort();

const appEntryChunk = jsFiles.find((f) => /^index-.*\.js$/.test(f));
const lazyPlatformChunk = jsFiles.find((f) =>
  /CampaignPlatformDrawer-.*\.js$/.test(f),
);
const vendorThreeChunk = jsFiles.find((f) => /^vendor-three-.*\.js$/.test(f));
const vendorR3fChunk = jsFiles.find((f) => /^vendor-r3f-.*\.js$/.test(f));
const vendorReactChunk = jsFiles.find((f) => /^vendor-react-.*\.js$/.test(f));

if (!appEntryChunk) fail('Missing main app entry chunk (index-*.js) in dist/assets.');
if (!lazyPlatformChunk) {
  fail(
    'CampaignPlatformDrawer lazy chunk not split from main bundle. Verify React.lazy() wiring.',
  );
}
if (!vendorThreeChunk || !vendorR3fChunk || !vendorReactChunk) {
  fail('Missing expected manual vendor chunks (vendor-three, vendor-r3f, vendor-react).');
}

const chunkMetrics = [];
let totalJsRaw = 0;
let totalJsGzip = 0;

for (const file of jsFiles) {
  const fullPath = path.join(distAssetsDir, file);
  const buf = fs.readFileSync(fullPath);
  const gzipBytes = zlib.gzipSync(buf, { level: 9 }).byteLength;
  totalJsRaw += buf.byteLength;
  totalJsGzip += gzipBytes;

  // Ensure production-only tools never leak into browser bundles
  const text = buf.toString('utf8');
  if (/\bbpy\.ops\b|\bsculta-mcp\b|\bgeomeshy\b/i.test(text)) {
    fail(`Forbidden production-tool reference detected inside built bundle: ${file}`);
  }

  chunkMetrics.push({
    file,
    rawBytes: buf.byteLength,
    gzipBytes,
  });
}

const appEntryMetric = chunkMetrics.find((c) => c.file === appEntryChunk);
if (appEntryMetric.rawBytes > MAX_APP_ENTRY_RAW_BYTES) {
  fail(
    `App entry chunk ${appEntryChunk} is ${formatKb(appEntryMetric.rawBytes)}, exceeding ${formatKb(MAX_APP_ENTRY_RAW_BYTES)} budget.`,
  );
}

let totalCssRaw = 0;
let totalCssGzip = 0;
for (const file of cssFiles) {
  const buf = fs.readFileSync(path.join(distAssetsDir, file));
  totalCssRaw += buf.byteLength;
  totalCssGzip += zlib.gzipSync(buf, { level: 9 }).byteLength;
}

console.log('=== City of Advertising (COA) v1.0 Release Gate Check ===');
console.log(
  `[PASS] Runtime dependencies: ${Object.keys(pkg.dependencies ?? {}).length} packages (0 Sculta/Blender/GeoMeshy deps)`,
);
console.log(
  `[PASS] Shared GLB payload: ${assetManifest.assets.length} files, ${formatKb(totalGlbBytes)} total (budget <= ${formatKb(MAX_TOTAL_GLB_BYTES)})`,
);
console.log(
  `[PASS] District manifest: ${districtManifest.blocks.length} blocks, fidelity=${districtManifest.geographicFidelity}`,
);
console.log(
  `[PASS] Lazy split verified: ${lazyPlatformChunk} (${formatKb(chunkMetrics.find((c) => c.file === lazyPlatformChunk).rawBytes)} raw)`,
);
console.log('--- JS/CSS Bundle Breakdown ---');
for (const c of chunkMetrics) {
  console.log(
    `  ${c.file.padEnd(42)} raw=${formatKb(c.rawBytes).padStart(9)}  gzip=${formatKb(c.gzipBytes).padStart(8)}`,
  );
}
console.log(
  `  CSS (${cssFiles.length} file${cssFiles.length === 1 ? '' : 's'})${' '.repeat(31)} raw=${formatKb(totalCssRaw).padStart(9)}  gzip=${formatKb(totalCssGzip).padStart(8)}`,
);
console.log(
  `[PASS] App entry chunk (${appEntryChunk}): ${formatKb(appEntryMetric.rawBytes)} raw / ${formatKb(appEntryMetric.gzipBytes)} gzip (budget <= ${formatKb(MAX_APP_ENTRY_RAW_BYTES)})`,
);
console.log(
  `[PASS] Total JS: ${formatKb(totalJsRaw)} raw / ${formatKb(totalJsGzip)} gzip`,
);
console.log('=== ALL RELEASE CHECKS PASSED ===');
