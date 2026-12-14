import { ACHIEVEMENTS } from '@/data';
import type { RpgGameStore } from '@/rpg/RpgGameStore';
import { formatJpy } from './localeVi';
import { createPill, ModalFrame } from './ModalFrame';

export interface AchievementsModalHandlers {
  onClose: () => void;
}

/**
 * Achievements Screen (`achievements`).
 */
export class AchievementsModal {
  private readonly frame: ModalFrame;

  constructor(
    root: HTMLElement,
    private readonly store: RpgGameStore,
    handlers: AchievementsModalHandlers,
  ) {
    this.frame = new ModalFrame(root, {
      screenId: 'achievements',
      titleText: '🏆 Thành Tựu Cần Thủ',
      onClose: () => handlers.onClose(),
    });
  }

  get isOpen(): boolean {
    return this.frame.isOpen;
  }

  open(): void {
    this.render();
    this.frame.open();
  }

  close(): void {
    this.frame.close();
  }

  render(): void {
    this.frame.bodyEl.replaceChildren();

    const grid = document.createElement('div');
    grid.className = 'fw-grid-2';

    for (const ach of ACHIEVEMENTS) {
      const state = this.store.progression.getAchievementState(ach.id);
      const unlocked = Boolean(state?.unlocked);
      const curVal = this.store.progression.getAchievementMetricValue(ach.metricKey);
      const clamped = Math.min(ach.targetValue, curVal);
      const pct = Math.min(100, Math.round((clamped / Math.max(1, ach.targetValue)) * 100));

      const card = document.createElement('article');
      card.className = unlocked ? 'fw-card is-equipped' : 'fw-card';

      const head = document.createElement('div');
      head.className = 'fw-card-head';
      const title = document.createElement('h3');
      title.className = 'fw-card-title';
      title.textContent = unlocked ? `🏅 ${ach.titleVi}` : ach.titleVi;
      const status = createPill(
        unlocked ? 'Đã đạt' : `${clamped}/${ach.targetValue}`,
        unlocked ? 'fw-pill-ok' : '',
      );
      head.append(title, status);

      const desc = document.createElement('p');
      desc.className = 'fw-card-desc';
      desc.textContent = ach.descriptionVi;

      const track = document.createElement('div');
      track.className = 'fw-progress-track';
      const fill = document.createElement('div');
      fill.className = 'fw-progress-fill';
      fill.style.width = `${pct}%`;
      track.appendChild(fill);

      const rewards = document.createElement('div');
      rewards.className = 'fw-filter-row';
      if (ach.rewardJpy > 0) {
        rewards.appendChild(createPill(`+${formatJpy(ach.rewardJpy)}`, 'fw-pill-ok'));
      }
      if (ach.rewardExp > 0) {
        rewards.appendChild(createPill(`+${ach.rewardExp} EXP`));
      }

      card.append(head, desc, track, rewards);
      grid.appendChild(card);
    }

    this.frame.bodyEl.appendChild(grid);
  }

  dispose(): void {
    this.frame.dispose();
  }
}
