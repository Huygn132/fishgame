import {
  BALANCE_CONFIG,
  FISH_SPECIES,
  getFishSpeciesById,
  getGearById,
  getLocationById,
  STARTER_STATE,
} from '@/data';
import type { FishId, LocationId, SkillId } from '@/data/types';
import { FishMarketService } from '@/economy/FishMarketService';
import { DEFAULT_RPG_SETTINGS, type RpgHydrationData } from '@/rpg/RpgGameStore';
import { CURRENT_SAVE_VERSION, type SaveDataV1, type SaveValidationResult } from './types';

const VALID_LOCATIONS = new Set<LocationId>(['blue_harbor', 'silver_river', 'emerald_island']);
const VALID_SKILLS: SkillId[] = ['fishing', 'casting', 'fighting', 'equipment', 'business'];
const VALID_QUALITIES = new Set(['spoiled', 'normal', 'fresh', 'trophy']);

function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalStringify(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const entries: string[] = [];
  for (const key of keys) {
    const val = obj[key];
    if (val === undefined) continue;
    entries.push(`${JSON.stringify(key)}:${canonicalStringify(val)}`);
  }
  return `{${entries.join(',')}}`;
}

/**
 * Deterministic 64-bit FNV-1a-style dual hash over canonical JSON payload
 * to detect truncated or corrupted save JSON.
 */
export function computeSaveChecksum(payload: RpgHydrationData): string {
  const str = canonicalStringify(payload);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function createSignedSaveData(
  payload: RpgHydrationData,
  savedAt = Date.now(),
): SaveDataV1 {
  const cloned = JSON.parse(JSON.stringify(payload)) as RpgHydrationData;
  return {
    version: CURRENT_SAVE_VERSION,
    savedAt,
    checksum: computeSaveChecksum(cloned),
    payload: cloned,
  };
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function isNonNegativeFinite(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0;
}

/**
 * Migrates older save versions (e.g. v0) to v1.
 * Rejects unknown future versions or malformed non-object payloads.
 */
export function migrateSaveData(raw: unknown): {
  ok: boolean;
  data?: unknown;
  error?: string;
} {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Save root must be a JSON object.' };
  }

  const version = raw.version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 0) {
    return { ok: false, error: 'Missing or invalid save version.' };
  }

  if (version > CURRENT_SAVE_VERSION) {
    return {
      ok: false,
      error: `Unsupported future save version v${version} (max v${CURRENT_SAVE_VERSION}).`,
    };
  }

  if (version === 1) {
    return { ok: true, data: raw };
  }

  // v0 -> v1 migration path
  const legacyPayload = isPlainObject(raw.payload) ? raw.payload : raw;
  const legacyLevel =
    typeof legacyPayload.level === 'number' && legacyPayload.level >= 1
      ? Math.min(BALANCE_CONFIG.maxPlayerLevel, Math.floor(legacyPayload.level))
      : 1;
  const legacyMoney =
    typeof legacyPayload.moneyJpy === 'number' && legacyPayload.moneyJpy >= 0
      ? Math.floor(legacyPayload.moneyJpy)
      : STARTER_STATE.moneyJpy;

  const defaultEncyclopedia = {} as RpgHydrationData['progression']['encyclopedia'];
  for (const sp of FISH_SPECIES) {
    defaultEncyclopedia[sp.id] = {
      speciesId: sp.id,
      discovered: false,
      catchCount: 0,
      bestWeightKg: 0,
      bestLengthCm: 0,
      bestQuality: null,
      firstCaughtAt: null,
      totalWeightKg: 0,
    };
  }

  const migratedPayload: RpgHydrationData = {
    playerName:
      typeof legacyPayload.playerName === 'string' && legacyPayload.playerName.trim()
        ? legacyPayload.playerName
        : 'Cần Thủ Mới',
    currentLocationId:
      typeof legacyPayload.currentLocationId === 'string' &&
      VALID_LOCATIONS.has(legacyPayload.currentLocationId as LocationId)
        ? (legacyPayload.currentLocationId as LocationId)
        : 'blue_harbor',
    timeOfDayHours:
      typeof legacyPayload.timeOfDayHours === 'number' &&
      Number.isFinite(legacyPayload.timeOfDayHours)
        ? Math.max(0, Math.min(24, legacyPayload.timeOfDayHours))
        : 8.5,
    settings: { ...DEFAULT_RPG_SETTINGS },
    wallet: {
      balanceJpy: legacyMoney,
      totalEarnedJpy: legacyMoney,
      totalSpentJpy: 0,
    },
    inventory: {
      fishBag: Array.isArray(legacyPayload.fishBag) ? legacyPayload.fishBag : [],
      gearBag: Array.isArray(legacyPayload.gearBag) ? legacyPayload.gearBag : [],
      processedCatchIds: [],
    },
    equipment: {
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
    },
    progression: {
      level: legacyLevel,
      exp: 0,
      totalExp: 0,
      skills: {
        fishing: { level: 1, exp: 0 },
        casting: { level: 1, exp: 0 },
        fighting: { level: 1, exp: 0 },
        equipment: { level: 1, exp: 0 },
        business: { level: 1, exp: 0 },
      },
      unlockedLocations: ['blue_harbor'],
      encyclopedia: defaultEncyclopedia,
      personalRecords: {
        heaviestCatch: null,
        longestCatch: null,
        highestValueCatch: null,
      },
      statistics: {
        totalCasts: 0,
        totalCatches: 0,
        totalFailedAttempts: 0,
        totalFishSold: 0,
        totalEarnedJpy: legacyMoney,
        totalSpentJpy: 0,
        ordersCompleted: 0,
        totalWeightCaughtKg: 0,
        legendaryCaughtCount: 0,
        playTimeSec: 0,
      },
      achievements: {},
    },
    market: FishMarketService.generateMarketState(1),
    business: {
      completedOrderCounts: {},
      stallListings: [],
    },
    quests: [],
  };

  return {
    ok: true,
    data: createSignedSaveData(
      migratedPayload,
      typeof raw.savedAt === 'number' && Number.isFinite(raw.savedAt) ? raw.savedAt : Date.now(),
    ),
  };
}

