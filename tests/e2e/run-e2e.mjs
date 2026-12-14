import { spawn } from 'node:child_process';
import path from 'node:path';
import { launchHeadlessChrome } from './cdp-helper.mjs';

function parseArgs(argv) {
  const opts = {
    suite: 'smoke',
    seed: '1337',
    url: null,
    port: 4174,
  };
  for (const arg of argv) {
    if (arg.startsWith('--suite=')) opts.suite = arg.slice('--suite='.length);
    else if (arg.startsWith('--seed=')) opts.seed = arg.slice('--seed='.length);
    else if (arg.startsWith('--url=')) opts.url = arg.slice('--url='.length);
    else if (arg.startsWith('--port=')) opts.port = Number(arg.slice('--port='.length));
  }
  return opts;
}

async function startPreviewServer(port) {
  const viteBin = path.resolve(process.cwd(), 'node_modules', 'vite', 'bin', 'vite.js');
  const proc = spawn(
    process.execPath,
    [viteBin, 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1'],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  const baseUrl = `http://127.0.0.1:${port}/`;
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(baseUrl);
      if (res.ok) return { proc, baseUrl };
    } catch {
      // waiting for preview server
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  proc.kill('SIGTERM');
  throw new Error(`Preview server failed to start on ${baseUrl}`);
}

async function verifyViewportAndScene(browser, url, width, height, screenshotPath) {
  await browser.setViewport(width, height);
  browser.clearErrors();
  await browser.navigate(url, 1800);

  const canvasInfo = await browser.evaluate(`(() => {
    const canvas = document.querySelector('canvas');
    if (!canvas) return { hasCanvas: false };
    const r = canvas.getBoundingClientRect();
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    return {
      hasCanvas: true,
      width: r.width,
      height: r.height,
      webgl: Boolean(gl),
    };
  })()`);

  const layout = await browser.inspectLayout('#ui-root');
  const perf = await browser.samplePerformance(1200);
  const pngBase64 = await browser.screenshot(screenshotPath);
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
        colors.add((pixels[i] >> 3) + ',' + (pixels[i + 1] >> 3) + ',' + (pixels[i + 2] >> 3));
      }
      resolve({ uniqueSampleCount: colors.size, isNonBlank: colors.size > 3 });
    };
    img.onerror = () => reject(new Error('Failed to decode PNG screenshot'));
    img.src = 'data:image/png;base64,${pngBase64}';
  })`);

  const errors = browser.getErrorSummary();
  return {
    viewport: `${width}x${height}`,
    canvasInfo,
    layout,
    perf,
    pixelCheck,
    errors,
    screenshotPath,
  };
}

const opts = parseArgs(process.argv.slice(2));
let server = null;
let targetBaseUrl = opts.url;

if (!targetBaseUrl) {
  server = await startPreviewServer(opts.port);
  targetBaseUrl = server.baseUrl;
}

const seededUrl = `${targetBaseUrl}${targetBaseUrl.includes('?') ? '&' : '?'}testSeed=${encodeURIComponent(opts.seed)}`;
const browser = await launchHeadlessChrome({ port: 9233, width: 1280, height: 720 });

try {
  const results = [];
  if (opts.suite === 'smoke') {
    const res = await verifyViewportAndScene(
      browser,
      seededUrl,
      1280,
      720,
      path.resolve(process.cwd(), 'docs', 'evidence', 'e2e_smoke_1280x720.png')
    );
    results.push(res);
  } else if (opts.suite === 'responsive') {
    const viewports = [
      [1280, 720],
      [1920, 1080],
      [2560, 1440],
    ];
    for (const [w, h] of viewports) {
      const res = await verifyViewportAndScene(
        browser,
        seededUrl,
        w,
        h,
        path.resolve(process.cwd(), 'docs', 'evidence', `e2e_layout_${w}x${h}.png`)
      );
      results.push(res);
    }
  } else {
    throw new Error(`Unknown E2E suite: ${opts.suite}`);
  }

  console.log(JSON.stringify({ suite: opts.suite, seed: opts.seed, results }, null, 2));

  const hasFailure = results.some(
    (r) =>
      !r.canvasInfo.hasCanvas ||
      !r.canvasInfo.webgl ||
      !r.pixelCheck.isNonBlank ||
      r.layout.clipped.length > 0 ||
      r.layout.overlaps.length > 0 ||
      r.errors.totalErrors > 0
  );
  if (hasFailure) {
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  if (server?.proc && !server.proc.HasExited) {
    server.proc.kill('SIGTERM');
  }
}
