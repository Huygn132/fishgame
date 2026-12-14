/**
 * Core shared data contracts for "Fishing World: Legendary Angler".
 * Pure TypeScript types with zero DOM / Three.js dependencies.
 */

export type CurrencyCode = 'JPY';

export type LocationId = 'blue_harbor' | 'silver_river' | 'emerald_island';

export type WaterType = 'saltwater' | 'brackish' | 'freshwater';

export type DepthLayer = 'surface' | 'mid' | 'bottom';

export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';

export type WeatherType = 'sunny' | 'cloudy' | 'rain' | 'fog';

export type TideState = 'rising' | 'high' | 'falling' | 'low';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export type FishRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type FishQuality = 'spoiled' | 'normal' | 'fresh' | 'trophy';

export type RetrieveTechnique =
  | 'sink'
  | 'steady'
  | 'slow'
  | 'fast'
  | 'stop_and_go'
  | 'jigging'
  | 'twitching'
  | 'rod_lift';

export type LureCategory =
  | 'metal_jig'
  | 'minnow'
  | 'vibration'
  | 'popper'
  | 'soft_lure'
  | 'jighead'
  | 'live_bait'
  | 'bottom_bait';

export type LureSizeClass = 'XS' | 'S' | 'M' | 'L' | 'XL';

export type RodPower = 'UL' | 'L' | 'ML' | 'M' | 'MH' | 'H' | 'XH';

export type RodAction = 'fast' | 'medium_fast' | 'medium' | 'slow';

export type ReelType = 'spinning' | 'baitcasting' | 'offshore';

export type LineType = 'nylon' | 'PE' | 'fluoro';

export type SupportCategory =
  | 'landing_net'
  | 'cooler'
  | 'sonar'
  | 'hook_sharpener'
  | 'tackle_box';

export type GearCategory = 'rod' | 'reel' | 'line' | 'leader' | 'lure' | 'support';

export type EquipmentSlot =
  | 'rod'
  | 'reel'
  | 'line'
  | 'leader'
  | 'lure'
  | 'landing_net'
  | 'cooler'
  | 'sonar'
  | 'hook_sharpener'
  | 'tackle_box';

export type SkillId = 'fishing' | 'casting' | 'fighting' | 'equipment' | 'business';

export type FishId =
  | 'aji'
  | 'saba'
  | 'iwashi'
  | 'chinu'
  | 'seabass'
  | 'kasago'
  | 'mebaru'
  | 'kisu'
  | 'haze'
  | 'karei'
  | 'hirame'
  | 'tachiuo'
  | 'sagoshi'
  | 'sawara'
  | 'hamachi'
  | 'buri'
  | 'kanpachi'
  | 'madai'
  | 'tuna'
  | 'ryujin_leviathan'
  | 'oikawa'
  | 'ayu'
  | 'koi'
  | 'namazu';

export type FishBehaviorStyle =
  | 'flutter_dart'
  | 'high_speed_zigzag'
  | 'bottom_burst'
  | 'surface_jumper'
  | 'rock_hugger'
  | 'flat_anchor'
  | 'razor_slasher'
  | 'deep_runner'
  | 'endurance_titan'
  | 'legendary_sovereign';

export interface FishFightProfile {
  behaviorStyle: FishBehaviorStyle;
  /** Base pulling power in kgf at median weight. */
  basePowerKg: number;
  /** Base stamina pool before weight scaling. */
  stamina: number;
  /** Probability [0..1] per burst cycle to leap above water surface. */
  jumpChance: number;
  /** Tendency [0..1] to dive toward bottom/structure. */
  diveTendency: number;
  /** Burst speed multiplier over steady swim speed. */
  burstSpeedMultiplier: number;
  /** Leader abrasion multiplier (1.0 normal, >2.0 for sharp-toothed species like Sawara). */
  leaderAbrasionFactor: number;
  /** Stamina efficiency factor (>1.0 resists fatigue longer). */
  enduranceFactor: number;
  /** Intensity [0..1] of violent headshakes causing tension spikes. */
  headshakeIntensity: number;
}

export type FishBodyShape =
  | 'torpedo'
  | 'fusiform'
  | 'deep_oval'
  | 'flatfish'
  | 'ribbon'
  | 'bottom_goby'
  | 'tuna_giant'
  | 'leviathan';

export interface FishVisualProfile {
  bodyShape: FishBodyShape;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  finColor: string;
  /** Base visual length scale factor in Three.js meters relative to lengthCm. */
  scaleMultiplier: number;
  bioluminescent?: boolean;
}

