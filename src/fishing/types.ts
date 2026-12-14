import type { FishingPhase, LocationId, TideState, WeatherType } from '../core/GameEvents';

export type { FishingPhase, LocationId, TideState, WeatherType };

export const FIXED_DT = 1 / 60;
export const GRAVITY_MPS2 = 9.81;

export type RetrieveTechnique =
  | 'none'
  | 'sink'
  | 'steady'
  | 'slow'
  | 'fast'
  | 'stop_and_go'
  | 'jigging'
  | 'twitching'
  | 'rod_lift';

export type RodActionInput = 'none' | 'twitch' | 'jerk' | 'lift';

export type LineMaterial = 'nylon' | 'PE' | 'fluoro';

export type LureCategory =
  | 'metal_jig'
  | 'minnow'
  | 'vibration'
  | 'popper'
  | 'soft_lure'
  | 'jighead'
  | 'live_bait'
  | 'bottom_bait';

export type DepthLayer = 'surface' | 'mid' | 'deep' | 'bottom';

export type FishRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type FightStyle =
  | 'seabass_jump'
  | 'chinu_dive'
  | 'saba_speed'
  | 'sawara_slash'
  | 'amberjack_power'
  | 'tuna_endurance'
  | 'light_harbor'
  | 'bottom_hugger';

export type FishAiBehaviorState =
  | 'steady_pull'
  | 'burst'
  | 'dive'
  | 'lateral_run'
  | 'jump'
  | 'headshake'
  | 'circle'
  | 'rest';

export type FailReason =
  | 'line_snap'
  | 'leader_break'
  | 'hook_slip'
  | 'too_early'
  | 'too_late'
  | 'spooked'
  | 'net_required'
  | 'spool_empty'
  | 'out_of_bounds'
  | 'cancelled';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface IRng {
  /** Returns deterministic or pseudo-random float in [0, 1). */
  next(): number;
}

export function createSeededRng(seed: number): IRng {
  let s = seed >>> 0 || 1;
  return {
    next(): number {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      return (s >>> 0) / 0x100000000;
    },
  };
}

