import {
  ACHIEVEMENTS,
  BALANCE_CONFIG,
  FISH_SPECIES,
  getExpToNextLevel,
  getLevelTier,
  getSkillExpToNext,
  STARTER_STATE,
} from '@/data';
import type {
  AchievementDef,
  FishId,
  FishQuality,
  LevelTierDef,
  LocationId,
  SkillId,
} from '@/data/types';
import type {
  AchievementState,
  EncyclopediaEntry,
  PersonalRecords,
  PlayerStatistics,
  ProgressionSnapshot,
  SkillProgress,
  UnlockedAchievementGrant,
} from './types';

const QUALITY_RANK: Record<FishQuality, number> = {
  spoiled: 0,
  normal: 1,
  fresh: 2,
  trophy: 3,
};

function createDefaultSkills(): Record<SkillId, SkillProgress> {
  return {
    fishing: { level: 1, exp: 0 },
    casting: { level: 1, exp: 0 },
    fighting: { level: 1, exp: 0 },
    equipment: { level: 1, exp: 0 },
    business: { level: 1, exp: 0 },
  };
}

function createDefaultEncyclopedia(): Record<FishId, EncyclopediaEntry> {
  const map = {} as Record<FishId, EncyclopediaEntry>;
  for (const species of FISH_SPECIES) {
    map[species.id] = {
      speciesId: species.id,
      discovered: false,
      catchCount: 0,
      bestWeightKg: 0,
      bestLengthCm: 0,
      bestQuality: null,
      firstCaughtAt: null,
      totalWeightKg: 0,
    };
  }
  return map;
}

function createDefaultAchievements(): Record<string, AchievementState> {
  const map: Record<string, AchievementState> = {};
  for (const ach of ACHIEVEMENTS) {
    map[ach.id] = {
      achievementId: ach.id,
      unlocked: false,
      rewarded: false,
      unlockedAt: null,
    };
  }
  return map;
}

function createDefaultStatistics(): PlayerStatistics {
  return {
    totalCasts: 0,
    totalCatches: 0,
    totalFailedAttempts: 0,
    totalFishSold: 0,
    totalEarnedJpy: 0,
    totalSpentJpy: 0,
    ordersCompleted: 0,
    totalWeightCaughtKg: 0,
    legendaryCaughtCount: 0,
    playTimeSec: 0,
  };
}

/**
 * Pure TypeScript RPG Progression Manager:
 * Levels (1..100), 5 Skills (1..50), Fish Encyclopedia, Personal Records,
 * Statistics, Location Unlocks, and Single-Grant Achievements.
 */
export class ProgressionManager {
  private level: number;
  private exp: number;
  private totalExp: number;
  private skills: Record<SkillId, SkillProgress>;
  private unlockedLocations: Set<LocationId>;
  private encyclopedia: Record<FishId, EncyclopediaEntry>;
  private personalRecords: PersonalRecords;
  private statistics: PlayerStatistics;
  private achievements: Record<string, AchievementState>;

  constructor(initial?: Partial<ProgressionSnapshot>) {
    this.level = Math.max(
      1,
      Math.min(BALANCE_CONFIG.maxPlayerLevel, Math.floor(initial?.level ?? 1)),
    );
    this.exp = Math.max(0, Math.floor(initial?.exp ?? 0));
    this.totalExp = Math.max(0, Math.floor(initial?.totalExp ?? 0));

    this.skills = createDefaultSkills();
    if (initial?.skills) {
      for (const id of Object.keys(this.skills) as SkillId[]) {
        const s = initial.skills[id];
        if (s) {
          this.skills[id] = {
            level: Math.max(1, Math.min(BALANCE_CONFIG.maxSkillLevel, Math.floor(s.level))),
            exp: Math.max(0, Math.floor(s.exp)),
          };
        }
      }
    }

    this.unlockedLocations = new Set<LocationId>(
      initial?.unlockedLocations?.length
        ? initial.unlockedLocations
        : STARTER_STATE.unlockedLocations,
    );
    this.unlockedLocations.add('blue_harbor');

    this.encyclopedia = createDefaultEncyclopedia();
    if (initial?.encyclopedia) {
      for (const species of FISH_SPECIES) {
        const entry = initial.encyclopedia[species.id];
        if (entry) {
          this.encyclopedia[species.id] = { ...entry };
        }
      }
    }

    this.personalRecords = {
      heaviestCatch: initial?.personalRecords?.heaviestCatch
        ? { ...initial.personalRecords.heaviestCatch }
        : null,
      longestCatch: initial?.personalRecords?.longestCatch
        ? { ...initial.personalRecords.longestCatch }
        : null,
      highestValueCatch: initial?.personalRecords?.highestValueCatch
        ? { ...initial.personalRecords.highestValueCatch }
        : null,
    };

    this.statistics = {
      ...createDefaultStatistics(),
      ...initial?.statistics,
    };

    this.achievements = createDefaultAchievements();
    if (initial?.achievements) {
      for (const ach of ACHIEVEMENTS) {
        const st = initial.achievements[ach.id];
        if (st) {
          this.achievements[ach.id] = { ...st };
        }
      }
    }
  }

