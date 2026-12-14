import {
  BALANCE_CONFIG,
  calculateFishPriceJpy,
  getFishSpeciesById,
  getOrderById,
  RESTAURANT_ORDERS,
} from '@/data';
import type { CaughtFish, OrderDef } from '@/data/types';
import type { Wallet } from '@/economy/Wallet';
import type { InventoryManager } from '@/inventory/InventoryManager';
import type { OperationResult } from '@/inventory/types';
import type {
  BusinessSnapshot,
  OrderAvailability,
  OrderFulfillResult,
  StallListing,
} from './types';

export const STALL_MAX_SLOTS = 6;

/**
 * Pure TypeScript Business & Orders Manager:
 * - Restaurant orders (Seto Sea Kitchen) with atomic fish matching & anti-double-use.
 * - Small coastal fish stall where players display fresh fish for direct markup sales.
 */
export class OrderManager {
  private completedOrderCounts: Record<string, number> = {};
  private stallListings: StallListing[] = [];

  constructor(initial?: Partial<BusinessSnapshot>) {
    if (initial?.completedOrderCounts) {
      this.completedOrderCounts = { ...initial.completedOrderCounts };
    }
    if (initial?.stallListings) {
      this.stallListings = initial.stallListings.map((l) => ({
        fish: { ...l.fish },
        askingPriceJpy: l.askingPriceJpy,
        stockedAt: l.stockedAt,
      }));
    }
  }

  public getCompletedCount(orderId: string): number {
    return this.completedOrderCounts[orderId] ?? 0;
  }

  public getTotalOrdersCompleted(): number {
    let total = 0;
    for (const count of Object.values(this.completedOrderCounts)) {
      total += count;
    }
    return total;
  }

  public getStallListings(): StallListing[] {
    return this.stallListings.map((l) => ({
      fish: { ...l.fish },
      askingPriceJpy: l.askingPriceJpy,
      stockedAt: l.stockedAt,
    }));
  }

  public static computeEffectiveOrderRewardJpy(
    order: OrderDef,
    businessSkillLevel: number,
  ): number {
    const bizLv = Math.max(1, businessSkillLevel);
    const mult = 1 + (bizLv - 1) * BALANCE_CONFIG.businessOrderBonusPerLevel;
    return Math.round(order.rewardJpy * mult);
  }

  public matchOrderFish(order: OrderDef, unsoldFish: CaughtFish[]): string[] | null {
    const usedUids = new Set<string>();
    const matchedUids: string[] = [];

    // Sort lighter qualifying fish first so trophy fish aren't unnecessarily sacrificed
    const sortedPool = [...unsoldFish].sort((a, b) => a.weightKg - b.weightKg);

    for (const req of order.requirements) {
      let foundForReq = 0;
      for (const fish of sortedPool) {
        if (fish.sold || usedUids.has(fish.uid)) continue;
        if (fish.speciesId !== req.speciesId) continue;
        if (req.minWeightKg !== undefined && fish.weightKg < req.minWeightKg) continue;

        usedUids.add(fish.uid);
        matchedUids.push(fish.uid);
        foundForReq++;
        if (foundForReq >= req.quantity) break;
      }
      if (foundForReq < req.quantity) {
        return null;
      }
    }

    return matchedUids;
  }

  public getOrdersOverview(params: {
    playerLevel: number;
    businessSkillLevel: number;
    inventory: InventoryManager;
  }): OrderAvailability[] {
    const unsold = params.inventory.getUnsoldFish();
    return RESTAURANT_ORDERS.map((order) => {
      const unlocked = params.playerLevel >= order.unlockLevel;
      const completionCount = this.getCompletedCount(order.id);
      const alreadyCompletedNonRepeatable = !order.isRepeatable && completionCount > 0;
      const matched =
        unlocked && !alreadyCompletedNonRepeatable ? this.matchOrderFish(order, unsold) : null;

      return {
        order,
        unlocked,
        alreadyCompletedNonRepeatable,
        canFulfill: matched !== null,
        matchedFishUids: matched ?? [],
        completionCount,
        effectiveRewardJpy: OrderManager.computeEffectiveOrderRewardJpy(
          order,
          params.businessSkillLevel,
        ),
      };
    });
  }

