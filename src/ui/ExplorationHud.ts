import {
  formatClockHours,
  formatJpy,
  formatLocationVi,
  formatTideVi,
  formatWeatherVi,
  formatWindCompassVi,
  getDayPeriodLabelVi,
} from './localeVi';
import type { ExplorationHudState, UIPanelRegistration, UIScreenId } from './types';

export interface ExplorationHudHandlers {
  onInteract: (targetId?: string, targetType?: string) => void;
  onStartFishing: () => void;
  onOpenPause: () => void;
  onOpenTutorial: () => void;
  onOpenSettings: () => void;
  onOpenPanel: (screenId: UIScreenId) => void;
}

/**
 * Exploration HUD: keeps >85% of the coastal 3D viewport unobstructed while
 * showing essential player, time, weather, tide, JPY, quest, and contextual prompts.
 */
export class ExplorationHud {
  private readonly rootEl: HTMLDivElement;
  private readonly levelNumEl: HTMLSpanElement;
  private readonly locationNameEl: HTMLSpanElement;
  private readonly titleChipEl: HTMLSpanElement;
  private readonly expFillEl: HTMLDivElement;
  private readonly timeChipEl: HTMLSpanElement;
  private readonly weatherChipEl: HTMLSpanElement;
  private readonly tideChipEl: HTMLSpanElement;
  private readonly windChipEl: HTMLSpanElement;
  private readonly fpsChipEl: HTMLSpanElement;

  private readonly jpyValueEl: HTMLSpanElement;
  private readonly quickActionsEl: HTMLDivElement;
  private readonly questCardEl: HTMLDivElement;
  private readonly questTitleEl: HTMLDivElement;
  private readonly questProgressEl: HTMLDivElement;

  private readonly interactBtn: HTMLButtonElement;
  private readonly interactKeyEl: HTMLSpanElement;
  private readonly interactLabelEl: HTMLSpanElement;
  private readonly startFishBtn: HTMLButtonElement;

  private readonly quickButtons = new Map<UIScreenId, HTMLButtonElement>();
  private currentPromptTarget: { id?: string; type?: string } = {};

