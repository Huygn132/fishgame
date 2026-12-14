import type { NpcInteractionView } from '@/npc/types';
import type { RpgGameStore } from '@/rpg/RpgGameStore';
import { ModalFrame } from './ModalFrame';
import type { UIScreenId } from './types';

export interface NpcDialogueHandlers {
  onOpenScreen: (screenId: UIScreenId, tabHint?: string) => void;
  onClose: () => void;
}

/**
 * Cozy coastal NPC interaction dialog connecting Chú Kenji, Chị Haruka,
 * Ông Takahashi, and Đầu bếp Mei directly to Shop, Market, Orders, and Quests.
 */
export class NpcDialogueModal {
  private readonly frame: ModalFrame;

  constructor(
    root: HTMLElement,
    private readonly store: RpgGameStore,
    private readonly handlers: NpcDialogueHandlers,
  ) {
    this.frame = new ModalFrame(root, {
      screenId: 'npc_dialogue',
      titleText: '💬 Trò Chuyện',
      maxWidthPx: 620,
      onClose: () => handlers.onClose(),
    });
  }

  get isOpen(): boolean {
    return this.frame.isOpen;
  }

  openForNpc(npcId: string): boolean {
    const view = this.store.talkToNpc(npcId);
    if (!view) return false;
    this.renderView(view);
    this.frame.open();
    return true;
  }

  close(): void {
    this.frame.close();
  }

  private renderView(view: NpcInteractionView): void {
    this.frame.titleEl.textContent = `💬 ${view.npc.nameVi} — ${view.npc.roleTitleVi}`;
    this.frame.bodyEl.replaceChildren();

    const greeting = document.createElement('div');
    greeting.className = 'parchment-inset';
    greeting.style.padding = '14px 16px';
    greeting.style.marginBottom = '12px';
    greeting.style.lineHeight = '1.6';
    greeting.textContent = `“${view.npc.greetingVi}”`;
    this.frame.bodyEl.appendChild(greeting);

    const tipLine = view.availableDialogues[0];
    if (tipLine) {
      const tip = document.createElement('p');
      tip.className = 'fw-card-desc';
      tip.style.marginBottom = '14px';
      tip.textContent = `💡 ${view.npc.nameVi}: ${tipLine}`;
      this.frame.bodyEl.appendChild(tip);
    }

    const actions = document.createElement('div');
    actions.className = 'fw-filter-row';

    if (view.serviceType === 'tackle_shop') {
      const shopBtn = document.createElement('button');
      shopBtn.type = 'button';
      shopBtn.className = 'fw-btn fw-btn-primary';
      shopBtn.textContent = '🏪 Mở Tiệm Ngư Cụ';
      shopBtn.addEventListener('click', () => {
        this.close();
        this.handlers.onOpenScreen('shop');
      });
      actions.appendChild(shopBtn);
    }

    if (view.serviceType === 'fish_market') {
      const marketBtn = document.createElement('button');
      marketBtn.type = 'button';
      marketBtn.className = 'fw-btn fw-btn-primary';
      marketBtn.textContent = '🐟 Bán cá tại Chợ Cá';
      marketBtn.addEventListener('click', () => {
        this.close();
        this.handlers.onOpenScreen('fish_market', 'market');
      });
      actions.appendChild(marketBtn);
    }

    if (view.serviceType === 'restaurant') {
      const orderBtn = document.createElement('button');
      orderBtn.type = 'button';
      orderBtn.className = 'fw-btn fw-btn-primary';
      orderBtn.textContent = '🍽 Xem Đơn Hàng Nhà Hàng';
      orderBtn.addEventListener('click', () => {
        this.close();
        this.handlers.onOpenScreen('fish_market', 'orders');
      });
      actions.appendChild(orderBtn);
    }

    const questCount = view.activeQuests.length + view.turnInQuests.length;
    if (questCount > 0 || view.serviceType === 'mentor') {
      const qBtn = document.createElement('button');
      qBtn.type = 'button';
      qBtn.className = 'fw-btn fw-btn-secondary';
      qBtn.textContent = `📜 Nhật ký nhiệm vụ (${questCount})`;
      qBtn.addEventListener('click', () => {
        this.close();
        this.handlers.onOpenScreen('quest_journal');
      });
      actions.appendChild(qBtn);
    }

    this.frame.bodyEl.appendChild(actions);
  }

  dispose(): void {
    this.frame.dispose();
  }
}
