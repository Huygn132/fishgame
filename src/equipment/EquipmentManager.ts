import { BALANCE_CONFIG, getGearById } from '@/data';
import type {
  EquipmentSlot,
  EquippedLoadout,
  GearInstance,
  GearItemDef,
  LeaderDef,
  LineDef,
  LureDef,
  ReelDef,
  RodDef,
  SupportGearDef,
} from '@/data/types';
import type { InventoryManager } from '@/inventory/InventoryManager';
import type { OperationResult } from '@/inventory/types';
import type {
  CompatibilityIssue,
  FishingTacklePayload,
  GearComparisonMetric,
  GearComparisonResult,
  LoadoutCompatibilityReport,
  ResolvedLoadout,
} from './types';

export function createEmptyLoadout(): EquippedLoadout {
  return {
    rodUid: null,
    reelUid: null,
    lineUid: null,
    leaderUid: null,
    lureUid: null,
    landingNetUid: null,
    coolerUid: null,
    sonarUid: null,
    hookSharpenerUid: null,
    tackleBoxUid: null,
  };
}

export function resolveSlotForGearDef(def: GearItemDef): EquipmentSlot {
  if (def.category !== 'support') {
    return def.category;
  }
  return def.supportCategory;
}

const SLOT_TO_LOADOUT_KEY: Record<EquipmentSlot, keyof EquippedLoadout> = {
  rod: 'rodUid',
  reel: 'reelUid',
  line: 'lineUid',
  leader: 'leaderUid',
  lure: 'lureUid',
  landing_net: 'landingNetUid',
  cooler: 'coolerUid',
  sonar: 'sonarUid',
  hook_sharpener: 'hookSharpenerUid',
  tackle_box: 'tackleBoxUid',
};

/**
 * Pure TypeScript Equipment Manager handling loadout slots, compatibility checks,
 * durability wear, consumable bait depletion, and stat comparisons.
 */
export class EquipmentManager {
  private loadout: EquippedLoadout;

  constructor(initialLoadout?: Partial<EquippedLoadout>) {
    this.loadout = {
      ...createEmptyLoadout(),
      ...initialLoadout,
    };
  }

  public getLoadout(): EquippedLoadout {
    return { ...this.loadout };
  }

  public isUidEquipped(uid: string): boolean {
    return Object.values(this.loadout).includes(uid);
  }

  public getSlotForUid(uid: string): EquipmentSlot | null {
    for (const [slot, key] of Object.entries(SLOT_TO_LOADOUT_KEY) as Array<
      [EquipmentSlot, keyof EquippedLoadout]
    >) {
      if (this.loadout[key] === uid) {
        return slot;
      }
    }
    return null;
  }