  constructor(root: HTMLElement, private readonly handlers: ExplorationHudHandlers) {
    this.rootEl = document.createElement('div');
    this.rootEl.className = 'hud-layer ui-hidden';
    this.rootEl.dataset.screen = 'exploration_hud';

    // --- Top-Left Player, Location & Environment ---
    const topLeft = document.createElement('div');
    topLeft.className = 'hud-top-left';

    const playerPill = document.createElement('div');
    playerPill.className = 'hud-player-pill glass-panel';

    const levelBadge = document.createElement('div');
    levelBadge.className = 'hud-level-badge';
    this.levelNumEl = document.createElement('span');
    this.levelNumEl.className = 'hud-level-num tabular';
    this.levelNumEl.textContent = '1';
    const levelLbl = document.createElement('span');
    levelLbl.className = 'hud-level-label';
    levelLbl.textContent = 'Cấp';
    levelBadge.append(this.levelNumEl, levelLbl);

    const locInfo = document.createElement('div');
    locInfo.className = 'hud-location-info';

    const locRow = document.createElement('div');
    locRow.className = 'hud-location-row';
    this.locationNameEl = document.createElement('span');
    this.locationNameEl.className = 'hud-location-name';
    this.titleChipEl = document.createElement('span');
    this.titleChipEl.className = 'hud-title-chip';
    locRow.append(this.locationNameEl, this.titleChipEl);

    const expBar = document.createElement('div');
    expBar.className = 'hud-exp-bar';
    this.expFillEl = document.createElement('div');
    this.expFillEl.className = 'hud-exp-fill';
    this.expFillEl.style.width = '0%';
    expBar.appendChild(this.expFillEl);

    locInfo.append(locRow, expBar);
    playerPill.append(levelBadge, locInfo);

    const envChips = document.createElement('div');
    envChips.className = 'hud-env-chips';
    this.timeChipEl = this.createChip('🕒 --:--');
    this.weatherChipEl = this.createChip('☀ Nắng đẹp');
    this.tideChipEl = this.createChip('↗ Triều lên');
    this.windChipEl = this.createChip('💨 2.0 m/s');
    this.fpsChipEl = this.createChip('60 FPS');
    this.fpsChipEl.classList.add('tabular', 'ui-hidden');

    envChips.append(
      this.timeChipEl,
      this.weatherChipEl,
      this.tideChipEl,
      this.windChipEl,
      this.fpsChipEl,
    );
    topLeft.append(playerPill, envChips);

    // --- Top-Right JPY, Quick Menus & Quest ---
    const topRight = document.createElement('div');
    topRight.className = 'hud-top-right';

    const currencyRow = document.createElement('div');
    currencyRow.className = 'hud-currency-row';

    const jpyPill = document.createElement('div');
    jpyPill.className = 'hud-jpy-pill tabular';
    jpyPill.dataset.tooltip = 'Số dư Yên Nhật (JPY) hiện tại';
    const jpyIcon = document.createElement('span');
    jpyIcon.textContent = '🪙';
    this.jpyValueEl = document.createElement('span');
    this.jpyValueEl.textContent = '5.000 ¥';
    jpyPill.append(jpyIcon, this.jpyValueEl);

    const helpBtn = this.createIconButton('Hướng dẫn', 'H', () => handlers.onOpenTutorial());
    helpBtn.dataset.tooltip = 'Mở hướng dẫn câu cá & phím tắt [H]';
    const settingsBtn = this.createIconButton('Cài đặt', '', () => handlers.onOpenSettings());
    settingsBtn.dataset.tooltip = 'Cài đặt đồ họa & âm thanh';
    const pauseBtn = this.createIconButton('Tạm dừng', 'Esc', () => handlers.onOpenPause());
    pauseBtn.dataset.tooltip = 'Menu tạm dừng [Esc]';

    currencyRow.append(jpyPill, helpBtn, settingsBtn, pauseBtn);

    this.quickActionsEl = document.createElement('div');
    this.quickActionsEl.className = 'hud-quick-actions';

    this.questCardEl = document.createElement('div');
    this.questCardEl.className = 'hud-quest-card glass-panel ui-hidden';
    const qLabel = document.createElement('div');
    qLabel.className = 'hud-quest-label';
    qLabel.textContent = 'Nhiệm vụ hiện tại';
    this.questTitleEl = document.createElement('div');
    this.questTitleEl.className = 'hud-quest-title';
    this.questProgressEl = document.createElement('div');
    this.questProgressEl.className = 'hud-quest-progress tabular';
    this.questCardEl.append(qLabel, this.questTitleEl, this.questProgressEl);

    topRight.append(currencyRow, this.quickActionsEl, this.questCardEl);

    // --- Bottom-Center Prompts & Control Strip ---
    const bottomCenter = document.createElement('div');
    bottomCenter.className = 'hud-bottom-center';

    this.interactBtn = document.createElement('button');
    this.interactBtn.type = 'button';
    this.interactBtn.className = 'hud-interact-prompt ui-hidden';
    this.interactKeyEl = document.createElement('span');
    this.interactKeyEl.className = 'keycap';
    this.interactKeyEl.textContent = 'E';
    this.interactLabelEl = document.createElement('span');
    this.interactBtn.append(this.interactKeyEl, this.interactLabelEl);
    this.interactBtn.addEventListener('click', () => {
      this.handlers.onInteract(this.currentPromptTarget.id, this.currentPromptTarget.type);
    });

    this.startFishBtn = document.createElement('button');
    this.startFishBtn.type = 'button';
    this.startFishBtn.className = 'hud-interact-prompt ui-hidden';
    const fishKey = document.createElement('span');
    fishKey.className = 'keycap';
    fishKey.textContent = 'F';
    const fishLabel = document.createElement('span');
    fishLabel.textContent = 'Vào tư thế câu cá';
    this.startFishBtn.append(fishKey, fishLabel);
    this.startFishBtn.addEventListener('click', () => this.handlers.onStartFishing());

    const controlsStrip = document.createElement('div');
    controlsStrip.className = 'hud-controls-strip';
    controlsStrip.append(
      this.createHintItem('WASD', 'Di chuyển'),
      this.createHintItem('Shift', 'Chạy nhanh'),
      this.createHintItem('Chuột', 'Xoay góc nhìn'),
      this.createHintItem('F', 'Câu cá'),
      this.createHintItem('E', 'Tương tác'),
    );

    bottomCenter.append(this.interactBtn, this.startFishBtn, controlsStrip);

    this.rootEl.append(topLeft, topRight, bottomCenter);
    root.appendChild(this.rootEl);
  }

