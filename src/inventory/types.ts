import type {
  CaughtFish,
  FishId,
  FishQuality,
  GearInstance,
  LocationId,
} from '@/data/types';

export interface OperationResult<T = void> {
  ok: boolean;
  data?: T;
  errorCode?: string;
  errorVi?: string;
}

export interface AddFishInput {
  uid?: string;
  catchId?: string;
  speciesId: FishId;
  weightKg: number;
  lengthCm: number;
  quality: FishQuality;
  caughtAt: number;
  locationId: LocationId;
  zoneId?: string;
  estimatedValueJpy?: number;
}

export interface InventorySnapshot {
  fishBag: CaughtFish[];
  gearBag: GearInstance[];
  fishCapacity: number;
  gearCapacity: number;
}
