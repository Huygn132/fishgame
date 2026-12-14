import { getFishSpeciesById } from '@/data';
import type { RpgGameStore } from '@/rpg/RpgGameStore';
import { formatJpy } from './localeVi';
import { createPill, ModalFrame } from './ModalFrame';

export interface StatisticsModalHandlers {
  onClose: () => void;
}

/**
 * Statistics & Personal Records Screen (`statistics`).
 */
export class StatisticsModal {
  private readonly frame: ModalFrame;

  constructor(
    root: HTMLElement,
    private readonly store: RpgGameStore,
    handlers: StatisticsModalHandlers,
  ) {
    this.frame = new ModalFrame(root, {
      screenId: 'statistics',
      titleText: '📊 Thống Kê & Kỷ Lục Cá Nhân',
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

    const stats = this.store.progression.getStatistics();
    const records = this.store.progression.getPersonalRecords();
    const totalAttempts = stats.totalCatches + stats.totalFailedAttempts;
    const catchRatePct =
      totalAttempts > 0 ? Math.round((stats.totalCatches / totalAttempts) * 100) : 0;

    const statItems: Array<{ label: string; value: string }> = [
      { label: 'Tổng số lần quăng cần', value: stats.totalCasts.toLocaleString('vi-VN') },
      { label: 'Tổng số cá đã câu', value: stats.totalCatches.toLocaleString('vi-VN') },
      { label: 'Tỉ lệ đóng cá thành công', value: `${catchRatePct}%` },
      { label: 'Tổng khối lượng cá', value: `${stats.totalWeightCaughtKg.toFixed(2)} kg` },
      { label: 'Số cá đã bán', value: stats.totalFishSold.toLocaleString('vi-VN') },
      { label: 'Đơn hàng đã giao', value: stats.ordersCompleted.toLocaleString('vi-VN') },
      { label: 'Tổng thu nhập (JPY)', value: formatJpy(stats.totalEarnedJpy) },
      { label: 'Tổng chi tiêu (JPY)', value: formatJpy(stats.totalSpentJpy) },
      { label: 'Cá Huyền Thoại đã câu', value: String(stats.legendaryCaughtCount) },
    ];

    const grid = document.createElement('div');
    grid.className = 'fw-grid-3';

    for (const item of statItems) {
      const box = document.createElement('div');
      box.className = 'catch-metric-box parchment-inset';
      const lbl = document.createElement('div');
      lbl.className = 'catch-metric-label';
      lbl.textContent = item.label;
      const val = document.createElement('div');
      val.className = 'catch-metric-value tabular';
      val.textContent = item.value;
      box.append(lbl, val);
      grid.appendChild(box);
    }

    const recHeader = document.createElement('h3');
    recHeader.className = 'settings-section-title';
    recHeader.style.marginTop = '18px';
    recHeader.style.marginBottom = '10px';
    recHeader.textContent = '🏆 Kỷ Lục Cá Nhân';

    const recGrid = document.createElement('div');
    recGrid.className = 'fw-grid-3';

    const recordEntries = [
      { title: 'Nặng nhất', rec: records.heaviestCatch },
      { title: 'Dài nhất', rec: records.longestCatch },
      { title: 'Giá trị cao nhất', rec: records.highestValueCatch },
    ];

    for (const entry of recordEntries) {
      const card = document.createElement('article');
      card.className = 'fw-card';

      const t = document.createElement('h4');
      t.className = 'fw-card-title';
      t.textContent = entry.title;

      if (!entry.rec) {
        const empty = document.createElement('div');
        empty.className = 'fw-card-sub';
        empty.textContent = 'Chưa có dữ liệu';
        card.append(t, empty);
      } else {
        const sp = getFishSpeciesById(entry.rec.speciesId);
        const name = document.createElement('div');
        name.style.fontWeight = '700';
        name.textContent = sp?.nameVi ?? entry.rec.speciesId;
        const meta = document.createElement('div');
        meta.className = 'fw-filter-row';
        meta.append(
          createPill(`${entry.rec.weightKg.toFixed(2)} kg`),
          createPill(`${entry.rec.lengthCm.toFixed(1)} cm`),
          createPill(formatJpy(entry.rec.valueJpy), 'fw-pill-ok'),
        );
        card.append(t, name, meta);
      }

      recGrid.appendChild(card);
    }

    this.frame.bodyEl.append(grid, recHeader, recGrid);
  }

  dispose(): void {
    this.frame.dispose();
  }
}
