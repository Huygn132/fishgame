import type { FishingPhase } from '@/core/GameEvents';
import {
  formatClockHours,
  formatFishingPhaseVi,
  formatTechniqueVi,
  formatTideVi,
  formatWeatherVi,
} from './localeVi';
import type { FishingHudTelemetry } from './types';

export interface FishingHudHandlers {
  onAdjustDrag: (deltaRatio: number) => void;
  onHookSet: () => void;
  onCutLine: () => void;
  onExitFishing: () => void;
}

/**
 * Active Fishing Telemetry HUD:
 * Displays cast charge, hook-set window, line tension gauge, fish stamina,
 * distance, depth, drag, line/leader/rod/reel condition, lure & retrieve technique,
 * and current weather/tide/wind/time.
 */
export class FishingHud {
  private readonly rootEl: HTMLDivElement;
  private readonly envSummaryEl: HTMLDivElement;
  private readonly phaseBannerEl: HTMLDivElement;
  private readonly phaseTitleEl: HTMLDivElement;
  private readonly hookTrackEl: HTMLDivElement;
  private readonly hookFillEl: HTMLDivElement;

  private readonly castBoxEl: HTMLDivElement;
  private readonly castPctEl: HTMLSpanElement;
  private readonly castAngleEl: HTMLSpanElement;
  private readonly castFillEl: HTMLDivElement;

  private readonly lureTitleEl: HTMLSpanElement;
  private readonly lureWeightEl: HTMLSpanElement;
  private readonly distanceEl: HTMLSpanElement;
  private readonly depthEl: HTMLSpanElement;
  private readonly techniqueEl: HTMLSpanElement;
  private readonly retrieveSpeedEl: HTMLSpanElement;

  private readonly lineMeterFillEl: HTMLDivElement;
  private readonly leaderMeterFillEl: HTMLDivElement;
  private readonly gearMeterFillEl: HTMLDivElement;

  private readonly fightCardEl: HTMLDivElement;
  private readonly tensionValueEl: HTMLSpanElement;
  private readonly tensionFillEl: HTMLDivElement;
  private readonly staminaBlockEl: HTMLDivElement;
  private readonly staminaValueEl: HTMLSpanElement;
  private readonly staminaFillEl: HTMLDivElement;
  private readonly dragValueEl: HTMLSpanElement;
  private readonly warningPillEl: HTMLDivElement;
  private readonly hookSetQuickBtn: HTMLButtonElement;
  private readonly cutLineBtn: HTMLButtonElement;
  private readonly controlsStripEl: HTMLDivElement;

