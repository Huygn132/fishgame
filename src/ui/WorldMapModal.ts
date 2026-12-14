import { LOCATIONS } from '@/data';
import type { LocationId } from '@/data/types';
import type { RpgGameStore } from '@/rpg/RpgGameStore';
import { formatJpy } from './localeVi';
import { createPill, ModalFrame } from './ModalFrame';

export interface WorldMapModalHandlers {
  onTravel: (locationId: LocationId) => void;
  onStoreChanged: () => void;
  onNotify: (message: string, level: 'info' | 'success' | 'warning' | 'error') => void;
  onClose: () => void;
}

/**
 * World Map Screen (`world_map`): displays all 3 Japanese coastal/river maps,
 * unlock conditions, fishing zones, and instant travel / unlock controls.
 */
export class WorldMapModal {
  private readonly frame: ModalFrame;

  constructor(
    root: HTMLElement,
    private readonly store: RpgGameStore,
    private readonly handlers: WorldMapModalHandlers,
  ) {
    this.frame = new ModalFrame(root, {
      screenId: 'world_map',
      titleText: '🗺 Bản Đồ Hải Trình Nhật Bản',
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
    grid.className = 'fw-grid-3';

    const playerLevel = this.store.progression.getLevel();

    for (const loc of LOCATIONS) {
      const unlocked = this.store.progression.isLocationUnlocked(loc.id);
      const isCurrent = this.store.currentLocationId === loc.id;

      const card = document.createElement('article');
      card.className = isCurrent
        ? 'fw-card is-current'
        : unlocked
          ? 'fw-card'
          : 'fw-card is-locked';

      const head = document.createElement('div');
      head.className = 'fw-card-head';
      const title = document.createElement('h3');
      title.className = 'fw-card-title';
      title.textContent = loc.nameVi;

      const badge = createPill(
        isCurrent ? 'Đang ở đây' : unlocked ? 'Đã mở khóa' : `Lv.${loc.unlockLevel}+`,
        isCurrent ? 'fw-pill-ok' : unlocked ? '' : 'fw-pill-warn',
      );
      head.append(title, badge);

      const sub = document.createElement('div');
      sub.className = 'fw-card-sub';
      sub.textContent = loc.subtitleVi;

      const desc = document.createElement('p');
      desc.className = 'fw-card-desc';
      desc.textContent = loc.descriptionVi;

      const zones = document.createElement('div');
      zones.className = 'fw-filter-row';
      for (const z of loc.zones) {
        zones.appendChild(createPill(`${z.nameVi} (${z.minDepthM}–${z.maxDepthM}m)`));
      }

      const actions = document.createElement('div');
      actions.className = 'fw-card-actions';

      if (unlocked) {
        const travelBtn = document.createElement('button');
        travelBtn.type = 'button';
        travelBtn.className = isCurrent
          ? 'fw-btn fw-btn-parchment fw-btn-sm'
          : 'fw-btn fw-btn-primary fw-btn-sm';
        travelBtn.textContent = isCurrent ? 'Vị trí hiện tại' : '⛵ Di chuyển tới đây';
        travelBtn.disabled = isCurrent;
        travelBtn.addEventListener('click', () => {
          const res = this.store.travelToLocation(loc.id);
          if (!res.ok) {
            this.handlers.onNotify(res.errorVi ?? 'Không thể di chuyển.', 'error');
            return;
          }
          this.handlers.onTravel(loc.id);
          this.handlers.onStoreChanged();
          this.close();
        });
        actions.appendChild(travelBtn);
      } else {
        const unlockBtn = document.createElement('button');
        unlockBtn.type = 'button';
        unlockBtn.className = 'fw-btn fw-btn-secondary fw-btn-sm';
        unlockBtn.textContent =
          loc.unlockCostJpy > 0
            ? `Mở khóa (${formatJpy(loc.unlockCostJpy)})`
            : `Mở khóa (Lv.${loc.unlockLevel})`;
        unlockBtn.disabled =
          playerLevel < loc.unlockLevel ||
          !this.store.wallet.canAfford(loc.unlockCostJpy);
        unlockBtn.addEventListener('click', () => {
          const res = this.store.unlockLocationWithFee(loc.id);
          if (!res.ok) {
            this.handlers.onNotify(res.errorVi ?? 'Chưa đủ điều kiện mở khóa.', 'warning');
            return;
          }
          this.handlers.onNotify(`Đã mở khóa vùng câu mới: ${loc.nameVi}!`, 'success');
          this.handlers.onStoreChanged();
          this.render();
        });
        actions.appendChild(unlockBtn);
      }

      card.append(head, sub, desc, zones, actions);
      grid.appendChild(card);
    }

    this.frame.bodyEl.appendChild(grid);
  }

  dispose(): void {
    this.frame.dispose();
  }
}
