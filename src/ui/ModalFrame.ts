import type { FishQuality, GearCategory, GearItemDef } from '@/data/types';
import { getSvgIcon, type GameIconId } from '@/assets/icons/SvgIconBank';
import type { UIScreenId } from './types';

export interface ModalFrameOptions {
  screenId: UIScreenId | 'npc_dialogue';
  titleText: string;
  onClose?: () => void;
  maxWidthPx?: number;
}

/**
 * Shared parchment modal frame to avoid duplicating header, close, footer,
 * and backdrop logic across all M2-M5 screens.
 */
export class ModalFrame {
  public readonly backdrop: HTMLDivElement;
  public readonly card: HTMLElement;
  public readonly headerEl: HTMLDivElement;
  public readonly titleEl: HTMLHeadingElement;
  public readonly headerExtraEl: HTMLDivElement;
  public readonly tabBarEl: HTMLDivElement;
  public readonly bodyEl: HTMLDivElement;
  public readonly footerEl: HTMLDivElement;
  private onClose?: () => void;

  constructor(root: HTMLElement, options: ModalFrameOptions) {
    this.onClose = options.onClose;

    this.backdrop = document.createElement('div');
    this.backdrop.className = 'fw-modal-backdrop ui-hidden';
    this.backdrop.dataset.screen = options.screenId;
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');

    this.card = document.createElement('section');
    this.card.className = 'fw-modal-card parchment-panel fw-screen-card';
    if (options.maxWidthPx) {
      this.card.style.maxWidth = `${options.maxWidthPx}px`;
    }

    this.headerEl = document.createElement('div');
    this.headerEl.className = 'fw-modal-header';

    this.titleEl = document.createElement('h2');
    this.titleEl.className = 'fw-modal-title';
    this.titleEl.textContent = options.titleText;

    this.headerExtraEl = document.createElement('div');
    this.headerExtraEl.style.display = 'flex';
    this.headerExtraEl.style.alignItems = 'center';
    this.headerExtraEl.style.gap = '10px';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'fw-btn fw-btn-navy fw-btn-sm';
    closeBtn.textContent = 'Đóng [Esc]';
    closeBtn.addEventListener('click', () => this.close());

    this.headerExtraEl.appendChild(closeBtn);
    this.headerEl.append(this.titleEl, this.headerExtraEl);

    this.tabBarEl = document.createElement('div');
    this.tabBarEl.className = 'fw-tab-bar ui-hidden';

    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'fw-modal-body fw-scroll';

    this.footerEl = document.createElement('div');
    this.footerEl.className = 'fw-modal-footer ui-hidden';

    this.card.append(this.headerEl, this.tabBarEl, this.bodyEl, this.footerEl);
    this.backdrop.appendChild(this.card);
    root.appendChild(this.backdrop);

    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) {
        this.close();
      }
    });
  }

  get isOpen(): boolean {
    return !this.backdrop.classList.contains('ui-hidden');
  }

  open(): void {
    this.backdrop.classList.remove('ui-hidden');
  }

  close(): void {
    if (!this.isOpen) return;
    this.backdrop.classList.add('ui-hidden');
    this.onClose?.();
  }

  setOnClose(cb: () => void): void {
    this.onClose = cb;
  }

  dispose(): void {
    this.backdrop.remove();
  }
}

export function createIconSpan(iconId: GameIconId, size = 18): HTMLSpanElement {
  const span = document.createElement('span');
  span.style.display = 'inline-flex';
  span.style.alignItems = 'center';
  span.innerHTML = getSvgIcon(iconId, size);
  return span;
}

export function createPill(text: string, variant = ''): HTMLSpanElement {
  const el = document.createElement('span');
  el.className = variant ? `fw-pill ${variant}` : 'fw-pill';
  el.textContent = text;
  return el;
}

export function createEmptyState(text: string): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'fw-empty-state';
  el.textContent = text;
  return el;
}

export function formatGearCategoryVi(cat: GearCategory): string {
  switch (cat) {
    case 'rod':
      return 'Cần câu';
    case 'reel':
      return 'Máy câu';
    case 'line':
      return 'Dây chính';
    case 'leader':
      return 'Dây ngọn';
    case 'lure':
      return 'Mồi câu';
    case 'support':
      return 'Phụ kiện';
  }
}

export function formatFishQualityVi(quality: FishQuality): string {
  switch (quality) {
    case 'trophy':
      return 'Cực phẩm ★★★★★';
    case 'fresh':
      return 'Tươi ngon ★★★★';
    case 'normal':
      return 'Bình thường ★★★';
    case 'spoiled':
      return 'Giảm tươi ★';
  }
}

export function formatGearSpecsVi(def: GearItemDef): string {
  switch (def.category) {
    case 'rod':
      return `${def.powerClass} • ${def.lengthM}m • Mồi ${def.lureWeightMinG}–${def.lureWeightMaxG}g • Tải max ${def.maxLoadKg}kg`;
    case 'reel':
      return `Phanh Drag ${def.maxDragKg}kg • Thu ${def.retrieveRateMps} m/s • Chứa ${def.spoolCapacityM}m`;
    case 'line':
      return `${def.lineType.toUpperCase()} • Bền ${def.strengthKg}kg (${def.strengthLb}lb) • ${def.spoolLengthM}m`;
    case 'leader':
      return `Fluorocarbon • Bền ${def.strengthKg}kg • Chống mài mòn ${def.abrasionResistance}×`;
    case 'lure':
      return `${def.weightG}g • Chìm ${def.sinkRateMps} m/s • Tầng ${def.targetLayer === 'surface' ? 'Mặt' : def.targetLayer === 'mid' ? 'Giữa' : 'Đáy'}`;
    case 'support':
      return def.descriptionVi;
  }
}
