import { AdInfrastructureLayer } from '../advertising/AdInfrastructureLayer';
import { CameraRig } from '../cameras/CameraRig';
import { HorizonBackdrop } from '../environment/HorizonBackdrop';
import { LivingCityAmbience } from '../environment/LivingCityAmbience';
import { TropicalAtmosphere } from '../environment/TropicalAtmosphere';
import { BarabaiGrayboxBlock } from '../graybox/BarabaiGrayboxBlock';
import { LightingRig } from '../lighting/LightingRig';
import { PerformanceProbe } from '../performance/PerformanceProbe';
import { CityBlockStreamer } from '../streaming/CityBlockStreamer';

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
      <AdInfrastructureLayer />
      <LivingCityAmbience />
      <CameraRig />
      <PerformanceProbe />
    </>
  );
}
