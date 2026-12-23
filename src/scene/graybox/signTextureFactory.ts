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
 * Paints rich stylized cyber-tropical artwork motifs directly inspired by the
 * Barabai referensi sheets (Luminous Koi billboards, Meratus rainforest peaks,
 * Festival Apam warm bokeh & Banjar Sasirangan waves, clean architectural arcs).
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
  } else if (theme === 'tropical_emerald') {
    // Layered Pegunungan Meratus silhouette + glowing sun disc
    ctx.fillStyle = '#34d39933';
    ctx.beginPath();
    ctx.arc(width * 0.78, height * 0.36, minSide * 0.22, 0, Math.PI * 2);
    ctx.fill();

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
  } else if (theme === 'warm_sunset') {
    // Warm golden festival bokeh lanterns (soft glow, no noisy wave lines)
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
  } else {
    // Clean modern light arcs
    ctx.strokeStyle = `${accent}33`;
    ctx.lineWidth = Math.max(6, minSide * 0.025);
    ctx.beginPath();
    ctx.arc(width * 0.88, height * 0.82, minSide * 0.52, Math.PI, Math.PI * 1.65);
    ctx.stroke();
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
