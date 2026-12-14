import { getFishSpeciesById, getGearById } from '@/data';
import type { GearCategory } from '@/data/types';
import type { RpgGameStore } from '@/rpg/RpgGameStore';
import { formatJpy, formatLocationVi, formatRarityVi } from './localeVi';
import {
  createEmptyState,
  createPill,
  formatFishQualityVi,
  formatGearCategoryVi,
  formatGearSpecsVi,
  ModalFrame,
} from './ModalFrame';

export interface InventoryModalHandlers {
  onStoreChanged: () => void;
  onNotify?: (message: string, level: 'info' | 'success' | 'warning' | 'error') => void;
  onClose: () => void;
}

type InventoryTab = 'fish' | 'gear';

/**
 * Inventory Screen (`inventory`): Fish Bag & Gear Bag wired directly to RpgGameStore.
 */
export class InventoryModal {
  private readonly frame: ModalFrame;
  private activeTab: InventoryTab = 'fish';
  private gearFilter: GearCategory | 'all' = 'all';

  constructor(
    root: HTMLElement,
    private readonly store: RpgGameStore,
    private readonly handlers: InventoryModalHandlers,
  ) {
    this.frame = new ModalFrame(root, {
      screenId: 'inventory',
      titleText: '🎒 Túi Đồ & Giỏ Cá',
      onClose: () => handlers.onClose(),
    });
    this.frame.tabBarEl.classList.remove('ui-hidden');
  }

  get isOpen(): boolean {
    return this.frame.isOpen;
  }

  open(tab: InventoryTab = 'fish'): void {
    this.activeTab = tab;
    this.render();
    this.frame.open();
  }

  close(): void {
    this.frame.close();
  }

  render(): void {
    const fishBag = this.store.inventory.getUnsoldFish();
    const gearBag = this.store.inventory.getGearBag();

    // Tabs
    this.frame.tabBarEl.replaceChildren();
    const fishTab = document.createElement('button');
    fishTab.type = 'button';
    fishTab.className =
      this.activeTab === 'fish'
        ? 'fw-btn fw-btn-secondary fw-btn-sm'
        : 'fw-btn fw-btn-parchment fw-btn-sm';
    fishTab.textContent = `🐟 Giỏ cá (${fishBag.length}/${this.store.getFishCapacity()})`;
    fishTab.addEventListener('click', () => {
      this.activeTab = 'fish';
      this.render();
    });

    const gearTab = document.createElement('button');
    gearTab.type = 'button';
    gearTab.className =
      this.activeTab === 'gear'
        ? 'fw-btn fw-btn-secondary fw-btn-sm'
        : 'fw-btn fw-btn-parchment fw-btn-sm';
    gearTab.textContent = `🎣 Kho ngư cụ (${gearBag.length}/${this.store.getGearCapacity()})`;
    gearTab.addEventListener('click', () => {
      this.activeTab = 'gear';
      this.render();
    });
    this.frame.tabBarEl.append(fishTab, gearTab);

    this.frame.bodyEl.replaceChildren();
    if (this.activeTab === 'fish') {
      this.renderFishTab();
    } else {
      this.renderGearTab();
    }
  }

  private renderFishTab(): void {
    const fishList = this.store.inventory.getUnsoldFish();
    if (fishList.length === 0) {
      this.frame.bodyEl.appendChild(
        createEmptyState('Giỏ cá đang trống. Hãy ra cầu cảng nhấn [F] để câu những con cá đầu tiên!'),
      );
      return;
    }

    const bizLv = this.store.progression.getSkill('business').level;
    const grid = document.createElement('div');
    grid.className = 'fw-grid-2';

    for (const fish of fishList) {
      const species = getFishSpeciesById(fish.speciesId);
      const quote = this.store.market.quoteFish(fish, bizLv);

      const card = document.createElement('article');
      card.className = 'fw-card';

      const head = document.createElement('div');
      head.className = 'fw-card-head';
      const title = document.createElement('h3');
      title.className = 'fw-card-title';
      title.textContent = species?.nameVi ?? fish.speciesId;

      const rarity = document.createElement('span');
      rarity.className = `rarity-badge rarity-${species?.rarity ?? 'common'}`;
      rarity.textContent = formatRarityVi(species?.rarity ?? 'common');
      head.append(title, rarity);

      const metrics = document.createElement('div');
      metrics.className = 'fw-filter-row';
      metrics.append(
        createPill(`${fish.weightKg.toFixed(2)} kg`),
        createPill(`${fish.lengthCm.toFixed(1)} cm`),
        createPill(formatFishQualityVi(fish.quality)),
        createPill(`Giá chợ: ${formatJpy(quote.unitPriceJpy)}`, quote.isHot ? 'fw-pill-hot' : ''),
      );

      const loc = document.createElement('div');
      loc.className = 'fw-card-sub';
      loc.textContent = `Bắt tại: ${formatLocationVi(fish.locationId)}`;

      card.append(head, metrics, loc);
      grid.appendChild(card);
    }

    this.frame.bodyEl.appendChild(grid);
  }

