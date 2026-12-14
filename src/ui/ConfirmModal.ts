import type { ConfirmDialogOptions } from './types';

/**
 * Reusable confirmation dialog for destructive or high-impact actions
 * (New Game overwrite, Save Reset, Cut Line, etc.).
 */
export class ConfirmModal {
  private readonly backdrop: HTMLDivElement;
  private readonly titleEl: HTMLHeadingElement;
  private readonly messageEl: HTMLParagraphElement;
  private readonly confirmBtn: HTMLButtonElement;
  private readonly cancelBtn: HTMLButtonElement;
  private currentOptions: ConfirmDialogOptions | null = null;

  constructor(root: HTMLElement) {
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'fw-modal-backdrop is-confirm ui-hidden';
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');

    const card = document.createElement('div');
    card.className = 'fw-modal-card parchment-panel';
    card.style.maxWidth = '460px';

    const header = document.createElement('div');
    header.className = 'fw-modal-header';
    this.titleEl = document.createElement('h2');
    this.titleEl.className = 'fw-modal-title';
    header.appendChild(this.titleEl);

    const body = document.createElement('div');
    body.className = 'fw-modal-body';
    this.messageEl = document.createElement('p');
    this.messageEl.style.margin = '0';
    this.messageEl.style.lineHeight = '1.6';
    body.appendChild(this.messageEl);

    const footer = document.createElement('div');
    footer.className = 'fw-modal-footer';

    this.cancelBtn = document.createElement('button');
    this.cancelBtn.type = 'button';
    this.cancelBtn.className = 'fw-btn fw-btn-parchment';

    this.confirmBtn = document.createElement('button');
    this.confirmBtn.type = 'button';
    this.confirmBtn.className = 'fw-btn fw-btn-primary';

    footer.append(this.cancelBtn, this.confirmBtn);
    card.append(header, body, footer);
    this.backdrop.appendChild(card);
    root.appendChild(this.backdrop);

    this.cancelBtn.addEventListener('click', () => this.cancel());
    this.confirmBtn.addEventListener('click', () => this.confirm());
    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) {
        this.cancel();
      }
    });
  }

  get isOpen(): boolean {
    return !this.backdrop.classList.contains('ui-hidden');
  }

  open(options: ConfirmDialogOptions): void {
    this.currentOptions = options;
    this.titleEl.textContent = options.title;
    this.messageEl.textContent = options.message;
    this.cancelBtn.textContent = options.cancelLabel ?? 'Hủy bỏ';
    this.confirmBtn.textContent = options.confirmLabel ?? 'Xác nhận';
    this.confirmBtn.className = options.danger
      ? 'fw-btn fw-btn-danger'
      : 'fw-btn fw-btn-primary';

    this.backdrop.classList.remove('ui-hidden');
    this.cancelBtn.focus();
  }

  confirm(): void {
    const opts = this.currentOptions;
    this.close();
    opts?.onConfirm();
  }

  cancel(): void {
    const opts = this.currentOptions;
    this.close();
    opts?.onCancel?.();
  }

  close(): void {
    this.currentOptions = null;
    this.backdrop.classList.add('ui-hidden');
  }

  dispose(): void {
    this.backdrop.remove();
  }
}