  constructor(root: HTMLElement, handlers: FishingHudHandlers) {
    this.rootEl = document.createElement('div');
    this.rootEl.className = 'fishing-hud-layer ui-hidden';
    this.rootEl.dataset.screen = 'fishing_hud';

    // Top-Center Compact Environment + Exit Fishing bar
    const topBar = document.createElement('div');
    topBar.style.position = 'absolute';
    topBar.style.top = 'var(--safe-margin)';
    topBar.style.left = '50%';
    topBar.style.transform = 'translateX(-50%)';
    topBar.style.display = 'flex';
    topBar.style.alignItems = 'center';
    topBar.style.gap = '10px';
    topBar.style.pointerEvents = 'auto';

    this.envSummaryEl = document.createElement('div');
    this.envSummaryEl.className = 'hud-chip tabular';
    this.envSummaryEl.textContent = '🕒 08:00 • ☀ Nắng đẹp • ↗ Triều lên • 💨 2.0 m/s';

    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'hud-icon-btn';
    exitBtn.textContent = 'Thu cần [F]';
    exitBtn.dataset.tooltip = 'Thoát tư thế câu cá để di chuyển tự do';
    exitBtn.addEventListener('click', () => handlers.onExitFishing());

    topBar.append(this.envSummaryEl, exitBtn);

    // Phase Banner
    this.phaseBannerEl = document.createElement('div');
    this.phaseBannerEl.className = 'fishing-phase-banner';
    this.phaseTitleEl = document.createElement('div');
    this.phaseTitleEl.className = 'fishing-phase-title';
    this.hookTrackEl = document.createElement('div');
    this.hookTrackEl.className = 'fishing-hook-window-track ui-hidden';
    this.hookFillEl = document.createElement('div');
    this.hookFillEl.className = 'fishing-hook-window-fill';
    this.hookTrackEl.appendChild(this.hookFillEl);
    this.phaseBannerEl.append(this.phaseTitleEl, this.hookTrackEl);

    // Cast Charge Box
    this.castBoxEl = document.createElement('div');
    this.castBoxEl.className = 'fishing-cast-charge glass-panel ui-hidden';
    const castHeader = document.createElement('div');
    castHeader.className = 'fishing-cast-header tabular';
    this.castPctEl = document.createElement('span');
    this.castAngleEl = document.createElement('span');
    castHeader.append(this.castPctEl, this.castAngleEl);

    const castTrack = document.createElement('div');
    castTrack.className = 'fishing-cast-track';
    const sweetSpot = document.createElement('div');
    sweetSpot.className = 'fishing-cast-sweetspot';
    this.castFillEl = document.createElement('div');
    this.castFillEl.className = 'fishing-cast-fill';
    castTrack.append(sweetSpot, this.castFillEl);
    this.castBoxEl.append(castHeader, castTrack);

    // Bottom-Left Tackle & Retrieve Card
    const tackleCard = document.createElement('div');
    tackleCard.className = 'fishing-tackle-card glass-panel';

    const tackleTitle = document.createElement('div');
    tackleTitle.className = 'fishing-card-title';
    this.lureTitleEl = document.createElement('span');
    this.lureWeightEl = document.createElement('span');
    this.lureWeightEl.className = 'tabular';
    tackleTitle.append(this.lureTitleEl, this.lureWeightEl);

    const statGrid = document.createElement('div');
    statGrid.className = 'fishing-stat-grid';

    const distItem = this.createStatItem('Khoảng cách');
    this.distanceEl = distItem.valueEl;
    const depthItem = this.createStatItem('Độ sâu mồi / đáy');
    this.depthEl = depthItem.valueEl;
    const techItem = this.createStatItem('Kỹ thuật thu dây');
    this.techniqueEl = techItem.valueEl;
    const speedItem = this.createStatItem('Tốc độ thu');
    this.retrieveSpeedEl = speedItem.valueEl;

    statGrid.append(distItem.root, depthItem.root, techItem.root, speedItem.root);

    const durabilityRow = document.createElement('div');
    durabilityRow.className = 'fishing-durability-row';
    const lineMeter = this.createMiniMeter('Dây chính');
    this.lineMeterFillEl = lineMeter.fillEl;
    const leaderMeter = this.createMiniMeter('Dây ngọn');
    this.leaderMeterFillEl = leaderMeter.fillEl;
    const gearMeter = this.createMiniMeter('Cần & Máy');
    this.gearMeterFillEl = gearMeter.fillEl;
    durabilityRow.append(lineMeter.root, leaderMeter.root, gearMeter.root);

    tackleCard.append(tackleTitle, statGrid, durabilityRow);

    // Bottom-Right Line Tension, Drag & Fish Stamina Card
    this.fightCardEl = document.createElement('div');
    this.fightCardEl.className = 'fishing-fight-card glass-panel';

    const tensionBlock = document.createElement('div');
    tensionBlock.className = 'gauge-block';
    const tensionHeader = document.createElement('div');
    tensionHeader.className = 'gauge-header';
    const tensionLbl = document.createElement('span');
    tensionLbl.className = 'gauge-label';
    tensionLbl.textContent = 'Lực căng dây (Tension)';
    this.tensionValueEl = document.createElement('span');
    this.tensionValueEl.className = 'gauge-value tabular';
    tensionHeader.append(tensionLbl, this.tensionValueEl);

    const tensionTrack = document.createElement('div');
    tensionTrack.className = 'gauge-track';
    this.tensionFillEl = document.createElement('div');
    this.tensionFillEl.className = 'gauge-fill gauge-fill-safe';
    tensionTrack.appendChild(this.tensionFillEl);
    tensionBlock.append(tensionHeader, tensionTrack);

    this.staminaBlockEl = document.createElement('div');
    this.staminaBlockEl.className = 'gauge-block';
    const staminaHeader = document.createElement('div');
    staminaHeader.className = 'gauge-header';
    const staminaLbl = document.createElement('span');
    staminaLbl.className = 'gauge-label';
    staminaLbl.textContent = 'Thể lực cá (Stamina)';
    this.staminaValueEl = document.createElement('span');
    this.staminaValueEl.className = 'gauge-value tabular';
    staminaHeader.append(staminaLbl, this.staminaValueEl);

    const staminaTrack = document.createElement('div');
    staminaTrack.className = 'gauge-track';
    this.staminaFillEl = document.createElement('div');
    this.staminaFillEl.className = 'gauge-fill gauge-fill-stamina';
    staminaTrack.appendChild(this.staminaFillEl);
    this.staminaBlockEl.append(staminaHeader, staminaTrack);

    const dragRow = document.createElement('div');
    dragRow.className = 'fishing-drag-row';
    const dragLabel = document.createElement('span');
    dragLabel.className = 'gauge-label';
    dragLabel.textContent = 'Phanh máy (Drag)';

    const dragControls = document.createElement('div');
    dragControls.className = 'fishing-drag-controls';

    const dragDownBtn = document.createElement('button');
    dragDownBtn.type = 'button';
    dragDownBtn.className = 'fw-btn fw-btn-navy fw-btn-sm';
    dragDownBtn.textContent = '− [Q]';
    dragDownBtn.dataset.tooltip = 'Giảm lực phanh máy (giảm căng dây khi cá chạy mạnh)';
    dragDownBtn.addEventListener('click', () => handlers.onAdjustDrag(-0.05));

    this.dragValueEl = document.createElement('span');
    this.dragValueEl.className = 'gauge-value tabular';
    this.dragValueEl.style.minWidth = '48px';
    this.dragValueEl.style.textAlign = 'center';

    const dragUpBtn = document.createElement('button');
    dragUpBtn.type = 'button';
    dragUpBtn.className = 'fw-btn fw-btn-navy fw-btn-sm';
    dragUpBtn.textContent = '+ [E]';
    dragUpBtn.dataset.tooltip = 'Tăng lực phanh máy (kéo cá nhanh hơn nhưng tăng căng dây)';
    dragUpBtn.addEventListener('click', () => handlers.onAdjustDrag(0.05));

    dragControls.append(dragDownBtn, this.dragValueEl, dragUpBtn);
    dragRow.append(dragLabel, dragControls);

    this.warningPillEl = document.createElement('div');
    this.warningPillEl.className = 'fishing-warning-pill ui-hidden';

    const actionRow = document.createElement('div');
    actionRow.className = 'fishing-action-row';

    this.hookSetQuickBtn = document.createElement('button');
    this.hookSetQuickBtn.type = 'button';
    this.hookSetQuickBtn.className = 'fw-btn fw-btn-primary fw-btn-sm ui-hidden';
    this.hookSetQuickBtn.textContent = '⚡ Giật cần! [Space]';
    this.hookSetQuickBtn.addEventListener('click', () => handlers.onHookSet());

    this.cutLineBtn = document.createElement('button');
    this.cutLineBtn.type = 'button';
    this.cutLineBtn.className = 'fw-btn fw-btn-danger fw-btn-sm ui-hidden';
    this.cutLineBtn.textContent = '✂ Cắt dây';
    this.cutLineBtn.dataset.tooltip = 'Cắt dây bỏ cá khi gặp cá quá sức để bảo vệ cần & máy';
    this.cutLineBtn.addEventListener('click', () => handlers.onCutLine());

    actionRow.append(this.hookSetQuickBtn, this.cutLineBtn);

    this.fightCardEl.append(
      tensionBlock,
      this.staminaBlockEl,
      dragRow,
      this.warningPillEl,
      actionRow,
    );

    // Bottom-Center Fishing Control Hints
    const bottomHints = document.createElement('div');
    bottomHints.className = 'hud-bottom-center';
    this.controlsStripEl = document.createElement('div');
    this.controlsStripEl.className = 'hud-controls-strip';
    bottomHints.appendChild(this.controlsStripEl);

    this.rootEl.append(
      topBar,
      this.phaseBannerEl,
      this.castBoxEl,
      tackleCard,
      this.fightCardEl,
      bottomHints,
    );
    root.appendChild(this.rootEl);
  }