  private renderGearTab(): void {
    const toolbar = document.createElement('div');
    toolbar.className = 'fw-toolbar';
    const filters = document.createElement('div');
    filters.className = 'fw-filter-row';

    const categories: Array<{ id: GearCategory | 'all'; label: string }> = [
      { id: 'all', label: 'Tất cả' },
      { id: 'rod', label: 'Cần' },
      { id: 'reel', label: 'Máy' },
      { id: 'line', label: 'Dây chính' },
      { id: 'leader', label: 'Dây ngọn' },
      { id: 'lure', label: 'Mồi' },
      { id: 'support', label: 'Phụ kiện' },
    ];

    for (const cat of categories) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        this.gearFilter === cat.id
          ? 'fw-btn fw-btn-secondary fw-btn-sm'
          : 'fw-btn fw-btn-parchment fw-btn-sm';
      btn.textContent = cat.label;
      btn.addEventListener('click', () => {
        this.gearFilter = cat.id;
        this.render();
      });
      filters.appendChild(btn);
    }
    toolbar.appendChild(filters);
    this.frame.bodyEl.appendChild(toolbar);

    const items = this.store.inventory
      .getGearBag()
      .filter((g) => this.gearFilter === 'all' || g.category === this.gearFilter);

    if (items.length === 0) {
      this.frame.bodyEl.appendChild(createEmptyState('Không có ngư cụ nào thuộc nhóm này.'));
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'fw-grid-2';

    for (const inst of items) {
      const def = getGearById(inst.defId);
      if (!def) continue;
      const equipped = this.store.equipment.isUidEquipped(inst.uid);

      const card = document.createElement('article');
      card.className = equipped ? 'fw-card is-equipped' : 'fw-card';

      const head = document.createElement('div');
      head.className = 'fw-card-head';
      const title = document.createElement('h3');
      title.className = 'fw-card-title';
      title.textContent = def.nameVi;
      const badge = createPill(
        equipped ? 'Đang trang bị' : formatGearCategoryVi(def.category),
        equipped ? 'fw-pill-ok' : '',
      );
      head.append(title, badge);

      const specs = document.createElement('p');
      specs.className = 'fw-card-desc';
      specs.textContent = formatGearSpecsVi(def);

      const meta = document.createElement('div');
      meta.className = 'fw-filter-row';
      meta.append(createPill(`Số lượng: ${inst.quantity}`));
      if (!def.isConsumable) {
        const durPct = Math.round((inst.durability / Math.max(1, inst.maxDurability)) * 100);
        meta.append(
          createPill(
            `Độ bền: ${durPct}%`,
            durPct < 30 ? 'fw-pill-danger' : durPct < 60 ? 'fw-pill-warn' : 'fw-pill-ok',
          ),
        );
      }

      const actions = document.createElement('div');
      actions.className = 'fw-card-actions';
      const equipBtn = document.createElement('button');
      equipBtn.type = 'button';
      equipBtn.className = equipped
        ? 'fw-btn fw-btn-parchment fw-btn-sm'
        : 'fw-btn fw-btn-primary fw-btn-sm';
      equipBtn.textContent = equipped ? 'Đang dùng' : 'Trang bị';
      equipBtn.disabled = equipped;
      equipBtn.addEventListener('click', () => {
        const res = this.store.equipGear(inst.uid);
        if (!res.ok) {
          this.handlers.onNotify?.(res.errorVi ?? 'Không thể trang bị ngư cụ này.', 'warning');
          return;
        }
        this.handlers.onStoreChanged();
        this.render();
      });
      actions.appendChild(equipBtn);

      card.append(head, specs, meta, actions);
      grid.appendChild(card);
    }

    this.frame.bodyEl.appendChild(grid);
  }

  dispose(): void {
    this.frame.dispose();
  }
}
