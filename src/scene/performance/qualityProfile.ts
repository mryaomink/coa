export type QualityTier = 'high' | 'balanced';

export interface QualityProfileConfig {
  tier: QualityTier;
  label: string;
  dprRange: [number, number];
  shadowMapSize: number;
  antialias: boolean;
  maxTextureAnisotropy: number;
}

export const QUALITY_PROFILES: Record<QualityTier, QualityProfileConfig> = {
  high: {
    tier: 'high',
    label: 'High',
    dprRange: [1, 1.5],
    shadowMapSize: 1024,
    antialias: true,
    maxTextureAnisotropy: 4,
  },
  balanced: {
    tier: 'balanced',
    label: 'Balanced',
    dprRange: [1, 1],
    shadowMapSize: 512,
    antialias: true,
    maxTextureAnisotropy: 2,
  },
};

/**
 * Selects a sensible default rendering quality tier based on viewport and
 * hardware hints (falls back safely to 'high' in headless/Node environments).
 */
export function detectRecommendedQualityTier(): QualityTier {
  if (typeof window === 'undefined') {
    return 'high';
  }
  const narrowViewport = window.innerWidth <= 900;
  const highDpiScreen = window.devicePixelRatio >= 2;
  const lowCores =
    typeof navigator !== 'undefined' &&
    typeof navigator.hardwareConcurrency === 'number' &&
    navigator.hardwareConcurrency <= 8;
  return narrowViewport || highDpiScreen || lowCores ? 'balanced' : 'high';
}

/**
 * Non-destructive WebGL capability probe used before mounting the R3F Canvas
 * so unsupported devices receive an accessible fallback UI without crashing.
 */
export function isWebGLSupported(): boolean {
  if (typeof document === 'undefined') {
    return true;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}
