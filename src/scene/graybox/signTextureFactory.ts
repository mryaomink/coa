import * as THREE from 'three';
import type { AdCreativeTheme } from '../../types/advertising';

export interface SignCardSpec {
  title: string;
  subtitle: string;
  badge: string;
  accentColor: string;
  theme?: AdCreativeTheme;
  backgroundColor?: string;
  imageDataUrl?: string;
  /** Physical display face width in meters (used for 1:1 pixel aspect ratio) */
  screenWidthMeters?: number;
  /** Physical display face height in meters (used for 1:1 pixel aspect ratio) */
  screenHeightMeters?: number;
  /** Set false when binding to glTF/GLB meshes (glTF UV origin is top-left) */
  flipY?: boolean;
}

export interface CanvasDimensions {
  width: number;
  height: number;
}

interface ThemeColors {
  bgStart: string;
  bgEnd: string;
  titleColor: string;
  subtitleColor: string;
  badgeTextColor: string;
}

const THEME_PALETTES: Record<AdCreativeTheme, ThemeColors> = {
  dark_navy: {
    bgStart: '#061022',
    bgEnd: '#132a4f',
    titleColor: '#f8fafc',
    subtitleColor: '#bae6fd',
    badgeTextColor: '#06101e',
  },
  tropical_emerald: {
    bgStart: '#051f19',
    bgEnd: '#0f4236',
    titleColor: '#f0fdf4',
    subtitleColor: '#a7f3d0',
    badgeTextColor: '#042414',
  },
  warm_sunset: {
    bgStart: '#260f19',
    bgEnd: '#4d2218',
    titleColor: '#fffbeb',
    subtitleColor: '#fde68a',
    badgeTextColor: '#1f0c08',
  },
  clean_light: {
    bgStart: '#f1f5f9',
    bgEnd: '#dbeafe',
    titleColor: '#0f172a',
    subtitleColor: '#334155',
    badgeTextColor: '#ffffff',
  },
};

/**
 * Computes crisp canvas pixel dimensions matching the exact 3D display face
 * aspect ratio so typography is never stretched or squashed.
 */
export function computeCanvasDimensions(
  screenWidthMeters: number,
  screenHeightMeters: number,
  maxDimension = 1024,
  minDimension = 160,
): CanvasDimensions {
  const safeW = Math.max(screenWidthMeters, 0.1);
  const safeH = Math.max(screenHeightMeters, 0.1);
  const aspect = safeW / safeH;

  if (aspect >= 1) {
    return {
      width: maxDimension,
      height: Math.max(minDimension, Math.round(maxDimension / aspect)),
    };
  }
  return {
    width: Math.max(minDimension, Math.round(maxDimension * aspect)),
    height: maxDimension,
  };
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxFontPx: number,
  minFontPx: number,
  weight: number,
): number {
  let size = Math.max(minFontPx, Math.floor(maxFontPx));
  while (size > minFontPx) {
    ctx.font = `${weight} ${size}px Inter, system-ui, -apple-system, sans-serif`;
    if (ctx.measureText(text).width <= maxWidth) {
      return size;
    }
    size -= 2;
  }
  return minFontPx;
}

/**
 * Subtle LED dot-matrix overlay so every generated screen reads as an
 * illuminated digital display rather than a flat printed poster.
 */
function paintLedPixelGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  minSide: number,
  alpha: number,
): void {
  const step = Math.max(6, Math.round(minSide * 0.024));
  ctx.save();
  ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
  for (let y = step * 0.5; y < height; y += step) {
    const row = Math.round(y / step);
    const offset = row % 2 === 0 ? 0 : step * 0.5;
    for (let x = offset + step * 0.5; x < width; x += step) {
      ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
    }
  }
  ctx.restore();
}