  public getLevel(): number {
    return this.level;
  }

  public getExp(): number {
    return this.exp;
  }

  public getTotalExp(): number {
    return this.totalExp;
  }

  public getExpToNext(): number {
    if (this.level >= BALANCE_CONFIG.maxPlayerLevel) return 0;
    return getExpToNextLevel(this.level);
  }

  public getTier(): LevelTierDef {
    return getLevelTier(this.level);
  }

  public getSkill(skillId: SkillId): SkillProgress {
    return { ...this.skills[skillId] };
  }

  public getAllSkills(): Record<SkillId, SkillProgress> {
    return {
      fishing: { ...this.skills.fishing },
      casting: { ...this.skills.casting },
      fighting: { ...this.skills.fighting },
      equipment: { ...this.skills.equipment },
      business: { ...this.skills.business },
    };
  }

  public isLocationUnlocked(locationId: LocationId): boolean {
    return this.unlockedLocations.has(locationId);
  }

  public getUnlockedLocations(): LocationId[] {
    return [...this.unlockedLocations];
  }

  public unlockLocation(locationId: LocationId): boolean {
    if (this.unlockedLocations.has(locationId)) return false;
    this.unlockedLocations.add(locationId);
    return true;
  }

  public getEncyclopediaEntry(speciesId: FishId): EncyclopediaEntry {
    return { ...this.encyclopedia[speciesId] };
  }

  public getUniqueDiscoveredCount(): number {
    let count = 0;
    for (const entry of Object.values(this.encyclopedia)) {
      if (entry.discovered) count++;
    }
    return count;
  }

  public getPersonalRecords(): PersonalRecords {
    return {
      heaviestCatch: this.personalRecords.heaviestCatch
        ? { ...this.personalRecords.heaviestCatch }
        : null,
      longestCatch: this.personalRecords.longestCatch
        ? { ...this.personalRecords.longestCatch }
        : null,
      highestValueCatch: this.personalRecords.highestValueCatch
        ? { ...this.personalRecords.highestValueCatch }
        : null,
    };
  }

  public getStatistics(): PlayerStatistics {
    return { ...this.statistics };
  }

  public getAchievementState(achievementId: string): AchievementState | undefined {
    const st = this.achievements[achievementId];
    return st ? { ...st } : undefined;
  }

  public addPlayerExp(amount: number): {
    leveledUp: boolean;
    previousLevel: number;
    newLevel: number;
  } {
    const safeAmount = Math.max(0, Math.floor(amount));
    const previousLevel = this.level;
    if (safeAmount <= 0) {
      return { leveledUp: false, previousLevel, newLevel: this.level };
    }

    this.totalExp += safeAmount;
    if (this.level >= BALANCE_CONFIG.maxPlayerLevel) {
      return { leveledUp: false, previousLevel, newLevel: this.level };
    }

    this.exp += safeAmount;
    while (this.level < BALANCE_CONFIG.maxPlayerLevel) {
      const needed = getExpToNextLevel(this.level);
      if (this.exp < needed) break;
      this.exp -= needed;
      this.level++;
    }
    if (this.level >= BALANCE_CONFIG.maxPlayerLevel) {
      this.exp = 0;
    }

    return {
      leveledUp: this.level > previousLevel,
      previousLevel,
      newLevel: this.level,
    };
  }

  public addSkillExp(skillId: SkillId, amount: number): SkillProgress {
    const safeAmount = Math.max(0, Math.floor(amount));
    const skill = this.skills[skillId];
    if (safeAmount <= 0 || skill.level >= BALANCE_CONFIG.maxSkillLevel) {
      return { ...skill };
    }

    skill.exp += safeAmount;
    while (skill.level < BALANCE_CONFIG.maxSkillLevel) {
      const needed = getSkillExpToNext(skill.level);
      if (skill.exp < needed) break;
      skill.exp -= needed;
      skill.level++;
    }
    if (skill.level >= BALANCE_CONFIG.maxSkillLevel) {
      skill.exp = 0;
    }

    return { ...skill };
  }

  public recordCast(): void {
    this.statistics.totalCasts++;
  }

  public recordFailedFishingAttempt(): void {
    this.statistics.totalFailedAttempts++;
  }

  public addPlayTime(dtSec: number): void {
    if (Number.isFinite(dtSec) && dtSec > 0) {
      this.statistics.playTimeSec += dtSec;
    }
  }

  public recordFishSale(count: number, earnedJpy: number): void {
    this.statistics.totalFishSold += Math.max(0, Math.floor(count));
    this.statistics.totalEarnedJpy += Math.max(0, Math.floor(earnedJpy));
  }

  public recordSpend(spentJpy: number): void {
    this.statistics.totalSpentJpy += Math.max(0, Math.floor(spentJpy));
  }

  public recordOrderCompleted(earnedJpy: number): void {
    this.statistics.ordersCompleted++;
    this.statistics.totalEarnedJpy += Math.max(0, Math.floor(earnedJpy));
  }

