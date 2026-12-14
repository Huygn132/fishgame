import {
  BALANCE_CONFIG,
  calculateFishPriceJpy,
  FISH_SPECIES,
  getFishSpeciesById,
} from '@/data';
import type { CaughtFish, FishId } from '@/data/types';
import type { InventoryManager } from '@/inventory/InventoryManager';
import type { OperationResult } from '@/inventory/types';
import type { FishPriceQuote, MarketState, SellFishResult } from './types';
import type { Wallet } from './Wallet';

function seededHash(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 0x100000000;
  };
}

/**
 * Pure TypeScript Fish Market Service: dynamic daily fluctuations, hot species,
 * single/bulk selling with strict anti-double-sell enforcement.
 */
export class FishMarketService {
  private marketState: MarketState;

  constructor(initialState?: MarketState) {
    this.marketState = initialState
      ? {
          dayIndex: initialState.dayIndex,
          speciesMultipliers: { ...initialState.speciesMultipliers },
          hotSpeciesIds: [...initialState.hotSpeciesIds],
        }
      : FishMarketService.generateMarketState(1);
  }

  public static generateMarketState(dayIndex: number, seedOffset = 1337): MarketState {
    const safeDay = Math.max(1, Math.floor(dayIndex));
    const rng = seededHash(safeDay * 7919 + seedOffset);
    const [minTrend, maxTrend] = BALANCE_CONFIG.marketTrendRange;
    const [minHot, maxHot] = BALANCE_CONFIG.hotSpeciesMultiplierRange;

    const speciesMultipliers = {} as Record<FishId, number>;
    for (const species of FISH_SPECIES) {
      const mult = minTrend + rng() * (maxTrend - minTrend);
      speciesMultipliers[species.id] = Math.round(mult * 100) / 100;
    }

    const pool = FISH_SPECIES.map((s) => s.id);
    const hotSpeciesIds: FishId[] = [];
    const hotCount = Math.min(BALANCE_CONFIG.hotSpeciesCount, pool.length);
    for (let i = 0; i < hotCount; i++) {
      const pickIdx = Math.floor(rng() * pool.length);
      const picked = pool.splice(pickIdx, 1)[0]!;
      hotSpeciesIds.push(picked);
      const hotMult = minHot + rng() * (maxHot - minHot);
      speciesMultipliers[picked] = Math.round(hotMult * 100) / 100;
    }

    return {
      dayIndex: safeDay,
      speciesMultipliers,
      hotSpeciesIds,
    };
  }

  public getMarketState(): MarketState {
    return {
      dayIndex: this.marketState.dayIndex,
      speciesMultipliers: { ...this.marketState.speciesMultipliers },
      hotSpeciesIds: [...this.marketState.hotSpeciesIds],
    };
  }

  public rollNewDay(dayIndex: number, seedOffset = 1337): MarketState {
    this.marketState = FishMarketService.generateMarketState(dayIndex, seedOffset);
    return this.getMarketState();
  }

  public quoteFish(fish: CaughtFish, businessSkillLevel = 1): FishPriceQuote {
    const species = getFishSpeciesById(fish.speciesId);
    const multiplier = this.marketState.speciesMultipliers[fish.speciesId] ?? 1.0;
    const isHot = this.marketState.hotSpeciesIds.includes(fish.speciesId);

    const unitPriceJpy = species
      ? calculateFishPriceJpy({
          species,
          weightKg: fish.weightKg,
          quality: fish.quality,
          marketMultiplier: multiplier,
          businessSkillLevel,
        })
      : 0;

    return {
      uid: fish.uid,
      speciesId: fish.speciesId,
      unitPriceJpy,
      marketMultiplier: multiplier,
      isHot,
    };
  }

  public sellSingleFish(params: {
    uid: string;
    wallet: Wallet;
    inventory: InventoryManager;
    businessSkillLevel?: number;
  }): OperationResult<SellFishResult> {
    const fish = params.inventory.getFishByUid(params.uid);
    if (!fish) {
      return {
        ok: false,
        errorCode: 'FISH_NOT_FOUND',
        errorVi: 'Không tìm thấy cá trong giỏ để bán.',
      };
    }
    if (fish.sold) {
      return {
        ok: false,
        errorCode: 'ALREADY_SOLD',
        errorVi: 'Con cá này đã được bán trước đó.',
      };
    }

    const quote = this.quoteFish(fish, params.businessSkillLevel ?? 1);
    const consumed = params.inventory.consumeFishForSale(params.uid);
    if (!consumed.ok || !consumed.data) {
      return {
        ok: false,
        errorCode: consumed.errorCode,
        errorVi: consumed.errorVi,
      };
    }

    params.wallet.credit(quote.unitPriceJpy, `market_sell:${fish.speciesId}`);
    return {
      ok: true,
      data: {
        soldFish: [consumed.data],
        totalEarnedJpy: quote.unitPriceJpy,
        balanceAfterJpy: params.wallet.getBalance(),
      },
    };
  }

  public sellBulkFish(params: {
    uids: string[];
    wallet: Wallet;
    inventory: InventoryManager;
    businessSkillLevel?: number;
  }): OperationResult<SellFishResult> {
    if (params.uids.length === 0) {
      return {
        ok: false,
        errorCode: 'EMPTY_SELECTION',
        errorVi: 'Chưa chọn con cá nào để bán.',
      };
    }

    const uniqueUids = [...new Set(params.uids)];
    if (uniqueUids.length !== params.uids.length) {
      return {
        ok: false,
        errorCode: 'DUPLICATE_SELECTION',
        errorVi: 'Không thể bán trùng cùng một con cá.',
      };
    }

    let totalEarnedJpy = 0;
    for (const uid of uniqueUids) {
      const fish = params.inventory.getFishByUid(uid);
      if (!fish || fish.sold) {
        return {
          ok: false,
          errorCode: 'FISH_UNAVAILABLE',
          errorVi: 'Có cá không tồn tại hoặc đã bán.',
        };
      }
      totalEarnedJpy += this.quoteFish(fish, params.businessSkillLevel ?? 1).unitPriceJpy;
    }

    const consumed = params.inventory.consumeMultipleFish(uniqueUids);
    if (!consumed.ok || !consumed.data) {
      return {
        ok: false,
        errorCode: consumed.errorCode,
        errorVi: consumed.errorVi,
      };
    }

    params.wallet.credit(totalEarnedJpy, `market_bulk_sell:${consumed.data.length}`);
    return {
      ok: true,
      data: {
        soldFish: consumed.data,
        totalEarnedJpy,
        balanceAfterJpy: params.wallet.getBalance(),
      },
    };
  }

  public sellAllFish(params: {
    wallet: Wallet;
    inventory: InventoryManager;
    businessSkillLevel?: number;
  }): OperationResult<SellFishResult> {
    const unsold = params.inventory.getUnsoldFish();
    if (unsold.length === 0) {
      return {
        ok: false,
        errorCode: 'NO_FISH_TO_SELL',
        errorVi: 'Giỏ cá đang trống.',
      };
    }
    return this.sellBulkFish({
      uids: unsold.map((f) => f.uid),
      wallet: params.wallet,
      inventory: params.inventory,
      businessSkillLevel: params.businessSkillLevel,
    });
  }
}