  public fulfillOrder(params: {
    orderId: string;
    playerLevel: number;
    businessSkillLevel: number;
    wallet: Wallet;
    inventory: InventoryManager;
  }): OperationResult<OrderFulfillResult> {
    const order = getOrderById(params.orderId);
    if (!order) {
      return {
        ok: false,
        errorCode: 'ORDER_NOT_FOUND',
        errorVi: 'Không tìm thấy đơn hàng nhà hàng.',
      };
    }
    if (params.playerLevel < order.unlockLevel) {
      return {
        ok: false,
        errorCode: 'ORDER_LOCKED',
        errorVi: `Cần đạt cấp ${order.unlockLevel} để nhận đơn hàng này.`,
      };
    }
    if (!order.isRepeatable && this.getCompletedCount(order.id) > 0) {
      return {
        ok: false,
        errorCode: 'ORDER_ALREADY_COMPLETED',
        errorVi: 'Đơn hàng một lần này đã được hoàn thành.',
      };
    }

    const matchedUids = this.matchOrderFish(order, params.inventory.getUnsoldFish());
    if (!matchedUids) {
      return {
        ok: false,
        errorCode: 'REQUIREMENTS_NOT_MET',
        errorVi: 'Chưa đủ cá đúng loài và khối lượng theo yêu cầu đơn hàng.',
      };
    }

    const consumed = params.inventory.consumeMultipleFish(matchedUids);
    if (!consumed.ok || !consumed.data) {
      return {
        ok: false,
        errorCode: consumed.errorCode,
        errorVi: consumed.errorVi,
      };
    }

    const rewardJpy = OrderManager.computeEffectiveOrderRewardJpy(
      order,
      params.businessSkillLevel,
    );
    params.wallet.credit(rewardJpy, `order:${order.id}`);
    this.completedOrderCounts[order.id] = this.getCompletedCount(order.id) + 1;

    return {
      ok: true,
      data: {
        orderId: order.id,
        consumedFish: consumed.data,
        rewardJpy,
        rewardExp: order.rewardExp,
        balanceAfterJpy: params.wallet.getBalance(),
      },
    };
  }

  public stockFishToStall(params: {
    fishUid: string;
    inventory: InventoryManager;
    businessSkillLevel: number;
    nowMs?: number;
  }): OperationResult<StallListing> {
    if (this.stallListings.length >= STALL_MAX_SLOTS) {
      return {
        ok: false,
        errorCode: 'STALL_FULL',
        errorVi: `Quầy cá nhỏ đã đầy (${STALL_MAX_SLOTS} khay trưng bày).`,
      };
    }

    const fish = params.inventory.getFishByUid(params.fishUid);
    if (!fish || fish.sold) {
      return {
        ok: false,
        errorCode: 'FISH_UNAVAILABLE',
        errorVi: 'Không thể trưng bày cá không tồn tại hoặc đã bán.',
      };
    }

    const species = getFishSpeciesById(fish.speciesId);
    if (!species) {
      return {
        ok: false,
        errorCode: 'UNKNOWN_SPECIES',
        errorVi: 'Dữ liệu loài cá không hợp lệ.',
      };
    }

    // Consume from inventory bag so the same fish can NEVER be sold at Market simultaneously
    const consumed = params.inventory.consumeFishForSale(params.fishUid);
    if (!consumed.ok || !consumed.data) {
      return {
        ok: false,
        errorCode: consumed.errorCode,
        errorVi: consumed.errorVi,
      };
    }

    const basePrice = calculateFishPriceJpy({
      species,
      weightKg: fish.weightKg,
      quality: fish.quality,
      marketMultiplier: 1.2,
      businessSkillLevel: params.businessSkillLevel,
    });

    const listing: StallListing = {
      fish: { ...consumed.data, sold: false },
      askingPriceJpy: basePrice,
      stockedAt: params.nowMs ?? Date.now(),
    };
    this.stallListings.push(listing);

    return {
      ok: true,
      data: {
        fish: { ...listing.fish },
        askingPriceJpy: listing.askingPriceJpy,
        stockedAt: listing.stockedAt,
      },
    };
  }

