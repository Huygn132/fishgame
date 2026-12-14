import { getNpcById, NPCS } from '@/data';
import type { LocationId, NpcDef } from '@/data/types';
import type { QuestManager } from '@/quests/QuestManager';
import type { NpcInteractionView } from './types';

/**
 * Pure TypeScript NPC Directory & Interaction Manager.
 */
export class NpcManager {
  public getNpcsAtLocation(locationId: LocationId): NpcDef[] {
    return NPCS.filter((npc) => npc.locationId === locationId);
  }

  public getNpc(npcId: string): NpcDef | undefined {
    return getNpcById(npcId);
  }

  public buildInteractionView(params: {
    npcId: string;
    playerLevel: number;
    quests: QuestManager;
  }): NpcInteractionView | undefined {
    const npc = getNpcById(params.npcId);
    if (!npc) return undefined;

    const availableDialogues = npc.dialogues
      .filter((d) => (d.minLevel ?? 1) <= params.playerLevel)
      .map((d) => d.textVi);

    const allViews = params.quests.getAllQuestViews();
    const turnInQuests = allViews.filter(
      (q) => q.def.giverNpcId === npc.id && q.state.status === 'completed_unclaimed',
    );
    const activeQuests = allViews.filter(
      (q) => q.def.giverNpcId === npc.id && q.state.status === 'active',
    );

    return {
      npc,
      availableDialogues,
      turnInQuests,
      activeQuests,
      serviceType: npc.role,
    };
  }
}
