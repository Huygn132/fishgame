import type { CaughtFish, OrderDef } from '@/data/types';

export interface OrderAvailability {
  order: OrderDef;
  unlocked: boolean;
  alreadyCompletedNonRepeatable: boolean;
  canFulfill: boolean;
  matchedFishUids: string[];
  completionCount: number;
  effectiveRewardJpy: number;
}

export interface OrderFulfillResult {
  orderId: string;
  consumedFish: CaughtFish[];
  rewardJpy: number;
  rewardExp: number;
  balanceAfterJpy: number;
}

export interface StallListing {
  fish: CaughtFish;
  askingPriceJpy: number;
  stockedAt: number;
}

export interface BusinessSnapshot {
  completedOrderCounts: Record<string, number>;
  stallListings: StallListing[];
}
