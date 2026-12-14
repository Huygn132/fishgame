import type { CaughtFish, FishId, GearInstance, GearItemDef } from '@/data/types';

export interface WalletSnapshot {
  balanceJpy: number;
  totalEarnedJpy: number;
  totalSpentJpy: number;
}

export interface WalletTransaction {
  amountJpy: number;
  balanceAfterJpy: number;
  reason: string;
  timestamp: number;
}

export interface ShopCatalogEntry {
  def: GearItemDef;
  unlocked: boolean;
  canAfford: boolean;
  ownedQuantity: number;
}

export interface ShopBuyResult {
  purchased: GearInstance;
  totalCostJpy: number;
  balanceAfterJpy: number;
}

export interface ShopSellResult {
  soldUid: string;
  defId: string;
  resaleJpy: number;
  balanceAfterJpy: number;
}

export interface ShopRepairResult {
  repairedUid: string;
  costJpy: number;
  durabilityAfter: number;
  balanceAfterJpy: number;
}

export interface MarketState {
  dayIndex: number;
  speciesMultipliers: Record<FishId, number>;
  hotSpeciesIds: FishId[];
}

export interface FishPriceQuote {
  uid: string;
  speciesId: FishId;
  unitPriceJpy: number;
  marketMultiplier: number;
  isHot: boolean;
}

export interface SellFishResult {
  soldFish: CaughtFish[];
  totalEarnedJpy: number;
  balanceAfterJpy: number;
}
