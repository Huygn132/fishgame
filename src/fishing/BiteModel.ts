import {
  clamp,
  lerp,
  type ActiveFishState,
  type DepthLayer,
  type FishRarity,
  type FishSpeciesProfile,
  type FishingEnvironment,
  type IRng,
  type LureProfile,
  type PlayerSkillBonuses,
  type RetrieveTechnique,
  type Vec3,
} from './types';

export type TimeBucket = 'dawn' | 'day' | 'dusk' | 'night';

const RARITY_WEIGHTS: Readonly<Record<FishRarity, number>> = {
  common: 1.0,
  uncommon: 0.65,
  rare: 0.35,
  epic: 0.16,
  legendary: 0.06,
};

export interface BiteEvaluationContext {
  speciesPool: readonly FishSpeciesProfile[];
  env: FishingEnvironment;
  lure: LureProfile;
  depthM: number;
  depthLayer: DepthLayer;
  technique: RetrieveTechnique;
  actionIntensity: number;
  skills: PlayerSkillBonuses;
  activeWorkTimeSec: number;
  isActivelyWorking: boolean;
}

export interface SpeciesScoreBreakdown {
  species: FishSpeciesProfile;
  score: number;
}

export function getTimeBucket(hours: number): TimeBucket {
  const h = ((hours % 24) + 24) % 24;
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}

function sizeMatchScore(species: FishSpeciesProfile, lure: LureProfile): number {
  const avgWeight = (species.minWeightKg + species.maxWeightKg) * 0.5;
  const sizeWeightMap: Record<LureProfile['sizeClass'], number> = {
    XS: 0.3,
    S: 1.0,
    M: 3.5,
    L: 9.0,
    XL: 25.0,
  };
  const targetKg = sizeWeightMap[lure.sizeClass];
  const ratio = Math.max(avgWeight, 0.08) / Math.max(targetKg, 0.08);
  if (ratio >= 0.25 && ratio <= 4.0) return 1.15;
  if (ratio >= 0.1 && ratio <= 8.0) return 0.78;
  return 0.4;
}

/**
 * Computes encounter attraction score for a single species under current conditions.
 */
export function computeSpeciesBiteScore(
  species: FishSpeciesProfile,
  ctx: BiteEvaluationContext
): number {
  if (!species.locations.includes(ctx.env.locationId)) {
    return 0;
  }

  // Depth compatibility
  let depthFactor = 0.08;
  if (ctx.depthM >= species.minDepthM && ctx.depthM <= species.maxDepthM) {
    depthFactor = species.depthLayers.includes(ctx.depthLayer) ? 1.4 : 1.1;
  } else if (species.depthLayers.includes(ctx.depthLayer)) {
    depthFactor = 0.85;
  } else {
    const distOutside =
      ctx.depthM < species.minDepthM
        ? species.minDepthM - ctx.depthM
        : ctx.depthM - species.maxDepthM;
    depthFactor = clamp(0.65 - distOutside * 0.12, 0.05, 0.65);
  }

  // Time of day
  const bucket = getTimeBucket(ctx.env.timeOfDayHours);
  const timeFactor =
    !species.preferredTimes || species.preferredTimes.length === 0
      ? 1.0
      : species.preferredTimes.includes(bucket)
        ? 1.4
        : 0.45;

  // Tide
  const tideFactor =
    !species.preferredTides || species.preferredTides.length === 0
      ? 1.0
      : species.preferredTides.includes(ctx.env.tide)
        ? 1.3
        : 0.72;

  // Weather
  const weatherFactor =
    !species.preferredWeather || species.preferredWeather.length === 0
      ? 1.0
      : species.preferredWeather.includes(ctx.env.weather)
        ? 1.25
        : 0.8;

  // Water temperature
  let tempFactor = 1.0;
  if (ctx.env.waterTempC < species.waterTempMinC) {
    tempFactor = clamp(1 - (species.waterTempMinC - ctx.env.waterTempC) * 0.12, 0.25, 1.0);
  } else if (ctx.env.waterTempC > species.waterTempMaxC) {
    tempFactor = clamp(1 - (ctx.env.waterTempC - species.waterTempMaxC) * 0.12, 0.25, 1.0);
  } else {
    tempFactor = 1.15;
  }

  // Lure category & color & size
  const lureTypeFactor = species.preferredLures.includes(ctx.lure.category) ? 1.5 : 0.25;
  const colorFactor =
    !species.preferredColors || species.preferredColors.length === 0
      ? 1.0
      : species.preferredColors.includes(ctx.lure.color)
        ? 1.22
        : 0.85;
  const sizeFactor = sizeMatchScore(species, ctx.lure);

  // Retrieve technique
  const techniqueFactor =
    ctx.technique === 'none'
      ? 0.2
      : species.preferredTechniques.includes(ctx.technique)
        ? 1.45
        : ctx.technique === 'steady' || ctx.technique === 'slow'
          ? 0.75
          : 0.42;

  // Baitfish school bonus
  const baitfishFactor = ctx.env.hasBaitfishSchool ? 1.35 : 1.0;

  // Rarity & skill
  const rarityWeight = RARITY_WEIGHTS[species.rarity];
  const skillFactor = 1 + clamp(ctx.skills.fishing, 0, 100) * 0.003;
  const actionFactor = 0.65 + clamp(ctx.actionIntensity, 0, 1) * 0.55;

  return (
    species.baseEncounterWeight *
    depthFactor *
    timeFactor *
    tideFactor *
    weatherFactor *
    tempFactor *
    lureTypeFactor *
    colorFactor *
    sizeFactor *
    techniqueFactor *
    baitfishFactor *
    rarityWeight *
    skillFactor *
    actionFactor
  );
}