  public recordCatch(params: {
    speciesId: FishId;
    weightKg: number;
    lengthCm: number;
    quality: FishQuality;
    valueJpy: number;
    locationId: LocationId;
    caughtAt: number;
  }): {
    isFirstDiscovery: boolean;
    isNewSpeciesRecord: boolean;
    isNewOverallWeightRecord: boolean;
  } {
    this.statistics.totalCatches++;
    this.statistics.totalWeightCaughtKg =
      Math.round((this.statistics.totalWeightCaughtKg + params.weightKg) * 1000) / 1000;
    if (params.speciesId === 'ryujin_leviathan') {
      this.statistics.legendaryCaughtCount++;
    }

    const entry = this.encyclopedia[params.speciesId];
    const isFirstDiscovery = !entry.discovered;
    const isNewSpeciesRecord =
      entry.discovered && params.weightKg > entry.bestWeightKg;

    entry.discovered = true;
    entry.catchCount++;
    entry.totalWeightKg =
      Math.round((entry.totalWeightKg + params.weightKg) * 1000) / 1000;
    if (entry.firstCaughtAt === null) {
      entry.firstCaughtAt = params.caughtAt;
    }
    if (params.weightKg > entry.bestWeightKg) {
      entry.bestWeightKg = params.weightKg;
    }
    if (params.lengthCm > entry.bestLengthCm) {
      entry.bestLengthCm = params.lengthCm;
    }
    if (
      entry.bestQuality === null ||
      QUALITY_RANK[params.quality] > QUALITY_RANK[entry.bestQuality]
    ) {
      entry.bestQuality = params.quality;
    }

    const summary = {
      speciesId: params.speciesId,
      weightKg: params.weightKg,
      lengthCm: params.lengthCm,
      valueJpy: params.valueJpy,
      caughtAt: params.caughtAt,
      locationId: params.locationId,
    };

    let isNewOverallWeightRecord = false;
    if (
      !this.personalRecords.heaviestCatch ||
      params.weightKg > this.personalRecords.heaviestCatch.weightKg
    ) {
      this.personalRecords.heaviestCatch = summary;
      isNewOverallWeightRecord = true;
    }
    if (
      !this.personalRecords.longestCatch ||
      params.lengthCm > this.personalRecords.longestCatch.lengthCm
    ) {
      this.personalRecords.longestCatch = summary;
    }
    if (
      !this.personalRecords.highestValueCatch ||
      params.valueJpy > this.personalRecords.highestValueCatch.valueJpy
    ) {
      this.personalRecords.highestValueCatch = summary;
    }

    return {
      isFirstDiscovery,
      isNewSpeciesRecord,
      isNewOverallWeightRecord,
    };
  }

  public getAchievementMetricValue(metricKey: AchievementDef['metricKey']): number {
    switch (metricKey) {
      case 'total_catches':
        return this.statistics.totalCatches;
      case 'unique_species':
        return this.getUniqueDiscoveredCount();
      case 'total_earned_jpy':
        return this.statistics.totalEarnedJpy;
      case 'orders_completed':
        return this.statistics.ordersCompleted;
      case 'player_level':
        return this.level;
      case 'max_fish_weight_kg':
        return this.personalRecords.heaviestCatch?.weightKg ?? 0;
      case 'legendary_caught':
        return this.statistics.legendaryCaughtCount;
      case 'locations_unlocked':
        return this.unlockedLocations.size;
    }
  }

  /**
   * Evaluates and atomically marks newly reached achievements as rewarded.
   * Prevents claiming any achievement reward more than once.
   */
  public evaluateAndClaimAchievements(nowMs = Date.now()): UnlockedAchievementGrant[] {
    const grants: UnlockedAchievementGrant[] = [];
    for (const ach of ACHIEVEMENTS) {
      const st = this.achievements[ach.id]!;
      if (st.rewarded) continue;

      const metric = this.getAchievementMetricValue(ach.metricKey);
      if (metric >= ach.targetValue) {
        st.unlocked = true;
        st.rewarded = true;
        st.unlockedAt = nowMs;
        grants.push({
          achievementId: ach.id,
          titleVi: ach.titleVi,
          rewardJpy: ach.rewardJpy,
          rewardExp: ach.rewardExp,
        });
      }
    }
    return grants;
  }

  public getSnapshot(): ProgressionSnapshot {
    const encyclopediaCopy = {} as Record<FishId, EncyclopediaEntry>;
    for (const species of FISH_SPECIES) {
      encyclopediaCopy[species.id] = { ...this.encyclopedia[species.id] };
    }
    const achievementsCopy: Record<string, AchievementState> = {};
    for (const ach of ACHIEVEMENTS) {
      achievementsCopy[ach.id] = { ...this.achievements[ach.id]! };
    }

    return {
      level: this.level,
      exp: this.exp,
      totalExp: this.totalExp,
      skills: this.getAllSkills(),
      unlockedLocations: this.getUnlockedLocations(),
      encyclopedia: encyclopediaCopy,
      personalRecords: this.getPersonalRecords(),
      statistics: this.getStatistics(),
      achievements: achievementsCopy,
    };
  }
}
