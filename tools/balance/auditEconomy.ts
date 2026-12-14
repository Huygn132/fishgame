/**
 * Standalone economy & referential integrity audit script for src/data/.
 * Run with: npx tsx tools/balance/auditEconomy.ts (or via node/vitest).
 */
import {
  ALL_GEAR,
  FISH_BY_ID,
  FISH_SPECIES,
  GEAR_BY_ID,
  LEADERS,
  LINES,
  LOCATIONS,
  LURES,
  NPCS_BY_ID,
  QUESTS,
  QUESTS_BY_ID,
  REELS,
  RESTAURANT_ORDERS,
  RODS,
  STARTER_STATE,
  SUPPORT_GEAR,
  calculateCatchExp,
  calculateFishPriceJpy,
  getExpToNextLevel,
} from '../../src/data';

export interface AuditReport {
  ok: boolean;
  errors: string[];
  summary: {
    fishCount: number;
    m1CoreCount: number;
    rodCount: number;
    reelCount: number;
    lineCount: number;
    leaderCount: number;
    lureCount: number;
    supportCount: number;
    locationCount: number;
    questCount: number;
    orderCount: number;
  };
}

export function runDataAudit(): AuditReport {
  const errors: string[] = [];

  if (RODS.length !== 10) errors.push(`Expected 10 rods, got ${RODS.length}`);
  if (REELS.length !== 10) errors.push(`Expected 10 reels, got ${REELS.length}`);
  if (LURES.length !== 15) errors.push(`Expected 15 lures, got ${LURES.length}`);
  if (FISH_SPECIES.length < 20) errors.push(`Expected >= 20 fish species, got ${FISH_SPECIES.length}`);

  const m1Core = FISH_SPECIES.filter((f) => f.isM1Core);
  if (m1Core.length < 5) errors.push(`Expected >= 5 M1 core fish, got ${m1Core.length}`);

  // Check duplicate gear IDs
  const gearIds = new Set<string>();
  for (const item of ALL_GEAR) {
    if (gearIds.has(item.id)) errors.push(`Duplicate gear id: ${item.id}`);
    gearIds.add(item.id);
    if (item.priceJpy <= 0) errors.push(`Non-positive price for gear ${item.id}`);
  }

  // Check starter equipment references
  if (!GEAR_BY_ID[STARTER_STATE.starterEquipmentIds.rod]) {
    errors.push(`Missing starter rod: ${STARTER_STATE.starterEquipmentIds.rod}`);
  }
  if (!GEAR_BY_ID[STARTER_STATE.starterEquipmentIds.reel]) {
    errors.push(`Missing starter reel: ${STARTER_STATE.starterEquipmentIds.reel}`);
  }
  if (!GEAR_BY_ID[STARTER_STATE.starterEquipmentIds.line]) {
    errors.push(`Missing starter line: ${STARTER_STATE.starterEquipmentIds.line}`);
  }
  for (const lure of STARTER_STATE.starterEquipmentIds.lures) {
    if (!GEAR_BY_ID[lure.defId]) {
      errors.push(`Missing starter lure: ${lure.defId}`);
    }
  }

  // Check location references
  for (const loc of LOCATIONS) {
    if (loc.unlockQuestId && !QUESTS_BY_ID[loc.unlockQuestId]) {
      errors.push(`Location ${loc.id} references missing unlockQuestId ${loc.unlockQuestId}`);
    }
    for (const npcId of loc.npcIds) {
      if (!NPCS_BY_ID[npcId]) {
        errors.push(`Location ${loc.id} references missing npcId ${npcId}`);
      }
    }
    for (const zone of loc.zones) {
      for (const sp of zone.speciesIds) {
        if (!FISH_BY_ID[sp]) {
          errors.push(`Zone ${zone.id} references missing species ${sp}`);
        }
      }
    }
  }

  // Check quest references
  for (const q of QUESTS) {
    if (!NPCS_BY_ID[q.giverNpcId]) {
      errors.push(`Quest ${q.id} references missing giverNpcId ${q.giverNpcId}`);
    }
    for (const pre of q.prerequisiteQuestIds) {
      if (!QUESTS_BY_ID[pre]) {
        errors.push(`Quest ${q.id} references missing prerequisite ${pre}`);
      }
    }
    for (const obj of q.objectives) {
      if (obj.speciesId && !FISH_BY_ID[obj.speciesId]) {
        errors.push(`Quest ${q.id} objective ${obj.id} references missing species ${obj.speciesId}`);
      }
    }
    for (const item of q.rewards.items ?? []) {
      if (!GEAR_BY_ID[item.defId]) {
        errors.push(`Quest ${q.id} reward references missing gear ${item.defId}`);
      }
    }
  }

  // Check restaurant orders
  for (const ord of RESTAURANT_ORDERS) {
    if (!NPCS_BY_ID[ord.npcId]) {
      errors.push(`Order ${ord.id} references missing npcId ${ord.npcId}`);
    }
    for (const req of ord.requirements) {
      if (!FISH_BY_ID[req.speciesId]) {
        errors.push(`Order ${ord.id} references missing species ${req.speciesId}`);
      }
    }
  }

  // Sanity check formulas
  for (const fish of FISH_SPECIES) {
    const midWeight = (fish.minWeightKg + fish.maxWeightKg) / 2;
    const price = calculateFishPriceJpy({
      species: fish,
      weightKg: midWeight,
      quality: 'fresh',
    });
    const exp = calculateCatchExp({
      species: fish,
      weightKg: midWeight,
      quality: 'fresh',
      isFirstCatch: false,
    });
    if (!Number.isFinite(price) || price <= 0) {
      errors.push(`Invalid calculated price for ${fish.id}: ${price}`);
    }
    if (!Number.isFinite(exp) || exp <= 0) {
      errors.push(`Invalid calculated exp for ${fish.id}: ${exp}`);
    }
  }

  for (let lv = 1; lv < 100; lv++) {
    const req = getExpToNextLevel(lv);
    if (!Number.isFinite(req) || req <= 0) {
      errors.push(`Invalid EXP requirement at level ${lv}: ${req}`);
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    summary: {
      fishCount: FISH_SPECIES.length,
      m1CoreCount: m1Core.length,
      rodCount: RODS.length,
      reelCount: REELS.length,
      lineCount: LINES.length,
      leaderCount: LEADERS.length,
      lureCount: LURES.length,
      supportCount: SUPPORT_GEAR.length,
      locationCount: LOCATIONS.length,
      questCount: QUESTS.length,
      orderCount: RESTAURANT_ORDERS.length,
    },
  };
}