  private createStatItem(label: string): {
    root: HTMLDivElement;
    valueEl: HTMLSpanElement;
  } {
    const item = document.createElement('div');
    item.className = 'fishing-stat-item';
    const lbl = document.createElement('span');
    lbl.className = 'fishing-stat-label';
    lbl.textContent = label;
    const val = document.createElement('span');
    val.className = 'fishing-stat-value tabular';
    val.textContent = '--';
    item.append(lbl, val);
    return { root: item, valueEl: val };
  }

  private createMiniMeter(label: string): {
    root: HTMLDivElement;
    fillEl: HTMLDivElement;
  } {
    const meter = document.createElement('div');
    meter.className = 'mini-meter';
    const lbl = document.createElement('span');
    lbl.textContent = label;
    const bar = document.createElement('div');
    bar.className = 'mini-meter-bar';
    const fill = document.createElement('div');
    fill.className = 'mini-meter-fill';
    fill.style.width = '100%';
    bar.appendChild(fill);
    meter.append(lbl, bar);
    return { root: meter, fillEl: fill };
  }

  private setMiniMeterValue(fillEl: HTMLDivElement, ratio: number): void {
    const pct = Math.max(0, Math.min(100, ratio * 100));
    fillEl.style.width = `${pct.toFixed(0)}%`;
    if (pct < 25) {
      fillEl.style.backgroundColor = 'var(--status-danger)';
    } else if (pct < 55) {
      fillEl.style.backgroundColor = 'var(--status-warn)';
    } else {
      fillEl.style.backgroundColor = 'var(--status-safe)';
    }
  }

