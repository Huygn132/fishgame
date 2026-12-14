import { STALL_MAX_SLOTS } from '@/business/OrderManager';
import { getFishSpeciesById } from '@/data';
import type { RpgGameStore } from '@/rpg/RpgGameStore';
import { formatJpy, formatRarityVi } from './localeVi';
import {
  createEmptyState,
  createPill,
  formatFishQualityVi,
  ModalFrame,
} from './ModalFrame';

export interface FishMarketModalHandlers {
  onStoreChanged: () => void;
  onNotify: (message: string, level: 'info' | 'success' | 'warning' | 'error') => void;
  onAudioSfx: (id: 'sell' | 'menu_error') => void;
  onClose: () => void;
}

type MarketTab = 'market' | 'orders' | 'stall';

/**
 * Fish Market & Restaurant Orders Screen (`fish_market`):
 * - Ông Takahashi Fish Market: dynamic daily price multipliers, Hot Species, Sell Single & Sell All.
 * - Đầu bếp Mei Restaurant Orders (Bếp Biển Seto): high-bonus fresh fish contracts.
 */
export class FishMarketModal {
  private readonly frame: ModalFrame;
  private readonly balanceBadge: HTMLSpanElement;
  private activeTab: MarketTab = 'market';

  constructor(
    root: HTMLElement,
    private readonly store: RpgGameStore,
    private readonly handlers: FishMarketModalHandlers,
  ) {
    this.frame = new ModalFrame(root, {
      screenId: 'fish_market',
      titleText: '🐟 Chợ Cá Cảng Xanh & Đơn Hàng Nhà Hàng',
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

  open(tab: MarketTab = 'market'): void {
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
    const marketTab = document.createElement('button');
    marketTab.type = 'button';
    marketTab.className =
      this.activeTab === 'market'
        ? 'fw-btn fw-btn-secondary fw-btn-sm'
        : 'fw-btn fw-btn-parchment fw-btn-sm';
    marketTab.textContent = 'Chợ Cá Ông Takahashi';
    marketTab.addEventListener('click', () => {
      this.activeTab = 'market';
      this.render();
    });

    const ordersTab = document.createElement('button');
    ordersTab.type = 'button';
    ordersTab.className =
      this.activeTab === 'orders'
        ? 'fw-btn fw-btn-secondary fw-btn-sm'
        : 'fw-btn fw-btn-parchment fw-btn-sm';
    ordersTab.textContent = 'Đơn Hàng Bếp Biển Seto';
    ordersTab.addEventListener('click', () => {
      this.activeTab = 'orders';
      this.render();
    });

    const stallTab = document.createElement('button');
    stallTab.type = 'button';
    stallTab.className =
      this.activeTab === 'stall'
        ? 'fw-btn fw-btn-secondary fw-btn-sm'
        : 'fw-btn fw-btn-parchment fw-btn-sm';
    stallTab.textContent = `Quầy cá ven cảng (${this.store.orders.getStallListings().length}/${STALL_MAX_SLOTS})`;
    stallTab.addEventListener('click', () => {
      this.activeTab = 'stall';
      this.render();
    });

    this.frame.tabBarEl.append(marketTab, ordersTab, stallTab);
    this.frame.bodyEl.replaceChildren();

    if (this.activeTab === 'market') {
      this.renderMarketTab();
    } else if (this.activeTab === 'orders') {
      this.renderOrdersTab();
    } else {
      this.renderStallTab();
    }
  }

  private renderMarketTab(): void {
    const marketState = this.store.market.getMarketState();
    const hotNames = marketState.hotSpeciesIds
      .map((id) => getFishSpeciesById(id)?.nameVi ?? id)
      .join(', ');

    const toolbar = document.createElement('div');
    toolbar.className = 'fw-toolbar';

    const hotBanner = createPill(
      `🔥 Cá sốt giá ngày ${marketState.dayIndex}: ${hotNames}`,
      'fw-pill-hot',
    );
    toolbar.appendChild(hotBanner);

    const fishList = this.store.inventory.getUnsoldFish();
    const bizLv = this.store.progression.getSkill('business').level;

    if (fishList.length > 0) {
      const totalEstimated = fishList.reduce(
        (sum, f) => sum + this.store.market.quoteFish(f, bizLv).unitPriceJpy,
        0,
      );
      const sellAllBtn = document.createElement('button');
      sellAllBtn.type = 'button';
      sellAllBtn.className = 'fw-btn fw-btn-primary fw-btn-sm';
      sellAllBtn.textContent = `💰 Bán tất cả (${fishList.length} con ≈ ${formatJpy(totalEstimated)})`;
      sellAllBtn.addEventListener('click', () => {
        const res = this.store.sellAllFishToMarket();
        if (!res.ok || !res.data) {
          this.handlers.onAudioSfx('menu_error');
          this.handlers.onNotify(res.errorVi ?? 'Không thể bán.', 'error');
          return;
        }
        this.handlers.onAudioSfx('sell');
        this.handlers.onNotify(
          `Đã bán ${res.data.soldFish.length} con cá, thu về ${formatJpy(res.data.totalEarnedJpy)}!`,
          'success',
        );
        this.handlers.onStoreChanged();
        this.render();
      });
      toolbar.appendChild(sellAllBtn);
    }

    this.frame.bodyEl.appendChild(toolbar);

    if (fishList.length === 0) {
      this.frame.bodyEl.appendChild(
        createEmptyState('Giỏ cá đang trống. Hãy câu thêm cá tươi để bán cho Ông Takahashi!'),
      );
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'fw-grid-2';

    for (const fish of fishList) {
      const species = getFishSpeciesById(fish.speciesId);
      const quote = this.store.market.quoteFish(fish, bizLv);
      const pctDelta = Math.round((quote.marketMultiplier - 1) * 100);
      const trendLabel =
        pctDelta >= 0 ? `▲ +${pctDelta}%` : `▼ ${pctDelta}%`;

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

      const meta = document.createElement('div');
      meta.className = 'fw-filter-row';
      meta.append(
        createPill(`${fish.weightKg.toFixed(2)} kg • ${fish.lengthCm.toFixed(1)} cm`),
        createPill(formatFishQualityVi(fish.quality)),
        createPill(
          `Thị trường: ${trendLabel}`,
          quote.isHot ? 'fw-pill-hot' : pctDelta >= 0 ? 'fw-pill-ok' : 'fw-pill-warn',
        ),
      );

      const actions = document.createElement('div');
      actions.className = 'fw-card-actions';
      const sellBtn = document.createElement('button');
      sellBtn.type = 'button';
      sellBtn.className = 'fw-btn fw-btn-primary fw-btn-sm';
      sellBtn.textContent = `Bán ngay • ${formatJpy(quote.unitPriceJpy)}`;
      sellBtn.addEventListener('click', () => {
        const res = this.store.sellFishToMarket(fish.uid);
        if (!res.ok || !res.data) {
          this.handlers.onAudioSfx('menu_error');
          this.handlers.onNotify(res.errorVi ?? 'Không thể bán.', 'error');
          return;
        }
        this.handlers.onAudioSfx('sell');
        this.handlers.onNotify(
          `Đã bán ${species?.nameVi ?? fish.speciesId} được ${formatJpy(res.data.totalEarnedJpy)}!`,
          'success',
        );
        this.handlers.onStoreChanged();
        this.render();
      });
      actions.appendChild(sellBtn);

      card.append(head, meta, actions);
      grid.appendChild(card);
    }

    this.frame.bodyEl.appendChild(grid);
  }

  private renderOrdersTab(): void {
    const overview = this.store.orders.getOrdersOverview({
      playerLevel: this.store.progression.getLevel(),
      businessSkillLevel: this.store.progression.getSkill('business').level,
      inventory: this.store.inventory,
    });

    const grid = document.createElement('div');
    grid.className = 'fw-grid-2';

    for (const item of overview) {
      const { order } = item;
      const card = document.createElement('article');
      card.className = item.unlocked ? 'fw-card' : 'fw-card is-locked';

      const head = document.createElement('div');
      head.className = 'fw-card-head';
      const title = document.createElement('h3');
      title.className = 'fw-card-title';
      title.textContent = order.titleVi;
      const badge = createPill(
        item.alreadyCompletedNonRepeatable
          ? 'Đã hoàn thành'
          : item.unlocked
            ? `Lv.${order.unlockLevel}+`
            : `Khóa (Lv.${order.unlockLevel})`,
        item.alreadyCompletedNonRepeatable ? 'fw-pill-ok' : item.unlocked ? '' : 'fw-pill-warn',
      );
      head.append(title, badge);

      const desc = document.createElement('p');
      desc.className = 'fw-card-desc';
      desc.textContent = order.descriptionVi;

      const reqs = document.createElement('div');
      reqs.className = 'fw-filter-row';
      for (const r of order.requirements) {
        const sp = getFishSpeciesById(r.speciesId);
        const weightNote = r.minWeightKg ? ` (≥${r.minWeightKg}kg)` : '';
        reqs.appendChild(createPill(`Cần: ${r.quantity}× ${sp?.nameVi ?? r.speciesId}${weightNote}`));
      }

      const rewards = document.createElement('div');
      rewards.className = 'fw-filter-row';
      rewards.append(
        createPill(`Thưởng: ${formatJpy(item.effectiveRewardJpy)}`, 'fw-pill-ok'),
        createPill(`+${order.rewardExp} EXP`),
      );

      const actions = document.createElement('div');
      actions.className = 'fw-card-actions';
      const fulfillBtn = document.createElement('button');
      fulfillBtn.type = 'button';
      fulfillBtn.className = 'fw-btn fw-btn-primary fw-btn-sm';
      fulfillBtn.textContent = item.alreadyCompletedNonRepeatable
        ? 'Đã giao đơn này'
        : item.canFulfill
          ? '🍽 Giao hàng ngay'
          : 'Chưa đủ cá yêu cầu';
      fulfillBtn.disabled = !item.canFulfill || item.alreadyCompletedNonRepeatable;
      fulfillBtn.addEventListener('click', () => {
        const res = this.store.fulfillOrder(order.id);
        if (!res.ok || !res.data) {
          this.handlers.onAudioSfx('menu_error');
          this.handlers.onNotify(res.errorVi ?? 'Không thể giao đơn.', 'error');
          return;
        }
        this.handlers.onAudioSfx('sell');
        this.handlers.onNotify(
          `Đã giao đơn "${order.titleVi}" (+${formatJpy(res.data.rewardJpy)}, +${res.data.rewardExp} EXP)!`,
          'success',
        );
        this.handlers.onStoreChanged();
        this.render();
      });
      actions.appendChild(fulfillBtn);

      card.append(head, desc, reqs, rewards, actions);
      grid.appendChild(card);
    }

    this.frame.bodyEl.appendChild(grid);
  }

  private renderStallTab(): void {
    const listings = this.store.orders.getStallListings();
    const unsold = this.store.inventory.getUnsoldFish();
    const bizLv = this.store.progression.getSkill('business').level;

    const toolbar = document.createElement('div');
    toolbar.className = 'fw-toolbar';
    toolbar.appendChild(
      createPill(
        `Quầy bán trực tiếp giá cao (+20% markup): ${listings.length}/${STALL_MAX_SLOTS} khay`,
        'fw-pill-ok',
      ),
    );

    if (listings.length > 0) {
      const sellAllStall = document.createElement('button');
      sellAllStall.type = 'button';
      sellAllStall.className = 'fw-btn fw-btn-primary fw-btn-sm';
      sellAllStall.textContent = '💰 Thu tiền toàn bộ quầy';
      sellAllStall.addEventListener('click', () => {
        const res = this.store.orders.sellAllStallFish(this.store.wallet);
        if (!res.ok || !res.data) {
          this.handlers.onAudioSfx('menu_error');
          this.handlers.onNotify(res.errorVi ?? 'Không thể bán.', 'error');
          return;
        }
        this.handlers.onAudioSfx('sell');
        this.handlers.onNotify(
          `Quầy cá đã bán ${res.data.soldCount} con, thu về ${formatJpy(res.data.totalEarnedJpy)}!`,
          'success',
        );
        this.handlers.onStoreChanged();
        this.render();
      });
      toolbar.appendChild(sellAllStall);
    }

    this.frame.bodyEl.appendChild(toolbar);

    const split = document.createElement('div');
    split.className = 'fw-split-2';

    const leftCol = document.createElement('div');
    const leftTitle = document.createElement('h3');
    leftTitle.className = 'settings-section-title';
    leftTitle.textContent = 'Đang bày trên quầy';
    leftCol.appendChild(leftTitle);

    if (listings.length === 0) {
      leftCol.appendChild(createEmptyState('Quầy đang trống — chọn cá bên phải để bày bán.'));
    } else {
      const list = document.createElement('div');
      list.style.display = 'flex';
      list.style.flexDirection = 'column';
      list.style.gap = '8px';
      list.style.marginTop = '8px';

      for (const item of listings) {
        const sp = getFishSpeciesById(item.fish.speciesId);
        const card = document.createElement('div');
        card.className = 'fw-card';
        const head = document.createElement('div');
        head.className = 'fw-card-head';
        head.innerHTML = `<strong class="fw-card-title">${sp?.nameVi ?? item.fish.speciesId} (${item.fish.weightKg.toFixed(2)}kg)</strong>`;
        head.appendChild(createPill(formatJpy(item.askingPriceJpy), 'fw-pill-ok'));

        const actions = document.createElement('div');
        actions.className = 'fw-card-actions';

        const sellOne = document.createElement('button');
        sellOne.type = 'button';
        sellOne.className = 'fw-btn fw-btn-primary fw-btn-sm';
        sellOne.textContent = 'Bán cho khách';
        sellOne.addEventListener('click', () => {
          const res = this.store.orders.sellStallFish({
            fishUid: item.fish.uid,
            wallet: this.store.wallet,
          });
          if (!res.ok || !res.data) return;
          this.handlers.onAudioSfx('sell');
          this.handlers.onNotify(
            `Khách mua ${sp?.nameVi ?? item.fish.speciesId} với giá ${formatJpy(res.data.earnedJpy)}!`,
            'success',
          );
          this.handlers.onStoreChanged();
          this.render();
        });

        const returnBtn = document.createElement('button');
        returnBtn.type = 'button';
        returnBtn.className = 'fw-btn fw-btn-parchment fw-btn-sm';
        returnBtn.textContent = 'Thu về giỏ';
        returnBtn.addEventListener('click', () => {
          const extra = this.store.equipment.getExtraFishBagSlots(this.store.inventory);
          const res = this.store.orders.returnStallFishToBag({
            fishUid: item.fish.uid,
            inventory: this.store.inventory,
            extraCoolerSlots: extra,
          });
          if (!res.ok) {
            this.handlers.onNotify(res.errorVi ?? 'Giỏ cá đã đầy.', 'warning');
            return;
          }
          this.handlers.onStoreChanged();
          this.render();
        });

        actions.append(sellOne, returnBtn);
        card.append(head, actions);
        list.appendChild(card);
      }
      leftCol.appendChild(list);
    }

    const rightCol = document.createElement('div');
    const rightTitle = document.createElement('h3');
    rightTitle.className = 'settings-section-title';
    rightTitle.textContent = 'Đưa cá từ giỏ lên quầy';
    rightCol.appendChild(rightTitle);

    if (unsold.length === 0) {
      rightCol.appendChild(createEmptyState('Không có cá tươi trong giỏ để bày bán.'));
    } else {
      const list = document.createElement('div');
      list.style.display = 'flex';
      list.style.flexDirection = 'column';
      list.style.gap = '8px';
      list.style.marginTop = '8px';

      for (const fish of unsold) {
        const sp = getFishSpeciesById(fish.speciesId);
        const card = document.createElement('div');
        card.className = 'fw-card';
        const head = document.createElement('div');
        head.className = 'fw-card-head';
        const t = document.createElement('strong');
        t.textContent = `${sp?.nameVi ?? fish.speciesId} (${fish.weightKg.toFixed(2)}kg)`;
        const stockBtn = document.createElement('button');
        stockBtn.type = 'button';
        stockBtn.className = 'fw-btn fw-btn-secondary fw-btn-sm';
        stockBtn.textContent = 'Bày lên quầy';
        stockBtn.disabled = listings.length >= STALL_MAX_SLOTS;
        stockBtn.addEventListener('click', () => {
          const res = this.store.orders.stockFishToStall({
            fishUid: fish.uid,
            inventory: this.store.inventory,
            businessSkillLevel: bizLv,
          });
          if (!res.ok) {
            this.handlers.onNotify(res.errorVi ?? 'Không thể bày lên quầy.', 'warning');
            return;
          }
          this.handlers.onStoreChanged();
          this.render();
        });
        head.append(t, stockBtn);
        card.appendChild(head);
        list.appendChild(card);
      }
      rightCol.appendChild(list);
    }

    split.append(leftCol, rightCol);
    this.frame.bodyEl.appendChild(split);
  }

  dispose(): void {
    this.frame.dispose();
  }
}
