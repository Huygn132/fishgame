import {
  getExpToNextLevel,
  getLevelTier,
  getSkillExpToNext,
  SKILLS,
} from '@/data';
import type { SkillId } from '@/data/types';
import type { RpgGameStore } from '@/rpg/RpgGameStore';
import { formatJpy } from './localeVi';
import { createPill, ModalFrame } from './ModalFrame';

export interface ProfileSkillsHandlers {
  onExportSaveJson?: () => string;
  onImportSaveJson?: (json: string) => Promise<{ ok: boolean; messageVi: string }>;
  onOpenStatistics?: () => void;
  onOpenAchievements?: () => void;
  onNotify: (message: string, level: 'info' | 'success' | 'warning' | 'error') => void;
  onClose: () => void;
}

/**
 * Player Profile, 5 Skills (Lv1-50), and Save JSON Backup Screen (`profile_skills`).
 */
export class ProfileSkillsModal {
  private readonly frame: ModalFrame;

  constructor(
    root: HTMLElement,
    private readonly store: RpgGameStore,
    private readonly handlers: ProfileSkillsHandlers,
  ) {
    this.frame = new ModalFrame(root, {
      screenId: 'profile_skills',
      titleText: '👤 Hồ Sơ Cần Thủ & Kỹ Năng',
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

    const level = this.store.progression.getLevel();
    const exp = this.store.progression.getExp();
    const expNext = getExpToNextLevel(level);
    const tier = getLevelTier(level);

    // Header Profile Summary
    const summaryCard = document.createElement('div');
    summaryCard.className = 'parchment-inset';
    summaryCard.style.padding = '14px 16px';
    summaryCard.style.marginBottom = '14px';

    const topRow = document.createElement('div');
    topRow.className = 'fw-toolbar';
    topRow.style.marginBottom = '8px';

    const left = document.createElement('div');
    const nameEl = document.createElement('h3');
    nameEl.className = 'fw-card-title';
    nameEl.textContent = `${this.store.playerName} — Cấp ${level} (${tier.nameVi})`;
    const descEl = document.createElement('div');
    descEl.className = 'fw-card-sub';
    descEl.textContent = `${tier.summaryVi} • Tổng EXP: ${this.store.progression.getTotalExp().toLocaleString('vi-VN')} • Số dư: ${formatJpy(this.store.wallet.getBalance())}`;
    left.append(nameEl, descEl);

    const navBtns = document.createElement('div');
    navBtns.className = 'fw-filter-row';
    if (this.handlers.onOpenStatistics) {
      const stBtn = document.createElement('button');
      stBtn.type = 'button';
      stBtn.className = 'fw-btn fw-btn-parchment fw-btn-sm';
      stBtn.textContent = '📊 Thống kê';
      stBtn.addEventListener('click', () => {
        this.close();
        this.handlers.onOpenStatistics?.();
      });
      navBtns.appendChild(stBtn);
    }
    if (this.handlers.onOpenAchievements) {
      const achBtn = document.createElement('button');
      achBtn.type = 'button';
      achBtn.className = 'fw-btn fw-btn-parchment fw-btn-sm';
      achBtn.textContent = '🏆 Thành tựu';
      achBtn.addEventListener('click', () => {
        this.close();
        this.handlers.onOpenAchievements?.();
      });
      navBtns.appendChild(achBtn);
    }

    topRow.append(left, navBtns);

    const pct = expNext > 0 ? Math.min(100, Math.round((exp / expNext) * 100)) : 100;
    const expTrack = document.createElement('div');
    expTrack.className = 'fw-progress-track';
    const expFill = document.createElement('div');
    expFill.className = 'fw-progress-fill';
    expFill.style.width = `${pct}%`;
    expTrack.appendChild(expFill);

    const expCaption = document.createElement('div');
    expCaption.className = 'fw-card-sub tabular';
    expCaption.style.marginTop = '4px';
    expCaption.textContent = `EXP cấp tiếp theo: ${exp.toLocaleString('vi-VN')} / ${expNext.toLocaleString('vi-VN')} (${pct}%)`;

    summaryCard.append(topRow, expTrack, expCaption);
    this.frame.bodyEl.appendChild(summaryCard);

    // 5 Skills Grid
    const skillsGrid = document.createElement('div');
    skillsGrid.className = 'fw-grid-2';

    for (const skillId of Object.keys(SKILLS) as SkillId[]) {
      const def = SKILLS[skillId];
      const prog = this.store.progression.getSkill(skillId);
      const req = getSkillExpToNext(prog.level);
      const skPct = req > 0 ? Math.min(100, Math.round((prog.exp / req) * 100)) : 100;

      const card = document.createElement('article');
      card.className = 'fw-card';

      const head = document.createElement('div');
      head.className = 'fw-card-head';
      const title = document.createElement('h4');
      title.className = 'fw-card-title';
      title.textContent = def.nameVi;
      head.append(title, createPill(`Lv.${prog.level}/${def.maxLevel}`, 'fw-pill-ok'));

      const desc = document.createElement('p');
      desc.className = 'fw-card-desc';
      desc.textContent = `${def.descriptionVi} (${def.effectPerLevelVi})`;

      const track = document.createElement('div');
      track.className = 'fw-progress-track';
      const fill = document.createElement('div');
      fill.className = 'fw-progress-fill';
      fill.style.width = `${skPct}%`;
      track.appendChild(fill);

      const sub = document.createElement('div');
      sub.className = 'fw-card-sub tabular';
      sub.textContent = `Kinh nghiệm kỹ năng: ${prog.exp}/${req}`;

      card.append(head, desc, track, sub);
      skillsGrid.appendChild(card);
    }

    this.frame.bodyEl.appendChild(skillsGrid);

    // Save Export / Import JSON Section
    if (this.handlers.onExportSaveJson && this.handlers.onImportSaveJson) {
      const backupCard = document.createElement('div');
      backupCard.className = 'parchment-inset';
      backupCard.style.padding = '12px 16px';
      backupCard.style.marginTop = '14px';

      const bTitle = document.createElement('h4');
      bTitle.className = 'settings-section-title';
      bTitle.textContent = '💾 Sao lưu & Khôi phục dữ liệu (JSON)';

      const row = document.createElement('div');
      row.className = 'fw-filter-row';
      row.style.marginTop = '8px';

      const exportBtn = document.createElement('button');
      exportBtn.type = 'button';
      exportBtn.className = 'fw-btn fw-btn-secondary fw-btn-sm';
      exportBtn.textContent = '⬇ Xuất file Save JSON';
      exportBtn.addEventListener('click', () => {
        const json = this.handlers.onExportSaveJson?.();
        if (!json) return;
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `fishing-world-save-${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
        this.handlers.onNotify('Đã xuất file sao lưu JSON!', 'success');
      });

      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = '.json,application/json';
      fileInput.style.display = 'none';
      fileInput.addEventListener('change', () => {
        const file = fileInput.files?.[0];
        if (!file) return;
        void file.text().then(async (text) => {
          const res = await this.handlers.onImportSaveJson?.(text);
          if (res) {
            this.handlers.onNotify(res.messageVi, res.ok ? 'success' : 'error');
            if (res.ok) this.render();
          }
        });
      });

      const importBtn = document.createElement('button');
      importBtn.type = 'button';
      importBtn.className = 'fw-btn fw-btn-parchment fw-btn-sm';
      importBtn.textContent = '⬆ Nhập file Save JSON';
      importBtn.addEventListener('click', () => fileInput.click());

      row.append(exportBtn, importBtn, fileInput);
      backupCard.append(bTitle, row);
      this.frame.bodyEl.appendChild(backupCard);
    }
  }

  dispose(): void {
    this.frame.dispose();
  }
}
