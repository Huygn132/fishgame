import type { NpcDef, NpcRole } from '@/data/types';
import type { QuestView } from '@/quests/types';

export interface NpcInteractionView {
  npc: NpcDef;
  availableDialogues: string[];
  turnInQuests: QuestView[];
  activeQuests: QuestView[];
  serviceType: NpcRole;
}