  private updatePhaseHints(phase: FishingPhase): void {
    this.controlsStripEl.replaceChildren();
    const hints: Array<[string, string]> =
      phase === 'Idle' || phase === 'Preparing'
        ? [
            ['Giữ Chuột trái / Space', 'Nạp lực quăng'],
            ['A / D', 'Chỉnh hướng quăng'],
            ['F', 'Thu cần'],
          ]
        : phase === 'FishBite'
          ? [
              ['Space / Click', 'Giật đóng lưỡi NGAY!'],
              ['Nhanh tay', 'Trước khi hết thanh vàng'],
            ]
          : phase === 'FishFighting' || phase === 'LandingFish'
            ? [
                ['Giữ Chuột trái', 'Cuốn dây'],
                ['Chuột phải', 'Nhấc cần kéo cá'],
                ['Q / E', 'Giảm / Tăng phanh Drag'],
              ]
            : [
                ['Giữ Chuột trái', 'Thu dây'],
                ['Chuột phải', 'Giật nhẹ / Jigging'],
                ['Q / E', 'Phanh Drag'],
              ];

    for (const [key, text] of hints) {
      const item = document.createElement('span');
      item.className = 'hud-control-item';
      const k = document.createElement('span');
      k.className = 'keycap';
      k.textContent = key;
      const t = document.createElement('span');
      t.textContent = text;
      item.append(k, t);
      this.controlsStripEl.appendChild(item);
    }
  }

