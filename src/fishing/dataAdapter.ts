import type {
  FishBehaviorStyle,
  FishId,
  FishSpecies,
  LeaderDef,
  LineDef,
  LureDef,
  ReelDef,
  RodDef,
  SupportGearDef,
} from '../data/types';
import type {
  CatchResult,
  FightStyle,
  FishSpeciesProfile,
  LeaderProfile,
  LineProfile,
  LureProfile,
  ReelProfile,
  RodProfile,
  TackleSetup,
} from './types';

function mapBehaviorStyle(style: FishBehaviorStyle): FightStyle {
  switch (style) {
    case 'surface_jumper':
      return 'seabass_jump';
    case 'bottom_burst':
      return 'chinu_dive';
    case 'high_speed_zigzag':
      return 'saba_speed';
    case 'razor_slasher':
      return 'sawara_slash';
    case 'deep_runner':
      return 'amberjack_power';
    case 'endurance_titan':
    case 'legendary_sovereign':
      return 'tuna_endurance';
    case 'rock_hugger':
    case 'flat_anchor':
      return 'bottom_hugger';
    case 'flutter_dart':
    default:
      return 'light_harbor';
  }
}

export function adaptFishSpecies(sp: FishSpecies): FishSpeciesProfile {
  const depthLayers =
    sp.depthLayer === 'bottom'
      ? (['deep', 'bottom'] as const)
      : ([sp.depthLayer] as const);

  return {
    id: sp.id,
    nameVi: sp.nameVi,
    rarity: sp.rarity,
    locations: [...sp.habitatMaps],
    depthLayers: [...depthLayers],
    minDepthM: sp.preferredDepthRangeM[0],
    maxDepthM: sp.preferredDepthRangeM[1],
    minWeightKg: sp.minWeightKg,
    maxWeightKg: sp.maxWeightKg,
    minLengthCm: sp.minLengthCm,
    maxLengthCm: sp.maxLengthCm,
    baseEncounterWeight: sp.baseEncounterRate,
    basePowerKg: sp.fightProfile.basePowerKg,
    baseStamina: sp.fightProfile.stamina,
    baseSpeedMps: 2.2 * sp.fightProfile.burstSpeedMultiplier,
    hookWindowSec: sp.hookWindowSec,
    preferredLures: [...sp.preferredLures],
    preferredTechniques: [...sp.preferredTechniques],
    preferredColors: [...sp.preferredColors],
    preferredTimes: [...sp.preferredTimes],
    preferredTides: [...sp.preferredTide],
    preferredWeather: [...sp.preferredWeather],
    waterTempMinC: sp.waterTempRangeC[0],
    waterTempMaxC: sp.waterTempRangeC[1],
    fightStyle: mapBehaviorStyle(sp.fightProfile.behaviorStyle),
    leaderAbrasionFactor: sp.fightProfile.leaderAbrasionFactor,
    shyness: sp.rarity === 'common' ? 0.28 : sp.rarity === 'uncommon' ? 0.42 : 0.55,
    requiresNetThresholdKg: sp.requiresNetThresholdKg,
    jumpChance: sp.fightProfile.jumpChance,
    diveTendency: sp.fightProfile.diveTendency,
    enduranceFactor: sp.fightProfile.enduranceFactor,
  };
}

export function adaptRod(rod: RodDef, durability = rod.maxDurability): RodProfile {
  const shockMap: Record<RodDef['action'], number> = {
    slow: 1.15,
    medium: 1.05,
    medium_fast: 0.95,
    fast: 0.88,
  };
  return {
    id: rod.id,
    name: rod.nameVi,
    lengthM: rod.lengthM,
    powerClass: rod.powerClass,
    lureWeightMinG: rod.lureWeightMinG,
    lureWeightMaxG: rod.lureWeightMaxG,
    castPower: rod.castPower,
    maxLoadKg: rod.maxLoadKg,
    shockAbsorption: shockMap[rod.action],
    durability,
  };
}

export function adaptReel(reel: ReelDef, durability = reel.maxDurability): ReelProfile {
  return {
    id: reel.id,
    name: reel.nameVi,
    maxDragKg: reel.maxDragKg,
    retrieveRateMps: reel.retrieveRateMps,
    spoolCapacityM: reel.spoolCapacityM,
    durability,
  };
}

export function adaptLine(line: LineDef, durability = line.maxDurability): LineProfile {
  return {
    id: line.id,
    name: line.nameVi,
    material: line.lineType,
    strengthKg: line.strengthKg,
    diameterMm: line.diameterMm,
    durability,
  };
}

export function adaptLeader(
  leader: LeaderDef | null,
  integrity = leader?.maxDurability ?? 100
): LeaderProfile | null {
  if (!leader) return null;
  return {
    id: leader.id,
    name: leader.nameVi,
    material: leader.lineType,
    strengthKg: leader.strengthKg,
    integrity,
  };
}

export function adaptLure(lure: LureDef, hookSharpenerBonus = 0): LureProfile {
  return {
    id: lure.id,
    name: lure.nameVi,
    category: lure.lureType,
    weightG: lure.weightG,
    sinkRateMps: lure.sinkRateMps,
    targetDepthM: lure.targetDepthM,
    color: lure.color,
    sizeClass: lure.sizeClass,
    aerodynamics: lure.aerodynamics,
    hookQuality: Math.min(1.25, 1.0 + lure.attractionBonus * 0.1 + hookSharpenerBonus),
  };
}

export function buildTackleSetupFromDefs(params: {
  rod: RodDef;
  reel: ReelDef;
  line: LineDef;
  leader: LeaderDef | null;
  lure: LureDef;
  landingNet: SupportGearDef | null;
  hookSharpener?: SupportGearDef | null;
  rodDurability?: number;
  reelDurability?: number;
  lineDurability?: number;
  leaderIntegrity?: number;
}): TackleSetup {
  return {
    rod: adaptRod(params.rod, params.rodDurability),
    reel: adaptReel(params.reel, params.reelDurability),
    line: adaptLine(params.line, params.lineDurability),
    leader: adaptLeader(params.leader, params.leaderIntegrity),
    lure: adaptLure(params.lure, params.hookSharpener?.hookStabilityBonus ?? 0),
    hasLandingNet: Boolean(params.landingNet && params.landingNet.supportCategory === 'landing_net'),
  };
}

/**
 * Helper to convert a verified CatchResult into an RPG CaughtFish record shape.
 */
export function toCaughtFishPayload(catchResult: CatchResult, uid: string) {
  return {
    uid,
    speciesId: catchResult.speciesId as FishId,
    weightKg: catchResult.weightKg,
    lengthCm: catchResult.lengthCm,
    quality: catchResult.quality,
    caughtAt: catchResult.caughtAtMs,
    locationId: catchResult.locationId,
    zoneId: catchResult.spotId,
    sold: false,
    catchId: catchResult.catchId,
  };
}
