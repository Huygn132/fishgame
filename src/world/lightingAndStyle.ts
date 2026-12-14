import * as THREE from 'three';
import type { LocationId, WeatherType } from '../core/GameEvents';

/**
 * Master 3D color palette from docs/ART_BIBLE.md (Section 2).
 * Numeric hex values are in sRGB space for Three.js Color / material initialization.
 */
export const ART_PALETTE = {
  skyDayZenith: 0x3b82c4,
  skyDayHorizon: 0xb8e1f5,
  skySunriseWarm: 0xff9e6d,
  skySunsetCoral: 0xf26b5b,
  skyNightZenith: 0x0b1528,

  seaShallow: 0x2fa8b8,
  seaMid: 0x166b8a,
  seaDeep: 0x0d3b5e,
  riverClear: 0x3a9e9c,
  waterFoam: 0xeaf7fa,

  woodPier: 0x8c6239,
  woodCedar: 0xa66d42,
  woodDark: 0x4e3629,

  concreteLight: 0xcfcbc2,
  concreteWet: 0x7e8482,
  rockSlate: 0x697077,
  sandWarm: 0xdfcaa0,

  foliagePine: 0x2e6f4e,
  foliageSun: 0x589a54,

  plasterCream: 0xf3ebd8,
  roofNavy: 0x2c3e55,
  accentVermilion: 0xd94e3b,
  accentAmber: 0xf4b942,
} as const;

export interface LightingPreset {
  readonly skyBackground: number;
  readonly fogColor: number;
  readonly fogDensity: number;
  readonly dirColor: number;
  readonly dirIntensity: number;
  readonly hemiSkyColor: number;
  readonly hemiGroundColor: number;
  readonly hemiIntensity: number;
  readonly ambientColor: number;
  readonly ambientIntensity: number;
  readonly exposure: number;
  readonly lanternFactor: number;
  readonly waterShallowColor: number;
  readonly waterDeepColor: number;
}

export interface AtmosphereState {
  readonly skyBackground: THREE.Color;
  readonly fogColor: THREE.Color;
  readonly fogDensity: number;
  readonly dirColor: THREE.Color;
  readonly dirIntensity: number;
  readonly dirPosition: THREE.Vector3;
  readonly hemiSkyColor: THREE.Color;
  readonly hemiGroundColor: THREE.Color;
  readonly hemiIntensity: number;
  readonly ambientColor: THREE.Color;
  readonly ambientIntensity: number;
  readonly exposure: number;
  readonly lanternFactor: number;
  readonly waterShallowColor: THREE.Color;
  readonly waterDeepColor: THREE.Color;
}

export interface SceneLightingRig {
  readonly scene: THREE.Scene;
  readonly dirLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  readonly ambientLight?: THREE.AmbientLight;
  readonly renderer?: THREE.WebGLRenderer;
}

export const TIME_PRESETS = {
  night: {
    skyBackground: 0x0b1528,
    fogColor: 0x0e1a2e,
    fogDensity: 0.0045,
    dirColor: 0x8fb8ee,
    dirIntensity: 0.7,
    hemiSkyColor: 0x1c3154,
    hemiGroundColor: 0x0d1520,
    hemiIntensity: 0.55,
    ambientColor: 0x20324d,
    ambientIntensity: 0.25,
    exposure: 1.12,
    lanternFactor: 1.0,
    waterShallowColor: 0x17485c,
    waterDeepColor: 0x071a2b,
  },
  sunrise: {
    skyBackground: 0xffb78e,
    fogColor: 0xf4bea0,
    fogDensity: 0.0038,
    dirColor: 0xffb07a,
    dirIntensity: 1.85,
    hemiSkyColor: 0xffa87e,
    hemiGroundColor: 0x4a5568,
    hemiIntensity: 0.85,
    ambientColor: 0xffd2b3,
    ambientIntensity: 0.2,
    exposure: 1.08,
    lanternFactor: 0.45,
    waterShallowColor: 0x3b9aa6,
    waterDeepColor: 0x154463,
  },
  day: {
    skyBackground: 0x8ecae6,
    fogColor: 0xc7e5f5,
    fogDensity: 0.0022,
    dirColor: 0xfff6e0,
    dirIntensity: 2.3,
    hemiSkyColor: 0x9bd4f5,
    hemiGroundColor: 0x5c6f68,
    hemiIntensity: 0.95,
    ambientColor: 0xe6f2fa,
    ambientIntensity: 0.22,
    exposure: 1.05,
    lanternFactor: 0.0,
    waterShallowColor: ART_PALETTE.seaShallow,
    waterDeepColor: ART_PALETTE.seaMid,
  },
  sunset: {
    skyBackground: 0xf27d63,
    fogColor: 0xe89b7c,
    fogDensity: 0.0036,
    dirColor: 0xff7f50,
    dirIntensity: 1.95,
    hemiSkyColor: 0xf28c72,
    hemiGroundColor: 0x3d3b54,
    hemiIntensity: 0.8,
    ambientColor: 0xffb396,
    ambientIntensity: 0.2,
    exposure: 1.14,
    lanternFactor: 0.65,
    waterShallowColor: 0x2d7e8c,
    waterDeepColor: 0x12324d,
  },
} as const satisfies Record<string, LightingPreset>;

