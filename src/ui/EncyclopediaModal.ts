import { FISH_SPECIES } from '@/data';
import type { LocationId } from '@/data/types';
import type { RpgGameStore } from '@/rpg/RpgGameStore';
import {
  formatJpy,
  formatLocationVi,
  formatRarityVi,
  formatTechniqueVi,
} from './localeVi';
import { createPill, ModalFrame } from './ModalFrame';

export interface EncyclopediaModalHandlers {
  onClose: () => void;
}

/**
 * Fish Encyclopedia Screen (`encyclopedia`): tracks all 24 species,
 * discovered status, habitat, preferred lures/techniques, and personal bests.
 */
export class EncyclopediaModal {
  private readonly frame: ModalFrame;
  private filterLocation: LocationId | 'all' = 'all';

  constructor(
    root: HTMLElement,
    private readonly store: RpgGameStore,
    handlers: EncyclopediaModalHandlers,
  ) {
    this.frame = new ModalFrame(root, {
      screenId: 'encyclopedia',
      titleText: '📖 Bách Khoa Toàn Thư 24 Loài Cá',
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

    const discoveredCount = this.store.progression.getUniqueDiscoveredCount();

    const toolbar = document.createElement('div');
    toolbar.className = 'fw-toolbar';

    const progressPill = createPill(
      `Đã khám phá: ${discoveredCount} / ${FISH_SPECIES.length} loài`,
      discoveredCount === FISH_SPECIES.length ? 'fw-pill-ok' : '',
    );

    const filters = document.createElement('div');
    filters.className = 'fw-filter-row';
    const locs: Array<{ id: LocationId | 'all'; label: string }> = [
      { id: 'all', label: 'Tất cả vùng nước' },
      { id: 'blue_harbor', label: 'Cảng Xanh' },
      { id: 'silver_river', label: 'Sông Bạc' },
      { id: 'emerald_island', label: 'Đảo Ngọc' },
    ];
    for (const loc of locs) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className =
        this.filterLocation === loc.id
          ? 'fw-btn fw-btn-secondary fw-btn-sm'
          : 'fw-btn fw-btn-parchment fw-btn-sm';
      b.textContent = loc.label;
      b.addEventListener('click', () => {
        this.filterLocation = loc.id;
        this.render();
      });
      filters.appendChild(b);
    }

    toolbar.append(progressPill, filters);
    this.frame.bodyEl.appendChild(toolbar);

    const list = FISH_SPECIES.filter(
      (sp) =>
        this.filterLocation === 'all' || sp.habitatMaps.includes(this.filterLocation),
    );

    const grid = document.createElement('div');
    grid.className = 'fw-grid-2';

    for (const sp of list) {
      const entry = this.store.progression.getEncyclopediaEntry(sp.id);

      const card = document.createElement('article');
      card.className = entry.discovered ? 'fw-card' : 'fw-card is-locked';

      const head = document.createElement('div');
      head.className = 'fw-card-head';
      const title = document.createElement('h3');
      title.className = 'fw-card-title';
      title.textContent = entry.discovered ? `${sp.nameVi} (${sp.nameJa})` : '??? (Chưa khám phá)';

      const rarity = document.createElement('span');
      rarity.className = `rarity-badge rarity-${sp.rarity}`;
      rarity.textContent = formatRarityVi(sp.rarity);
      head.append(title, rarity);

      const desc = document.createElement('p');
      desc.className = 'fw-card-desc';
      desc.textContent = entry.discovered
        ? sp.descriptionVi
        : `Sinh sống tại ${sp.habitatMaps.map(formatLocationVi).join(', ')} — tầng ${sp.depthLayer === 'surface' ? 'mặt' : sp.depthLayer === 'mid' ? 'giữa' : 'đáy'}.`;

      const meta = document.createElement('div');
      meta.className = 'fw-filter-row';

      if (entry.discovered) {
        meta.append(
          createPill(`Đã câu: ${entry.catchCount} con`, 'fw-pill-ok'),
          createPill(`Kỷ lục: ${entry.bestWeightKg.toFixed(2)} kg • ${entry.bestLengthCm.toFixed(1)} cm`),
          createPill(`Giá gốc: ${formatJpy(sp.basePricePerKg)}/kg`),
        );
        const hint = document.createElement('div');
        hint.className = 'fw-card-sub';
        hint.textContent = `Ưa thích: ${sp.preferredTechniques.slice(0, 2).map(formatTechniqueVi).join(', ')} • Thời gian: ${sp.preferredTimes.join(', ')}`;
        card.append(head, desc, meta, hint);
      } else {
        meta.append(
          createPill(`Cỡ chuẩn: ${sp.minWeightKg}–${sp.maxWeightKg} kg`),
          createPill(`Tầng nước: ${sp.depthLayer === 'surface' ? 'Mặt' : sp.depthLayer === 'mid' ? 'Giữa' : 'Đáy'}`),
        );
        card.append(head, desc, meta);
      }

      grid.appendChild(card);
    }

    this.frame.bodyEl.appendChild(grid);
  }

  dispose(): void {
    this.frame.dispose();
  }
}
