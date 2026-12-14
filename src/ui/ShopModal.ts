import { calculateGearRepairCost, getGearById } from '@/data';
import type { GearCategory } from '@/data/types';
import { resolveSlotForGearDef } from '@/equipment/EquipmentManager';
import type { RpgGameStore } from '@/rpg/RpgGameStore';
import { formatJpy } from './localeVi';
import {
  createEmptyState,
  createPill,
  formatGearSpecsVi,
  ModalFrame,
} from './ModalFrame';

export interface ShopModalHandlers {
  onStoreChanged: () => void;
  onNotify: (message: string, level: 'info' | 'success' | 'warning' | 'error') => void;
  onAudioSfx: (id: 'buy' | 'sell' | 'menu_error') => void;
  onClose: () => void;
}

type ShopTab = 'buy' | 'manage';

/**
 * Tackle Shop Screen (`shop`): Kansai Tackle (Chị Haruka)
 * Supports Buy, Sell spare gear, Repair durability (with Business skill discount),
 * and side-by-side Gear Comparison against currently equipped gear.
 */
export class ShopModal {
  private readonly frame: ModalFrame;
  private readonly balanceBadge: HTMLSpanElement;
  private activeTab: ShopTab = 'buy';
  private category: GearCategory | 'all' = 'all';
  private compareTargetId: string | null = null;

  constructor(
    root: HTMLElement,
    private readonly store: RpgGameStore,
    private readonly handlers: ShopModalHandlers,
  ) {
    this.frame = new ModalFrame(root, {
      screenId: 'shop',
      titleText: '🏪 Tiệm Ngư Cụ Kansai Tackle — Chị Haruka',
      onClose: () => handlers.onClose(),
    });
    this.frame.tabBarEl.classList.remove('ui-hidden');

    this.balanceBadge = document.createElement('span');
    this.balanceBadge.className = 'hud-jpy-pill tabular';
    this.balanceBadge.style.padding = '4px 12px';
    this.balanceBadge.style.fontSize = 'var(--text-sm)';
    this.frame.headerExtraEl.prepend(this.balanceBadge);
  }

  get isOpen(): boolean {
    return this.frame.isOpen;
  }

  open(tab: ShopTab = 'buy'): void {
    this.activeTab = tab;
    this.render();
    this.frame.open();
  }

  close(): void {
    this.frame.close();
  }

  render(): void {
    this.balanceBadge.textContent = `🪙 ${formatJpy(this.store.wallet.getBalance())}`;

    this.frame.tabBarEl.replaceChildren();
    const buyTab = document.createElement('button');
    buyTab.type = 'button';
    buyTab.className =
      this.activeTab === 'buy'
        ? 'fw-btn fw-btn-secondary fw-btn-sm'
        : 'fw-btn fw-btn-parchment fw-btn-sm';
    buyTab.textContent = 'Mua ngư cụ mới';
    buyTab.addEventListener('click', () => {
      this.activeTab = 'buy';
      this.render();
    });

    const manageTab = document.createElement('button');
    manageTab.type = 'button';
    manageTab.className =
      this.activeTab === 'manage'
        ? 'fw-btn fw-btn-secondary fw-btn-sm'
        : 'fw-btn fw-btn-parchment fw-btn-sm';
    manageTab.textContent = 'Sửa chữa & Bán lại';
    manageTab.addEventListener('click', () => {
      this.activeTab = 'manage';
      this.render();
    });

    this.frame.tabBarEl.append(buyTab, manageTab);
    this.frame.bodyEl.replaceChildren();

    if (this.activeTab === 'buy') {
      this.renderBuyTab();
    } else {
      this.renderManageTab();
    }
  }

  private renderBuyTab(): void {
    const toolbar = document.createElement('div');
    toolbar.className = 'fw-toolbar';
    const filters = document.createElement('div');
    filters.className = 'fw-filter-row';

    const cats: Array<{ id: GearCategory | 'all'; label: string }> = [
      { id: 'all', label: 'Tất cả' },
      { id: 'rod', label: 'Cần câu' },
      { id: 'reel', label: 'Máy câu' },
      { id: 'line', label: 'Dây chính' },
      { id: 'leader', label: 'Dây ngọn' },
      { id: 'lure', label: 'Mồi câu' },
      { id: 'support', label: 'Phụ kiện' },
    ];
    for (const c of cats) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className =
        this.category === c.id
          ? 'fw-btn fw-btn-secondary fw-btn-sm'
          : 'fw-btn fw-btn-parchment fw-btn-sm';
      b.textContent = c.label;
      b.addEventListener('click', () => {
        this.category = c.id;
        this.render();
      });
      filters.appendChild(b);
    }
    toolbar.appendChild(filters);
    this.frame.bodyEl.appendChild(toolbar);

