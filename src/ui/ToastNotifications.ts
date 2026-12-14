export type ToastLevel = 'info' | 'success' | 'warning' | 'error';

const LEVEL_ICONS: Record<ToastLevel, string> = {
  info: 'ℹ',
  success: '✔',
  warning: '⚠',
  error: '✖',
};

/**
 * Non-blocking coastal notification stack rendered in top-right below HUD.
 */
export class ToastNotifications {
  private readonly container: HTMLDivElement;
  private readonly timers = new Set<number>();

  constructor(root: HTMLElement) {
    this.container = document.createElement('div');
    this.container.className = 'fw-toast-stack';
    this.container.setAttribute('aria-live', 'polite');
    root.appendChild(this.container);
  }

  push(message: string, level: ToastLevel = 'info', durationMs = 3600): void {
    while (this.container.childElementCount >= 4) {
      this.container.firstElementChild?.remove();
    }

    const toast = document.createElement('div');
    toast.className = `fw-toast fw-toast-${level}`;

    const icon = document.createElement('span');
    icon.textContent = LEVEL_ICONS[level];

    const body = document.createElement('span');
    body.textContent = message;

    toast.append(icon, body);
    this.container.appendChild(toast);

    const timerId = window.setTimeout(() => {
      this.timers.delete(timerId);
      toast.remove();
    }, durationMs);
    this.timers.add(timerId);
  }

  clear(): void {
    for (const id of this.timers) {
      window.clearTimeout(id);
    }
    this.timers.clear();
    this.container.replaceChildren();
  }

  dispose(): void {
    this.clear();
    this.container.remove();
  }
}
