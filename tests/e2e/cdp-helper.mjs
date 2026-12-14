import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const KEY_CODE_MAP = {
  KeyA: 65,
  KeyB: 66,
  KeyC: 67,
  KeyD: 68,
  KeyE: 69,
  KeyF: 70,
  KeyH: 72,
  KeyI: 73,
  KeyJ: 74,
  KeyM: 77,
  KeyQ: 81,
  KeyR: 82,
  KeyS: 83,
  KeyW: 87,
  Space: 32,
  Escape: 27,
  Enter: 13,
  ShiftLeft: 16,
  ArrowUp: 38,
  ArrowDown: 40,
  ArrowLeft: 37,
  ArrowRight: 39,
};

/**
 * Minimal Chrome DevTools Protocol client built on Node 22 built-in fetch + WebSocket.
 */
export class CdpBrowser {
  constructor(proc, ws, userDataDir) {
    this.proc = proc;
    this.ws = ws;
    this.userDataDir = userDataDir;
    this.nextId = 1;
    this.pending = new Map();
    this.eventListeners = new Map();
    this.consoleErrors = [];
    this.consoleWarnings = [];
    this.pageErrors = [];
    this.logErrors = [];
    this.networkErrors = [];
    this.closed = false;

    this.ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(evt.data);
      if (msg.id !== undefined) {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          if (msg.error) {
            entry.reject(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
          } else {
            entry.resolve(msg.result);
          }
        }
        return;
      }
      if (msg.method) {
        this._handleEvent(msg.method, msg.params);
      }
    });
  }

  _handleEvent(method, params) {
    if (method === 'Runtime.consoleAPICalled') {
      const text = (params.args || [])
        .map((a) => a.value ?? a.description ?? JSON.stringify(a))
        .join(' ');
      if (params.type === 'error') {
        this.consoleErrors.push(text);
      } else if (params.type === 'warning') {
        this.consoleWarnings.push(text);
      }
    } else if (method === 'Runtime.exceptionThrown') {
      const details = params.exceptionDetails || {};
      const desc = details.exception?.description || details.text || 'Uncaught exception';
      this.pageErrors.push(desc);
    } else if (method === 'Log.entryAdded') {
      const entry = params.entry || {};
      if (entry.level === 'error') {
        this.logErrors.push(`[${entry.source || 'log'}] ${entry.text || ''}`);
      }
    } else if (method === 'Network.responseReceived') {
      const res = params.response || {};
      if (res.status >= 400) {
        this.networkErrors.push(`${res.status} ${res.url}`);
      }
    }

    const listeners = this.eventListeners.get(method);
    if (listeners) {
      for (const fn of listeners) fn(params);
    }
  }

  on(method, fn) {
    if (!this.eventListeners.has(method)) {
      this.eventListeners.set(method, new Set());
    }
    this.eventListeners.get(method).add(fn);
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async waitMs(ms) {
    await new Promise((r) => setTimeout(r, ms));
  }

  async navigate(url, settleMs = 1500) {
    const loadPromise = new Promise((resolve) => {
      const handler = () => resolve();
      this.on('Page.loadEventFired', handler);
    });
    await this.send('Page.navigate', { url });
    await Promise.race([
      loadPromise,
      new Promise((r) => setTimeout(r, 15000)),
    ]);
    if (settleMs > 0) {
      await this.waitMs(settleMs);
    }
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      const msg =
        res.exceptionDetails.exception?.description ||
        res.exceptionDetails.text ||
        'Evaluation error';
      throw new Error(msg);
    }
    return res.result?.value;
  }

  async waitForSelector(selector, timeoutMs = 10000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const found = await this.evaluate(
        `Boolean(document.querySelector(${JSON.stringify(selector)}))`
      );
      if (found) return true;
      await this.waitMs(150);
    }
    throw new Error(`Timed out waiting for selector: ${selector}`);
  }

  async clickSelector(selector) {
    const rect = await this.evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, width: r.width, height: r.height };
    })()`);
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      throw new Error(`Element not clickable or not found: ${selector}`);
    }
    await this.mouseClick(rect.x, rect.y);
  }

  async mouseClick(x, y, button = 'left') {
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x,
      y,
    });
    await this.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x,
      y,
      button,
      clickCount: 1,
    });
    await this.waitMs(40);
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x,
      y,
      button,
      clickCount: 1,
    });
  }

  async keyDown(key, code) {
    const windowsVirtualKeyCode = KEY_CODE_MAP[code] || 0;
    await this.send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key,
      code,
      windowsVirtualKeyCode,
      nativeVirtualKeyCode: windowsVirtualKeyCode,
    });
  }

  async keyUp(key, code) {
    const windowsVirtualKeyCode = KEY_CODE_MAP[code] || 0;
    await this.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key,
      code,
      windowsVirtualKeyCode,
      nativeVirtualKeyCode: windowsVirtualKeyCode,
    });
  }

  async pressKey(key, code, holdMs = 80) {
    await this.keyDown(key, code);
    await this.waitMs(holdMs);
    await this.keyUp(key, code);
  }

  async screenshot(filePaths) {
    const { data } = await this.send('Page.captureScreenshot', {
      format: 'png',
    });
    const buf = Buffer.from(data, 'base64');
    const targets = Array.isArray(filePaths) ? filePaths : [filePaths];
    for (const target of targets) {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, buf);
    }
    return data;
  }

  async setViewport(width, height) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
  }

  async inspectLayout(containerSelector = '#ui-root') {
    return this.evaluate(`(() => {
      const root = document.querySelector(${JSON.stringify(containerSelector)});
      if (!root) return { hasRoot: false, panelCount: 0, clipped: [], overlaps: [] };
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const selector = [
        '.main-menu-card',
        '.fw-modal-card',
        '.hud-player-pill',
        '.hud-currency-row',
        '.hud-quick-actions',
        '.hud-quest-card',
        '.hud-prompt-row',
        '.hud-controls-strip',
        '.fishing-left-card',
        '.fishing-right-card',
        '.fishing-phase-banner',
        '.fishing-controls-strip',
      ].join(',');
      const nodes = [...root.querySelectorAll(selector)];
      const boxes = nodes
        .map((el) => {
          if (el.closest('.ui-hidden')) return null;
          const style = getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
            return null;
          }
          const r = el.getBoundingClientRect();
          if (r.width <= 0 || r.height <= 0) return null;
          return {
            id: el.id || el.className,
            isModal: Boolean(el.closest('.fw-modal-backdrop, .main-menu-overlay')),
            left: Math.round(r.left),
            top: Math.round(r.top),
            right: Math.round(r.right),
            bottom: Math.round(r.bottom),
          };
        })
        .filter(Boolean);

      const clipped = boxes.filter(
        (b) => b.left < -2 || b.top < -2 || b.right > vw + 2 || b.bottom > vh + 2
      );
      const overlaps = [];
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const b = boxes[j];
          // Modals intentionally overlay background HUD panels
          if (a.isModal !== b.isModal) continue;
          const overlapX = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
          const overlapY = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
          if (overlapX > 4 && overlapY > 4) {
            overlaps.push({ a: a.id, b: b.id, overlapX, overlapY });
          }
        }
      }
      return { hasRoot: true, panelCount: boxes.length, clipped, overlaps };
    })()`);
  }

  async samplePerformance(durationMs = 1500) {
    return this.evaluate(`new Promise((resolve) => {
      const start = performance.now();
      let frames = 0;
      let minDt = Infinity;
      let maxDt = 0;
      let last = start;
      function tick(now) {
        frames++;
        const dt = now - last;
        last = now;
        if (frames > 1) {
          if (dt < minDt) minDt = dt;
          if (dt > maxDt) maxDt = dt;
        }
        const elapsed = now - start;
        if (elapsed >= ${durationMs}) {
          const heapMb = performance.memory
            ? +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(2)
            : null;
          resolve({
            frames,
            elapsedMs: +elapsed.toFixed(1),
            fps: +((frames * 1000) / elapsed).toFixed(1),
            minFrameMs: minDt === Infinity ? 0 : +minDt.toFixed(2),
            maxFrameMs: +maxDt.toFixed(2),
            heapMb,
          });
        } else {
          requestAnimationFrame(tick);
        }
      }
      requestAnimationFrame(tick);
    })`);
  }

  clearErrors() {
    this.consoleErrors.length = 0;
    this.consoleWarnings.length = 0;
    this.pageErrors.length = 0;
    this.logErrors.length = 0;
    this.networkErrors.length = 0;
  }

  getErrorSummary() {
    return {
      consoleErrors: [...this.consoleErrors],
      pageErrors: [...this.pageErrors],
      logErrors: [...this.logErrors],
      networkErrors: [...this.networkErrors],
      totalErrors:
        this.consoleErrors.length +
        this.pageErrors.length +
        this.logErrors.length +
        this.networkErrors.length,
    };
  }

  async close() {
    if (this.closed) return;
    this.closed = true;
    try {
      this.ws.close();
    } catch {
      // ignore
    }
    try {
      this.proc.kill('SIGTERM');
    } catch {
      // ignore
    }
    await this.waitMs(300);
    try {
      fs.rmSync(this.userDataDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}

export async function launchHeadlessChrome({
  port = 9229,
  width = 1280,
  height = 720,
} = {}) {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fish-game-cdp-'));
  const args = [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDataDir}`,
    '--headless=new',
    `--window-size=${width},${height}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--enable-webgl',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--disable-background-timer-throttling',
    'about:blank',
  ];

  const proc = spawn(CHROME_PATH, args, {
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let wsUrl = null;
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    try {
      const resp = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (resp.ok) {
        const targets = await resp.json();
        const page = targets.find((t) => t.type === 'page');
        if (page?.webSocketDebuggerUrl) {
          wsUrl = page.webSocketDebuggerUrl;
          break;
        }
      }
    } catch {
      // wait for Chrome to bind port
    }
    await new Promise((r) => setTimeout(r, 200));
  }

  if (!wsUrl) {
    proc.kill('SIGTERM');
    throw new Error(`Timed out waiting for Chrome DevTools on port ${port}`);
  }

  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', (e) => reject(new Error(`WS error: ${e.message || e}`)), {
      once: true,
    });
  });

  const browser = new CdpBrowser(proc, ws, userDataDir);
  await browser.send('Page.enable');
  await browser.send('Runtime.enable');
  await browser.send('Log.enable');
  await browser.send('Network.enable');
  await browser.setViewport(width, height);
  return browser;
}