  update(t: FishingHudTelemetry): void {
    this.envSummaryEl.textContent = `🕒 ${formatClockHours(t.timeOfDayHours)} • ${formatWeatherVi(t.weather)} • ${formatTideVi(t.tide)} • 💨 ${t.windSpeedMps.toFixed(1)} m/s`;

    // Phase Banner
    this.phaseTitleEl.textContent = formatFishingPhaseVi(t.phase);
    const isBite = t.phase === 'FishBite';
    this.phaseBannerEl.classList.toggle('is-bite', isBite);
    if (isBite) {
      this.hookTrackEl.classList.remove('ui-hidden');
      this.hookFillEl.style.width = `${Math.max(0, Math.min(100, t.hookWindowRatio * 100)).toFixed(1)}%`;
    } else {
      this.hookTrackEl.classList.add('ui-hidden');
    }

    // Cast Charge
    const showCast = t.phase === 'Preparing';
    this.castBoxEl.classList.toggle('ui-hidden', !showCast);
    if (showCast) {
      const chargePct = Math.max(0, Math.min(100, t.castCharge * 100));
      this.castPctEl.textContent = `Lực quăng: ${chargePct.toFixed(0)}%`;
      this.castAngleEl.textContent = `Góc: ${t.castAngleDeg >= 0 ? '+' : ''}${t.castAngleDeg.toFixed(0)}°`;
      this.castFillEl.style.width = `${chargePct.toFixed(1)}%`;
    }

    // Tackle & Retrieve
    this.lureTitleEl.textContent = t.lureNameVi;
    this.lureWeightEl.textContent = `${t.lureWeightG.toFixed(1)}g`;
    const activeDist =
      t.phase === 'FishFighting' || t.phase === 'LandingFish'
        ? t.fishDistanceM
        : t.distanceM;
    const activeDepth =
      t.phase === 'FishFighting' || t.phase === 'LandingFish'
        ? t.fishDepthM
        : t.lureDepthM;
    this.distanceEl.textContent = `${activeDist.toFixed(1)} m`;
    this.depthEl.textContent = `${activeDepth.toFixed(1)}m / ${t.waterDepthM.toFixed(1)}m`;
    this.techniqueEl.textContent = formatTechniqueVi(t.technique);
    this.retrieveSpeedEl.textContent = `${Math.round(t.retrieveSpeed * 100)}%`;

    this.setMiniMeterValue(this.lineMeterFillEl, t.lineConditionRatio);
    this.setMiniMeterValue(
      this.leaderMeterFillEl,
      t.hasLeader ? t.leaderConditionRatio : 1,
    );
    this.setMiniMeterValue(
      this.gearMeterFillEl,
      Math.min(t.rodDurabilityRatio, t.reelDurabilityRatio),
    );

    // Line Tension & Fish Stamina
    const tensionPct = Math.max(0, Math.min(100, t.lineTensionRatio * 100));
    this.tensionValueEl.textContent = `${tensionPct.toFixed(0)}% (${t.lineTensionKg.toFixed(1)} / ${t.maxSafeTensionKg.toFixed(1)} kg)`;
    this.tensionFillEl.style.width = `${tensionPct.toFixed(1)}%`;

    this.tensionFillEl.classList.remove(
      'gauge-fill-safe',
      'gauge-fill-warn',
      'gauge-fill-danger',
    );
    if (tensionPct >= 82) {
      this.tensionFillEl.classList.add('gauge-fill-danger');
    } else if (tensionPct >= 58) {
      this.tensionFillEl.classList.add('gauge-fill-warn');
    } else {
      this.tensionFillEl.classList.add('gauge-fill-safe');
    }
    this.fightCardEl.classList.toggle('is-danger', tensionPct >= 82);

    const isFighting =
      t.phase === 'HookSet' ||
      t.phase === 'FishFighting' ||
      t.phase === 'LandingFish';
    this.staminaBlockEl.classList.toggle('ui-hidden', !isFighting);
    if (isFighting) {
      const staminaPct = Math.max(0, Math.min(100, t.fishStaminaRatio * 100));
      this.staminaValueEl.textContent = `${staminaPct.toFixed(0)}%`;
      this.staminaFillEl.style.width = `${staminaPct.toFixed(1)}%`;
    }

    this.dragValueEl.textContent = `${Math.round(t.dragRatio * 100)}%`;

    const warningText =
      t.warningMessageVi ??
      (t.requiresNet && !t.hasLandingNet && t.phase === 'LandingFish'
        ? 'Cá quá lớn! Cần trang bị Vợt cá (Landing Net) để vớt lên bờ.'
        : tensionPct >= 85
          ? 'CẢNH BÁO: Lực căng quá cao — hãy giảm phanh [Q] hoặc ngừng cuốn dây!'
          : undefined);

    if (warningText) {
      this.warningPillEl.classList.remove('ui-hidden');
      this.warningPillEl.textContent = warningText;
    } else {
      this.warningPillEl.classList.add('ui-hidden');
    }

    this.hookSetQuickBtn.classList.toggle('ui-hidden', t.phase !== 'FishBite');
    this.cutLineBtn.classList.toggle(
      'ui-hidden',
      t.phase !== 'FishFighting' && t.phase !== 'LandingFish',
    );

    this.updatePhaseHints(t.phase);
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
