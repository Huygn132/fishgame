import {
  ALL_GEAR,
  calculateGearRepairCost,
  calculateGearResaleValue,
  getGearById,
} from '@/data';
import type { GearCategory } from '@/data/types';
import { EquipmentManager } from '@/equipment/EquipmentManager';
import type { GearComparisonResult } from '@/equipment/types';
import type { InventoryManager } from '@/inventory/InventoryManager';
import type { OperationResult } from '@/inventory/types';
import type {
  ShopBuyResult,
  ShopCatalogEntry,
  ShopRepairResult,
  ShopSellResult,
} from './types';
import type { Wallet } from './Wallet';

/**
 * Pure TypeScript Tackle Shop Service: catalog listing, buy, sell, repair, and compare.
 */
export class ShopService {
  public getCatalog(params: {
    playerLevel: number;
    wallet: Wallet;
    inventory: InventoryManager;
    category?: GearCategory;
  }): ShopCatalogEntry[] {
    const balance = params.wallet.getBalance();
    const list = params.category
      ? ALL_GEAR.filter((g) => g.category === params.category)
      : ALL_GEAR;

    return list.map((def) => {
      const ownedQuantity = params.inventory
        .getGearByDefId(def.id)
        .reduce((sum, g) => sum + g.quantity, 0);
      return {
        def,
        unlocked: params.playerLevel >= def.unlockLevel,
        canAfford: balance >= def.priceJpy,
        ownedQuantity,
      };
    });
  }

  public buyGear(params: {
    defId: string;
    quantity?: number;
    playerLevel: number;
    wallet: Wallet;
    inventory: InventoryManager;
    extraTackleBoxSlots?: number;
  }): OperationResult<ShopBuyResult> {
    const qty = params.quantity ?? 1;
    if (!Number.isInteger(qty) || qty <= 0) {
      return {
        ok: false,
        errorCode: 'INVALID_QUANTITY',
        errorVi: 'Số lượng mua phải là số nguyên dương.',
      };
    }

    const def = getGearById(params.defId);
    if (!def) {
      return {
        ok: false,
        errorCode: 'UNKNOWN_GEAR',
        errorVi: 'Món ngư cụ không tồn tại trong cửa hàng.',
      };
    }

    if (params.playerLevel < def.unlockLevel) {
      return {
        ok: false,
        errorCode: 'LEVEL_LOCKED',
        errorVi: `Cần đạt cấp ${def.unlockLevel} để mở khóa ${def.nameVi}.`,
      };
    }

    const totalCostJpy = def.priceJpy * qty;
    if (!params.wallet.canAfford(totalCostJpy)) {
      return {
        ok: false,
        errorCode: 'INSUFFICIENT_FUNDS',
        errorVi: `Không đủ tiền mua ${def.nameVi} (cần ${totalCostJpy.toLocaleString('en-US')} JPY).`,
      };
    }

    const addResult = params.inventory.addGear(def.id, qty, {
      extraTackleBoxSlots: params.extraTackleBoxSlots ?? 0,
    });
    if (!addResult.ok || !addResult.data) {
      return {
        ok: false,
        errorCode: addResult.errorCode ?? 'INVENTORY_ADD_FAILED',
        errorVi: addResult.errorVi ?? 'Không thể thêm trang bị vào túi.',
      };
    }

    const debitResult = params.wallet.debit(totalCostJpy, `shop_buy:${def.id}x${qty}`);
    if (!debitResult.ok) {
      // Rollback inventory addition if debit failed
      params.inventory.removeGearQuantity(addResult.data.uid, qty);
      return {
        ok: false,
        errorCode: debitResult.errorCode,
        errorVi: debitResult.errorVi,
      };
    }

    return {
      ok: true,
      data: {
        purchased: addResult.data,
        totalCostJpy,
        balanceAfterJpy: params.wallet.getBalance(),
      },
    };
  }

