import type { EnvironmentPreset } from '../../types/app';

export const WATER_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec3 pos = position;
    // Gentle physical ripple displacement along river plane (local Z is vertical before -90deg X rot)
    float w1 = sin(pos.x * 0.9 + uTime * 1.4) * 0.025;
    float w2 = cos(pos.y * 0.55 - uTime * 1.9) * 0.03;
    pos.z += w1 + w2;
    vec4 world = modelMatrix * vec4(pos, 1.0);
    vWorldPos = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const WATER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uSkyTint;
  uniform vec3 uFoamColor;
  uniform float uGlowStrength;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    // River flows along world Z (vUv.y)
    vec2 flowA = vec2(vUv.x * 5.0, vUv.y * 34.0 - uTime * 0.55);
    vec2 flowB = vec2(vUv.x * 8.5 + 1.7, vUv.y * 52.0 - uTime * 0.85);
    float n1 = noise(flowA);
    float n2 = noise(flowB);
    float ripple = n1 * 0.6 + n2 * 0.4;

    // Distance to retaining walls (edges at vUv.x = 0 and 1)
    float bankDist = min(vUv.x, 1.0 - vUv.x);
    float shallow = 1.0 - smoothstep(0.0, 0.16, bankDist);
    float foam = smoothstep(0.56, 0.86, ripple) * (1.0 - smoothstep(0.0, 0.09, bankDist));

    // View vector & pseudo-normal from flowing ripples for Fresnel sky/city reflections
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 normal = normalize(vec3((n1 - 0.5) * 0.28, 1.0, (n2 - 0.5) * 0.24));
    float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.0);

    vec3 baseCol = mix(uDeepColor, uShallowColor, shallow * 0.72 + ripple * 0.22);
    // Subtle moving sunlight/city specular sparkle
    float spec = smoothstep(0.68, 0.94, ripple) * fresnel * 0.75;
    vec3 color = mix(baseCol, uSkyTint, clamp(0.12 + fresnel * 0.62, 0.0, 0.74));
    color += uSkyTint * spec * uGlowStrength;
    color = mix(color, uFoamColor, clamp(foam * 0.55, 0.0, 0.55));

    // Subtle soft warm/magenta bridge reflection bands under main bridge (z=0) & 2nd north bridge (z=-52)
    float bridgeProx = exp(-pow(vWorldPos.z * 0.18, 2.0));
    float bridge2Prox = exp(-pow((vWorldPos.z + 52.0) * 0.16, 2.0));
    color += vec3(0.45, 0.22, 0.48) * bridgeProx * uGlowStrength * (0.25 + ripple * 0.35);
    color += vec3(0.55, 0.16, 0.34) * bridge2Prox * uGlowStrength * (0.22 + ripple * 0.32);

    gl_FragColor = vec4(pow(color, vec3(0.4545)), 1.0);
  }
`;

export const WATER_PALETTES: Record<
  EnvironmentPreset,
  { deep: string; shallow: string; sky: string; foam: string; glow: number }
> = {
  day: {
    deep: '#1e4e5c',
    shallow: '#3a7a82',
    sky: '#b8dcf0',
    foam: '#dceef5',
    glow: 0.45,
  },
  dusk: {
    deep: '#13465f',
    shallow: '#2a728e',
    sky: '#5c9cc6',
    foam: '#a9d2e3',
    glow: 1.05,
  },
  night: {
    deep: '#0e2738',
    shallow: '#1b4358',
    sky: '#477799',
    foam: '#6b97ae',
    glow: 1.05,
  },
};
