import path from 'node:path';
import { launchHeadlessChrome } from './cdp-helper.mjs';

const targetUrl = process.argv[2] || 'http://127.0.0.1:4173/';
const brainDir =
  process.argv[3] ||
  'C:\\Users\\NGUYEN QUANG HUY\\.gemini\\antigravity\\brain\\c3dcc40a-1308-47a2-a879-1b10b5357eab';
const evidencePath = path.resolve(process.cwd(), 'docs', 'evidence', 'm0_scene.png');
const brainScreenshotPath = path.join(brainDir, 'm0_scene.png');

const browser = await launchHeadlessChrome({ port: 9231, width: 1280, height: 720 });

try {
  await browser.navigate(targetUrl, 2000);

  const inspection = await browser.evaluate(`(() => {
    const canvas = document.querySelector('canvas');
    if (!canvas) {
      return { hasCanvas: false };
    }
    const rect = canvas.getBoundingClientRect();
    let webglVersion = null;
    try {
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      webglVersion = gl ? gl.getParameter(gl.VERSION) : null;
    } catch (e) {
      webglVersion = 'context-query-error:' + e.message;
    }

    return {
      hasCanvas: true,
      width: rect.width,
      height: rect.height,
      clientWidth: canvas.clientWidth,
      clientHeight: canvas.clientHeight,
      title: document.title,
      webglVersion,
    };
  })()`);

  const perfSample = await browser.evaluate(`new Promise((resolve) => {
    const start = performance.now();
    let frames = 0;
    function tick() {
      frames++;
      const elapsed = performance.now() - start;
      if (elapsed >= 1000) {
        const heapMb = performance.memory
          ? +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(2)
          : null;
        resolve({
          frames,
          elapsedMs: +elapsed.toFixed(1),
          fps: +((frames * 1000) / elapsed).toFixed(1),
          heapMb,
        });
      } else {
        requestAnimationFrame(tick);
      }
    }
    requestAnimationFrame(tick);
  })`);

  const pngBase64 = await browser.screenshot([evidencePath, brainScreenshotPath]);

  const pixelCheck = await browser.evaluate(`new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const off = document.createElement('canvas');
      off.width = 64;
      off.height = 36;
      const ctx = off.getContext('2d');
      ctx.drawImage(img, 0, 0, off.width, off.height);
      const pixels = ctx.getImageData(0, 0, off.width, off.height).data;
      const colors = new Set();
      for (let i = 0; i < pixels.length; i += 4) {
        const key = (pixels[i] >> 3) + ',' + (pixels[i + 1] >> 3) + ',' + (pixels[i + 2] >> 3);
        colors.add(key);
      }
      resolve({
        screenshotWidth: img.naturalWidth,
        screenshotHeight: img.naturalHeight,
        uniqueSampleCount: colors.size,
        isNonBlank: colors.size > 3,
      });
    };
    img.onerror = () => reject(new Error('Failed to decode screenshot PNG'));
    img.src = 'data:image/png;base64,${pngBase64}';
  })`);

  const result = {
    url: targetUrl,
    inspection,
    pixelCheck,
    perfSample,
    consoleErrors: browser.consoleErrors,
    consoleWarnings: browser.consoleWarnings,
    pageErrors: browser.pageErrors,
    logErrors: browser.logErrors,
    networkErrors: browser.networkErrors,
    screenshots: [evidencePath, brainScreenshotPath],
  };

  console.log(JSON.stringify(result, null, 2));

  const failed =
    !inspection.hasCanvas ||
    inspection.width < 800 ||
    inspection.height < 500 ||
    !pixelCheck.isNonBlank ||
    browser.consoleErrors.length > 0 ||
    browser.pageErrors.length > 0 ||
    browser.logErrors.length > 0;

  if (failed) {
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
