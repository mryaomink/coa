import { lazy, Suspense } from 'react';
import { CameraRig } from '../cameras/CameraRig';
import { HorizonBackdrop } from '../environment/HorizonBackdrop';
import { LivingCityAmbience } from '../environment/LivingCityAmbience';
import { TropicalAtmosphere } from '../environment/TropicalAtmosphere';
import { BarabaiGrayboxBlock } from '../graybox/BarabaiGrayboxBlock';
import { LightingRig } from '../lighting/LightingRig';
import { PerformanceProbe } from '../performance/PerformanceProbe';
import { CityBlockStreamer } from '../streaming/CityBlockStreamer';

// Ads, interactive slot labels & High-tier bloom are non-blocking for first
// frame; keep them in a dedicated lazy chunk to protect the app entry budget.
const AdInfrastructureLayer = lazy(() =>
  import('../advertising/AdInfrastructureLayer').then((m) => ({
    default: m.AdInfrastructureLayer,
  })),
);

/**
 * Root 3D scene composition for City of Advertising (COA):
 * Single-pass ACES Filmic WebGL rendering (low RAM/CPU/GPU footprint)
 * with procedural PBR maps, lightweight 64px IBL, GPU instancing, and
 * distance-based 3-block streaming/LOD.
 */
export function MinimalScene() {
  return (
    <>
      <LightingRig />
      <TropicalAtmosphere />
      <HorizonBackdrop />
      <BarabaiGrayboxBlock />
      <CityBlockStreamer />
      <Suspense fallback={null}>
        <AdInfrastructureLayer />
      </Suspense>
      <LivingCityAmbience />
      <CameraRig />
      <PerformanceProbe />
    </>
  );
}
