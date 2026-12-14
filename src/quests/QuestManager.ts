import { getQuestById, QUESTS } from '@/data';
import type { QuestDef, QuestObjectiveDef } from '@/data/types';
import type { OperationResult } from '@/inventory/types';
import type { QuestClaimResult, QuestEvent, QuestProgressState, QuestView } from './types';

function createInitialObjectiveProgress(def: QuestDef): Record<string, number> {
  const progress: Record<string, number> = {};
  for (const obj of def.objectives) {
    progress[obj.id] = 0;
  }
  return progress;
}

/**
 * Pure TypeScript Data-Driven Quest Engine.
 * Enforces prerequisites, objective completion, and strict single-claim rewards.
 */
export class QuestManager {
  private states = new Map<string, QuestProgressState>();

  constructor(initialStates?: QuestProgressState[], playerLevel = 1) {
    for (const def of QUESTS) {
      this.states.set(def.id, {
        questId: def.id,
        status: 'locked',
        objectiveProgress: createInitialObjectiveProgress(def),
      });
    }

    if (initialStates) {
      for (const saved of initialStates) {
        const def = getQuestById(saved.questId);
        if (!def) continue;
        const mergedProgress = createInitialObjectiveProgress(def);
        for (const obj of def.objectives) {
          const val = saved.objectiveProgress[obj.id];
          if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
            mergedProgress[obj.id] = Math.min(obj.targetCount, val);
          }
        }
        this.states.set(saved.questId, {
          questId: saved.questId,
          status: saved.status,
          objectiveProgress: mergedProgress,
          completedAt: saved.completedAt,
          claimedAt: saved.claimedAt,
        });
      }
    }

