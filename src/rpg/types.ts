import type {
  FishId,
  FishQuality,
  LocationId,
  SkillId,
} from '@/data/types';

export interface SkillProgress {
  level: number;
  exp: number;
}

export interface EncyclopediaEntry {
  speciesId: FishId;
  discovered: boolean;
  catchCount: number;
  bestWeightKg: number;
  bestLengthCm: number;
  bestQuality: FishQuality | null;
  firstCaughtAt: number | null;
  totalWeightKg: number;
}

export interface RecordFishSummary {
  speciesId: FishId;
  weightKg: number;
  lengthCm: number;
  valueJpy: number;
  caughtAt: number;
  locationId: LocationId;
}

export interface PersonalRecords {
  heaviestCatch: RecordFishSummary | null;
  longestCatch: RecordFishSummary | null;
  highestValueCatch: RecordFishSummary | null;
}

export interface PlayerStatistics {
  totalCasts: number;
  totalCatches: number;
  totalFailedAttempts: number;
  totalFishSold: number;
  totalEarnedJpy: number;
  totalSpentJpy: number;
  ordersCompleted: number;
  totalWeightCaughtKg: number;
  legendaryCaughtCount: number;
  playTimeSec: number;
}

export interface AchievementState {
  achievementId: string;
  unlocked: boolean;
  rewarded: boolean;
  unlockedAt: number | null;
}

export interface ProgressionSnapshot {
  level: number;
  exp: number;
  totalExp: number;
  skills: Record<SkillId, SkillProgress>;
  unlockedLocations: LocationId[];
  encyclopedia: Record<FishId, EncyclopediaEntry>;
  personalRecords: PersonalRecords;
  statistics: PlayerStatistics;
  achievements: Record<string, AchievementState>;
}

export interface UnlockedAchievementGrant {
  achievementId: string;
  titleVi: string;
  rewardJpy: number;
  rewardExp: number;
}

export interface ProcessCatchInput {
  catchId: string;
  speciesId: FishId;
  weightKg: number;
  lengthCm: number;
  quality: FishQuality;
  locationId: LocationId;
  zoneId?: string;
  caughtAtMs?: number;
  fightDurationSec?: number;
  resolution?: 'keep' | 'quick_sell' | 'release';
}

export interface CatchProcessingOutput {
  catchId: string;
  keptInBag: boolean;
  quickSold: boolean;
  released: boolean;
  bagFull: boolean;
  finalQuality: FishQuality;
  estimatedValueJpy: number;
  quickSellEarnedJpy: number;
  expGained: number;
  leveledUp: boolean;
  newLevel: number;
  isFirstDiscovery: boolean;
  isNewSpeciesRecord: boolean;
  isNewOverallWeightRecord: boolean;
  unlockedAchievements: UnlockedAchievementGrant[];
  updatedQuestIds: string[];
  fishUid?: string;
}

export interface RpgSettingsData {
  shadowQuality: 'low' | 'medium' | 'high';
  renderDistance: 'near' | 'medium' | 'far';
  particleDensity: 'low' | 'medium' | 'high';
  pixelRatio: 1 | 1.5 | 2;
  showFps: boolean;
  masterVolume: number;
  musicVolume: number;
  ambientVolume: number;
  sfxVolume: number;
  muted: boolean;
}