export function evaluateBiteCandidates(ctx: BiteEvaluationContext): {
  totalRatePerSec: number;
  candidates: SpeciesScoreBreakdown[];
} {
  const candidates: SpeciesScoreBreakdown[] = [];
  let sumScore = 0;

  for (const species of ctx.speciesPool) {
    const score = computeSpeciesBiteScore(species, ctx);
    if (score > 0.001) {
      candidates.push({ species, score });
      sumScore += score;
    }
  }

  // Michaelis-Menten saturation curve: busy harbor zones stay ~4-6s, rare deep zones ~8-14s,
  // while mismatched lures/depths stay noticeably slower (~30-60s) until soft pity engages.
  const maxActiveRate = ctx.isActivelyWorking ? 0.24 : 0.095;
  const halfSaturationScore = 4.5;
  const saturatedRate = maxActiveRate * (sumScore / (sumScore + halfSaturationScore));
  const pityBoost =
    ctx.activeWorkTimeSec > 14 ? 1 + clamp((ctx.activeWorkTimeSec - 14) * 0.14, 0, 2.2) : 1.0;

  const totalRatePerSec = saturatedRate * pityBoost;
  return { totalRatePerSec, candidates };
}

/**
 * Rolls whether a fish becomes interested during `dt`, returning the selected species if triggered.
 */
export function rollFishInterest(
  ctx: BiteEvaluationContext,
  dt: number,
  rng: IRng
): FishSpeciesProfile | null {
  const { totalRatePerSec, candidates } = evaluateBiteCandidates(ctx);
  if (candidates.length === 0 || totalRatePerSec <= 0) {
    return null;
  }

  const pTick = 1 - Math.exp(-totalRatePerSec * dt);
  if (rng.next() >= pTick) {
    return null;
  }

  let totalScore = 0;
  for (const c of candidates) totalScore += c.score;

  let pick = rng.next() * totalScore;
  for (const c of candidates) {
    pick -= c.score;
    if (pick <= 0) {
      return c.species;
    }
  }
  return candidates[candidates.length - 1]?.species ?? null;
}

export interface FishInterestState {
  species: FishSpeciesProfile;
  fishPosition: Vec3;
  approachDurationSec: number;
  elapsedSec: number;
  nibbleCount: number;
  nextNibbleAtSec: number;
  isNibbleActive: boolean;
  nibbleTimerSec: number;
}

export function createFishInterest(
  species: FishSpeciesProfile,
  lurePos: Vec3,
  rng: IRng
): FishInterestState {
  const angle = (rng.next() - 0.5) * Math.PI * 0.9;
  const dist = 1.6 + rng.next() * 2.2;
  const approachDurationSec = 0.85 + species.shyness * 1.15 + rng.next() * 0.45;
  const willNibble = species.shyness >= 0.35 && rng.next() < species.shyness;

  return {
    species,
    fishPosition: {
      x: lurePos.x + Math.sin(angle) * dist,
      y: clamp(lurePos.y - 0.3, -25, -0.15),
      z: lurePos.z + Math.cos(angle) * dist,
    },
    approachDurationSec,
    elapsedSec: 0,
    nibbleCount: willNibble ? 1 + (rng.next() < 0.4 ? 1 : 0) : 0,
    nextNibbleAtSec: approachDurationSec * 0.55,
    isNibbleActive: false,
    nibbleTimerSec: 0,
  };
}

