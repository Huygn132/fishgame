import { getGearById, getNpcById } from '@/data';
import type { RpgGameStore } from '@/rpg/RpgGameStore';
import { formatJpy, formatLocationVi } from './localeVi';
import { createEmptyState, createPill, ModalFrame } from './ModalFrame';

export interface QuestJournalHandlers {
  onStoreChanged: () => void;
  onNotify: (message: string, level: 'info' | 'success' | 'warning' | 'error') => void;
  onAudioSfx: (id: 'coin' | 'menu_error') => void;
  onClose: () => void;
}

type QuestTab = 'active' | 'claimed' | 'locked';

/**
 * Quest Journal Screen (`quest_journal`): active objectives, progress bars,
 * single-claim reward buttons, and completed/upcoming quests.
 */
export class QuestJournalModal {
  private readonly frame: ModalFrame;
  private activeTab: QuestTab = 'active';

  constructor(
    root: HTMLElement,
    private readonly store: RpgGameStore,
    private readonly handlers: QuestJournalHandlers,
  ) {
    this.frame = new ModalFrame(root, {
      screenId: 'quest_journal',
      titleText: '📜 Nhật Ký Nhiệm Vụ',
      onClose: () => handlers.onClose(),
    });
    this.frame.tabBarEl.classList.remove('ui-hidden');
  }

  get isOpen(): boolean {
    return this.frame.isOpen;
  }

  open(tab: QuestTab = 'active'): void {
    this.activeTab = tab;
    this.render();
    this.frame.open();
  }

  close(): void {
    this.frame.close();
  }

  render(): void {
    const all = this.store.quests.getAllQuestViews();
    const activeViews = all.filter(
      (q) => q.state.status === 'active' || q.state.status === 'completed_unclaimed',
    );
    const claimedViews = all.filter((q) => q.state.status === 'claimed');
    const lockedViews = all.filter(
      (q) => q.state.status === 'locked' || q.state.status === 'available',
    );

    this.frame.tabBarEl.replaceChildren();
    const tabs: Array<{ id: QuestTab; label: string }> = [
      { id: 'active', label: `Đang thực hiện (${activeViews.length})` },
      { id: 'claimed', label: `Đã hoàn thành (${claimedViews.length})` },
      { id: 'locked', label: `Sắp mở khóa (${lockedViews.length})` },
    ];

    for (const t of tabs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        this.activeTab === t.id
          ? 'fw-btn fw-btn-secondary fw-btn-sm'
          : 'fw-btn fw-btn-parchment fw-btn-sm';
      btn.textContent = t.label;
      btn.addEventListener('click', () => {
        this.activeTab = t.id;
        this.render();
      });
      this.frame.tabBarEl.appendChild(btn);
    }

    this.frame.bodyEl.replaceChildren();
    const list =
      this.activeTab === 'active'
        ? activeViews
        : this.activeTab === 'claimed'
          ? claimedViews
          : lockedViews;

    if (list.length === 0) {
      this.frame.bodyEl.appendChild(
        createEmptyState('Chưa có nhiệm vụ nào trong mục này.'),
      );
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'fw-grid-2';

    for (const view of list) {
      const { def, state } = view;
      const npc = getNpcById(def.giverNpcId);
      const isReady = state.status === 'completed_unclaimed';

      const card = document.createElement('article');
      card.className = isReady
        ? 'fw-card is-equipped'
        : state.status === 'locked'
          ? 'fw-card is-locked'
          : 'fw-card';

      const head = document.createElement('div');
      head.className = 'fw-card-head';
      const title = document.createElement('h3');
      title.className = 'fw-card-title';
      title.textContent = def.titleVi;
      const badge = createPill(
        isReady
          ? 'Có thể nhận thưởng!'
          : state.status === 'claimed'
            ? 'Đã nhận'
            : state.status === 'locked'
              ? `Mở ở Lv.${def.unlockLevel}`
              : 'Đang làm',
        isReady ? 'fw-pill-ok' : state.status === 'locked' ? 'fw-pill-warn' : '',
      );
      head.append(title, badge);

      const giver = document.createElement('div');
      giver.className = 'fw-card-sub';
      giver.textContent = `Người giao: ${npc?.nameVi ?? def.giverNpcId}`;

      const desc = document.createElement('p');
      desc.className = 'fw-card-desc';
      desc.textContent = def.descriptionVi;

      const objectivesBox = document.createElement('div');
      objectivesBox.style.display = 'flex';
      objectivesBox.style.flexDirection = 'column';
      objectivesBox.style.gap = '6px';

      for (const obj of def.objectives) {
        const cur = state.objectiveProgress[obj.id] ?? 0;
        const pct = Math.min(100, Math.round((cur / Math.max(1, obj.targetCount)) * 100));

        const row = document.createElement('div');
        const label = document.createElement('div');
        label.className = 'fw-card-sub tabular';
        label.style.display = 'flex';
        label.style.justifyContent = 'space-between';
        label.innerHTML = `<span>${obj.descriptionVi}</span><strong>${cur}/${obj.targetCount}</strong>`;

        const track = document.createElement('div');
        track.className = 'fw-progress-track';
        const fill = document.createElement('div');
        fill.className = 'fw-progress-fill';
        fill.style.width = `${pct}%`;
        track.appendChild(fill);

        row.append(label, track);
        objectivesBox.appendChild(row);
      }

      const rewardsRow = document.createElement('div');
      rewardsRow.className = 'fw-filter-row';
      if (def.rewards.moneyJpy > 0) {
        rewardsRow.appendChild(createPill(`+${formatJpy(def.rewards.moneyJpy)}`, 'fw-pill-ok'));
      }
      if (def.rewards.exp > 0) {
        rewardsRow.appendChild(createPill(`+${def.rewards.exp} EXP`));
      }
      if (def.rewards.items) {
        for (const item of def.rewards.items) {
          const g = getGearById(item.defId);
          rewardsRow.appendChild(createPill(`${item.quantity}× ${g?.nameVi ?? item.defId}`));
        }
      }
      if (def.rewards.unlockLocationId) {
        rewardsRow.appendChild(
          createPill(`Mở khóa: ${formatLocationVi(def.rewards.unlockLocationId)}`, 'fw-pill-hot'),
        );
      }

      card.append(head, giver, desc, objectivesBox, rewardsRow);

      if (isReady) {
        const actions = document.createElement('div');
        actions.className = 'fw-card-actions';
        const claimBtn = document.createElement('button');
        claimBtn.type = 'button';
        claimBtn.className = 'fw-btn fw-btn-primary fw-btn-sm';
        claimBtn.textContent = '🎁 Nhận phần thưởng';
        claimBtn.addEventListener('click', () => {
          const res = this.store.claimQuestReward(def.id);
          if (!res.ok) {
            this.handlers.onAudioSfx('menu_error');
            this.handlers.onNotify(res.errorVi ?? 'Chưa thể nhận thưởng.', 'error');
            return;
          }
          this.handlers.onAudioSfx('coin');
          this.handlers.onNotify(`Hoàn thành nhiệm vụ "${def.titleVi}"!`, 'success');
          this.handlers.onStoreChanged();
          this.render();
        });
        actions.appendChild(claimBtn);
        card.appendChild(actions);
      }

      grid.appendChild(card);
    }

    this.frame.bodyEl.appendChild(grid);
  }

  dispose(): void {
    this.frame.dispose();
  }
}