export interface FishSpecies {
  id: FishId;
  nameVi: string;
  nameJa: string;
  nameEn: string;
  descriptionVi: string;
  rarity: FishRarity;
  waterType: WaterType;
  habitatMaps: LocationId[];
  depthLayer: DepthLayer;
  /** Preferred depth range in meters. */
  preferredDepthRangeM: [number, number];
  minWeightKg: number;
  maxWeightKg: number;
  minLengthCm: number;
  maxLengthCm: number;
  /** Base encounter weight before environmental/lure multipliers. */
  baseEncounterRate: number;
  /** Reaction window duration in seconds during FishBite. */
  hookWindowSec: number;
  /** Weight threshold (kg) above which a landing net is required. */
  requiresNetThresholdKg: number;
  preferredLures: LureCategory[];
  preferredColors: string[];
  preferredTechniques: RetrieveTechnique[];
  preferredTimes: TimeOfDay[];
  preferredTide: TideState[];
  preferredWeather: WeatherType[];
  preferredSeasons: Season[];
  waterTempRangeC: [number, number];
  fightProfile: FishFightProfile;
  visualProfile: FishVisualProfile;
  basePricePerKg: number;
  baseExp: number;
  isM1Core?: boolean;
}

export interface CaughtFish {
  uid: string;
  speciesId: FishId;
  weightKg: number;
  lengthCm: number;
  quality: FishQuality;
  caughtAt: number;
  locationId: LocationId;
  zoneId?: string;
  sold: boolean;
  /** Optional catch verification token ID from FishingSimulation. */
  catchId?: string;
  /** Estimated market value snapshot at catch time (JPY). */
  estimatedValueJpy?: number;
}

export interface BaseGearDef {
  id: string;
  category: GearCategory;
  nameVi: string;
  nameEn: string;
  descriptionVi: string;
  priceJpy: number;
  unlockLevel: number;
  maxDurability: number;
  isStarter?: boolean;
  isConsumable?: boolean;
  tierColor?: string;
}

export interface RodDef extends BaseGearDef {
  category: 'rod';
  lengthM: number;
  powerClass: RodPower;
  action: RodAction;
  lureWeightMinG: number;
  lureWeightMaxG: number;
  castPower: number;
  maxLoadKg: number;
  maxLineLb: number;
}

export interface ReelDef extends BaseGearDef {
  category: 'reel';
  reelType: ReelType;
  maxDragKg: number;
  retrieveRateMps: number;
  gearRatio: number;
  spoolCapacityM: number;
  recommendedRodPowers: RodPower[];
}

export interface LineDef extends BaseGearDef {
  category: 'line';
  lineType: Exclude<LineType, 'fluoro'>;
  strengthKg: number;
  strengthLb: number;
  diameterMm: number;
  spoolLengthM: number;
  stretchFactor: number;
  visibilityFactor: number;
}

export interface LeaderDef extends BaseGearDef {
  category: 'leader';
  lineType: 'fluoro';
  strengthKg: number;
  strengthLb: number;
  diameterMm: number;
  abrasionResistance: number;
  lengthM: number;
}

export interface LureDef extends BaseGearDef {
  category: 'lure';
  lureType: LureCategory;
  weightG: number;
  sinkRateMps: number;
  targetDepthM: number;
  targetLayer: DepthLayer;
  color: string;
  sizeClass: LureSizeClass;
  aerodynamics: number;
  attractionBonus: number;
}

export interface SupportGearDef extends BaseGearDef {
  category: 'support';
  supportCategory: SupportCategory;
  maxFishWeightKg?: number;
  freshnessPreserveFactor?: number;
  sonarRangeM?: number;
  hookStabilityBonus?: number;
  extraBagSlots?: number;
}

export type GearItemDef =
  | RodDef
  | ReelDef
  | LineDef
  | LeaderDef
  | LureDef
  | SupportGearDef;

export interface GearInstance {
  uid: string;
  defId: string;
  category: GearCategory;
  durability: number;
  maxDurability: number;
  quantity: number;
}

export interface EquippedLoadout {
  rodUid: string | null;
  reelUid: string | null;
  lineUid: string | null;
  leaderUid: string | null;
  lureUid: string | null;
  landingNetUid: string | null;
  coolerUid: string | null;
  sonarUid: string | null;
  hookSharpenerUid: string | null;
  tackleBoxUid: string | null;
}

export interface FishingZoneDef {
  id: string;
  nameVi: string;
  descriptionVi: string;
  waterType: WaterType;
  minDepthM: number;
  maxDepthM: number;
  castDistanceMaxM: number;
  /** Species IDs natively occurring in this zone. */
  speciesIds: FishId[];
  /** Relative probability [0..1] of an active baitfish school boost. */
  baitfishChance: number;
  /** World-space anchor hint for 3D scene placement. */
  anchorHint: { x: number; y: number; z: number; facingYawRad: number };
}

