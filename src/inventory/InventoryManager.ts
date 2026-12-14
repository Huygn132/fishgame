import {
  BALANCE_CONFIG,
  getFishSpeciesById,
  getGearById,
} from '@/data';
import type {
  CaughtFish,
  GearCategory,
  GearInstance,
  GearItemDef,
} from '@/data/types';
import type { AddFishInput, InventorySnapshot, OperationResult } from './types';

function createUid(prefix: string, seq: number): string {
  return `${prefix}_${Date.now().toString(36)}_${seq.toString(36)}`;
}

/**
 * Pure TypeScript Inventory Manager for caught fish and owned gear/lures.
 * Enforces strict anti-duplication, non-negative quantities, and capacity bounds.
 */
export class InventoryManager {
  private fishBag: CaughtFish[] = [];
  private gearBag: GearInstance[] = [];
  private processedCatchIds = new Set<string>();
  private uidCounter = 1;

  constructor(initial?: {
    fishBag?: CaughtFish[];
    gearBag?: GearInstance[];
    processedCatchIds?: string[];
  }) {
    if (initial?.fishBag) {
      this.fishBag = initial.fishBag.map((f) => ({ ...f }));
    }
    if (initial?.gearBag) {
      this.gearBag = initial.gearBag.map((g) => ({ ...g }));
    }
    if (initial?.processedCatchIds) {
      this.processedCatchIds = new Set(initial.processedCatchIds);
    }
    for (const f of this.fishBag) {
      if (f.catchId) this.processedCatchIds.add(f.catchId);
    }
  }

  public getFishBag(): CaughtFish[] {
    return this.fishBag.map((f) => ({ ...f }));
  }

  public getUnsoldFish(): CaughtFish[] {
    return this.fishBag.filter((f) => !f.sold).map((f) => ({ ...f }));
  }

  public getFishByUid(uid: string): CaughtFish | undefined {
    const found = this.fishBag.find((f) => f.uid === uid);
    return found ? { ...found } : undefined;
  }

  public getGearBag(): GearInstance[] {
    return this.gearBag.map((g) => ({ ...g }));
  }

  public getGearByUid(uid: string): GearInstance | undefined {
    const found = this.gearBag.find((g) => g.uid === uid);
    return found ? { ...found } : undefined;
  }

  public getGearByDefId(defId: string): GearInstance[] {
    return this.gearBag.filter((g) => g.defId === defId).map((g) => ({ ...g }));
  }

  public getGearByCategory(category: GearCategory): GearInstance[] {
    return this.gearBag.filter((g) => g.category === category).map((g) => ({ ...g }));
  }

  public hasProcessedCatchId(catchId: string): boolean {
    return this.processedCatchIds.has(catchId);
  }

  public getProcessedCatchIds(): string[] {
    return [...this.processedCatchIds];
  }

  public getFishCapacity(extraCoolerSlots = 0): number {
    return BALANCE_CONFIG.baseInventoryFishSlots + Math.max(0, Math.floor(extraCoolerSlots));
  }

  public getGearCapacity(extraTackleBoxSlots = 0): number {
    return BALANCE_CONFIG.baseBagGearSlots + Math.max(0, Math.floor(extraTackleBoxSlots));
  }

  public getUnsoldFishCount(): number {
    let count = 0;
    for (const fish of this.fishBag) {
      if (!fish.sold) count++;
    }
    return count;
  }

