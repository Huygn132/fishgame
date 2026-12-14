import type {
  GameSettings,
  ParticleDensityPreset,
  RenderDistancePreset,
  ShadowQuality,
} from './types';

export interface SettingsModalHandlers {
  onSettingsChanged: (settings: GameSettings) => void;
  onRequestResetSave?: () => void;
  onClose: () => void;
}

/**
 * Graphics, Audio, and Save Management settings modal.
 * Every control emits real updates immediately.
 */
export class SettingsModal {
  private readonly backdrop: HTMLDivElement;
  private settings: GameSettings;

  private readonly shadowSelect: HTMLSelectElement;
  private readonly distanceSelect: HTMLSelectElement;
  private readonly particleSelect: HTMLSelectElement;
  private readonly pixelRatioSelect: HTMLSelectElement;
  private readonly showFpsCheckbox: HTMLInputElement;

  private readonly muteCheckbox: HTMLInputElement;
  private readonly masterSlider: HTMLInputElement;
  private readonly masterPctEl: HTMLSpanElement;
  private readonly musicSlider: HTMLInputElement;
  private readonly musicPctEl: HTMLSpanElement;
  private readonly ambientSlider: HTMLInputElement;
  private readonly ambientPctEl: HTMLSpanElement;
  private readonly sfxSlider: HTMLInputElement;
  private readonly sfxPctEl: HTMLSpanElement;
  private readonly resetSaveBtn: HTMLButtonElement;