export interface LocationDef {
  id: LocationId;
  nameVi: string;
  nameEn: string;
  subtitleVi: string;
  descriptionVi: string;
  waterType: WaterType;
  unlockLevel: number;
  unlockCostJpy: number;
  unlockQuestId?: string;
  baseWaterTempC: number;
  zones: FishingZoneDef[];
  npcIds: string[];
  weatherWeights: Record<WeatherType, number>;
}

export type QuestCategory = 'tutorial' | 'progression' | 'unlock' | 'business' | 'legendary';

export type QuestObjectiveType =
  | 'cast_count'
  | 'catch_any'
  | 'catch_species'
  | 'catch_weight_total'
  | 'catch_single_weight'
  | 'sell_fish_count'
  | 'earn_jpy'
  | 'complete_orders'
  | 'buy_gear_category'
  | 'equip_gear'
  | 'visit_location'
  | 'talk_npc';

export interface QuestObjectiveDef {
  id: string;
  type: QuestObjectiveType;
  descriptionVi: string;
  targetCount: number;
  speciesId?: FishId;
  minWeightKg?: number;
  locationId?: LocationId;
  gearCategory?: GearCategory;
  npcId?: string;
}

export interface QuestRewardItem {
  defId: string;
  quantity: number;
}

export interface QuestRewardDef {
  exp: number;
  moneyJpy: number;
  items?: QuestRewardItem[];
  unlockLocationId?: LocationId;
}

export interface QuestDef {
  id: string;
  category: QuestCategory;
  titleVi: string;
  descriptionVi: string;
  giverNpcId: string;
  unlockLevel: number;
  prerequisiteQuestIds: string[];
  objectives: QuestObjectiveDef[];
  rewards: QuestRewardDef;
}

export type NpcRole = 'mentor' | 'tackle_shop' | 'fish_market' | 'restaurant';

export interface NpcDialogueLine {
  id: string;
  textVi: string;
  minLevel?: number;
}

export interface NpcDef {
  id: string;
  nameVi: string;
  roleTitleVi: string;
  role: NpcRole;
  locationId: LocationId;
  greetingVi: string;
  dialogues: NpcDialogueLine[];
  appearance: {
    coatColor: string;
    hatColor?: string;
    accentColor: string;
  };
}

export interface OrderRequirement {
  speciesId: FishId;
  minWeightKg?: number;
  quantity: number;
}

export interface OrderDef {
  id: string;
  npcId: string;
  titleVi: string;
  descriptionVi: string;
  unlockLevel: number;
  requirements: OrderRequirement[];
  rewardJpy: number;
  rewardExp: number;
  isRepeatable: boolean;
}

export interface SkillDef {
  id: SkillId;
  nameVi: string;
  descriptionVi: string;
  maxLevel: number;
  effectPerLevelVi: string;
}

export interface LevelTierDef {
  id: string;
  nameVi: string;
  minLevel: number;
  maxLevel: number;
  badgeColor: string;
  summaryVi: string;
}

export interface AchievementDef {
  id: string;
  titleVi: string;
  descriptionVi: string;
  category: 'catching' | 'exploration' | 'economy' | 'mastery';
  targetValue: number;
  metricKey:
    | 'total_catches'
    | 'unique_species'
    | 'total_earned_jpy'
    | 'orders_completed'
    | 'player_level'
    | 'max_fish_weight_kg'
    | 'legendary_caught'
    | 'locations_unlocked';
  rewardJpy: number;
  rewardExp: number;
}

export interface BalanceConfig {
  currency: CurrencyCode;
  startingMoneyJpy: number;
  maxPlayerLevel: number;
  maxSkillLevel: number;
  baseInventoryFishSlots: number;
  baseBagGearSlots: number;
  levelExpBase: number;
  levelExpExponent: number;
  levelExpLinear: number;
  skillExpBase: number;
  skillExpExponent: number;
  fishWeightPriceExponent: number;
  rarityMultipliers: Record<FishRarity, number>;
  qualityMultipliers: Record<FishQuality, number>;
  qualityExpMultipliers: Record<FishQuality, number>;
  firstCatchExpMultiplier: number;
  marketTrendRange: [number, number];
  hotSpeciesCount: number;
  hotSpeciesMultiplierRange: [number, number];
  businessSellBonusPerLevel: number;
  businessOrderBonusPerLevel: number;
  businessRepairDiscountPerLevel: number;
  maxRepairDiscount: number;
  gearResaleBaseRatio: number;
  gearRepairCostRatio: number;
  netRequiredWeightKg: number;
  netRequiredLengthCm: number;
  trophyWeightRatioThreshold: number;
}

export interface StarterStateConfig {
  moneyJpy: number;
  unlockedLocations: LocationId[];
  startingLocationId: LocationId;
  starterEquipmentIds: {
    rod: string;
    reel: string;
    line: string;
    lures: Array<{ defId: string; quantity: number }>;
  };
}
