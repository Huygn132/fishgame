/**
 * Lightweight viewport-clamped floating tooltip manager.
 * Reads `data-tooltip="..."` on hovered or focused elements inside `#ui-root`.
 */
export class TooltipManager {
  private readonly el: HTMLDivElement;
  private activeTarget: HTMLElement | null = null;

  constructor(root: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'fw-tooltip';
    this.el.setAttribute('role', 'tooltip');
    root.appendChild(this.el);

    root.addEventListener('pointerover', this.handlePointerOver);
    root.addEventListener('pointermove', this.handlePointerMove);
    root.addEventListener('pointerout', this.handlePointerOut);
    root.addEventListener('focusin', this.handleFocusIn);
    root.addEventListener('focusout', this.handleFocusOut);
    this.root = root;
  }

  private readonly root: HTMLElement;

  private handlePointerOver = (e: PointerEvent): void => {
    const target = this.findTooltipTarget(e.target);
    if (!target) return;
    this.show(target, e.clientX, e.clientY);
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.activeTarget) return;
    this.positionAt(e.clientX, e.clientY);
  };

  private handlePointerOut = (e: PointerEvent): void => {
    if (!this.activeTarget) return;
    const related = e.relatedTarget as Node | null;
    if (related && this.activeTarget.contains(related)) return;
    this.hide();
  };

  private handleFocusIn = (e: FocusEvent): void => {
    const target = this.findTooltipTarget(e.target);
    if (!target) return;
    const rect = target.getBoundingClientRect();
    this.show(target, rect.left + rect.width / 2, rect.bottom + 8);
  };

  private handleFocusOut = (): void => {
    this.hide();
  };

  private findTooltipTarget(node: EventTarget | null): HTMLElement | null {
    if (!(node instanceof Element)) return null;
    const match = node.closest('[data-tooltip]');
    return match instanceof HTMLElement ? match : null;
  }

  private show(target: HTMLElement, x: number, y: number): void {
    const text = target.dataset.tooltip?.trim();
    if (!text) return;
    this.activeTarget = target;
    this.el.textContent = text;
    this.el.classList.add('is-visible');
    this.positionAt(x, y);
  }

  private positionAt(clientX: number, clientY: number): void {
    const pad = 12;
    const offset = 14;
    const width = this.el.offsetWidth || 220;
    const height = this.el.offsetHeight || 40;
    const maxX = Math.max(pad, window.innerWidth - width - pad);
    const maxY = Math.max(pad, window.innerHeight - height - pad);

    let left = clientX + offset;
    let top = clientY + offset;
    if (left > maxX) {
      left = Math.max(pad, clientX - width - offset);
    }
    if (top > maxY) {
      top = Math.max(pad, clientY - height - offset);
    }

    this.el.style.left = `${left}px`;
    this.el.style.top = `${top}px`;
  }

  hide(): void {
    this.activeTarget = null;
    this.el.classList.remove('is-visible');
  }

  dispose(): void {
    this.root.removeEventListener('pointerover', this.handlePointerOver);
    this.root.removeEventListener('pointermove', this.handlePointerMove);
    this.root.removeEventListener('pointerout', this.handlePointerOut);
    this.root.removeEventListener('focusin', this.handleFocusIn);
    this.root.removeEventListener('focusout', this.handleFocusOut);
    this.el.remove();
  }
}