  constructor(
    root: HTMLElement,
    initialSettings: GameSettings,
    private readonly handlers: SettingsModalHandlers,
  ) {
    this.settings = { ...initialSettings };

    this.backdrop = document.createElement('div');
    this.backdrop.className = 'fw-modal-backdrop ui-hidden';
    this.backdrop.dataset.screen = 'settings';
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');

    const card = document.createElement('section');
    card.className = 'fw-modal-card parchment-panel';
    card.style.maxWidth = '820px';

    const header = document.createElement('div');
    header.className = 'fw-modal-header';
    const title = document.createElement('h2');
    title.className = 'fw-modal-title';
    title.textContent = '⚙ Cài Đặt Hệ Thống';
    const closeTop = document.createElement('button');
    closeTop.type = 'button';
    closeTop.className = 'fw-btn fw-btn-navy fw-btn-sm';
    closeTop.textContent = 'Đóng';
    closeTop.addEventListener('click', () => this.close());
    header.append(title, closeTop);

    const body = document.createElement('div');
    body.className = 'fw-modal-body fw-scroll';

    const grid = document.createElement('div');
    grid.className = 'settings-grid';

    // --- Graphics Section ---
    const gfxSection = document.createElement('div');
    gfxSection.className = 'settings-section parchment-inset';
    const gfxTitle = document.createElement('h3');
    gfxTitle.className = 'settings-section-title';
    gfxTitle.textContent = 'Đồ họa & Hiển thị';

    this.shadowSelect = this.createSelect([
      ['low', 'Thấp (512px)'],
      ['medium', 'Trung bình (1024px)'],
      ['high', 'Cao (2048px)'],
    ]);
    this.shadowSelect.addEventListener('change', () => {
      this.settings.shadowQuality = this.shadowSelect.value as ShadowQuality;
      this.emitChange();
    });

    this.distanceSelect = this.createSelect([
      ['near', 'Gần'],
      ['medium', 'Vừa'],
      ['far', 'Xa'],
    ]);
    this.distanceSelect.addEventListener('change', () => {
      this.settings.renderDistance = this.distanceSelect.value as RenderDistancePreset;
      this.emitChange();
    });

    this.particleSelect = this.createSelect([
      ['low', 'Thấp'],
      ['medium', 'Vừa'],
      ['high', 'Cao'],
    ]);
    this.particleSelect.addEventListener('change', () => {
      this.settings.particleDensity = this.particleSelect.value as ParticleDensityPreset;
      this.emitChange();
    });

    this.pixelRatioSelect = this.createSelect([
      ['1', '1.0× (Tiết kiệm GPU)'],
      ['1.5', '1.5× (Cân bằng)'],
      ['2', '2.0× (Sắc nét tối đa)'],
    ]);
    this.pixelRatioSelect.addEventListener('change', () => {
      const val = Number(this.pixelRatioSelect.value);
      this.settings.pixelRatio = val === 1 ? 1 : val === 2 ? 2 : 1.5;
      this.emitChange();
    });

    this.showFpsCheckbox = document.createElement('input');
    this.showFpsCheckbox.type = 'checkbox';
    this.showFpsCheckbox.addEventListener('change', () => {
      this.settings.showFps = this.showFpsCheckbox.checked;
      this.emitChange();
    });

    gfxSection.append(
      gfxTitle,
      this.createRow('Chất lượng bóng đổ', this.shadowSelect),
      this.createRow('Tầm nhìn bản đồ', this.distanceSelect),
      this.createRow('Mật độ hiệu ứng nước', this.particleSelect),
      this.createRow('Tỉ lệ điểm ảnh (DPR)', this.pixelRatioSelect),
      this.createRow('Hiện bộ đếm FPS', this.showFpsCheckbox),
    );

    // --- Audio Section ---
    const audioSection = document.createElement('div');
    audioSection.className = 'settings-section parchment-inset';
    const audioTitle = document.createElement('h3');
    audioTitle.className = 'settings-section-title';
    audioTitle.textContent = 'Âm thanh (Web Audio)';

    this.muteCheckbox = document.createElement('input');
    this.muteCheckbox.type = 'checkbox';
    this.muteCheckbox.addEventListener('change', () => {
      this.settings.muted = this.muteCheckbox.checked;
      this.emitChange();
    });

    const master = this.createVolumeSlider((v) => {
      this.settings.masterVolume = v;
      this.emitChange();
    });
    this.masterSlider = master.slider;
    this.masterPctEl = master.pctEl;

    const music = this.createVolumeSlider((v) => {
      this.settings.musicVolume = v;
      this.emitChange();
    });
    this.musicSlider = music.slider;
    this.musicPctEl = music.pctEl;

    const ambient = this.createVolumeSlider((v) => {
      this.settings.ambientVolume = v;
      this.emitChange();
    });
    this.ambientSlider = ambient.slider;
    this.ambientPctEl = ambient.pctEl;

    const sfx = this.createVolumeSlider((v) => {
      this.settings.sfxVolume = v;
      this.emitChange();
    });
    this.sfxSlider = sfx.slider;
    this.sfxPctEl = sfx.pctEl;

    audioSection.append(
      audioTitle,
      this.createRow('Tắt toàn bộ âm thanh', this.muteCheckbox),
      this.createRow('Âm lượng tổng', master.wrap),
      this.createRow('Nhạc nền (BGM)', music.wrap),
      this.createRow('Môi trường (Sóng/Gió)', ambient.wrap),
      this.createRow('Hiệu ứng (SFX)', sfx.wrap),
    );

    grid.append(gfxSection, audioSection);
    body.appendChild(grid);

    const footer = document.createElement('div');
    footer.className = 'fw-modal-footer';
    footer.style.justifyContent = 'space-between';

    this.resetSaveBtn = document.createElement('button');
    this.resetSaveBtn.type = 'button';
    this.resetSaveBtn.className = 'fw-btn fw-btn-danger fw-btn-sm';
    this.resetSaveBtn.textContent = '🗑 Xóa dữ liệu lưu...';
    this.resetSaveBtn.dataset.tooltip = 'Đặt lại toàn bộ tiến trình về Lv.1 & 5.000 ¥';
    this.resetSaveBtn.addEventListener('click', () => {
      this.handlers.onRequestResetSave?.();
    });

    const doneBtn = document.createElement('button');
    doneBtn.type = 'button';
    doneBtn.className = 'fw-btn fw-btn-primary';
    doneBtn.textContent = 'Lưu & Quay lại';
    doneBtn.addEventListener('click', () => this.close());

    footer.append(this.resetSaveBtn, doneBtn);
    card.append(header, body, footer);
    this.backdrop.appendChild(card);
    root.appendChild(this.backdrop);

    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) {
        this.close();
      }
    });

    this.syncControls();
  }

  private createSelect(options: Array<[string, string]>): HTMLSelectElement {
    const sel = document.createElement('select');
    sel.className = 'fw-select';
    for (const [value, label] of options) {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = label;
      sel.appendChild(opt);
    }
    return sel;
  }

  private createVolumeSlider(onInput: (val: number) => void): {
    wrap: HTMLDivElement;
    slider: HTMLInputElement;
    pctEl: HTMLSpanElement;
  } {
    const wrap = document.createElement('div');
    wrap.className = 'setting-control';

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.className = 'fw-range';
    slider.min = '0';
    slider.max = '100';
    slider.step = '1';

    const pctEl = document.createElement('span');
    pctEl.className = 'tabular';
    pctEl.style.minWidth = '40px';
    pctEl.style.textAlign = 'right';

    slider.addEventListener('input', () => {
      const ratio = Number(slider.value) / 100;
      pctEl.textContent = `${slider.value}%`;
      onInput(ratio);
    });

    wrap.append(slider, pctEl);
    return { wrap, slider, pctEl };
  }

  private createRow(labelText: string, control: HTMLElement): HTMLDivElement {
    const row = document.createElement('div');
    row.className = 'setting-row';
    const lbl = document.createElement('label');
    lbl.textContent = labelText;
    row.append(lbl, control);
    return row;
  }

  private syncControls(): void {
    this.shadowSelect.value = this.settings.shadowQuality;
    this.distanceSelect.value = this.settings.renderDistance;
    this.particleSelect.value = this.settings.particleDensity;
    this.pixelRatioSelect.value = String(this.settings.pixelRatio);
    this.showFpsCheckbox.checked = this.settings.showFps;

    this.muteCheckbox.checked = this.settings.muted;
    this.setSlider(this.masterSlider, this.masterPctEl, this.settings.masterVolume);
    this.setSlider(this.musicSlider, this.musicPctEl, this.settings.musicVolume);
    this.setSlider(this.ambientSlider, this.ambientPctEl, this.settings.ambientVolume);
    this.setSlider(this.sfxSlider, this.sfxPctEl, this.settings.sfxVolume);
  }

  private setSlider(
    slider: HTMLInputElement,
    pctEl: HTMLSpanElement,
    value: number,
  ): void {
    const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
    slider.value = String(pct);
    pctEl.textContent = `${pct}%`;
  }

  private emitChange(): void {
    this.handlers.onSettingsChanged({ ...this.settings });
  }

  getSettings(): GameSettings {
    return { ...this.settings };
  }

  setSettings(next: GameSettings): void {
    this.settings = { ...next };
    this.syncControls();
  }

  setResetAvailable(available: boolean): void {
    this.resetSaveBtn.classList.toggle('ui-hidden', !available);
  }

  get isOpen(): boolean {
    return !this.backdrop.classList.contains('ui-hidden');
  }

  open(): void {
    this.syncControls();
    this.backdrop.classList.remove('ui-hidden');
  }

  close(): void {
    this.backdrop.classList.add('ui-hidden');
    this.handlers.onClose();
  }

  dispose(): void {
    this.backdrop.remove();
  }
}
