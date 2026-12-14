import type {
  EquipmentSlot,
  GearCategory,
  GearItemDef,
  LeaderDef,
  LineDef,
  LureDef,
  ReelDef,
  RodDef,
  SupportGearDef,
} from '@/data/types';

export interface CompatibilityIssue {
  level: 'error' | 'warning';
  code: string;
  slot?: EquipmentSlot;
  messageVi: string;
}

export interface LoadoutCompatibilityReport {
  canFish: boolean;
  isOptimal: boolean;
  issues: CompatibilityIssue[];
  weakestLinkKg: number;
  maxCastWeightG: number;
  minCastWeightG: number;
}

export interface ResolvedLoadout {
  rod: RodDef | null;
  reel: ReelDef | null;
  line: LineDef | null;
  leader: LeaderDef | null;
  lure: LureDef | null;
  landingNet: SupportGearDef | null;
  cooler: SupportGearDef | null;
  sonar: SupportGearDef | null;
  hookSharpener: SupportGearDef | null;
  tackleBox: SupportGearDef | null;
}

export interface GearComparisonMetric {
  key: string;
  labelVi: string;
  valueA: number | string;
  valueB: number | string;
  delta?: number;
  higherIsBetter?: boolean;
}

export interface GearComparisonResult {
  ok: boolean;
  errorVi?: string;
  category?: GearCategory;
  itemA?: GearItemDef;
  itemB?: GearItemDef;
  metrics: GearComparisonMetric[];
  priceDeltaJpy: number;
}

/**
 * Structural tackle setup compatible with FishingSimulation without coupling to src/fishing.
 */
export interface FishingTacklePayload {
  rod: {
    id: string;
    name: string;
    lengthM: number;
    powerClass: RodDef['powerClass'];
    lureWeightMinG: number;
    lureWeightMaxG: number;
    castPower: number;
    maxLoadKg: number;
    shockAbsorption: number;
    durability: number;
  };
  reel: {
    id: string;
    name: string;
    maxDragKg: number;
    retrieveRateMps: number;
    spoolCapacityM: number;
    durability: number;
  };
  line: {
    id: string;
    name: string;
    material: 'nylon' | 'PE' | 'fluoro';
    strengthKg: number;
    diameterMm: number;
    durability: number;
  };
  leader: {
    id: string;
    name: string;
    material: 'nylon' | 'PE' | 'fluoro';
    strengthKg: number;
    integrity: number;
  } | null;
  lure: {
    id: string;
    name: string;
    category: LureDef['lureType'];
    weightG: number;
    sinkRateMps: number;
    targetDepthM: number;
    color: string;
    sizeClass: LureDef['sizeClass'];
    aerodynamics: number;
    hookQuality: number;
  };
  hasLandingNet: boolean;
}