  public addFish(
    input: AddFishInput,
    extraCoolerSlots = 0,
  ): OperationResult<CaughtFish> {
    if (!Number.isFinite(input.weightKg) || input.weightKg <= 0) {
      return {
        ok: false,
        errorCode: 'INVALID_WEIGHT',
        errorVi: 'Khối lượng cá không hợp lệ.',
      };
    }
    if (!Number.isFinite(input.lengthCm) || input.lengthCm <= 0) {
      return {
        ok: false,
        errorCode: 'INVALID_LENGTH',
        errorVi: 'Chiều dài cá không hợp lệ.',
      };
    }
    const species = getFishSpeciesById(input.speciesId);
    if (!species) {
      return {
        ok: false,
        errorCode: 'UNKNOWN_SPECIES',
        errorVi: 'Loài cá không tồn tại trong dữ liệu.',
      };
    }

    if (input.catchId && this.processedCatchIds.has(input.catchId)) {
      return {
        ok: false,
        errorCode: 'DUPLICATE_CATCH',
        errorVi: 'Chiến lợi phẩm này đã được ghi nhận trước đó.',
      };
    }

    const uid = input.uid ?? createUid('fish', this.uidCounter++);
    if (this.fishBag.some((f) => f.uid === uid)) {
      return {
        ok: false,
        errorCode: 'DUPLICATE_FISH_UID',
        errorVi: 'Mã cá bị trùng lặp trong giỏ cá.',
      };
    }

    const capacity = this.getFishCapacity(extraCoolerSlots);
    if (this.getUnsoldFishCount() >= capacity) {
      return {
        ok: false,
        errorCode: 'FISH_BAG_FULL',
        errorVi: `Giỏ cá đã đầy (${capacity} con). Hãy bán bớt cá hoặc nâng cấp Thùng Giữ Lạnh!`,
      };
    }

    const caughtFish: CaughtFish = {
      uid,
      speciesId: input.speciesId,
      weightKg: Math.round(input.weightKg * 1000) / 1000,
      lengthCm: Math.round(input.lengthCm * 10) / 10,
      quality: input.quality,
      caughtAt: input.caughtAt,
      locationId: input.locationId,
      zoneId: input.zoneId,
      sold: false,
      catchId: input.catchId,
      estimatedValueJpy: input.estimatedValueJpy,
    };

    this.fishBag.push(caughtFish);
    if (input.catchId) {
      this.processedCatchIds.add(input.catchId);
    }

    return { ok: true, data: { ...caughtFish } };
  }

  /**
   * Records a catchId as processed without keeping the fish in the bag
   * (used for quick-sell or release directly from Catch Result).
   */
  public markCatchIdProcessed(catchId: string): boolean {
    if (!catchId || this.processedCatchIds.has(catchId)) {
      return false;
    }
    this.processedCatchIds.add(catchId);
    return true;
  }

  /**
   * Atomically marks a fish as sold and removes it from the active fish bag.
   * Guarantees the same fish UID can NEVER be sold twice.
   */
  public consumeFishForSale(uid: string): OperationResult<CaughtFish> {
    const idx = this.fishBag.findIndex((f) => f.uid === uid);
    if (idx === -1) {
      return {
        ok: false,
        errorCode: 'FISH_NOT_FOUND',
        errorVi: 'Không tìm thấy cá trong giỏ để bán.',
      };
    }

    const fish = this.fishBag[idx]!;
    if (fish.sold) {
      return {
        ok: false,
        errorCode: 'ALREADY_SOLD',
        errorVi: 'Con cá này đã được bán trước đó.',
      };
    }

    fish.sold = true;
    const snapshot = { ...fish };
    this.fishBag.splice(idx, 1);
    return { ok: true, data: snapshot };
  }

  /**
   * Atomically consumes multiple distinct fish UIDs (for bulk sale or restaurant orders).
   * Validates every UID before mutating state so partial corruption cannot occur.
   */
  public consumeMultipleFish(uids: string[]): OperationResult<CaughtFish[]> {
    const uniqueUids = [...new Set(uids)];
    if (uniqueUids.length !== uids.length) {
      return {
        ok: false,
        errorCode: 'DUPLICATE_FISH_SELECTION',
        errorVi: 'Không thể chọn trùng cùng một con cá.',
      };
    }

    const indices: number[] = [];
    for (const uid of uniqueUids) {
      const idx = this.fishBag.findIndex((f) => f.uid === uid);
      if (idx === -1 || this.fishBag[idx]!.sold) {
        return {
          ok: false,
          errorCode: 'FISH_UNAVAILABLE',
          errorVi: 'Một hoặc nhiều con cá không còn tồn tại hoặc đã bán.',
        };
      }
      indices.push(idx);
    }

    const consumed: CaughtFish[] = [];
    const uidSet = new Set(uniqueUids);
    const remaining: CaughtFish[] = [];
    for (const fish of this.fishBag) {
      if (uidSet.has(fish.uid)) {
        fish.sold = true;
        consumed.push({ ...fish });
      } else {
        remaining.push(fish);
      }
    }
    this.fishBag = remaining;

    return { ok: true, data: consumed };
  }

  public addGear(
    defId: string,
    quantity = 1,
    options?: {
      durability?: number;
      extraTackleBoxSlots?: number;
      preferredUid?: string;
    },
  ): OperationResult<GearInstance> {
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return {
        ok: false,
        errorCode: 'INVALID_QUANTITY',
        errorVi: 'Số lượng trang bị phải là số nguyên dương.',
      };
    }

    const def: GearItemDef | undefined = getGearById(defId);
    if (!def) {
      return {
        ok: false,
        errorCode: 'UNKNOWN_GEAR',
        errorVi: 'Mã ngư cụ không tồn tại.',
      };
    }