export function clamp(val: number, min: number, max: number): number {
  if (val < min) return min;
  if (val > max) return max;
  return val;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export interface RodProfile {
  id: string;
  name: string;
  lengthM: number;
  powerClass: 'UL' | 'L' | 'ML' | 'M' | 'MH' | 'H' | 'XH';
  lureWeightMinG: number;
  lureWeightMaxG: number;
  castPower: number;
  maxLoadKg: number;
  shockAbsorption: number;
  durability: number; // 0..100
}

export interface ReelProfile {
  id: string;
  name: string;
  maxDragKg: number;
  retrieveRateMps: number;
  spoolCapacityM: number;
  durability: number; // 0..100
}

export interface LineProfile {
  id: string;
  name: string;
  material: LineMaterial;
  strengthKg: number;
  diameterMm: number;
  durability: number; // 0..100
}

export interface LeaderProfile {
  id: string;
  name: string;
  material: LineMaterial;
  strengthKg: number;
  integrity: number; // 0..100
}

export interface LureProfile {
  id: string;
  name: string;
  category: LureCategory;
  weightG: number;
  sinkRateMps: number;
  targetDepthM: number;
  color: string;
  sizeClass: 'XS' | 'S' | 'M' | 'L' | 'XL';
  aerodynamics: number; // 0.65..1.15
  hookQuality: number; // 0.8..1.25
}

export interface TackleSetup {
  rod: RodProfile;
  reel: ReelProfile;
  line: LineProfile;
  leader: LeaderProfile | null;
  lure: LureProfile;
  hasLandingNet: boolean;
}

export interface PlayerSkillBonuses {
  fishing: number; // 0..100
  casting: number; // 0..100
  fighting: number; // 0..100
  equipmentKnowledge: number; // 0..100
}

export interface FishingEnvironment {
  locationId: LocationId;
  spotId: string;
  timeOfDayHours: number; // 0..24
  weather: WeatherType;
  tide: TideState;
  windSpeedMps: number;
  windDirectionDeg: number; // 0 = +Z (into water), 90 = +X, 180 = -Z (headwind)
  waterTempC: number;
  spotDepthM: number;
  maxCastRangeM: number;
  minWaterDistanceM: number;
  hasBaitfishSchool: boolean;
  isRockyBottom?: boolean;
}

export interface FishSpeciesProfile {
  id: string;
  nameVi: string;
  rarity: FishRarity;
  locations: LocationId[];
  depthLayers: DepthLayer[];
  minDepthM: number;
  maxDepthM: number;
  minWeightKg: number;
  maxWeightKg: number;
  minLengthCm: number;
  maxLengthCm: number;
  baseEncounterWeight: number;
  basePowerKg: number;
  baseStamina: number;
  baseSpeedMps: number;
  hookWindowSec: number;
  preferredLures: LureCategory[];
  preferredTechniques: RetrieveTechnique[];
  preferredColors?: string[];
  preferredTimes?: Array<'dawn' | 'day' | 'dusk' | 'night'>;
  preferredTides?: TideState[];
  preferredWeather?: WeatherType[];
  waterTempMinC: number;
  waterTempMaxC: number;
  fightStyle: FightStyle;
  leaderAbrasionFactor: number; // 0..2.5 (e.g. Sawara ~ 1.8)
  shyness: number; // 0..1 (higher -> more nibbles before bite)
  requiresNetThresholdKg?: number;
  jumpChance?: number;
  diveTendency?: number;
  enduranceFactor?: number;
}

export interface ActiveFishState {
  species: FishSpeciesProfile;
  weightKg: number;
  lengthCm: number;
  quality: 'normal' | 'fresh' | 'trophy';
  stamina: number;
  maxStamina: number;
  position: Vec3;
  velocity: Vec3;
  headingRad: number;
  distanceM: number;
  jumpHeightM: number;
  jumpVelocityY: number;
  isAirborne: boolean;
  headshakeIntensity: number; // 0..1
  aiState: FishAiBehaviorState;
  aiTimer: number;
  hookStability: number; // 0..100
  requiresNet: boolean;
}

export interface FishingWarnings {
  lineTension: boolean;
  lineTensionSeverity: number; // 0..1
  leaderDamage: boolean;
  leaderDamageSeverity: number; // 0..1
  hookSlip: boolean;
  hookSlipSeverity: number; // 0..1
  spoolLow: boolean;
  netNeeded: boolean;
}

export interface CatchResult {
  catchId: string;
  verified: true;
  speciesId: string;
  speciesNameVi: string;
  rarity: FishRarity;
  weightKg: number;
  lengthCm: number;
  quality: ActiveFishState['quality'];
  locationId: LocationId;
  spotId: string;
  lureId: string;
  fightDurationSec: number;
  hookQuality: 'perfect' | 'good';
  caughtAtMs: number;
}

export interface FailureDetails {
  reason: FailReason;
  messageVi: string;
  speciesId?: string;
}

export interface FishingInput {
  /** Reel input intensity 0..1 */
  reelInput: number;
  /** Rod action impulse or hold */
  rodAction: RodActionInput;
  /** Rod pitch / pump 0..1 (1 = rod lifted high) */
  rodLift: number;
  /** Drag ratio 0.05..1.0 */
  dragRatio: number;
  /** Aim yaw in radians (-PI/3 .. +PI/3) during Preparing */
  aimYawRad?: number;
  /** Launch elevation in radians (0.35 .. 0.95) during Preparing */
  launchElevationRad?: number;
}

export interface FishingTelemetry {
  phase: FishingPhase;
  phaseElapsedSec: number;
  castCharge: number; // 0..1
  aimYawRad: number;
  launchElevationRad: number;
  rodBend: number; // 0..1
  lineTension: number; // 0..1+ normalized to weakest link
  tensionKgf: number;
  weakestLinkKg: number;
  dragSettingRatio: number;
  dragForceKgf: number;
  lineOutM: number;
  remainingSpoolM: number;
  leaderIntegrity: number; // 0..100
  hookStability: number; // 0..100
  isLineSlack: boolean;
  lurePosition: Vec3;
  lureVelocity: Vec3;
  lureDepthM: number;
  lureDepthLayer: DepthLayer;
  retrieveTechnique: RetrieveTechnique;
  splashIntensity: number; // 0..1
  interestProgress: number; // 0..1
  isNibble: boolean;
  hookWindowProgress: number; // 0..1 (while in FishBite)
  hookWindowDurationSec: number;
  fish: {
    speciesId: string;
    speciesNameVi: string;
    rarity: FishRarity;
    position: Vec3;
    distanceM: number;
    depthM: number;
    headingRad: number;
    staminaRatio: number; // 0..1
    jumpHeightM: number;
    isAirborne: boolean;
    headshakeIntensity: number;
    aiState: FishAiBehaviorState;
    weightKg: number;
    lengthCm: number;
    requiresNet: boolean;
  } | null;
  warnings: FishingWarnings;
  lastCatch: CatchResult | null;
  lastFailure: FailureDetails | null;
}