const WEATHER_OVERRIDES: Record<
  WeatherType,
  {
    readonly skyTint: number;
    readonly fogTint: number;
    readonly fogDensity: number;
    readonly dirScale: number;
    readonly hemiScale: number;
    readonly ambientBoost: number;
    readonly tintWeight: number;
    readonly lanternFloor: number;
  }
> = {
  sunny: {
    skyTint: 0xffffff,
    fogTint: 0xffffff,
    fogDensity: 0,
    dirScale: 1.0,
    hemiScale: 1.0,
    ambientBoost: 0,
    tintWeight: 0,
    lanternFloor: 0,
  },
  cloudy: {
    skyTint: 0xbbc9d4,
    fogTint: 0xb5c4ce,
    fogDensity: 0.0048,
    dirScale: 0.52,
    hemiScale: 1.05,
    ambientBoost: 0.08,
    tintWeight: 0.55,
    lanternFloor: 0.2,
  },
  rain: {
    skyTint: 0x74899b,
    fogTint: 0x7b8e9e,
    fogDensity: 0.0072,
    dirScale: 0.34,
    hemiScale: 0.9,
    ambientBoost: 0.06,
    tintWeight: 0.72,
    lanternFloor: 0.7,
  },
  fog: {
    skyTint: 0xc8d4dc,
    fogTint: 0xc8d4dc,
    fogDensity: 0.0145,
    dirScale: 0.4,
    hemiScale: 1.0,
    ambientBoost: 0.1,
    tintWeight: 0.8,
    lanternFloor: 0.55,
  },
};

export interface LocationWaterStyle {
  readonly shallowColor: number;
  readonly deepColor: number;
  readonly foamColor: number;
  readonly waveAmplitudeScale: number;
  readonly flowSpeedScale: number;
  readonly shoreFoamStrength: number;
}

export const WATER_STYLE_BY_LOCATION: Record<LocationId, LocationWaterStyle> = {
  blue_harbor: {
    shallowColor: ART_PALETTE.seaShallow,
    deepColor: ART_PALETTE.seaDeep,
    foamColor: ART_PALETTE.waterFoam,
    waveAmplitudeScale: 1.0,
    flowSpeedScale: 1.0,
    shoreFoamStrength: 0.72,
  },
  silver_river: {
    shallowColor: ART_PALETTE.riverClear,
    deepColor: 0x1b5e63,
    foamColor: 0xe6f7f5,
    waveAmplitudeScale: 0.45,
    flowSpeedScale: 1.45,
    shoreFoamStrength: 0.55,
  },
  emerald_island: {
    shallowColor: 0x35c9b0,
    deepColor: 0x0d506b,
    foamColor: 0xf0fbff,
    waveAmplitudeScale: 1.25,
    flowSpeedScale: 1.1,
    shoreFoamStrength: 0.88,
  },
};

export function getWaterStyleForLocation(locationId: LocationId): LocationWaterStyle {
  return WATER_STYLE_BY_LOCATION[locationId];
}

const LOCATION_ATMOSPHERE_MODS: Record<
  LocationId,
  {
    readonly shallowTint: number;
    readonly deepTint: number;
    readonly waterMix: number;
    readonly hemiGroundTint: number;
    readonly groundMix: number;
    readonly skyTint: number;
    readonly skyMix: number;
    readonly fogDensityFloor: number;
    readonly fogDensityScale: number;
    readonly exposureOffset: number;
  }
