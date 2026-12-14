export interface PauseMenuHandlers {
  onResume: () => void;
  onSaveGame?: () => void;
  onOpenSettings: () => void;
  onOpenTutorial: () => void;
  onReturnToMainMenu: () => void;
}

/**
 * In-game Pause Menu modal opened via [Esc] or the HUD Pause button.
 */
export class PauseMenuModal {
  private readonly backdrop: HTMLDivElement;
  private readonly saveBtn: HTMLButtonElement;

  constructor(root: HTMLElement, private readonly handlers: PauseMenuHandlers) {
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'fw-modal-backdrop ui-hidden';
    this.backdrop.dataset.screen = 'pause';
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');

    const card = document.createElement('section');
    card.className = 'fw-modal-card parchment-panel pause-menu-card';

    const header = document.createElement('div');
    header.className = 'fw-modal-header';
    const title = document.createElement('h2');
    title.className = 'fw-modal-title';
    title.textContent = '⏸ Tạm Dừng';
    header.appendChild(title);

    const body = document.createElement('div');
    body.className = 'fw-modal-body pause-menu-actions';

    const resumeBtn = document.createElement('button');
    resumeBtn.type = 'button';
    resumeBtn.className = 'fw-btn fw-btn-primary';
    resumeBtn.textContent = 'Tiếp tục chơi';
    resumeBtn.addEventListener('click', () => handlers.onResume());

    this.saveBtn = document.createElement('button');
    this.saveBtn.type = 'button';
    this.saveBtn.className = 'fw-btn fw-btn-secondary';
    this.saveBtn.textContent = 'Lưu trò chơi ngay';
    this.saveBtn.addEventListener('click', () => handlers.onSaveGame?.());

    const settingsBtn = document.createElement('button');
    settingsBtn.type = 'button';
    settingsBtn.className = 'fw-btn fw-btn-parchment';
    settingsBtn.textContent = 'Cài đặt đồ họa & Âm thanh';
    settingsBtn.addEventListener('click', () => handlers.onOpenSettings());

    const tutorialBtn = document.createElement('button');
    tutorialBtn.type = 'button';
    tutorialBtn.className = 'fw-btn fw-btn-parchment';
    tutorialBtn.textContent = 'Hướng dẫn & Phím tắt';
    tutorialBtn.addEventListener('click', () => handlers.onOpenTutorial());

    const mainMenuBtn = document.createElement('button');
    mainMenuBtn.type = 'button';
    mainMenuBtn.className = 'fw-btn fw-btn-navy';
    mainMenuBtn.textContent = 'Về Menu chính';
    mainMenuBtn.addEventListener('click', () => handlers.onReturnToMainMenu());

    body.append(resumeBtn, this.saveBtn, settingsBtn, tutorialBtn, mainMenuBtn);
    card.append(header, body);
    this.backdrop.appendChild(card);
    root.appendChild(this.backdrop);

    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) {
        this.handlers.onResume();
      }
    });
  }

  setSaveEnabled(enabled: boolean): void {
    this.saveBtn.disabled = !enabled;
    if (!enabled) {
      this.saveBtn.dataset.tooltip = 'Hệ thống lưu tự động sẽ kích hoạt khi bắt đầu phiên chơi.';
    } else {
      this.saveBtn.removeAttribute('data-tooltip');
    }
  }

  get isOpen(): boolean {
    return !this.backdrop.classList.contains('ui-hidden');
  }

  open(): void {
    this.backdrop.classList.remove('ui-hidden');
  }

  close(): void {
    this.backdrop.classList.add('ui-hidden');
  }

  dispose(): void {
    this.backdrop.remove();
  }
}
