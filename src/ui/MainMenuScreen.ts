import { formatJpy, formatLocationVi } from './localeVi';
import type { SavePreviewSummary } from './types';

export interface MainMenuHandlers {
  onNewGame: () => void;
  onContinue: () => void;
  onOpenTutorial: () => void;
  onOpenSettings: () => void;
}

/**
 * Cozy Japanese coastal Main Menu overlay rendered over the live 3D harbor backdrop.
 */
export class MainMenuScreen {
  private readonly rootEl: HTMLDivElement;
  private readonly continueBtn: HTMLButtonElement;
  private readonly newGameBtn: HTMLButtonElement;
  private readonly savePreviewEl: HTMLDivElement;
  private hasExistingSave = false;

  constructor(root: HTMLElement, handlers: MainMenuHandlers) {
    this.rootEl = document.createElement('div');
    this.rootEl.className = 'main-menu-overlay ui-hidden';
    this.rootEl.dataset.screen = 'main_menu';

    const card = document.createElement('section');
    card.className = 'main-menu-card glass-panel';
    card.setAttribute('aria-label', 'Menu chính');

    const kicker = document.createElement('div');
    kicker.className = 'main-menu-kicker';
    kicker.textContent = '⚓ Vịnh Seto • Cảng Xanh';

    const header = document.createElement('header');
    const title = document.createElement('h1');
    title.className = 'main-menu-title';
    title.textContent = 'Fishing World: Legendary Angler';

    const subtitle = document.createElement('p');
    subtitle.className = 'main-menu-subtitle';
    subtitle.textContent =
      'Khám phá vùng biển duyên hải Nhật Bản, làm chủ kỹ thuật câu cá chân thực và chinh phục danh hiệu Thần Ngư Huyền Thoại.';

    header.append(title, subtitle);

    this.savePreviewEl = document.createElement('div');
    this.savePreviewEl.className = 'main-menu-save-preview ui-hidden';

    const actions = document.createElement('nav');
    actions.className = 'main-menu-actions';

    this.continueBtn = document.createElement('button');
    this.continueBtn.type = 'button';
    this.continueBtn.className = 'fw-btn fw-btn-secondary fw-btn-lg';
    this.continueBtn.textContent = 'Tiếp tục hành trình';
    this.continueBtn.dataset.action = 'continue-game';
    this.continueBtn.addEventListener('click', () => handlers.onContinue());

    this.newGameBtn = document.createElement('button');
    this.newGameBtn.type = 'button';
    this.newGameBtn.className = 'fw-btn fw-btn-primary fw-btn-lg';
    this.newGameBtn.textContent = 'Trò chơi mới';
    this.newGameBtn.dataset.action = 'new-game';
    this.newGameBtn.addEventListener('click', () => handlers.onNewGame());

    const tutorialBtn = document.createElement('button');
    tutorialBtn.type = 'button';
    tutorialBtn.className = 'fw-btn fw-btn-navy';
    tutorialBtn.textContent = 'Hướng dẫn & Điều khiển';
    tutorialBtn.dataset.action = 'open-tutorial';
    tutorialBtn.addEventListener('click', () => handlers.onOpenTutorial());

    const settingsBtn = document.createElement('button');
    settingsBtn.type = 'button';
    settingsBtn.className = 'fw-btn fw-btn-navy';
    settingsBtn.textContent = 'Cài đặt đồ họa & Âm thanh';
    settingsBtn.dataset.action = 'open-settings';
    settingsBtn.addEventListener('click', () => handlers.onOpenSettings());

    actions.append(this.continueBtn, this.newGameBtn, tutorialBtn, settingsBtn);

    const footer = document.createElement('footer');
    footer.className = 'main-menu-footer';
    const ver = document.createElement('span');
    ver.textContent = 'Phiên bản v0.1 • Tiếng Việt';
    const tip = document.createElement('span');
    tip.textContent = 'Phím [H] xem hướng dẫn bất kỳ lúc nào';
    footer.append(ver, tip);

    card.append(kicker, header, this.savePreviewEl, actions, footer);
    this.rootEl.appendChild(card);
    root.appendChild(this.rootEl);

    this.setSaveSummary({
      exists: false,
      level: 1,
      titleVi: 'Nghiệp dư',
      balanceJpy: 5000,
      locationId: 'blue_harbor',
      totalCaught: 0,
      savedAtTimestamp: 0,
    });
  }

  get saveExists(): boolean {
    return this.hasExistingSave;
  }

  setSaveSummary(summary: SavePreviewSummary): void {
    this.hasExistingSave = summary.exists;
    if (summary.exists) {
      this.continueBtn.disabled = false;
      this.continueBtn.removeAttribute('data-tooltip');
      this.savePreviewEl.classList.remove('ui-hidden');
      this.savePreviewEl.replaceChildren();

      const left = document.createElement('span');
      left.textContent = `Lv.${summary.level} (${summary.titleVi}) • ${formatLocationVi(summary.locationId)}`;

      const right = document.createElement('span');
      right.className = 'tabular';
      right.textContent = `${formatJpy(summary.balanceJpy)} • ${summary.totalCaught} cá`;

      this.savePreviewEl.append(left, right);
    } else {
      this.continueBtn.disabled = true;
      this.continueBtn.dataset.tooltip =
        'Chưa có bản lưu sẵn — hãy chọn Trò chơi mới để bắt đầu tại Cảng Xanh.';
      this.savePreviewEl.classList.add('ui-hidden');
    }
  }

  show(): void {
    this.rootEl.classList.remove('ui-hidden');
  }

  hide(): void {
    this.rootEl.classList.add('ui-hidden');
  }

  get isVisible(): boolean {
    return !this.rootEl.classList.contains('ui-hidden');
  }

  dispose(): void {
    this.rootEl.remove();
  }
}