  public sellGear(params: {
    uid: string;
    quantity?: number;
    wallet: Wallet;
    inventory: InventoryManager;
    equipment: EquipmentManager;
  }): OperationResult<ShopSellResult> {
    const qty = params.quantity ?? 1;
    if (!Number.isInteger(qty) || qty <= 0) {
      return {
        ok: false,
        errorCode: 'INVALID_QUANTITY',
        errorVi: 'Số lượng bán phải là số nguyên dương.',
      };
    }

    const instance = params.inventory.getGearByUid(params.uid);
    if (!instance) {
      return {
        ok: false,
        errorCode: 'GEAR_NOT_FOUND',
        errorVi: 'Không tìm thấy ngư cụ trong túi đồ.',
      };
    }

    if (params.equipment.isUidEquipped(params.uid) && instance.quantity <= qty) {
      return {
        ok: false,
        errorCode: 'GEAR_EQUIPPED',
        errorVi: 'Hãy tháo ngư cụ khỏi trang bị đang dùng trước khi bán.',
      };
    }

    const def = getGearById(instance.defId);
    if (!def) {
      return {
        ok: false,
        errorCode: 'UNKNOWN_GEAR',
        errorVi: 'Dữ liệu ngư cụ không hợp lệ.',
      };
    }

    const unitResale = calculateGearResaleValue({
      basePriceJpy: def.priceJpy,
      durability: instance.durability,
      maxDurability: instance.maxDurability,
    });
    const totalResaleJpy = Math.max(0, unitResale * qty);

    const removeRes = params.inventory.removeGearQuantity(params.uid, qty);
    if (!removeRes.ok) {
      return {
        ok: false,
        errorCode: removeRes.errorCode,
        errorVi: removeRes.errorVi,
      };
    }

    if (totalResaleJpy > 0) {
      params.wallet.credit(totalResaleJpy, `shop_sell:${def.id}x${qty}`);
    }

    return {
      ok: true,
      data: {
        soldUid: params.uid,
        defId: def.id,
        resaleJpy: totalResaleJpy,
        balanceAfterJpy: params.wallet.getBalance(),
      },
    };
  }

  public quoteRepairCost(params: {
    uid: string;
    businessSkillLevel: number;
    inventory: InventoryManager;
  }): OperationResult<number> {
    const instance = params.inventory.getGearByUid(params.uid);
    if (!instance) {
      return {
        ok: false,
        errorCode: 'GEAR_NOT_FOUND',
        errorVi: 'Không tìm thấy ngư cụ để sửa chữa.',
      };
    }
    const def = getGearById(instance.defId);
    if (!def) {
      return {
        ok: false,
        errorCode: 'UNKNOWN_GEAR',
        errorVi: 'Dữ liệu ngư cụ không hợp lệ.',
      };
    }
    const cost = calculateGearRepairCost({
      basePriceJpy: def.priceJpy,
      durability: instance.durability,
      maxDurability: instance.maxDurability,
      businessSkillLevel: params.businessSkillLevel,
    });
    return { ok: true, data: cost };
  }

  public repairGear(params: {
    uid: string;
    businessSkillLevel: number;
    wallet: Wallet;
    inventory: InventoryManager;
  }): OperationResult<ShopRepairResult> {
    const instance = params.inventory.getGearByUid(params.uid);
    if (!instance) {
      return {
        ok: false,
        errorCode: 'GEAR_NOT_FOUND',
        errorVi: 'Không tìm thấy ngư cụ để sửa chữa.',
      };
    }

    if (instance.durability >= instance.maxDurability) {
      return {
        ok: false,
        errorCode: 'ALREADY_FULL_DURABILITY',
        errorVi: 'Ngư cụ đang ở trạng thái 100% độ bền.',
      };
    }

    const quote = this.quoteRepairCost({
      uid: params.uid,
      businessSkillLevel: params.businessSkillLevel,
      inventory: params.inventory,
    });
    if (!quote.ok || quote.data === undefined) {
      return {
        ok: false,
        errorCode: quote.errorCode,
        errorVi: quote.errorVi,
      };
    }

    const costJpy = quote.data;
    if (costJpy > 0) {
      const debitRes = params.wallet.debit(costJpy, `shop_repair:${instance.defId}`);
      if (!debitRes.ok) {
        return {
          ok: false,
          errorCode: debitRes.errorCode,
          errorVi: debitRes.errorVi,
        };
      }
    }

    const updateRes = params.inventory.updateGearDurability(
      params.uid,
      instance.maxDurability,
    );
    if (!updateRes.ok || !updateRes.data) {
      if (costJpy > 0) {
        params.wallet.credit(costJpy, `shop_repair_refund:${instance.defId}`);
      }
      return {
        ok: false,
        errorCode: updateRes.errorCode,
        errorVi: updateRes.errorVi,
      };
    }

    return {
      ok: true,
      data: {
        repairedUid: params.uid,
        costJpy,
        durabilityAfter: updateRes.data.durability,
        balanceAfterJpy: params.wallet.getBalance(),
      },
    };
  }

  public compareGear(defIdA: string, defIdB: string): GearComparisonResult {
    return EquipmentManager.compareGearDefs(defIdA, defIdB);
  }
}