    if (this.compareTargetId) {
      this.renderComparisonBox(this.compareTargetId);
    }

    const catalog = this.store.shop.getCatalog({
      playerLevel: this.store.progression.getLevel(),
      wallet: this.store.wallet,
      inventory: this.store.inventory,
      category: this.category === 'all' ? undefined : this.category,
    });

    const grid = document.createElement('div');
    grid.className = 'fw-grid-2';

    for (const entry of catalog) {
      const def = entry.def;
      const card = document.createElement('article');
      card.className = entry.unlocked ? 'fw-card' : 'fw-card is-locked';

      const head = document.createElement('div');
      head.className = 'fw-card-head';
      const title = document.createElement('h3');
      title.className = 'fw-card-title';
      title.textContent = def.nameVi;
      const pricePill = createPill(
        formatJpy(def.priceJpy),
        entry.canAfford ? 'fw-pill-ok' : 'fw-pill-danger',
      );
      head.append(title, pricePill);

      const specs = document.createElement('p');
      specs.className = 'fw-card-desc';
      specs.textContent = formatGearSpecsVi(def);

      const meta = document.createElement('div');
      meta.className = 'fw-filter-row';
      meta.append(
        createPill(
          entry.unlocked ? `Mở khóa Lv.${def.unlockLevel}` : `Cần Lv.${def.unlockLevel}`,
          entry.unlocked ? '' : 'fw-pill-warn',
        ),
      );
      if (entry.ownedQuantity > 0) {
        meta.append(createPill(`Đang có: ${entry.ownedQuantity}`, 'fw-pill-ok'));
      }

      const actions = document.createElement('div');
      actions.className = 'fw-card-actions';

      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = 'fw-btn fw-btn-primary fw-btn-sm';
      buyBtn.textContent = def.isConsumable ? 'Mua ×1' : 'Mua ngay';
      buyBtn.disabled = !entry.unlocked || !entry.canAfford;
      buyBtn.addEventListener('click', () => {
        const res = this.store.buyGearFromShop(def.id, 1);
        if (!res.ok) {
          this.handlers.onAudioSfx('menu_error');
          this.handlers.onNotify(res.errorVi ?? 'Không thể mua.', 'error');
          return;
        }
        this.handlers.onAudioSfx('buy');
        this.handlers.onNotify(`Đã mua ${def.nameVi}!`, 'success');
        this.handlers.onStoreChanged();
        this.render();
      });
      actions.appendChild(buyBtn);

      if (def.category === 'rod' || def.category === 'reel' || def.category === 'line' || def.category === 'leader' || def.category === 'lure') {
        const cmpBtn = document.createElement('button');
        cmpBtn.type = 'button';
        cmpBtn.className = 'fw-btn fw-btn-parchment fw-btn-sm';
        cmpBtn.textContent = this.compareTargetId === def.id ? 'Ẩn so sánh' : 'So sánh';
        cmpBtn.addEventListener('click', () => {
          this.compareTargetId = this.compareTargetId === def.id ? null : def.id;
          this.render();
        });
        actions.appendChild(cmpBtn);
      }

      card.append(head, specs, meta, actions);
      grid.appendChild(card);
    }

