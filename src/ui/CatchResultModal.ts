import { formatJpy, formatRarityVi } from './localeVi';
import type { CatchResultViewModel } from './types';

export interface CatchResultHandlers {
  onKeep: (catchId: string) => void;
  onQuickSell?: (catchId: string) => void;
  onRelease?: (catchId: string) => void;
}

/**
 * Celebratory Fish Catch Result card with 3D preview canvas slot (or crisp
 * stylized SVG fallback), rarity badge, new record stamp, weight, length,
 * quality stars, estimated value, and EXP gained.
 */
export class CatchResultModal {
  private readonly backdrop: HTMLDivElement;
  private readonly previewCanvas: HTMLCanvasElement;
  private readonly fallbackSvg: SVGSVGElement;
  private readonly newRecordBadge: HTMLDivElement;
  private readonly rarityBadge: HTMLSpanElement;
  private readonly speciesNameEl: HTMLHeadingElement;
  private readonly speciesSubEl: HTMLDivElement;
  private readonly lengthEl: HTMLDivElement;
  private readonly weightEl: HTMLDivElement;
  private readonly valueEl: HTMLDivElement;
  private readonly expEl: HTMLDivElement;
  private readonly qualityEl: HTMLDivElement;
  private readonly keepBtn: HTMLButtonElement;
  private readonly sellBtn: HTMLButtonElement;
  private readonly releaseBtn: HTMLButtonElement;

  private currentCatch: CatchResultViewModel | null = null;
  private has3DPreview = false;

  constructor(root: HTMLElement, handlers: CatchResultHandlers) {
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'fw-modal-backdrop ui-hidden';
    this.backdrop.dataset.screen = 'catch_result';
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');

    const card = document.createElement('section');
    card.className = 'fw-modal-card parchment-panel catch-card';

    const header = document.createElement('div');
    header.className = 'fw-modal-header';
    const title = document.createElement('h2');
    title.className = 'fw-modal-title';
    title.textContent = '🎣 Chiến Lợi Phẩm Mới!';
    this.rarityBadge = document.createElement('span');
    this.rarityBadge.className = 'rarity-badge rarity-common';
    header.append(title, this.rarityBadge);

    const body = document.createElement('div');
    body.className = 'fw-modal-body';

    const layout = document.createElement('div');
    layout.className = 'catch-layout';

    // Left 3D Preview Stage
    const stage = document.createElement('div');
    stage.className = 'catch-preview-stage';

    this.previewCanvas = document.createElement('canvas');
    this.previewCanvas.id = 'catch-fish-preview-canvas';
    this.previewCanvas.className = 'catch-preview-canvas ui-hidden';
    this.previewCanvas.width = 320;
    this.previewCanvas.height = 220;

    this.fallbackSvg = this.createFishFallbackSvg();

    this.newRecordBadge = document.createElement('div');
    this.newRecordBadge.className = 'catch-new-record-badge ui-hidden';
    this.newRecordBadge.textContent = '🏆 KỶ LỤC MỚI!';

    stage.append(this.previewCanvas, this.fallbackSvg, this.newRecordBadge);

    // Right Details
    const details = document.createElement('div');
    details.className = 'catch-details';

    const nameBlock = document.createElement('div');
    this.speciesNameEl = document.createElement('h3');
    this.speciesNameEl.className = 'catch-species-name';
    this.speciesSubEl = document.createElement('div');
    this.speciesSubEl.className = 'catch-species-sub';
    nameBlock.append(this.speciesNameEl, this.speciesSubEl);

    const metrics = document.createElement('div');
    metrics.className = 'catch-metrics-grid';

    const lengthBox = this.createMetricBox('Chiều dài');
    this.lengthEl = lengthBox.valueEl;
    const weightBox = this.createMetricBox('Cân nặng');
    this.weightEl = weightBox.valueEl;
    const valueBox = this.createMetricBox('Giá ước tính');
    this.valueEl = valueBox.valueEl;
    const expBox = this.createMetricBox('Kinh nghiệm');
    this.expEl = expBox.valueEl;

    metrics.append(lengthBox.root, weightBox.root, valueBox.root, expBox.root);

    this.qualityEl = document.createElement('div');
    this.qualityEl.className = 'parchment-inset';
    this.qualityEl.style.padding = '8px 12px';
    this.qualityEl.style.fontSize = 'var(--text-sm)';
    this.qualityEl.style.fontWeight = '600';

    details.append(nameBlock, metrics, this.qualityEl);
    layout.append(stage, details);
    body.appendChild(layout);

    const footer = document.createElement('div');
    footer.className = 'fw-modal-footer';

    this.releaseBtn = document.createElement('button');
    this.releaseBtn.type = 'button';
    this.releaseBtn.className = 'fw-btn fw-btn-parchment';
    this.releaseBtn.textContent = 'Thả về biển (+EXP)';
    this.releaseBtn.addEventListener('click', () => {
      if (!this.currentCatch) return;
      const id = this.currentCatch.catchId;
      this.close();
      handlers.onRelease?.(id);
    });

    this.sellBtn = document.createElement('button');
    this.sellBtn.type = 'button';
    this.sellBtn.className = 'fw-btn fw-btn-secondary';
    this.sellBtn.textContent = 'Bán nhanh';
    this.sellBtn.addEventListener('click', () => {
      if (!this.currentCatch) return;
      const id = this.currentCatch.catchId;
      this.close();
      handlers.onQuickSell?.(id);
    });

    this.keepBtn = document.createElement('button');
    this.keepBtn.type = 'button';
    this.keepBtn.className = 'fw-btn fw-btn-primary';
    this.keepBtn.textContent = 'Giữ vào giỏ cá';
    this.keepBtn.addEventListener('click', () => {
      if (!this.currentCatch) return;
      const id = this.currentCatch.catchId;
      this.close();
      handlers.onKeep(id);
    });

    footer.append(this.releaseBtn, this.sellBtn, this.keepBtn);
    card.append(header, body, footer);
    this.backdrop.appendChild(card);
    root.appendChild(this.backdrop);
  }