export function stepFishInterest(
  interest: FishInterestState,
  lurePos: Vec3,
  dt: number
): 'approaching' | 'nibble' | 'strike' {
  interest.elapsedSec += dt;
  const t = clamp(interest.elapsedSec / interest.approachDurationSec, 0, 1);

  // Smoothly swim toward lure
  interest.fishPosition.x = lerp(interest.fishPosition.x, lurePos.x, clamp(dt * 2.8, 0, 1));
  interest.fishPosition.y = lerp(interest.fishPosition.y, lurePos.y, clamp(dt * 2.8, 0, 1));
  interest.fishPosition.z = lerp(interest.fishPosition.z, lurePos.z, clamp(dt * 2.8, 0, 1));

  if (interest.nibbleTimerSec > 0) {
    interest.nibbleTimerSec = Math.max(0, interest.nibbleTimerSec - dt);
    if (interest.nibbleTimerSec === 0) {
      interest.isNibbleActive = false;
    }
  }

  if (interest.nibbleCount > 0 && interest.elapsedSec >= interest.nextNibbleAtSec) {
    interest.nibbleCount -= 1;
    interest.isNibbleActive = true;
    interest.nibbleTimerSec = 0.24;
    interest.nextNibbleAtSec = interest.elapsedSec + 0.42;
    return 'nibble';
  }

  if (t >= 1) {
    return 'strike';
  }
  return interest.isNibbleActive ? 'nibble' : 'approaching';
}

/**
 * Spawns full ActiveFishState when a strike happens in FishBite.
 */
export function spawnHookedFish(
  species: FishSpeciesProfile,
  lurePos: Vec3,
  skills: PlayerSkillBonuses,
  rng: IRng
): ActiveFishState {
  // Skew weight gently toward normal sizes, with rare big trophies
  const u = rng.next();
  const sizeRoll = Math.pow(u, 1.35) * 0.85 + rng.next() * 0.15;
  const weightKg = Number(
    lerp(species.minWeightKg, species.maxWeightKg, clamp(sizeRoll, 0, 1)).toFixed(2)
  );
  const lengthCm = Number(
    lerp(species.minLengthCm, species.maxLengthCm, clamp(sizeRoll, 0, 1)).toFixed(1)
  );

  let quality: ActiveFishState['quality'] = 'normal';
  if (sizeRoll >= 0.88) quality = 'trophy';
  else if (sizeRoll >= 0.45) quality = 'fresh';

  const weightRatio =
    species.maxWeightKg > species.minWeightKg
      ? (weightKg - species.minWeightKg) / (species.maxWeightKg - species.minWeightKg)
      : 0.5;
  const endurance = species.enduranceFactor ?? 1.0;
  const maxStamina = species.baseStamina * (0.82 + 0.55 * weightRatio) * endurance;
  const distanceM = Math.hypot(lurePos.x, lurePos.z);

  const skillBonus = 1 + clamp(skills.fishing, 0, 100) * 0.002;
  const netThresholdKg = species.requiresNetThresholdKg ?? 2.5;
  const requiresNet = weightKg >= netThresholdKg || lengthCm >= 55;

  return {
    species,
    weightKg,
    lengthCm,
    quality,
    stamina: maxStamina,
    maxStamina,
    position: { ...lurePos },
    velocity: { x: 0, y: 0, z: 0 },
    headingRad: 0,
    distanceM,
    jumpHeightM: 0,
    jumpVelocityY: 0,
    isAirborne: false,
    headshakeIntensity: 0,
    aiState: 'burst',
    aiTimer: 1.2 * skillBonus,
    hookStability: 88,
    requiresNet,
  };
}

export function computeHookWindowSec(
  species: FishSpeciesProfile,
  lure: LureProfile,
  skills: PlayerSkillBonuses
): number {
  const skillFactor = 1 + clamp(skills.fishing, 0, 100) * 0.0025;
  const hookFactor = clamp(lure.hookQuality, 0.8, 1.25);
  return clamp(species.hookWindowSec * skillFactor * hookFactor, 0.55, 2.4);
}
