import { spawn } from 'node:child_process';
import path from 'node:path';
import { launchHeadlessChrome } from './cdp-helper.mjs';

const BRAIN_DIR =
  'C:\\Users\\NGUYEN QUANG HUY\\.gemini\\antigravity\\brain\\c3dcc40a-1308-47a2-a879-1b10b5357eab';
const EVIDENCE_DIR = path.resolve(process.cwd(), 'docs', 'evidence');

function screenshotTargets(filename) {
  return [
    path.join(EVIDENCE_DIR, filename),
    path.join(BRAIN_DIR, filename),
  ];
}

async function startPreviewServer(port = 4175) {
  const viteBin = path.resolve(process.cwd(), 'node_modules', 'vite', 'bin', 'vite.js');
  const proc = spawn(
    process.execPath,
    [viteBin, 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1'],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );

  const baseUrl = `http://127.0.0.1:${port}/`;
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(baseUrl);
      if (res.ok) return { proc, baseUrl };
    } catch {
      // waiting
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  proc.kill('SIGTERM');
  throw new Error(`Preview server failed to bind ${baseUrl}`);
}

const server = await startPreviewServer(4175);
const targetUrl = `${server.baseUrl}?testSeed=1337&testMode=1`;
const browser = await launchHeadlessChrome({ port: 9235, width: 1280, height: 720 });

try {
  // 1. Load Main Menu
  await browser.navigate(targetUrl, 2200);
  await browser.waitForSelector('[data-screen="main_menu"]:not(.ui-hidden)', 8000);
  const mainMenuLayout = await browser.inspectLayout('#ui-root');
  await browser.screenshot(screenshotTargets('m1_main_menu.png'));

  // 2. Click "Trò chơi mới" -> Exploration
  await browser.clickSelector('[data-action="new-game"]');
  await browser.waitForSelector('[data-screen="exploration_hud"]:not(.ui-hidden)', 5000);
  await browser.waitMs(500);

  const spawnSnap = await browser.evaluate('window.__FISH_GAME_TEST__.getSnapshot()');

  // 3. Test collision guardrail: walk east toward water edge on quay/pier and ensure player does not fall
  await browser.keyDown('d', 'KeyD');
  await browser.waitMs(1400);
  await browser.keyUp('d', 'KeyD');
  const afterSideMove = await browser.evaluate('window.__FISH_GAME_TEST__.getSnapshot()');

  // Reset to safe spawn, walk straight north along pier to pier tip fishing zone (z <= -10)
  await browser.evaluate('window.__FISH_GAME_TEST__.teleportToSafeSpawn()');
  await browser.waitMs(200);
  await browser.keyDown('w', 'KeyW');
  let reachedFishingZone = false;
  const walkDeadline = Date.now() + 10000;
  while (Date.now() < walkDeadline) {
    const snap = await browser.evaluate('window.__FISH_GAME_TEST__.getSnapshot()');
    if (snap.playerPos.z <= -10 && snap.fishingZone?.inZone && snap.fishingZone?.facingWater) {
      reachedFishingZone = true;
      break;
    }
    await browser.waitMs(120);
  }
  await browser.keyUp('w', 'KeyW');
  await browser.waitMs(400);

  const harborSnap = await browser.evaluate('window.__FISH_GAME_TEST__.getSnapshot()');
  const explorationLayout = await browser.inspectLayout('#ui-root');
  await browser.screenshot(screenshotTargets('m1_blue_harbor.png'));

  // 4. Enter Fishing Mode (F), capture over_shoulder, and test camera angle toggle (C)
  await browser.pressKey('f', 'KeyF', 80);
  await browser.waitMs(650);
  const fishingEnteredSnap = await browser.evaluate('window.__FISH_GAME_TEST__.getSnapshot()');
  if (!fishingEnteredSnap.isFishingMode) {
    throw new Error(`Failed to enter fishing mode at pos=${JSON.stringify(fishingEnteredSnap.playerPos)}`);
  }
  await browser.screenshot(screenshotTargets('m1_fishing_hud_overshoulder.png'));
  const initialAngle = fishingEnteredSnap.fishingAngle;
  await browser.pressKey('c', 'KeyC', 80);
  await browser.waitMs(550);
  const toggledAngleSnap = await browser.evaluate('window.__FISH_GAME_TEST__.getSnapshot()');
  const fishingHudLayout = await browser.inspectLayout('#ui-root');
  await browser.screenshot(screenshotTargets('m1_fishing_hud.png'));
  // Switch back to over_shoulder for clear forward fight view
  await browser.pressKey('c', 'KeyC', 80);
  await browser.pressKey('c', 'KeyC', 80);
  await browser.waitMs(500);

  // 5. Cast (hold Space 650ms -> release) and reel until FishBite
  let biteReached = false;
  let fightScreenshotTaken = false;
  let catchReached = false;

  for (let castAttempt = 0; castAttempt < 3 && !biteReached; castAttempt++) {
    await browser.keyDown(' ', 'Space');
    await browser.waitMs(650);
    await browser.keyUp(' ', 'Space');
    await browser.waitMs(1400);

    // Reel in bursts until FishBite or back to Idle
    await browser.keyDown(' ', 'Space');
    let sawLureInWater = false;
    const biteDeadline = Date.now() + 25000;
    while (Date.now() < biteDeadline) {
      const snap = await browser.evaluate('window.__FISH_GAME_TEST__.getSnapshot()');
      const phase = snap.fishingTelemetry?.phase;
      if (phase === 'LureInWater' || phase === 'Retrieving' || phase === 'FishInterested') {
        sawLureInWater = true;
      }
      if (phase === 'FishBite') {
        biteReached = true;
        break;
      }
      if (sawLureInWater && phase === 'Idle') {
        break;
      }
      await browser.waitMs(90);
    }
    await browser.keyUp(' ', 'Space');
  }

  if (!biteReached) {
    throw new Error('Did not trigger FishBite within 3 seeded casts');
  }

  // 6. Hook set!
  await browser.pressKey(' ', 'Space', 60);
  await browser.waitMs(250);

  // 7. Fight fish with tension control
  let spaceHeld = false;
  const fightDeadline = Date.now() + 45000;
  while (Date.now() < fightDeadline) {
    const snap = await browser.evaluate('window.__FISH_GAME_TEST__.getSnapshot()');
    const t = snap.fishingTelemetry;
    const phase = t?.phase;

    if (phase === 'FishFighting' && !fightScreenshotTaken && t?.fishLocalPos) {
      await browser.screenshot(screenshotTargets('m1_fishing_fight.png'));
      fightScreenshotTaken = true;
    }

    if (phase === 'LandingFish') {
      if (spaceHeld) {
        await browser.keyUp(' ', 'Space');
        spaceHeld = false;
      }
      await browser.pressKey(' ', 'Space', 70);
      await browser.waitMs(250);
    } else if (phase === 'Success') {
      catchReached = true;
      break;
    } else if (phase === 'Failed') {
      if (spaceHeld) {
        await browser.keyUp(' ', 'Space');
        spaceHeld = false;
      }
      throw new Error(`Fishing fight failed: ${JSON.stringify(t)}`);
    } else if (phase === 'FishFighting') {
      const shouldReel = (t?.lineTension ?? 0) < 0.72;
      if (shouldReel && !spaceHeld) {
        await browser.keyDown(' ', 'Space');
        spaceHeld = true;
      } else if (!shouldReel && spaceHeld) {
        await browser.keyUp(' ', 'Space');
        spaceHeld = false;
      }
    }
    await browser.waitMs(80);
  }
  if (spaceHeld) {
    await browser.keyUp(' ', 'Space');
  }

  // Verify CatchResultModal visible
  await browser.waitForSelector('[data-screen="catch_result"]:not(.ui-hidden)', 5000);
  const catchCardData = await browser.evaluate(`(() => {
    const modal = document.querySelector('[data-screen="catch_result"]');
    return {
      species: modal?.querySelector('.catch-species-name')?.textContent?.trim() || '',
      sub: modal?.querySelector('.catch-species-sub')?.textContent?.trim() || '',
      rarity: modal?.querySelector('.rarity-badge')?.textContent?.trim() || '',
      metrics: [...(modal?.querySelectorAll('.catch-metric-value') || [])].map((e) => e.textContent?.trim()),
    };
  })()`);
  await browser.screenshot(screenshotTargets('m1_catch_result.png'));

  // Quick sell fish and confirm modal closes
  await browser.clickSelector('[data-screen="catch_result"] .fw-btn-secondary');
  await browser.waitMs(400);
  const postSellClosed = await browser.evaluate(
    `document.querySelector('[data-screen="catch_result"]')?.classList.contains('ui-hidden') ?? false`,
  );

  // Exit fishing mode cleanly and verify updated JPY balance in Exploration HUD
  await browser.pressKey('f', 'KeyF', 80);
  await browser.waitMs(400);
  const balanceText = await browser.evaluate(`(() => {
    const hud = document.querySelector('[data-screen="exploration_hud"]');
    const match = hud?.innerText?.match(/[\\d.,]+\\s*¥/);
    return match ? match[0] : '';
  })()`);

  // Verify Tutorial (H) and Pause (Escape) modals open and close cleanly
  await browser.pressKey('h', 'KeyH', 80);
  await browser.waitMs(250);
  const tutorialVisible = await browser.evaluate(
    `!document.querySelector('[data-screen="tutorial"]')?.classList.contains('ui-hidden')`,
  );
  await browser.pressKey('Escape', 'Escape', 80);
  await browser.waitMs(250);

  await browser.pressKey('Escape', 'Escape', 80);
  await browser.waitMs(250);
  const pauseVisible = await browser.evaluate(
    `!document.querySelector('[data-screen="pause_menu"]')?.classList.contains('ui-hidden')`,
  );
  await browser.pressKey('Escape', 'Escape', 80);
  await browser.waitMs(250);

  // 8. Performance sample + Responsive Viewport Checks (1920x1080, 2560x1440)
  const perf1280 = await browser.samplePerformance(1500);

  await browser.setViewport(1920, 1080);
  await browser.waitMs(500);
  const layout1920 = await browser.inspectLayout('#ui-root');
  const perf1920 = await browser.samplePerformance(1200);
  await browser.screenshot(screenshotTargets('m1_harbor_1080p.png'));

  await browser.setViewport(2560, 1440);
  await browser.waitMs(500);
  const layout2560 = await browser.inspectLayout('#ui-root');

  const errorSummary = browser.getErrorSummary();
  const report = {
    spawnPos: spawnSnap.playerPos,
    afterSideMovePos: afterSideMove.playerPos,
    reachedFishingZone,
    harborPos: harborSnap.playerPos,
    fishingAngleToggle: { before: initialAngle, after: toggledAngleSnap.fishingAngle },
    biteReached,
    catchReached,
    catchCardData,
    postSellClosed,
    balanceText,
    modals: { tutorialVisible, pauseVisible },
    layouts: {
      mainMenu: mainMenuLayout,
      exploration1280: explorationLayout,
      fishing1280: fishingHudLayout,
      exploration1920: layout1920,
      exploration2560: layout2560,
    },
    perf: {
      p1280: perf1280,
      p1920: perf1920,
    },
    errors: errorSummary,
  };

  console.log(JSON.stringify(report, null, 2));

  const failed =
    afterSideMove.playerPos.y < 1.0 ||
    !reachedFishingZone ||
    initialAngle === toggledAngleSnap.fishingAngle ||
    !biteReached ||
    !catchReached ||
    !catchCardData.species ||
    !postSellClosed ||
    !balanceText ||
    balanceText === '5.000 ¥' ||
    !tutorialVisible ||
    !pauseVisible ||
    mainMenuLayout.panelCount === 0 ||
    mainMenuLayout.clipped.length > 0 ||
    explorationLayout.panelCount === 0 ||
    explorationLayout.clipped.length > 0 ||
    explorationLayout.overlaps.length > 0 ||
    fishingHudLayout.clipped.length > 0 ||
    fishingHudLayout.overlaps.length > 0 ||
    layout1920.clipped.length > 0 ||
    layout1920.overlaps.length > 0 ||
    layout2560.clipped.length > 0 ||
    layout2560.overlaps.length > 0 ||
    errorSummary.totalErrors > 0;

  if (failed) {
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  if (server?.proc && !server.proc.HasExited) {
    server.proc.kill('SIGTERM');
  }
}