  public equip(uid: string, inventory: InventoryManager): OperationResult<EquippedLoadout> {
    const instance = inventory.getGearByUid(uid);
    if (!instance || instance.quantity <= 0) {
      return {
        ok: false,
        errorCode: 'GEAR_NOT_OWNED',
        errorVi: 'Bạn không sở hữu món ngư cụ này.',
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

    if (!def.isConsumable && instance.durability <= 0) {
      return {
        ok: false,
        errorCode: 'GEAR_BROKEN',
        errorVi: 'Ngư cụ đã hỏng hoàn toàn (độ bền 0%). Hãy sửa chữa trước khi trang bị!',
      };
    }

    const slot = resolveSlotForGearDef(def);
    const key = SLOT_TO_LOADOUT_KEY[slot];
    this.loadout[key] = instance.uid;

    return { ok: true, data: this.getLoadout() };
  }

  public unequip(slot: EquipmentSlot): EquippedLoadout {
    const key = SLOT_TO_LOADOUT_KEY[slot];
    this.loadout[key] = null;
    return this.getLoadout();
  }

  public sanitizeWithInventory(inventory: InventoryManager): void {
    for (const key of Object.keys(this.loadout) as Array<keyof EquippedLoadout>) {
      const uid = this.loadout[key];
      if (!uid) continue;
      const inst = inventory.getGearByUid(uid);
      if (!inst || inst.quantity <= 0) {
        this.loadout[key] = null;
      }
    }
  }

  public getEquippedInstance(
    slot: EquipmentSlot,
    inventory: InventoryManager,
  ): GearInstance | null {
    const uid = this.loadout[SLOT_TO_LOADOUT_KEY[slot]];
    if (!uid) return null;
    return inventory.getGearByUid(uid) ?? null;
  }

  public resolveLoadoutDefs(inventory: InventoryManager): ResolvedLoadout {
    const getDef = <T extends GearItemDef>(slot: EquipmentSlot): T | null => {
      const inst = this.getEquippedInstance(slot, inventory);
      if (!inst) return null;
      const def = getGearById(inst.defId);
      return (def as T | undefined) ?? null;
    };

    return {
      rod: getDef<RodDef>('rod'),
      reel: getDef<ReelDef>('reel'),
      line: getDef<LineDef>('line'),
      leader: getDef<LeaderDef>('leader'),
      lure: getDef<LureDef>('lure'),
      landingNet: getDef<SupportGearDef>('landing_net'),
      cooler: getDef<SupportGearDef>('cooler'),
      sonar: getDef<SupportGearDef>('sonar'),
      hookSharpener: getDef<SupportGearDef>('hook_sharpener'),
      tackleBox: getDef<SupportGearDef>('tackle_box'),
    };
  }

  public validateCompatibility(inventory: InventoryManager): LoadoutCompatibilityReport {
    const issues: CompatibilityIssue[] = [];

    const rodInst = this.getEquippedInstance('rod', inventory);
    const reelInst = this.getEquippedInstance('reel', inventory);
    const lineInst = this.getEquippedInstance('line', inventory);
    const leaderInst = this.getEquippedInstance('leader', inventory);
    const lureInst = this.getEquippedInstance('lure', inventory);

    const defs = this.resolveLoadoutDefs(inventory);

    if (!defs.rod || !rodInst) {
      issues.push({
        level: 'error',
        code: 'MISSING_ROD',
        slot: 'rod',
        messageVi: 'Chưa trang bị Cần Câu.',
      });
    } else if (rodInst.durability <= 0) {
      issues.push({
        level: 'error',
        code: 'BROKEN_ROD',
        slot: 'rod',
        messageVi: 'Cần Câu đã hỏng (độ bền 0). Hãy sửa chữa tại tiệm!',
      });
    }

    if (!defs.reel || !reelInst) {
      issues.push({
        level: 'error',
        code: 'MISSING_REEL',
        slot: 'reel',
        messageVi: 'Chưa trang bị Máy Câu.',
      });
    } else if (reelInst.durability <= 0) {
      issues.push({
        level: 'error',
        code: 'BROKEN_REEL',
        slot: 'reel',
        messageVi: 'Máy Câu đã hỏng (độ bền 0). Hãy sửa chữa tại tiệm!',
      });
    }

    if (!defs.line || !lineInst) {
      issues.push({
        level: 'error',
        code: 'MISSING_LINE',
        slot: 'line',
        messageVi: 'Chưa trang bị Dây Câu chính.',
      });
    } else if (lineInst.durability <= 0) {
      issues.push({
        level: 'error',
        code: 'BROKEN_LINE',
        slot: 'line',
        messageVi: 'Dây Câu đã đứt/hỏng hoàn toàn. Hãy thay hoặc sửa!',
      });
    }

    if (!defs.lure || !lureInst || lureInst.quantity <= 0) {
      issues.push({
        level: 'error',
        code: 'MISSING_LURE',
        slot: 'lure',
        messageVi: 'Chưa trang bị Mồi Câu.',
      });
    }

    if (defs.leader && leaderInst && leaderInst.durability <= 0) {
      issues.push({
        level: 'warning',
        code: 'BROKEN_LEADER',
        slot: 'leader',
        messageVi: 'Dây ngọn Leader đã mòn hết. Hãy sửa hoặc thay mới!',
      });
    }

    if (defs.rod && defs.lure) {
      if (defs.lure.weightG < defs.rod.lureWeightMinG) {
        issues.push({
          level: 'warning',
          code: 'LURE_TOO_LIGHT',
          slot: 'lure',
          messageVi: `Mồi (${defs.lure.weightG}g) nhẹ hơn mức tối ưu của cần (${defs.rod.lureWeightMinG}-${defs.rod.lureWeightMaxG}g), sẽ giảm tầm quăng.`,
        });
      } else if (defs.lure.weightG > defs.rod.lureWeightMaxG) {
        issues.push({
          level: 'warning',
          code: 'LURE_TOO_HEAVY',
          slot: 'lure',
          messageVi: `Mồi (${defs.lure.weightG}g) nặng hơn tải khuyến nghị của cần (${defs.rod.lureWeightMaxG}g), dễ hại cần!`,
        });
      }
    }

    if (defs.rod && defs.line && defs.line.strengthLb > defs.rod.maxLineLb) {
      issues.push({
        level: 'warning',
        code: 'LINE_OVER_ROD_RATING',
        slot: 'line',
        messageVi: `Dây ${defs.line.strengthLb}lb vượt ngưỡng chịu tải khuyên dùng của cần (${defs.rod.maxLineLb}lb).`,
      });
    }

    if (defs.rod && defs.reel && !defs.reel.recommendedRodPowers.includes(defs.rod.powerClass)) {
      issues.push({
        level: 'warning',
        code: 'REEL_POWER_MISMATCH',
        slot: 'reel',
        messageVi: `Máy câu (${defs.reel.nameVi}) không tối ưu cho cần độ cứng ${defs.rod.powerClass}.`,
      });
    }

    if (defs.line && defs.leader && defs.leader.strengthKg > defs.line.strengthKg * 1.15) {
      issues.push({
        level: 'warning',
        code: 'LEADER_HEAVIER_THAN_MAIN_LINE',
        slot: 'leader',
        messageVi: 'Dây ngọn Leader khỏe hơn dây chính — khi kẹt có thể đứt dây chính.',
      });
    }

    const linkStrengths: number[] = [];
    if (defs.rod) linkStrengths.push(defs.rod.maxLoadKg);
    if (defs.line) linkStrengths.push(defs.line.strengthKg);
    if (defs.leader && leaderInst && leaderInst.durability > 0) {
      linkStrengths.push(defs.leader.strengthKg);
    }

    const weakestLinkKg = linkStrengths.length > 0 ? Math.min(...linkStrengths) : 0;
    const hasErrors = issues.some((i) => i.level === 'error');

    return {
      canFish: !hasErrors,
      isOptimal: issues.length === 0,
      issues,
      weakestLinkKg,
      minCastWeightG: defs.rod?.lureWeightMinG ?? 0,
      maxCastWeightG: defs.rod?.lureWeightMaxG ?? 0,
    };
  }

  public getExtraFishBagSlots(inventory: InventoryManager): number {
    const cooler = this.resolveLoadoutDefs(inventory).cooler;
    const coolerInst = this.getEquippedInstance('cooler', inventory);
    if (!cooler || !coolerInst || coolerInst.durability <= 0) return 0;
    return cooler.extraBagSlots ?? 0;
  }

  public getExtraGearBagSlots(inventory: InventoryManager): number {
    const tackleBox = this.resolveLoadoutDefs(inventory).tackleBox;
    const boxInst = this.getEquippedInstance('tackle_box', inventory);
    if (!tackleBox || !boxInst || boxInst.durability <= 0) return 0;
    return tackleBox.extraBagSlots ?? 0;
  }

  public getFreshnessPreserveFactor(inventory: InventoryManager): number {
    const cooler = this.resolveLoadoutDefs(inventory).cooler;
    const coolerInst = this.getEquippedInstance('cooler', inventory);
    if (!cooler || !coolerInst || coolerInst.durability <= 0) return 0;
    return cooler.freshnessPreserveFactor ?? 0;
  }

  public getHookStabilityBonus(inventory: InventoryManager): number {
    const sharpener = this.resolveLoadoutDefs(inventory).hookSharpener;
    const inst = this.getEquippedInstance('hook_sharpener', inventory);
    if (!sharpener || !inst || inst.durability <= 0) return 0;
    return sharpener.hookStabilityBonus ?? 0;
  }

  public getMaxLandingNetWeightKg(inventory: InventoryManager): number {
    const net = this.resolveLoadoutDefs(inventory).landingNet;
    const netInst = this.getEquippedInstance('landing_net', inventory);
    if (!net || !netInst || netInst.durability <= 0) return 0;
    return net.maxFishWeightKg ?? 0;
  }

  public applyCatchDurabilityWear(
    inventory: InventoryManager,
    params: {
      fishWeightKg: number;
      equipmentSkillLevel: number;
      fightingSkillLevel: number;
    },
  ): void {
    const equipLevel = Math.max(1, params.equipmentSkillLevel);
    const fightLevel = Math.max(1, params.fightingSkillLevel);
    const gearWearFactor = Math.max(0.4, 1 - (equipLevel - 1) * 0.015);
    const lineWearFactor = Math.max(0.4, 1 - (fightLevel - 1) * 0.012);

    const baseWear = Math.max(0.8, Math.min(8, 0.8 + params.fishWeightKg * 0.35));
    const slotsToWear: Array<{ slot: EquipmentSlot; amount: number }> = [
      { slot: 'rod', amount: baseWear * gearWearFactor },
      { slot: 'reel', amount: baseWear * 0.9 * gearWearFactor },
      { slot: 'line', amount: baseWear * 1.15 * lineWearFactor },
      { slot: 'leader', amount: baseWear * 1.3 * lineWearFactor },
      { slot: 'landing_net', amount: params.fishWeightKg >= BALANCE_CONFIG.netRequiredWeightKg ? 1.5 : 0 },
    ];

    for (const item of slotsToWear) {
      if (item.amount <= 0) continue;
      const inst = this.getEquippedInstance(item.slot, inventory);
      if (!inst) continue;
      inventory.updateGearDurability(inst.uid, inst.durability - item.amount);
    }
  }

  /**
   * Consumes 1 unit of the equipped lure if it is consumable (e.g. live shrimp, lugworm).
   * Automatically switches to another stack of the same defId if available, or clears the slot.
   */
  public consumeEquippedLureIfNeeded(inventory: InventoryManager): boolean {
    const lureInst = this.getEquippedInstance('lure', inventory);
    if (!lureInst) return false;
    const def = getGearById(lureInst.defId);
    if (!def || !def.isConsumable) return false;

    const removed = inventory.removeGearQuantity(lureInst.uid, 1);
    if (!removed.ok) return false;

    const stillInBag = inventory.getGearByUid(lureInst.uid);
    if (!stillInBag) {
      const replacement = inventory.getGearByDefId(def.id)[0];
      this.loadout.lureUid = replacement ? replacement.uid : null;
    }
    return true;
  }

  public toFishingTackleSetup(inventory: InventoryManager): OperationResult<FishingTacklePayload> {
    const report = this.validateCompatibility(inventory);
    if (!report.canFish) {
      const firstErr = report.issues.find((i) => i.level === 'error');
      return {
        ok: false,
        errorCode: firstErr?.code ?? 'INVALID_LOADOUT',
        errorVi: firstErr?.messageVi ?? 'Trang bị câu chưa đầy đủ.',
      };
    }

    const defs = this.resolveLoadoutDefs(inventory);
    const rodInst = this.getEquippedInstance('rod', inventory)!;
    const reelInst = this.getEquippedInstance('reel', inventory)!;
    const lineInst = this.getEquippedInstance('line', inventory)!;
    const leaderInst = this.getEquippedInstance('leader', inventory);
    const netInst = this.getEquippedInstance('landing_net', inventory);

    const rod = defs.rod!;
    const reel = defs.reel!;
    const line = defs.line!;
    const lure = defs.lure!;

    const actionToShock: Record<RodDef['action'], number> = {
      fast: 0.72,
      medium_fast: 0.82,
      medium: 0.9,
      slow: 0.98,
    };

    const hookBonus = this.getHookStabilityBonus(inventory);

    return {
      ok: true,
      data: {
        rod: {
          id: rod.id,
          name: rod.nameVi,
          lengthM: rod.lengthM,
          powerClass: rod.powerClass,
          lureWeightMinG: rod.lureWeightMinG,
          lureWeightMaxG: rod.lureWeightMaxG,
          castPower: rod.castPower,
          maxLoadKg: rod.maxLoadKg,
          shockAbsorption: actionToShock[rod.action],
          durability: Math.round((rodInst.durability / Math.max(1, rodInst.maxDurability)) * 100),
        },
        reel: {
          id: reel.id,
          name: reel.nameVi,
          maxDragKg: reel.maxDragKg,
          retrieveRateMps: reel.retrieveRateMps,
          spoolCapacityM: reel.spoolCapacityM,
          durability: Math.round((reelInst.durability / Math.max(1, reelInst.maxDurability)) * 100),
        },
        line: {
          id: line.id,
          name: line.nameVi,
          material: line.lineType,
          strengthKg: line.strengthKg,
          diameterMm: line.diameterMm,
          durability: Math.round((lineInst.durability / Math.max(1, lineInst.maxDurability)) * 100),
        },
        leader:
          defs.leader && leaderInst && leaderInst.durability > 0
            ? {
                id: defs.leader.id,
                name: defs.leader.nameVi,
                material: defs.leader.lineType,
                strengthKg: defs.leader.strengthKg,
                integrity: Math.round(
                  (leaderInst.durability / Math.max(1, leaderInst.maxDurability)) * 100,
                ),
              }
            : null,
        lure: {
          id: lure.id,
          name: lure.nameVi,
          category: lure.lureType,
          weightG: lure.weightG,
          sinkRateMps: lure.sinkRateMps,
          targetDepthM: lure.targetDepthM,
          color: lure.color,
          sizeClass: lure.sizeClass,
          aerodynamics: lure.aerodynamics,
          hookQuality: Math.min(1.25, 1.0 + hookBonus),
        },
        hasLandingNet: Boolean(defs.landingNet && netInst && netInst.durability > 0),
      },
    };
  }

  public static compareGearDefs(defIdA: string, defIdB: string): GearComparisonResult {
    const itemA = getGearById(defIdA);
    const itemB = getGearById(defIdB);
    if (!itemA || !itemB) {
      return {
        ok: false,
        errorVi: 'Không tìm thấy ngư cụ để so sánh.',
        metrics: [],
        priceDeltaJpy: 0,
      };
    }
    if (itemA.category !== itemB.category) {
      return {
        ok: false,
        errorVi: 'Chỉ có thể so sánh hai món ngư cụ cùng loại.',
        metrics: [],
        priceDeltaJpy: itemB.priceJpy - itemA.priceJpy,
      };
    }

    const metrics: GearComparisonMetric[] = [
      {
        key: 'unlockLevel',
        labelVi: 'Cấp yêu cầu',
        valueA: itemA.unlockLevel,
        valueB: itemB.unlockLevel,
        delta: itemB.unlockLevel - itemA.unlockLevel,
        higherIsBetter: false,
      },
      {
        key: 'maxDurability',
        labelVi: 'Độ bền tối đa',
        valueA: itemA.maxDurability,
        valueB: itemB.maxDurability,
        delta: itemB.maxDurability - itemA.maxDurability,
        higherIsBetter: true,
      },
    ];

    if (itemA.category === 'rod' && itemB.category === 'rod') {
      metrics.push(
        {
          key: 'lengthM',
          labelVi: 'Chiều dài (m)',
          valueA: itemA.lengthM,
          valueB: itemB.lengthM,
          delta: Math.round((itemB.lengthM - itemA.lengthM) * 100) / 100,
          higherIsBetter: true,
        },
        {
          key: 'castPower',
          labelVi: 'Lực quăng',
          valueA: itemA.castPower,
          valueB: itemB.castPower,
          delta: itemB.castPower - itemA.castPower,
          higherIsBetter: true,
        },
        {
          key: 'maxLoadKg',
          labelVi: 'Tải tối đa (kg)',
          valueA: itemA.maxLoadKg,
          valueB: itemB.maxLoadKg,
          delta: Math.round((itemB.maxLoadKg - itemA.maxLoadKg) * 100) / 100,
          higherIsBetter: true,
        },
      );
    } else if (itemA.category === 'reel' && itemB.category === 'reel') {
      metrics.push(
        {
          key: 'maxDragKg',
          labelVi: 'Phanh Drag (kg)',
          valueA: itemA.maxDragKg,
          valueB: itemB.maxDragKg,
          delta: Math.round((itemB.maxDragKg - itemA.maxDragKg) * 100) / 100,
          higherIsBetter: true,
        },
        {
          key: 'retrieveRateMps',
          labelVi: 'Tốc độ thu dây (m/s)',
          valueA: itemA.retrieveRateMps,
          valueB: itemB.retrieveRateMps,
          delta: Math.round((itemB.retrieveRateMps - itemA.retrieveRateMps) * 100) / 100,
          higherIsBetter: true,
        },
        {
          key: 'spoolCapacityM',
          labelVi: 'Sức chứa dây (m)',
          valueA: itemA.spoolCapacityM,
          valueB: itemB.spoolCapacityM,
          delta: itemB.spoolCapacityM - itemA.spoolCapacityM,
          higherIsBetter: true,
        },
      );
    } else if (itemA.category === 'line' && itemB.category === 'line') {
      metrics.push(
        {
          key: 'strengthKg',
          labelVi: 'Chịu tải (kg)',
          valueA: itemA.strengthKg,
          valueB: itemB.strengthKg,
          delta: Math.round((itemB.strengthKg - itemA.strengthKg) * 100) / 100,
          higherIsBetter: true,
        },
        {
          key: 'spoolLengthM',
          labelVi: 'Độ dài cuộn (m)',
          valueA: itemA.spoolLengthM,
          valueB: itemB.spoolLengthM,
          delta: itemB.spoolLengthM - itemA.spoolLengthM,
          higherIsBetter: true,
        },
      );
    } else if (itemA.category === 'leader' && itemB.category === 'leader') {
      metrics.push(
        {
          key: 'strengthKg',
          labelVi: 'Chịu tải (kg)',
          valueA: itemA.strengthKg,
          valueB: itemB.strengthKg,
          delta: Math.round((itemB.strengthKg - itemA.strengthKg) * 100) / 100,
          higherIsBetter: true,
        },
        {
          key: 'abrasionResistance',
          labelVi: 'Chống mài mòn',
          valueA: itemA.abrasionResistance,
          valueB: itemB.abrasionResistance,
          delta: Math.round((itemB.abrasionResistance - itemA.abrasionResistance) * 100) / 100,
          higherIsBetter: true,
        },
      );
    } else if (itemA.category === 'lure' && itemB.category === 'lure') {
      metrics.push(
        {
          key: 'weightG',
          labelVi: 'Trọng lượng (g)',
          valueA: itemA.weightG,
          valueB: itemB.weightG,
          delta: itemB.weightG - itemA.weightG,
        },
        {
          key: 'attractionBonus',
          labelVi: 'Độ thu hút',
          valueA: itemA.attractionBonus,
          valueB: itemB.attractionBonus,
          delta: Math.round((itemB.attractionBonus - itemA.attractionBonus) * 100) / 100,
          higherIsBetter: true,
        },
      );
    }

    return {
      ok: true,
      category: itemA.category,
      itemA,
      itemB,
      metrics,
      priceDeltaJpy: itemB.priceJpy - itemA.priceJpy,
    };
  }
}