  private createChip(text: string): HTMLSpanElement {
    const span = document.createElement('span');
    span.className = 'hud-chip tabular';
    span.textContent = text;
    return span;
  }

  private createIconButton(
    label: string,
    shortcut: string,
    onClick: () => void,
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hud-icon-btn';
    const txt = document.createElement('span');
    txt.textContent = label;
    btn.appendChild(txt);
    if (shortcut) {
      const k = document.createElement('span');
      k.className = 'keycap';
      k.textContent = shortcut;
      btn.appendChild(k);
    }
    btn.addEventListener('click', onClick);
    return btn;
  }

  private createHintItem(key: string, label: string): HTMLSpanElement {
    const item = document.createElement('span');
    item.className = 'hud-control-item';
    const k = document.createElement('span');
    k.className = 'keycap';
    k.textContent = key;
    const t = document.createElement('span');
    t.textContent = label;
    item.append(k, t);
    return item;
  }

  setPanelRegistrations(panels: UIPanelRegistration[]): void {
    this.quickActionsEl.replaceChildren();
    this.quickButtons.clear();

    for (const panel of panels) {
      const btn = this.createIconButton(panel.labelVi, panel.shortcut ?? '', () => {
        if (panel.available) {
          this.handlers.onOpenPanel(panel.id);
        }
      });
      btn.disabled = !panel.available;
      if (!panel.available && panel.unavailableReasonVi) {
        btn.dataset.tooltip = panel.unavailableReasonVi;
      } else {
        btn.dataset.tooltip = `${panel.labelVi}${panel.shortcut ? ` [${panel.shortcut}]` : ''}`;
      }
      this.quickButtons.set(panel.id, btn);
      this.quickActionsEl.appendChild(btn);
    }
  }

  update(state: ExplorationHudState): void {
    this.levelNumEl.textContent = String(state.playerLevel);
    this.locationNameEl.textContent = formatLocationVi(state.locationId);
    this.titleChipEl.textContent = `• ${state.titleVi}`;

    const expPct =
      state.expRequired > 0
        ? Math.min(100, Math.max(0, (state.expCurrent / state.expRequired) * 100))
        : 0;
    this.expFillEl.style.width = `${expPct.toFixed(1)}%`;

    this.timeChipEl.textContent = `🕒 ${formatClockHours(state.timeOfDayHours)} (${getDayPeriodLabelVi(state.timeOfDayHours)})`;
    this.weatherChipEl.textContent = formatWeatherVi(state.weather);
    this.tideChipEl.textContent = formatTideVi(state.tide);
    this.windChipEl.textContent = `💨 ${state.windSpeedMps.toFixed(1)} m/s ${formatWindCompassVi(state.windDirectionDeg)} • 🌊 ${state.waterTempC.toFixed(0)}°C`;

    if (typeof state.fps === 'number' && state.fps > 0) {
      this.fpsChipEl.classList.remove('ui-hidden');
      this.fpsChipEl.textContent = `${Math.round(state.fps)} FPS`;
    } else {
      this.fpsChipEl.classList.add('ui-hidden');
    }

    this.jpyValueEl.textContent = formatJpy(state.balanceJpy);

    if (state.activeQuest) {
      this.questCardEl.classList.remove('ui-hidden');
      this.questTitleEl.textContent = state.activeQuest.titleVi;
      this.questProgressEl.textContent = state.activeQuest.progressText;
    } else {
      this.questCardEl.classList.add('ui-hidden');
    }

    if (state.interactionPrompt?.visible) {
      this.interactBtn.classList.remove('ui-hidden');
      this.interactKeyEl.textContent = state.interactionPrompt.keyLabel;
      this.interactLabelEl.textContent = state.interactionPrompt.actionText;
      this.currentPromptTarget = {
        id: state.interactionPrompt.targetId,
        type: state.interactionPrompt.targetType,
      };
    } else {
      this.interactBtn.classList.add('ui-hidden');
      this.currentPromptTarget = {};
    }

    if (state.canStartFishing && !state.interactionPrompt?.visible) {
      this.startFishBtn.classList.remove('ui-hidden');
    } else {
      this.startFishBtn.classList.add('ui-hidden');
    }
  }

  show(): void {
    this.rootEl.classList.remove('ui-hidden');
  }

  hide(): void {
    this.rootEl.classList.add('ui-hidden');
  }

  dispose(): void {
    this.rootEl.remove();
  }
}