  public sellStallFish(params: {
    fishUid: string;
    wallet: Wallet;
  }): OperationResult<{ fish: CaughtFish; earnedJpy: number; balanceAfterJpy: number }> {
    const idx = this.stallListings.findIndex((l) => l.fish.uid === params.fishUid);
    if (idx === -1) {
      return {
        ok: false,
        errorCode: 'STALL_ITEM_NOT_FOUND',
        errorVi: 'Không tìm thấy cá trên quầy.',
      };
    }

    const [listing] = this.stallListings.splice(idx, 1);
    const soldFish: CaughtFish = { ...listing!.fish, sold: true };
    params.wallet.credit(listing!.askingPriceJpy, `stall_sell:${soldFish.speciesId}`);

    return {
      ok: true,
      data: {
        fish: soldFish,
        earnedJpy: listing!.askingPriceJpy,
        balanceAfterJpy: params.wallet.getBalance(),
      },
    };
  }

  public sellAllStallFish(wallet: Wallet): OperationResult<{
    soldCount: number;
    totalEarnedJpy: number;
    balanceAfterJpy: number;
  }> {
    if (this.stallListings.length === 0) {
      return {
        ok: false,
        errorCode: 'STALL_EMPTY',
        errorVi: 'Quầy cá đang trống.',
      };
    }

    let totalEarnedJpy = 0;
    const count = this.stallListings.length;
    for (const listing of this.stallListings) {
      totalEarnedJpy += listing.askingPriceJpy;
    }
    this.stallListings = [];
    wallet.credit(totalEarnedJpy, `stall_sell_all:${count}`);

    return {
      ok: true,
      data: {
        soldCount: count,
        totalEarnedJpy,
        balanceAfterJpy: wallet.getBalance(),
      },
    };
  }

  public returnStallFishToBag(params: {
    fishUid: string;
    inventory: InventoryManager;
    extraCoolerSlots?: number;
  }): OperationResult<CaughtFish> {
    const idx = this.stallListings.findIndex((l) => l.fish.uid === params.fishUid);
    if (idx === -1) {
      return {
        ok: false,
        errorCode: 'STALL_ITEM_NOT_FOUND',
        errorVi: 'Không tìm thấy cá trên quầy.',
      };
    }

    const listing = this.stallListings[idx]!;
    const addRes = params.inventory.addFish(
      {
        uid: listing.fish.uid,
        speciesId: listing.fish.speciesId,
        weightKg: listing.fish.weightKg,
        lengthCm: listing.fish.lengthCm,
        quality: listing.fish.quality,
        caughtAt: listing.fish.caughtAt,
        locationId: listing.fish.locationId,
        zoneId: listing.fish.zoneId,
        estimatedValueJpy: listing.fish.estimatedValueJpy,
      },
      params.extraCoolerSlots ?? 0,
    );
    if (!addRes.ok || !addRes.data) {
      return {
        ok: false,
        errorCode: addRes.errorCode,
        errorVi: addRes.errorVi,
      };
    }

    this.stallListings.splice(idx, 1);
    return { ok: true, data: addRes.data };
  }

  public getSnapshot(): BusinessSnapshot {
    return {
      completedOrderCounts: { ...this.completedOrderCounts },
      stallListings: this.getStallListings(),
    };
  }
}