    this.refreshAvailability(playerLevel);
  }

  public getAllStates(): QuestProgressState[] {
    return QUESTS.map((def) => {
      const st = this.states.get(def.id)!;
      return {
        ...st,
        objectiveProgress: { ...st.objectiveProgress },
      };
    });
  }

  public getQuestState(questId: string): QuestProgressState | undefined {
    const st = this.states.get(questId);
    if (!st) return undefined;
    return {
      ...st,
      objectiveProgress: { ...st.objectiveProgress },
    };
  }

  public getAllQuestViews(): QuestView[] {
    return QUESTS.map((def) => ({
      def,
      state: this.getQuestState(def.id)!,
    }));
  }

  public getActiveQuests(): QuestView[] {
    return this.getAllQuestViews().filter(
      (v) => v.state.status === 'active' || v.state.status === 'completed_unclaimed',
    );
  }

  public getClaimedQuestIds(): string[] {
    const ids: string[] = [];
    for (const [id, st] of this.states.entries()) {
      if (st.status === 'claimed') ids.push(id);
    }
    return ids;
  }

  public refreshAvailability(playerLevel: number): string[] {
    const newlyActivated: string[] = [];
    for (const def of QUESTS) {
      const st = this.states.get(def.id)!;
      if (st.status !== 'locked' && st.status !== 'available') continue;
      if (playerLevel < def.unlockLevel) continue;

      const prereqsDone = def.prerequisiteQuestIds.every((pid) => {
        const pre = this.states.get(pid);
        return pre?.status === 'claimed';
      });
      if (!prereqsDone) continue;

      st.status = 'active';
      newlyActivated.push(def.id);
    }
    return newlyActivated;
  }

  public recordEvent(
    event: QuestEvent,
    playerLevel: number,
    nowMs = Date.now(),
  ): string[] {
    this.refreshAvailability(playerLevel);
    const updatedQuestIds: string[] = [];

    for (const def of QUESTS) {
      const st = this.states.get(def.id)!;
      if (st.status !== 'active') continue;

      let changed = false;
      for (const obj of def.objectives) {
        const current = st.objectiveProgress[obj.id] ?? 0;
        if (current >= obj.targetCount) continue;

        const delta = this.evaluateObjectiveDelta(obj, event);
        if (delta > 0) {
          const next = Math.min(obj.targetCount, Math.round((current + delta) * 1000) / 1000);
          if (next !== current) {
            st.objectiveProgress[obj.id] = next;
            changed = true;
          }
        }
      }

      if (changed) {
        const allComplete = def.objectives.every(
          (obj) => (st.objectiveProgress[obj.id] ?? 0) >= obj.targetCount,
        );
        if (allComplete) {
          st.status = 'completed_unclaimed';
          st.completedAt = nowMs;
        }
        updatedQuestIds.push(def.id);
      }
    }

    return updatedQuestIds;
  }

  private evaluateObjectiveDelta(obj: QuestObjectiveDef, event: QuestEvent): number {
    switch (obj.type) {
      case 'cast_count':
        if (event.type !== 'cast') return 0;
        if (obj.locationId && event.locationId !== obj.locationId) return 0;
        return 1;

      case 'catch_any':
        if (event.type !== 'catch') return 0;
        if (obj.locationId && event.locationId !== obj.locationId) return 0;
        return 1;

      case 'catch_species':
        if (event.type !== 'catch') return 0;
        if (obj.speciesId && event.speciesId !== obj.speciesId) return 0;
        if (obj.locationId && event.locationId !== obj.locationId) return 0;
        return 1;

      case 'catch_weight_total':
        if (event.type !== 'catch') return 0;
        if (obj.locationId && event.locationId !== obj.locationId) return 0;
        return Math.max(0, event.weightKg);

      case 'catch_single_weight':
        if (event.type !== 'catch') return 0;
        if (obj.minWeightKg !== undefined && event.weightKg < obj.minWeightKg) return 0;
        return 1;

      case 'sell_fish_count':
        if (event.type !== 'sell_fish') return 0;
        return Math.max(0, event.count);

      case 'earn_jpy':
        if (event.type === 'sell_fish' || event.type === 'complete_order') {
          return Math.max(0, event.earnedJpy);
        }
        return 0;

      case 'complete_orders':
        if (event.type !== 'complete_order') return 0;
        return Math.max(0, event.count);

      case 'buy_gear_category':
        if (event.type !== 'buy_gear') return 0;
        if (obj.gearCategory && event.gearCategory !== obj.gearCategory) return 0;
        return Math.max(0, event.count);

      case 'equip_gear':
        if (event.type !== 'equip_gear') return 0;
        if (obj.gearCategory && event.gearCategory !== obj.gearCategory) return 0;
        return 1;

      case 'visit_location':
        if (event.type !== 'visit_location') return 0;
        if (obj.locationId && event.locationId !== obj.locationId) return 0;
        return 1;

      case 'talk_npc':
        if (event.type !== 'talk_npc') return 0;
        if (obj.npcId && event.npcId !== obj.npcId) return 0;
        return 1;
    }
  }

  /**
   * Atomically claims a completed quest's rewards.
   * Strictly rejects claiming twice or claiming an incomplete quest.
   */
  public claimReward(
    questId: string,
    playerLevel: number,
    nowMs = Date.now(),
  ): OperationResult<QuestClaimResult> {
    const def = getQuestById(questId);
    if (!def) {
      return {
        ok: false,
        errorCode: 'QUEST_NOT_FOUND',
        errorVi: 'Không tìm thấy nhiệm vụ.',
      };
    }

    const st = this.states.get(questId);
    if (!st) {
      return {
        ok: false,
        errorCode: 'QUEST_STATE_MISSING',
        errorVi: 'Không tìm thấy trạng thái nhiệm vụ.',
      };
    }

    if (st.status === 'claimed') {
      return {
        ok: false,
        errorCode: 'QUEST_ALREADY_CLAIMED',
        errorVi: 'Phần thưởng nhiệm vụ này đã được nhận trước đó.',
      };
    }

    if (st.status !== 'completed_unclaimed') {
      return {
        ok: false,
        errorCode: 'QUEST_NOT_COMPLETED',
        errorVi: 'Nhiệm vụ chưa hoàn thành tất cả mục tiêu.',
      };
    }

    // Flip status BEFORE returning rewards to guarantee zero double-claim
    st.status = 'claimed';
    st.claimedAt = nowMs;

    const newlyActivatedQuestIds = this.refreshAvailability(playerLevel);

    return {
      ok: true,
      data: {
        questId: def.id,
        rewards: {
          ...def.rewards,
          items: def.rewards.items ? def.rewards.items.map((i) => ({ ...i })) : undefined,
        },
        newlyActivatedQuestIds,
      },
    };
  }
}
