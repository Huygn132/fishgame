import type { FishId, GearCategory, LocationId, QuestDef, QuestRewardDef } from '@/data/types';

export type QuestStatus =
  | 'locked'
  | 'available'
  | 'active'
  | 'completed_unclaimed'
  | 'claimed';

export interface QuestProgressState {
  questId: string;
  status: QuestStatus;
  objectiveProgress: Record<string, number>;
  completedAt?: number;
  claimedAt?: number;
}

export type QuestEvent =
  | { type: 'cast'; locationId: LocationId }
  | {
      type: 'catch';
      speciesId: FishId;
      weightKg: number;
      locationId: LocationId;
    }
  | { type: 'sell_fish'; count: number; earnedJpy: number }
  | { type: 'complete_order'; count: number; earnedJpy: number }
  | { type: 'buy_gear'; gearCategory: GearCategory; count: number }
  | { type: 'equip_gear'; gearCategory: GearCategory }
  | { type: 'visit_location'; locationId: LocationId }
  | { type: 'talk_npc'; npcId: string };

export interface QuestView {
  def: QuestDef;
  state: QuestProgressState;
}

export interface QuestClaimResult {
  questId: string;
  rewards: QuestRewardDef;
  newlyActivatedQuestIds: string[];
}