    this.frame.bodyEl.appendChild(grid);
  }

  private renderComparisonBox(candidateDefId: string): void {
    const candidateDef = getGearById(candidateDefId);
    if (!candidateDef) return;

    const slot = resolveSlotForGearDef(candidateDef);
    const equippedInst = this.store.equipment.getEquippedInstance(slot, this.store.inventory);
    if (!equippedInst) {
      const box = document.createElement('div');
      box.className = 'fw-compare-box';
      box.textContent = `Bạn chưa trang bị món nào ở ô này để so sánh với ${candidateDef.nameVi}.`;
      this.frame.bodyEl.appendChild(box);
      return;
    }

    const cmp = this.store.shop.compareGear(equippedInst.defId, candidateDefId);
    if (!cmp.ok) return;

    const box = document.createElement('div');
    box.className = 'fw-compare-box';
    const title = document.createElement('div');
    title.className = 'fw-card-title';
    title.style.marginBottom = '8px';
    title.textContent = `⚖ So sánh: ${cmp.itemA?.nameVi ?? 'Đang dùng'} vs ${cmp.itemB?.nameVi ?? candidateDef.nameVi}`;

    const table = document.createElement('table');
    table.className = 'fw-compare-table tabular';
    const thead = document.createElement('thead');
    thead.innerHTML = '<tr><th>Chỉ số</th><th>Đang dùng</th><th>Đang xem</th><th>Chênh lệch</th></tr>';
    const tbody = document.createElement('tbody');

    for (const m of cmp.metrics) {
      const tr = document.createElement('tr');
      const deltaVal = m.delta ?? 0;
      const deltaStr = m.delta === undefined || deltaVal === 0 ? '—' : `${deltaVal > 0 ? '+' : ''}${deltaVal}`;
      tr.innerHTML = `<td>${m.labelVi}</td><td>${m.valueA}</td><td>${m.valueB}</td><td>${deltaStr}</td>`;
      tbody.appendChild(tr);
    }

    table.append(thead, tbody);
    box.append(title, table);
    this.frame.bodyEl.appendChild(box);
  }

  private renderManageTab(): void {
    const bag = this.store.inventory.getGearBag();
    if (bag.length === 0) {
      this.frame.bodyEl.appendChild(createEmptyState('Kho ngư cụ của bạn đang trống.'));
      return;
    }

    const bizLv = this.store.progression.getSkill('business').level;
    const grid = document.createElement('div');
    grid.className = 'fw-grid-2';

    for (const inst of bag) {
      const def = getGearById(inst.defId);
      if (!def) continue;
      const equipped = this.store.equipment.isUidEquipped(inst.uid);
      const needsRepair = !def.isConsumable && inst.durability < inst.maxDurability;
      const repairCost = needsRepair
        ? calculateGearRepairCost({
            basePriceJpy: def.priceJpy,
            durability: inst.durability,
            maxDurability: inst.maxDurability,
            businessSkillLevel: bizLv,
          })
        : 0;

      const card = document.createElement('article');
      card.className = equipped ? 'fw-card is-equipped' : 'fw-card';

      const head = document.createElement('div');
      head.className = 'fw-card-head';
      const title = document.createElement('h3');
      title.className = 'fw-card-title';
      title.textContent = `${def.nameVi}${inst.quantity > 1 ? ` (×${inst.quantity})` : ''}`;
      head.appendChild(title);
      if (equipped) {
        head.appendChild(createPill('Đang trang bị', 'fw-pill-ok'));
      }

      const meta = document.createElement('div');
      meta.className = 'fw-filter-row';
      if (!def.isConsumable) {
        const pct = Math.round((inst.durability / Math.max(1, inst.maxDurability)) * 100);
        meta.append(
          createPill(
            `Độ bền: ${pct}%`,
            pct < 35 ? 'fw-pill-danger' : pct < 75 ? 'fw-pill-warn' : 'fw-pill-ok',
          ),
        );
      }

      const actions = document.createElement('div');
      actions.className = 'fw-card-actions';

      if (needsRepair) {
        const repairBtn = document.createElement('button');
        repairBtn.type = 'button';
        repairBtn.className = 'fw-btn fw-btn-secondary fw-btn-sm';
        repairBtn.textContent = `🔧 Sửa (${formatJpy(repairCost)})`;
        repairBtn.disabled = !this.store.wallet.canAfford(repairCost);
        repairBtn.addEventListener('click', () => {
          const res = this.store.repairGearInShop(inst.uid);
          if (!res.ok) {
            this.handlers.onAudioSfx('menu_error');
            this.handlers.onNotify(res.errorVi ?? 'Không thể sửa.', 'error');
            return;
          }
          this.handlers.onAudioSfx('buy');
          this.handlers.onNotify(`Đã sửa ${def.nameVi} về 100% độ bền!`, 'success');
          this.handlers.onStoreChanged();
          this.render();
        });
        actions.appendChild(repairBtn);
      }

      if (!equipped) {
        const sellBtn = document.createElement('button');
        sellBtn.type = 'button';
        sellBtn.className = 'fw-btn fw-btn-parchment fw-btn-sm';
        sellBtn.textContent = 'Bán lại';
        sellBtn.addEventListener('click', () => {
          const res = this.store.sellGearToShop(inst.uid, 1);
          if (!res.ok || !res.data) {
            this.handlers.onAudioSfx('menu_error');
            this.handlers.onNotify(res.errorVi ?? 'Không thể bán.', 'error');
            return;
          }
          this.handlers.onAudioSfx('sell');
          this.handlers.onNotify(
            `Đã bán ${def.nameVi} thu về ${formatJpy(res.data.resaleJpy)}.`,
            'success',
          );
          this.handlers.onStoreChanged();
          this.render();
        });
        actions.appendChild(sellBtn);
      }

      card.append(head, meta, actions);
      grid.appendChild(card);
    }

    this.frame.bodyEl.appendChild(grid);
  }

  dispose(): void {
    this.frame.dispose();
  }
}