/**
 * Strictly validates a SaveDataV1 object and all domain invariants.
 * Rejects corrupt data, negative currency/quantities, duplicate UIDs, or bad checksums.
 */
export function validateSaveData(
  raw: unknown,
  options?: { verifyChecksum?: boolean },
): SaveValidationResult {
  const errors: string[] = [];
  if (!isPlainObject(raw)) {
    return { valid: false, errors: ['Save data is not an object.'] };
  }
  if (raw.version !== CURRENT_SAVE_VERSION) {
    errors.push(`Invalid save version: ${String(raw.version)}`);
  }
  if (!isNonNegativeFinite(raw.savedAt)) {
    errors.push('Invalid savedAt timestamp.');
  }
  if (!isPlainObject(raw.payload)) {
    return { valid: false, errors: [...errors, 'Missing save payload.'] };
  }

  const p = raw.payload as Record<string, unknown>;

  if (typeof p.playerName !== 'string' || p.playerName.trim().length === 0) {
    errors.push('Invalid playerName.');
  }
  if (
    typeof p.currentLocationId !== 'string' ||
    !VALID_LOCATIONS.has(p.currentLocationId as LocationId)
  ) {
    errors.push('Invalid currentLocationId.');
  }
  if (
    typeof p.timeOfDayHours !== 'number' ||
    !Number.isFinite(p.timeOfDayHours) ||
    p.timeOfDayHours < 0 ||
    p.timeOfDayHours > 24
  ) {
    errors.push('Invalid timeOfDayHours.');
  }

  // Wallet invariants
  if (!isPlainObject(p.wallet)) {
    errors.push('Missing wallet.');
  } else {
    if (!isNonNegativeFinite(p.wallet.balanceJpy)) errors.push('Negative or invalid balanceJpy.');
    if (!isNonNegativeFinite(p.wallet.totalEarnedJpy)) errors.push('Invalid totalEarnedJpy.');
    if (!isNonNegativeFinite(p.wallet.totalSpentJpy)) errors.push('Invalid totalSpentJpy.');
  }

  // Inventory invariants
  if (!isPlainObject(p.inventory)) {
    errors.push('Missing inventory.');
  } else {
    if (!Array.isArray(p.inventory.fishBag)) {
      errors.push('Invalid fishBag array.');
    } else {
      const seenFishUids = new Set<string>();
      for (const item of p.inventory.fishBag) {
        if (!isPlainObject(item)) {
          errors.push('Invalid fish item.');
          break;
        }
        if (typeof item.uid !== 'string' || !item.uid || seenFishUids.has(item.uid)) {
          errors.push('Duplicate or invalid fish uid.');
          break;
        }
        seenFishUids.add(item.uid);
        if (typeof item.speciesId !== 'string' || !getFishSpeciesById(item.speciesId as FishId)) {
          errors.push(`Unknown fish speciesId: ${String(item.speciesId)}`);
          break;
        }
        if (typeof item.weightKg !== 'number' || !Number.isFinite(item.weightKg) || item.weightKg <= 0) {
          errors.push('Invalid fish weightKg.');
          break;
        }
        if (typeof item.lengthCm !== 'number' || !Number.isFinite(item.lengthCm) || item.lengthCm <= 0) {
          errors.push('Invalid fish lengthCm.');
          break;
        }
        if (typeof item.quality !== 'string' || !VALID_QUALITIES.has(item.quality)) {
          errors.push('Invalid fish quality.');
          break;
        }
        if (typeof item.sold !== 'boolean') {
          errors.push('Invalid fish sold flag.');
          break;
        }
      }
    }

    if (!Array.isArray(p.inventory.gearBag)) {
      errors.push('Invalid gearBag array.');
    } else {
      const seenGearUids = new Set<string>();
      for (const gear of p.inventory.gearBag) {
        if (!isPlainObject(gear)) {
          errors.push('Invalid gear item.');
          break;
        }
        if (typeof gear.uid !== 'string' || !gear.uid || seenGearUids.has(gear.uid)) {
          errors.push('Duplicate or invalid gear uid.');
          break;
        }
        seenGearUids.add(gear.uid);
        if (typeof gear.defId !== 'string' || !getGearById(gear.defId)) {
          errors.push(`Unknown gear defId: ${String(gear.defId)}`);
          break;
        }
        if (
          typeof gear.quantity !== 'number' ||
          !Number.isInteger(gear.quantity) ||
          gear.quantity <= 0
        ) {
          errors.push('Gear quantity must be a positive integer.');
          break;
        }
        if (!isNonNegativeFinite(gear.durability) || !isNonNegativeFinite(gear.maxDurability)) {
          errors.push('Negative or invalid gear durability.');
          break;
        }
      }
    }
  }

  // Progression invariants
  if (!isPlainObject(p.progression)) {
    errors.push('Missing progression.');
  } else {
    const lv = p.progression.level;
    if (
      typeof lv !== 'number' ||
      !Number.isInteger(lv) ||
      lv < 1 ||
      lv > BALANCE_CONFIG.maxPlayerLevel
    ) {
      errors.push('Invalid player level.');
    }
    if (!isNonNegativeFinite(p.progression.exp) || !isNonNegativeFinite(p.progression.totalExp)) {
      errors.push('Invalid player exp.');
    }
    if (!isPlainObject(p.progression.skills)) {
      errors.push('Missing skills.');
    } else {
      for (const skillId of VALID_SKILLS) {
        const sk = p.progression.skills[skillId];
        if (
          !isPlainObject(sk) ||
          typeof sk.level !== 'number' ||
          !Number.isInteger(sk.level) ||
          sk.level < 1 ||
          sk.level > BALANCE_CONFIG.maxSkillLevel ||
          !isNonNegativeFinite(sk.exp)
        ) {
          errors.push(`Invalid skill state for ${skillId}.`);
          break;
        }
      }
    }
    if (
      !Array.isArray(p.progression.unlockedLocations) ||
      !p.progression.unlockedLocations.every(
        (loc) => typeof loc === 'string' && VALID_LOCATIONS.has(loc as LocationId),
      )
    ) {
      errors.push('Invalid unlockedLocations.');
    }
    if (
      isPlainObject(p.progression.unlockedLocations) ||
      (Array.isArray(p.progression.unlockedLocations) &&
        !p.progression.unlockedLocations.includes('blue_harbor'))
    ) {
      errors.push('blue_harbor must always be unlocked.');
    }
    if (!isPlainObject(p.progression.statistics)) {
      errors.push('Missing statistics.');
    }
  }

  if (!isPlainObject(p.equipment)) errors.push('Missing equipment.');
  if (!isPlainObject(p.market)) errors.push('Missing market.');
  if (!isPlainObject(p.business)) errors.push('Missing business.');
  if (!Array.isArray(p.quests)) errors.push('Missing quests array.');

  if (options?.verifyChecksum !== false) {
    if (typeof raw.checksum !== 'string' || !raw.checksum) {
      errors.push('Missing save checksum.');
    } else if (errors.length === 0) {
      const expected = computeSaveChecksum(p as unknown as RpgHydrationData);
      if (raw.checksum !== expected) {
        errors.push('Save checksum mismatch (data corrupted or tampered).');
      }
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    saveData: raw as unknown as SaveDataV1,
  };
}

export function getLocationNameSafe(id: LocationId): string {
  return getLocationById(id).nameVi;
}