/** Banjar Sasirangan-inspired flowing parallel wave lines. */
function paintSasiranganWaves(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  minSide: number,
  accent: string,
  baseAlpha: number,
  yRatio = 0.84,
): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let line = 0; line < 4; line += 1) {
    ctx.strokeStyle = line % 2 === 0 ? accent : '#f8fafc';
    ctx.globalAlpha = baseAlpha * (1 - line * 0.16);
    ctx.lineWidth = Math.max(1.2, minSide * (0.006 - line * 0.0008));
    ctx.beginPath();
    const yBase = height * (yRatio + line * 0.032);
    const amp = minSide * (0.045 + line * 0.008);
    for (let x = 0; x <= width; x += Math.max(8, width / 48)) {
      const t = x / width;
      const y = yBase + Math.sin(t * Math.PI * 5 + line * 0.9) * amp;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Stylized silhouette of Barabai's Tugu Burung Anggang monument. */
function paintTuguAnggangSilhouette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  s: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.fillStyle = color;

  // Stepped plinth
  ctx.fillRect(-1.05 * s, -0.18 * s, 2.1 * s, 0.2 * s);
  ctx.fillRect(-0.76 * s, -0.42 * s, 1.52 * s, 0.26 * s);
  ctx.fillRect(-0.46 * s, -0.64 * s, 0.92 * s, 0.24 * s);

  // Tapered spire tower
  ctx.beginPath();
  ctx.moveTo(-0.26 * s, -0.64 * s);
  ctx.lineTo(0.26 * s, -0.64 * s);
  ctx.lineTo(0.12 * s, -2.42 * s);
  ctx.lineTo(-0.12 * s, -2.42 * s);
  ctx.closePath();
  ctx.fill();

  // Anggang bird wing crest
  ctx.beginPath();
  ctx.moveTo(0, -2.38 * s);
  ctx.quadraticCurveTo(-0.58 * s, -2.82 * s, -1.22 * s, -2.62 * s);
  ctx.quadraticCurveTo(-0.62 * s, -2.5 * s, -0.16 * s, -2.28 * s);
  ctx.lineTo(0.16 * s, -2.28 * s);
  ctx.quadraticCurveTo(0.62 * s, -2.5 * s, 1.22 * s, -2.62 * s);
  ctx.quadraticCurveTo(0.58 * s, -2.82 * s, 0, -2.38 * s);
  ctx.fill();

  // Crown orb
  ctx.beginPath();
  ctx.arc(0, -2.66 * s, 0.14 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Traditional South Kalimantan kelotok river taxi silhouette with water trails. */
function paintKelotokBoat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  hullColor: string,
  roofColor: string,
  waterColor: string,
): void {
  ctx.save();
  // Hull
  ctx.fillStyle = hullColor;
  ctx.beginPath();
  ctx.moveTo(x - 1.15 * s, y);
  ctx.quadraticCurveTo(x - 0.85 * s, y + 0.3 * s, x, y + 0.3 * s);
  ctx.quadraticCurveTo(x + 0.9 * s, y + 0.3 * s, x + 1.22 * s, y);
  ctx.closePath();
  ctx.fill();

  // Arched roof canopy
  ctx.fillStyle = roofColor;
  ctx.beginPath();
  ctx.moveTo(x - 0.72 * s, y - 0.02 * s);
  ctx.quadraticCurveTo(x - 0.58 * s, y - 0.58 * s, x, y - 0.66 * s);
  ctx.quadraticCurveTo(x + 0.58 * s, y - 0.58 * s, x + 0.74 * s, y - 0.02 * s);
  ctx.closePath();
  ctx.fill();

  // Canopy posts
  ctx.strokeStyle = roofColor;
  ctx.lineWidth = Math.max(1.2, s * 0.06);
  ctx.beginPath();
  ctx.moveTo(x - 0.48 * s, y - 0.02 * s);
  ctx.lineTo(x - 0.48 * s, y - 0.42 * s);
  ctx.moveTo(x + 0.48 * s, y - 0.02 * s);
  ctx.lineTo(x + 0.48 * s, y - 0.42 * s);
  ctx.stroke();

  // Water ripples & reflection
  ctx.strokeStyle = waterColor;
  ctx.lineWidth = Math.max(1.2, s * 0.045);
  ctx.beginPath();
  ctx.moveTo(x - 1.5 * s, y + 0.36 * s);
  ctx.lineTo(x + 1.45 * s, y + 0.36 * s);
  ctx.moveTo(x - 0.9 * s, y + 0.5 * s);
  ctx.lineTo(x + 0.85 * s, y + 0.5 * s);
  ctx.stroke();
  ctx.restore();
}

/** Warm Festival Apam Barabai gerobak cart with stacked apam cakes. */
function paintApamGerobak(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  glowColor: string,
): void {
  ctx.save();
  // Cart body
  ctx.fillStyle = '#7c2d12cc';
  ctx.beginPath();
  ctx.roundRect(x - 0.95 * s, y - 0.55 * s, 1.9 * s, 0.55 * s, 0.12 * s);
  ctx.fill();
  // Glass display case
  ctx.fillStyle = '#fde68a33';
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = Math.max(1.2, s * 0.045);
  ctx.beginPath();
  ctx.roundRect(x - 0.78 * s, y - 1.28 * s, 1.56 * s, 0.72 * s, 0.1 * s);
  ctx.fill();
  ctx.stroke();
  // Stacked apam cakes
  ctx.fillStyle = glowColor;
  for (let col = -1; col <= 1; col += 1) {
    for (let row = 0; row < 3; row += 1) {
      ctx.beginPath();
      ctx.ellipse(
        x + col * 0.42 * s,
        y - 0.72 * s - row * 0.16 * s,
        0.17 * s,
        0.065 * s,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
  // Wheels
  ctx.strokeStyle = '#fbbf24cc';
  ctx.lineWidth = Math.max(1.4, s * 0.05);
  ctx.beginPath();
  ctx.arc(x - 0.55 * s, y + 0.06 * s, 0.2 * s, 0, Math.PI * 2);
  ctx.arc(x + 0.6 * s, y + 0.06 * s, 0.2 * s, 0, Math.PI * 2);
  ctx.stroke();
  // Hanging lantern glows
  for (const side of [-1, 1]) {
    const lx = x + side * 1.02 * s;
    const ly = y - 1.22 * s;
    const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, s * 0.36);
    lg.addColorStop(0, '#fde68aaa');
    lg.addColorStop(1, 'rgba(245,158,11,0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lx, ly, s * 0.36, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Paints rich stylized cyber-tropical artwork motifs directly inspired by the
 * Barabai referensi sheets (Luminous Koi billboards, Meratus rainforest peaks,
 * Tugu Burung Anggang, kelotok river taxis, Festival Apam warm bokeh & Banjar
 * Sasirangan waves, clean architectural arcs, LED dot-matrix finish).
 */
function paintIllustratedBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  spec: SignCardSpec,
): void {
  const theme = spec.theme ?? 'dark_navy';
  const minSide = Math.min(width, height);
  const accent = spec.accentColor;

  ctx.save();

  // Subtle diagonal glow wash
  const glow = ctx.createRadialGradient(
    width * 0.72,
    height * 0.35,
    minSide * 0.05,
    width * 0.55,
    height * 0.5,
    Math.max(width, height) * 0.75,
  );
  glow.addColorStop(0, `${accent}55`);
  glow.addColorStop(0.55, `${accent}18`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  if (theme === 'dark_navy') {
    // Modern futuristic orbital-prism HUD & luminous light-ribbon backdrop
    const cx = width * 0.78;
    const cy = height * 0.56;
    const aura = ctx.createRadialGradient(cx, cy, minSide * 0.04, cx, cy, minSide * 0.52);
    aura.addColorStop(0, `${accent}44`);
    aura.addColorStop(0.55, '#38bdf822');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, width, height);

    // Floating Tugu Burung Anggang silhouette anchoring the local identity
    ctx.save();
    ctx.globalAlpha = 0.2;
    paintTuguAnggangSilhouette(
      ctx,
      width * 0.16,
      height * 0.86,
      minSide * 0.19,
      '#7dd3fc',
    );
    ctx.restore();

    // Sweeping futuristic light ribbons
    ctx.save();
    const ribbonGrad = ctx.createLinearGradient(0, height * 0.75, width, height * 0.25);
    ribbonGrad.addColorStop(0, 'rgba(34, 211, 238, 0.06)');
    ribbonGrad.addColorStop(0.5, `${accent}44`);
    ribbonGrad.addColorStop(1, 'rgba(168, 85, 247, 0.22)');
    ctx.fillStyle = ribbonGrad;
    ctx.beginPath();
    ctx.moveTo(0, height * 0.84);
    ctx.bezierCurveTo(width * 0.32, height * 0.56, width * 0.64, height * 0.88, width, height * 0.36);
    ctx.lineTo(width, height * 0.52);
    ctx.bezierCurveTo(width * 0.64, height * 0.96, width * 0.32, height * 0.68, 0, height * 0.94);
    ctx.closePath();
    ctx.fill();

    // Precision concentric orbital HUD rings & faceted cyber-hex core
    ctx.translate(cx, cy);
    ctx.strokeStyle = `${accent}66`;
    ctx.lineWidth = Math.max(1.8, minSide * 0.005);
    ctx.beginPath();
    ctx.arc(0, 0, minSide * 0.3, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#38bdf866';
    ctx.beginPath();
    ctx.arc(0, 0, minSide * 0.22, -0.4, Math.PI * 1.25);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, minSide * 0.22, Math.PI * 1.45, Math.PI * 1.85);
    ctx.stroke();

    // Faceted glowing hexagonal prism
    const hexR = minSide * 0.135;
    const hexGrad = ctx.createLinearGradient(-hexR, -hexR, hexR, hexR);
    hexGrad.addColorStop(0, '#38bdf8aa');
    hexGrad.addColorStop(0.55, `${accent}99`);
    hexGrad.addColorStop(1, '#a855f788');
    ctx.fillStyle = hexGrad;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const px = Math.cos(a) * hexR;
      const py = Math.sin(a) * hexR;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Inner bright core diamond
    ctx.fillStyle = '#e0f2fe88';
    ctx.beginPath();
    ctx.moveTo(0, -hexR * 0.48);
    ctx.lineTo(hexR * 0.42, 0);
    ctx.lineTo(0, hexR * 0.48);
    ctx.lineTo(-hexR * 0.42, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Banjar Sasirangan neon wave lines along the lower edge
    paintSasiranganWaves(ctx, width, height, minSide, accent, 0.34, 0.86);
  } else if (theme === 'tropical_emerald') {
    // Layered Pegunungan Meratus silhouette + glowing sun disc
    ctx.fillStyle = '#34d39933';
    ctx.beginPath();
    ctx.arc(width * 0.78, height * 0.36, minSide * 0.22, 0, Math.PI * 2);
    ctx.fill();

    // Soft mist band between ridge layers
    const mist = ctx.createLinearGradient(0, height * 0.54, 0, height * 0.82);
    mist.addColorStop(0, 'rgba(167, 243, 208, 0)');
    mist.addColorStop(0.55, 'rgba(167, 243, 208, 0.16)');
    mist.addColorStop(1, 'rgba(6, 78, 59, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, height * 0.5, width, height * 0.36);

    ctx.fillStyle = '#064e3b88';
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(width * 0.22, height * 0.54);
    ctx.lineTo(width * 0.48, height * 0.72);
    ctx.lineTo(width * 0.76, height * 0.46);
    ctx.lineTo(width, height * 0.68);
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#042f2e99';
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(width * 0.34, height * 0.66);
    ctx.lineTo(width * 0.64, height * 0.8);
    ctx.lineTo(width, height * 0.6);
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    // Winding Barabai river ribbon with kelotok water taxi
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.5)';
    ctx.lineWidth = Math.max(3, minSide * 0.018);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(width * 0.02, height * 0.9);
    ctx.bezierCurveTo(
      width * 0.32,
      height * 0.84,
      width * 0.44,
      height * 0.94,
      width * 0.98,
      height * 0.82,
    );
    ctx.stroke();
    paintKelotokBoat(
      ctx,
      width * 0.72,
      height * 0.845,
      minSide * 0.11,
      '#0f172acc',
      '#065f46cc',
      'rgba(167, 243, 208, 0.55)',
    );
    ctx.restore();

    paintSasiranganWaves(ctx, width, height, minSide, '#6ee7b7', 0.26, 0.9);
  } else if (theme === 'warm_sunset') {
    // Warm golden festival bokeh lanterns (soft glow)
    for (let i = 0; i < 9; i += 1) {
      const bx = width * (0.1 + ((i * 19) % 85) / 100);
      const by = height * (0.24 + ((i * 27) % 66) / 100);
      const br = minSide * (0.06 + (i % 3) * 0.05);
      const bGrad = ctx.createRadialGradient(bx, by, 1, bx, by, br);
      bGrad.addColorStop(0, '#fde68a77');
      bGrad.addColorStop(0.6, '#f59e0b33');
      bGrad.addColorStop(1, 'rgba(245,158,11,0)');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }

    // Festival Apam Barabai gerobak + lantern accent
    ctx.save();
    ctx.globalAlpha = 0.9;
    paintApamGerobak(ctx, width * 0.16, height * 0.86, minSide * 0.15, '#fde68a');
    ctx.restore();

    // Subtle Sasirangan spice-market wave accents
    paintSasiranganWaves(ctx, width, height, minSide, '#fb923c', 0.28, 0.88);
  } else {
    // Clean modern light arcs + subtle Barabai river bridge truss motif
    ctx.strokeStyle = `${accent}33`;
    ctx.lineWidth = Math.max(6, minSide * 0.025);
    ctx.beginPath();
    ctx.arc(width * 0.88, height * 0.82, minSide * 0.52, Math.PI, Math.PI * 1.65);
    ctx.stroke();

    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.6, minSide * 0.007);
    const trussY = height * 0.78;
    const trussW = width * 0.42;
    const trussH = minSide * 0.22;
    const tx0 = width * 0.52;
    ctx.strokeRect(tx0, trussY - trussH, trussW, trussH);
    const bays = 5;
    for (let i = 0; i < bays; i += 1) {
      const x0 = tx0 + (trussW / bays) * i;
      const x1 = tx0 + (trussW / bays) * (i + 1);
      ctx.beginPath();
      ctx.moveTo(x0, trussY);
      ctx.lineTo(x1, trussY - trussH);
      ctx.stroke();
      if (i % 2 === 0) {
        ctx.beginPath();
        ctx.moveTo(x0, trussY - trussH);
        ctx.lineTo(x1, trussY);
        ctx.stroke();
      }
    }
    ctx.restore();
    paintSasiranganWaves(ctx, width, height, minSide, accent, 0.14, 0.9);
  }

  // Subtle LED pixel-matrix finish (kept very light for legibility)
  if (theme !== 'clean_light') {
    paintLedPixelGrid(ctx, width, height, minSide, 0.045);
  }

  ctx.restore();
}

function paintCard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  spec: SignCardSpec,
  bgImage?: HTMLImageElement | null,
): void {
  const aspect = width / height;
  const isPortrait = aspect < 1;
  const isWideFascia = aspect >= 2.8;
  const minSide = Math.min(width, height);
  const palette = THEME_PALETTES[spec.theme ?? 'dark_navy'];

  // Backdrop gradient or cover-fitted custom creative image + contrast scrim
  if (bgImage && bgImage.naturalWidth > 0 && bgImage.naturalHeight > 0) {
    const imgAspect = bgImage.naturalWidth / bgImage.naturalHeight;
    let drawW = width;
    let drawH = height;
    let offsetX = 0;
    let offsetY = 0;
    if (imgAspect > aspect) {
      drawW = height * imgAspect;
      offsetX = (width - drawW) / 2;
    } else {
      drawH = width / imgAspect;
      offsetY = (height - drawH) / 2;
    }
    ctx.drawImage(bgImage, offsetX, offsetY, drawW, drawH);
    ctx.fillStyle = 'rgba(7, 13, 24, 0.56)';
    ctx.fillRect(0, 0, width, height);
  } else {
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, spec.backgroundColor ?? palette.bgStart);
    gradient.addColorStop(1, palette.bgEnd);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    paintIllustratedBackdrop(ctx, width, height, spec);
  }

  // Full-bleed clean LED poster layout (no inner border boxes, brackets, or divider lines)
  const pad = Math.round(minSide * 0.04);
  const innerX = pad;
  const innerW = width - pad * 2;
  const textMaxW = innerW * 0.88;

  const headerRatio = isPortrait ? 0.14 : isWideFascia ? 0.25 : 0.2;
  const headerH = Math.round(height * headerRatio);
  ctx.fillStyle = spec.accentColor;
  ctx.fillRect(0, 0, width, headerH);

  const badgeText = spec.badge.trim() || 'COA';
  const badgeMaxPx = headerH * 0.56;
  const badgeSize = fitFontSize(
    ctx,
    badgeText,
    textMaxW,
    badgeMaxPx,
    14,
    800,
  );
  ctx.fillStyle = bgImage ? '#07101d' : palette.badgeTextColor;
  ctx.font = `800 ${badgeSize}px Inter, system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, width / 2, headerH / 2 + 1, textMaxW);

  const bodyTop = headerH;
  const bodyH = height - headerH;

  // Soft readability scrim behind headline so illustrated art never reduces legibility
  if (!bgImage && spec.theme !== 'clean_light') {
    const scrimGrad = ctx.createRadialGradient(
      width / 2,
      bodyTop + bodyH * 0.5,
      minSide * 0.06,
      width / 2,
      bodyTop + bodyH * 0.5,
      innerW * 0.62,
    );
    scrimGrad.addColorStop(0, 'rgba(4, 10, 22, 0.54)');
    scrimGrad.addColorStop(1, 'rgba(4, 10, 22, 0)');
    ctx.fillStyle = scrimGrad;
    ctx.fillRect(innerX, bodyTop, innerW, bodyH);
  }

  const titleText = spec.title.trim() || 'CITY OF ADS';
  const titleMaxPx = isPortrait
    ? Math.min(bodyH * 0.28, innerW * 0.3)
    : isWideFascia
      ? bodyH * 0.54
      : bodyH * 0.44;
  const titleSize = fitFontSize(
    ctx,
    titleText,
    textMaxW,
    titleMaxPx,
    18,
    800,
  );
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = Math.max(4, minSide * 0.02);
  ctx.fillStyle = bgImage ? '#ffffff' : palette.titleColor;
  ctx.font = `800 ${titleSize}px Inter, system-ui, -apple-system, sans-serif`;
  const titleY = bodyTop + bodyH * (isWideFascia ? 0.44 : 0.46);
  ctx.fillText(titleText, width / 2, titleY, textMaxW);
  ctx.restore();

  const subText = spec.subtitle.trim() || 'BARABAI';
  const subMaxPx = isPortrait
    ? Math.min(bodyH * 0.11, innerW * 0.13)
    : isWideFascia
      ? bodyH * 0.25
      : bodyH * 0.18;
  const subSize = fitFontSize(ctx, subText, textMaxW, subMaxPx, 12, 600);
  ctx.fillStyle = bgImage ? '#e2e8f0' : palette.subtitleColor;
  ctx.font = `600 ${subSize}px Inter, system-ui, -apple-system, sans-serif`;
  const subY = bodyTop + bodyH * (isWideFascia ? 0.78 : 0.76);
  ctx.fillText(subText, width / 2, subY, textMaxW);
}

/**
 * Generates a high-contrast, aspect-matched dynamic CanvasTexture supporting
 * illustrated cyber-tropical motifs, theme palettes, and custom creative images.
 * Callers MUST dispose the returned texture.
 */
export function createSignTestTexture(
  spec: SignCardSpec,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') {
    return null;
  }

  const { width, height } = computeCanvasDimensions(
    spec.screenWidthMeters ?? 2,
    spec.screenHeightMeters ?? 1,
  );

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }

  paintCard(ctx, width, height, spec, null);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = spec.flipY ?? true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;

  if (spec.imageDataUrl && typeof Image !== 'undefined') {
    let disposed = false;
    const origDispose = texture.dispose.bind(texture);
    texture.dispose = () => {
      disposed = true;
      origDispose();
    };

    const img = new Image();
    img.onload = () => {
      if (disposed) {
        return;
      }
      paintCard(ctx, width, height, spec, img);
      texture.needsUpdate = true;
    };
    img.src = spec.imageDataUrl;
  }

  return texture;
}
