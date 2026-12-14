import {
  GRAVITY_MPS2,
  clamp,
  type FishingEnvironment,
  type LureProfile,
  type PlayerSkillBonuses,
  type RodProfile,
  type TackleSetup,
  type Vec3,
} from './types';

export interface LureWeightMatchResult {
  factor: number; // 0.55 .. 1.0
  status: 'optimal' | 'underweight' | 'overweight';
  overloadRatio: number; // 0 if safe, > 0 if overweight
}

export interface CastLaunchParams {
  charge: number; // 0..1
  aimYawRad: number; // -PI/3 .. +PI/3
  launchElevationRad: number; // 0.35 .. 0.96
}

export interface CastFlightState {
  position: Vec3;
  velocity: Vec3;
  dragCoeff: number;
  windVec: Vec3;
  flightTimeSec: number;
  maxHeightM: number;
}

export interface CastImpactResult {
  landedInWater: boolean;
  position: Vec3;
  distanceM: number;
  splashIntensity: number; // 0.1 .. 1.0
  failReason?: 'out_of_bounds';
}

export const MIN_CAST_CHARGE = 0.08;
export const DEFAULT_LAUNCH_ELEVATION_RAD = (38 * Math.PI) / 180;

/**
 * Evaluates how well a lure weight matches the rod's rated casting window.
 */
export function computeLureWeightMatch(rod: RodProfile, lure: LureProfile): LureWeightMatchResult {
  const minG = Math.max(0.5, rod.lureWeightMinG);
  const maxG = Math.max(minG + 1, rod.lureWeightMaxG);

  if (lure.weightG >= minG && lure.weightG <= maxG) {
    return { factor: 1.0, status: 'optimal', overloadRatio: 0 };
  }

  if (lure.weightG < minG) {
    const deficit = (minG - lure.weightG) / minG;
    return {
      factor: clamp(1 - deficit * 0.42, 0.58, 0.98),
      status: 'underweight',
      overloadRatio: 0,
    };
  }

  const overload = (lure.weightG - maxG) / maxG;
  return {
    factor: clamp(1 - overload * 0.48, 0.55, 0.98),
    status: 'overweight',
    overloadRatio: clamp(overload, 0, 1.5),
  };
}

/**
 * Converts meteorological/world wind direction (deg: 0 = +Z into water, 90 = +X) into a 3D vector.
 */
export function computeWindVector(windSpeedMps: number, windDirectionDeg: number): Vec3 {
  const rad = (windDirectionDeg * Math.PI) / 180;
  return {
    x: Math.sin(rad) * windSpeedMps,
    y: 0,
    z: Math.cos(rad) * windSpeedMps,
  };
}

/**
 * Initializes airborne projectile state when releasing a cast.
 */
export function createCastFlight(
  tackle: TackleSetup,
  skills: PlayerSkillBonuses,
  env: FishingEnvironment,
  params: CastLaunchParams
): CastFlightState {
  const charge = clamp(params.charge, MIN_CAST_CHARGE, 1);
  const yaw = clamp(params.aimYawRad, -Math.PI / 3, Math.PI / 3);
  const elev = clamp(params.launchElevationRad, 0.35, 0.96);

  const weightMatch = computeLureWeightMatch(tackle.rod, tackle.lure);
  const lineDistMult =
    tackle.line.material === 'PE' ? 1.15 : tackle.line.material === 'fluoro' ? 0.90 : 0.94;
  const rodLengthBonus = 1 + clamp((tackle.rod.lengthM - 2.1) * 0.06, -0.08, 0.14);
  const skillFactor = 1 + clamp(skills.casting, 0, 100) * 0.0028;

  // Sweet-spot bonus at 0.85..0.98 charge
  const sweetSpotBonus = charge >= 0.85 && charge <= 0.98 ? 1.05 : 1.0;

  const baseSpeed = tackle.rod.castPower * (0.42 + 0.58 * charge);
  const launchSpeed =
    baseSpeed *
    lineDistMult *
    rodLengthBonus *
    weightMatch.factor *
    skillFactor *
    tackle.lure.aerodynamics *
    sweetSpotBonus;

  const cosElev = Math.cos(elev);
  const startY = clamp(tackle.rod.lengthM * 0.85, 1.4, 3.2);

  // Air drag coefficient: heavier/aerodynamic lures and thinner PE lines have lower drag
  const lineThicknessDrag = tackle.line.material === 'PE' ? 0.005 : 0.0085;
  const massFactor = clamp(18 / Math.max(3, tackle.lure.weightG), 0.45, 1.9);
  const dragCoeff = (lineThicknessDrag + 0.006 * massFactor) / clamp(tackle.lure.aerodynamics, 0.65, 1.2);

  return {
    position: { x: 0, y: startY, z: 0.8 },
    velocity: {
      x: launchSpeed * cosElev * Math.sin(yaw),
      y: launchSpeed * Math.sin(elev),
      z: launchSpeed * cosElev * Math.cos(yaw),
    },
    dragCoeff,
    windVec: computeWindVector(env.windSpeedMps, env.windDirectionDeg),
    flightTimeSec: 0,
    maxHeightM: startY,
  };
}

/**
 * Advances cast flight by `dt` seconds. Returns impact info once `position.y <= 0`.
 */
export function stepCastFlight(
  flight: CastFlightState,
  lure: LureProfile,
  env: FishingEnvironment,
  dt: number
): CastImpactResult | null {
  const vRelX = flight.velocity.x - flight.windVec.x;
  const vRelY = flight.velocity.y - flight.windVec.y;
  const vRelZ = flight.velocity.z - flight.windVec.z;
  const relSpeed = Math.hypot(vRelX, vRelY, vRelZ);

  const ax = -flight.dragCoeff * relSpeed * vRelX;
  const ay = -GRAVITY_MPS2 - flight.dragCoeff * relSpeed * vRelY;
  const az = -flight.dragCoeff * relSpeed * vRelZ;

  flight.velocity.x += ax * dt;
  flight.velocity.y += ay * dt;
  flight.velocity.z += az * dt;

  flight.position.x += flight.velocity.x * dt;
  flight.position.y += flight.velocity.y * dt;
  flight.position.z += flight.velocity.z * dt;
  flight.flightTimeSec += dt;
  if (flight.position.y > flight.maxHeightM) {
    flight.maxHeightM = flight.position.y;
  }

  if (flight.position.y <= 0) {
    flight.position.y = 0;
    const distanceM = Math.hypot(flight.position.x, flight.position.z);
    const inForwardWater =
      flight.position.z >= env.minWaterDistanceM && distanceM <= env.maxCastRangeM;
    const lateralAngle = Math.abs(Math.atan2(flight.position.x, Math.max(0.01, flight.position.z)));
    const inCone = lateralAngle <= Math.PI * 0.45;
    const landedInWater = inForwardWater && inCone;

    const impactSpeed = Math.abs(flight.velocity.y);
    const splashIntensity = clamp((impactSpeed * Math.sqrt(Math.max(1, lure.weightG))) / 55, 0.1, 1.0);

    return {
      landedInWater,
      position: { ...flight.position },
      distanceM,
      splashIntensity,
      failReason: landedInWater ? undefined : 'out_of_bounds',
    };
  }

  return null;
}