> = {
  blue_harbor: {
    shallowTint: ART_PALETTE.seaShallow,
    deepTint: ART_PALETTE.seaMid,
    waterMix: 0.0,
    hemiGroundTint: 0x5c6f68,
    groundMix: 0.0,
    skyTint: 0xffffff,
    skyMix: 0.0,
    fogDensityFloor: 0.0,
    fogDensityScale: 1.0,
    exposureOffset: 0.0,
  },
  silver_river: {
    shallowTint: ART_PALETTE.riverClear,
    deepTint: 0x1b5e63,
    waterMix: 0.7,
    hemiGroundTint: 0x486e58,
    groundMix: 0.45,
    skyTint: 0xd6efe8,
    skyMix: 0.14,
    fogDensityFloor: 0.0032,
    fogDensityScale: 1.08,
    exposureOffset: -0.02,
  },
  emerald_island: {
    shallowTint: 0x35c9b0,
    deepTint: 0x0d506b,
    waterMix: 0.6,
    hemiGroundTint: 0x5f7d64,
    groundMix: 0.25,
    skyTint: 0xb6e8f7,
    skyMix: 0.15,
    fogDensityFloor: 0.0,
    fogDensityScale: 0.85,
    exposureOffset: 0.03,
  },
};

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function lerpNumber(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function normalizeHour(hour: number): number {
  const mod = hour % 24;
  return mod < 0 ? mod + 24 : mod;
}

function sampleTimeKeyframes(hourRaw: number): {
  a: LightingPreset;
  b: LightingPreset;
  t: number;
} {
  const h = normalizeHour(hourRaw);

  if (h < 5.0) {
    return { a: TIME_PRESETS.night, b: TIME_PRESETS.night, t: 0 };
  }
  if (h < 6.5) {
    return { a: TIME_PRESETS.night, b: TIME_PRESETS.sunrise, t: clamp01((h - 5.0) / 1.5) };
  }
  if (h < 8.5) {
    return { a: TIME_PRESETS.sunrise, b: TIME_PRESETS.day, t: clamp01((h - 6.5) / 2.0) };
  }
  if (h < 16.0) {
    return { a: TIME_PRESETS.day, b: TIME_PRESETS.day, t: 0 };
  }
  if (h < 18.0) {
    return { a: TIME_PRESETS.day, b: TIME_PRESETS.sunset, t: clamp01((h - 16.0) / 2.0) };
  }
  if (h < 19.5) {
    return { a: TIME_PRESETS.sunset, b: TIME_PRESETS.night, t: clamp01((h - 18.0) / 1.5) };
  }
  return { a: TIME_PRESETS.night, b: TIME_PRESETS.night, t: 0 };
}

function computeCelestialPosition(hourRaw: number): THREE.Vector3 {
  const h = normalizeHour(hourRaw);
  const isDay = h >= 5.5 && h <= 18.5;

  // Map daytime 5.5..18.5 or nighttime arc cleanly above the horizon for crisp directional shadows.
  const arcT = isDay
    ? (h - 5.5) / 13.0
    : h > 18.5
      ? (h - 18.5) / 11.0
      : (h + 5.5) / 11.0;

  const elevation = Math.max(0.22, Math.sin(arcT * Math.PI) * 0.92);
  const azimuth = lerpNumber(-0.85, 0.85, arcT);
  const radius = 58;

  return new THREE.Vector3(
    Math.sin(azimuth) * radius,
    elevation * radius,
    Math.cos(azimuth) * radius * 0.55,
  );
}

/**
 * Computes interpolated lighting, fog, sun direction, and water tint for a given
 * time of day (0-24h), weather, and coastal region.
 */
export function computeAtmosphereState(
  timeOfDayHours: number,
  weather: WeatherType,
  locationId: LocationId = 'blue_harbor',
): AtmosphereState {
  const { a, b, t } = sampleTimeKeyframes(timeOfDayHours);
  const weatherMod = WEATHER_OVERRIDES[weather];
  const locMod = LOCATION_ATMOSPHERE_MODS[locationId];

  const skyBackground = new THREE.Color(a.skyBackground).lerp(new THREE.Color(b.skyBackground), t);
  const fogColor = new THREE.Color(a.fogColor).lerp(new THREE.Color(b.fogColor), t);
  const dirColor = new THREE.Color(a.dirColor).lerp(new THREE.Color(b.dirColor), t);
  const hemiSkyColor = new THREE.Color(a.hemiSkyColor).lerp(new THREE.Color(b.hemiSkyColor), t);
  const hemiGroundColor = new THREE.Color(a.hemiGroundColor).lerp(
    new THREE.Color(b.hemiGroundColor),
    t,
  );
  const ambientColor = new THREE.Color(a.ambientColor).lerp(new THREE.Color(b.ambientColor), t);
  const waterShallowColor = new THREE.Color(a.waterShallowColor).lerp(
    new THREE.Color(b.waterShallowColor),
    t,
  );
  const waterDeepColor = new THREE.Color(a.waterDeepColor).lerp(new THREE.Color(b.waterDeepColor), t);

  if (locMod.waterMix > 0) {
    waterShallowColor.lerp(new THREE.Color(locMod.shallowTint), locMod.waterMix);
    waterDeepColor.lerp(new THREE.Color(locMod.deepTint), locMod.waterMix);
  }
  if (locMod.groundMix > 0) {
    hemiGroundColor.lerp(new THREE.Color(locMod.hemiGroundTint), locMod.groundMix);
  }
  if (locMod.skyMix > 0 && weather === 'sunny') {
    skyBackground.lerp(new THREE.Color(locMod.skyTint), locMod.skyMix);
  }

  if (weatherMod.tintWeight > 0) {
    skyBackground.lerp(new THREE.Color(weatherMod.skyTint), weatherMod.tintWeight);
    fogColor.lerp(new THREE.Color(weatherMod.fogTint), weatherMod.tintWeight);
    hemiSkyColor.lerp(new THREE.Color(weatherMod.skyTint), weatherMod.tintWeight * 0.75);
  }

  const baseFogDensity = lerpNumber(a.fogDensity, b.fogDensity, t) * locMod.fogDensityScale;
  const fogDensity = Math.max(baseFogDensity, locMod.fogDensityFloor, weatherMod.fogDensity);

  const dirIntensity = lerpNumber(a.dirIntensity, b.dirIntensity, t) * weatherMod.dirScale;
  const hemiIntensity = lerpNumber(a.hemiIntensity, b.hemiIntensity, t) * weatherMod.hemiScale;
  const ambientIntensity =
    lerpNumber(a.ambientIntensity, b.ambientIntensity, t) + weatherMod.ambientBoost;
  const exposure = lerpNumber(a.exposure, b.exposure, t) + locMod.exposureOffset;
  const lanternFactor = Math.max(lerpNumber(a.lanternFactor, b.lanternFactor, t), weatherMod.lanternFloor);

  return {
    skyBackground,
    fogColor,
    fogDensity,
    dirColor,
    dirIntensity,
    dirPosition: computeCelestialPosition(timeOfDayHours),
    hemiSkyColor,
    hemiGroundColor,
    hemiIntensity,
    ambientColor,
    ambientIntensity,
    exposure,
    lanternFactor,
    waterShallowColor,
    waterDeepColor,
  };
}

/**
 * Applies a computed AtmosphereState to a Three.js scene lighting rig in-place.
 */
export function applyAtmosphereToScene(rig: SceneLightingRig, state: AtmosphereState): void {
  if (rig.scene.background instanceof THREE.Color) {
    rig.scene.background.copy(state.skyBackground);
  } else {
    rig.scene.background = state.skyBackground.clone();
  }

  if (rig.scene.fog instanceof THREE.FogExp2) {
    rig.scene.fog.color.copy(state.fogColor);
    rig.scene.fog.density = state.fogDensity;
  } else {
    rig.scene.fog = new THREE.FogExp2(state.fogColor.getHex(), state.fogDensity);
  }

  rig.dirLight.color.copy(state.dirColor);
  rig.dirLight.intensity = state.dirIntensity;
  rig.dirLight.position.copy(state.dirPosition);

  rig.hemiLight.color.copy(state.hemiSkyColor);
  rig.hemiLight.groundColor.copy(state.hemiGroundColor);
  rig.hemiLight.intensity = state.hemiIntensity;

  if (rig.ambientLight) {
    rig.ambientLight.color.copy(state.ambientColor);
    rig.ambientLight.intensity = state.ambientIntensity;
  }

  if (rig.renderer) {
    rig.renderer.toneMappingExposure = state.exposure;
  }
}

/**
 * Configures shadow camera bounds per ART_BIBLE.md Section 6.2.
 */
export function configureShadowQuality(
  dirLight: THREE.DirectionalLight,
  quality: 'low' | 'medium' | 'high',
): void {
  const size = quality === 'high' ? 2048 : quality === 'medium' ? 1024 : 512;
  dirLight.shadow.mapSize.set(size, size);
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 160;
  dirLight.shadow.camera.left = -45;
  dirLight.shadow.camera.right = 45;
  dirLight.shadow.camera.top = 45;
  dirLight.shadow.camera.bottom = -45;
  dirLight.shadow.bias = -0.0005;
  dirLight.shadow.normalBias = 0.02;
}