    const durability = Math.max(
      0,
      Math.min(def.maxDurability, options?.durability ?? def.maxDurability),
    );

    // Stack consumables and lures with matching full durability cleanly
    const stackable = Boolean(def.isConsumable || def.category === 'lure');
    if (stackable) {
      const existing = this.gearBag.find(
        (g) => g.defId === defId && g.durability === durability,
      );
      if (existing) {
        existing.quantity += quantity;
        return { ok: true, data: { ...existing } };
      }
    }

    const capacity = this.getGearCapacity(options?.extraTackleBoxSlots ?? 0);
    const slotsNeeded = stackable ? 1 : quantity;
    if (this.gearBag.length + slotsNeeded > capacity) {
      return {
        ok: false,
        errorCode: 'GEAR_BAG_FULL',
        errorVi: `Túi đồ đã đầy (${capacity} ô). Hãy bán bớt hoặc mua Hộp Ngư Cụ!`,
      };
    }

    if (stackable) {
      const uid = options?.preferredUid ?? createUid('gear', this.uidCounter++);
      if (this.gearBag.some((g) => g.uid === uid)) {
        return {
          ok: false,
          errorCode: 'DUPLICATE_GEAR_UID',
          errorVi: 'Mã trang bị bị trùng.',
        };
      }
      const created: GearInstance = {
        uid,
        defId: def.id,
        category: def.category,
        durability,
        maxDurability: def.maxDurability,
        quantity,
      };
      this.gearBag.push(created);
      return { ok: true, data: { ...created } };
    }

    let lastCreated: GearInstance | undefined;
    for (let i = 0; i < quantity; i++) {
      const uid =
        i === 0 && options?.preferredUid
          ? options.preferredUid
          : createUid('gear', this.uidCounter++);
      if (this.gearBag.some((g) => g.uid === uid)) {
        return {
          ok: false,
          errorCode: 'DUPLICATE_GEAR_UID',
          errorVi: 'Mã trang bị bị trùng.',
        };
      }
      const created: GearInstance = {
        uid,
        defId: def.id,
        category: def.category,
        durability,
        maxDurability: def.maxDurability,
        quantity: 1,
      };
      this.gearBag.push(created);
      lastCreated = created;
    }

    return { ok: true, data: { ...lastCreated! } };
  }

  public removeGearQuantity(uid: string, quantity = 1): OperationResult<GearInstance> {
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return {
        ok: false,
        errorCode: 'INVALID_QUANTITY',
        errorVi: 'Số lượng cần trừ phải là số nguyên dương.',
      };
    }

    const idx = this.gearBag.findIndex((g) => g.uid === uid);
    if (idx === -1) {
      return {
        ok: false,
        errorCode: 'GEAR_NOT_FOUND',
        errorVi: 'Không tìm thấy trang bị trong túi đồ.',
      };
    }

    const instance = this.gearBag[idx]!;
    if (instance.quantity < quantity) {
      return {
        ok: false,
        errorCode: 'INSUFFICIENT_QUANTITY',
        errorVi: 'Số lượng trang bị trong túi không đủ.',
      };
    }

    instance.quantity -= quantity;
    const resultCopy: GearInstance = { ...instance };
    if (instance.quantity <= 0) {
      this.gearBag.splice(idx, 1);
    }

    return { ok: true, data: resultCopy };
  }

  public updateGearDurability(uid: string, newDurability: number): OperationResult<GearInstance> {
    if (!Number.isFinite(newDurability)) {
      return {
        ok: false,
        errorCode: 'INVALID_DURABILITY',
        errorVi: 'Độ bền trang bị không hợp lệ.',
      };
    }
    const instance = this.gearBag.find((g) => g.uid === uid);
    if (!instance) {
      return {
        ok: false,
        errorCode: 'GEAR_NOT_FOUND',
        errorVi: 'Không tìm thấy trang bị trong túi đồ.',
      };
    }

    instance.durability = Math.max(
      0,
      Math.min(instance.maxDurability, Math.round(newDurability * 100) / 100),
    );
    return { ok: true, data: { ...instance } };
  }

  public getSnapshot(extraCoolerSlots = 0, extraTackleBoxSlots = 0): InventorySnapshot {
    return {
      fishBag: this.getFishBag(),
      gearBag: this.getGearBag(),
      fishCapacity: this.getFishCapacity(extraCoolerSlots),
      gearCapacity: this.getGearCapacity(extraTackleBoxSlots),
    };
  }
}