  private createMetricBox(label: string): {
    root: HTMLDivElement;
    valueEl: HTMLDivElement;
  } {
    const box = document.createElement('div');
    box.className = 'catch-metric-box parchment-inset';
    const lbl = document.createElement('div');
    lbl.className = 'catch-metric-label';
    lbl.textContent = label;
    const val = document.createElement('div');
    val.className = 'catch-metric-value tabular';
    box.append(lbl, val);
    return { root: box, valueEl: val };
  }

  private createFishFallbackSvg(): SVGSVGElement {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 240 130');
    svg.setAttribute('width', '210');
    svg.setAttribute('height', '114');

    const body = document.createElementNS(ns, 'path');
    body.setAttribute(
      'd',
      'M34,65 Q75,20 148,38 Q182,47 200,65 Q182,83 148,92 Q75,110 34,65 Z',
    );
    body.setAttribute('fill', '#69b7cf');
    body.setAttribute('stroke', '#eaf7fa');
    body.setAttribute('stroke-width', '2.5');

    const tail = document.createElementNS(ns, 'polygon');
    tail.setAttribute('points', '194,65 228,36 220,65 228,94');
    tail.setAttribute('fill', '#2e9e9b');
    tail.setAttribute('stroke', '#eaf7fa');
    tail.setAttribute('stroke-width', '2');

    const dorsal = document.createElementNS(ns, 'polygon');
    dorsal.setAttribute('points', '92,33 136,15 150,39');
    dorsal.setAttribute('fill', '#2c6e91');

    const eye = document.createElementNS(ns, 'circle');
    eye.setAttribute('cx', '64');
    eye.setAttribute('cy', '58');
    eye.setAttribute('r', '6');
    eye.setAttribute('fill', '#162b42');
    eye.setAttribute('stroke', '#f7f1e3');
    eye.setAttribute('stroke-width', '2');

    svg.append(dorsal, tail, body, eye);
    return svg;
  }

  getPreviewCanvas(): HTMLCanvasElement {
    return this.previewCanvas;
  }

  setHas3DPreview(enabled: boolean): void {
    this.has3DPreview = enabled;
    this.previewCanvas.classList.toggle('ui-hidden', !enabled);
    this.fallbackSvg.classList.toggle('ui-hidden', enabled);
  }

  get isOpen(): boolean {
    return !this.backdrop.classList.contains('ui-hidden');
  }

  open(result: CatchResultViewModel, hasQuickSellHandler: boolean, hasReleaseHandler: boolean): void {
    this.currentCatch = result;
    this.rarityBadge.className = `rarity-badge rarity-${result.rarity}`;
    this.rarityBadge.textContent = formatRarityVi(result.rarity);

    this.speciesNameEl.textContent = result.nameVi;
    this.speciesSubEl.textContent = [
      result.nameJp,
      result.isFirstDiscovery ? '• Loài mới trong Bách khoa!' : '',
    ]
      .filter(Boolean)
      .join(' ');

    this.lengthEl.textContent = `${result.lengthCm.toFixed(1)} cm`;
    this.weightEl.textContent = `${result.weightKg.toFixed(2)} kg`;
    this.valueEl.textContent = formatJpy(result.estimatedValueJpy);
    this.expEl.textContent = `+${result.expGained} EXP`;

    const stars = '★'.repeat(result.qualityStars) + '☆'.repeat(5 - result.qualityStars);
    this.qualityEl.textContent = `Độ tươi ngon: ${stars} (${result.qualityStars}/5)`;

    this.newRecordBadge.classList.toggle('ui-hidden', !result.isNewRecord);
    this.setHas3DPreview(this.has3DPreview);

    this.sellBtn.classList.toggle(
      'ui-hidden',
      !(hasQuickSellHandler && result.canQuickSell !== false),
    );
    this.releaseBtn.classList.toggle(
      'ui-hidden',
      !(hasReleaseHandler && result.canRelease !== false),
    );

    this.backdrop.classList.remove('ui-hidden');
    this.keepBtn.focus();
  }

  close(): void {
    this.currentCatch = null;
    this.backdrop.classList.add('ui-hidden');
  }

  dispose(): void {
    this.backdrop.remove();
  }
}
