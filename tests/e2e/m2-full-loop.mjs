import { spawn } from 'node:child_process';
import path from 'node:path';
import { launchHeadlessChrome } from './cdp-helper.mjs';

const BRAIN_DIR =
  'C:\\Users\\NGUYEN QUANG HUY\\.gemini\\antigravity\\brain\\c3dcc40a-1308-47a2-a879-1b10b5357eab';
const EVIDENCE_DIR = path.resolve(process.cwd(), 'docs', 'evidence');

function screenshotTargets(filename) {
  return [path.join(EVIDENCE_DIR, filename), path.join(BRAIN_DIR, filename)];
}

async function startPreviewServer(port = 4176) {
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

const server = await startPreviewServer(4176);
const targetUrl = `${server.baseUrl}?testSeed=1337&testMode=1`;
const browser = await launchHeadlessChrome({ port: 9236, width: 1280, height: 720 });

try {
  // 1. Load Main Menu
  await browser.navigate(targetUrl, 2200);
  await browser.waitForSelector('[data-screen="main_menu"]:not(.ui-hidden)', 8000);
  const mainMenuLayout = await browser.inspectLayout('#ui-root');
  await browser.screenshot(screenshotTargets('m2_main_menu.png'));

  // 2. Click "Trò chơi mới" -> Exploration
  await browser.clickSelector('[data-action="new-game"]');
  await browser.waitForSelector('[data-screen="exploration_hud"]:not(.ui-hidden)', 5000);
  await browser.waitMs(400);

  // 3. Tutorial modal open/close check
  await browser.pressKey('h', 'KeyH', 80);
  await browser.waitMs(250);
  const tutorialVisible = await browser.evaluate(
    `!document.querySelector('[data-screen="tutorial"]')?.classList.contains('ui-hidden')`,
  );
  await browser.pressKey('Escape', 'Escape', 80);
  await browser.waitMs(250);

  // 4. BUG-002 Retest: Walk from safe spawn (0, 1.5, 13.8) straight north across pier_steps -> pier_stem -> pier_head (z <= -16.5)
  await browser.evaluate('window.__FISH_GAME_TEST__.teleportToSafeSpawn()');
  await browser.waitMs(200);
  await browser.keyDown('w', 'KeyW');
  let reachedPierHead = false;
  const walkDeadline = Date.now() + 14000;
  while (Date.now() < walkDeadline) {
    const snap = await browser.evaluate('window.__FISH_GAME_TEST__.getSnapshot()');
    if (snap.playerPos.z <= -16.5 && snap.fishingZone?.inZone && snap.fishingZone?.facingWater) {
      reachedPierHead = true;
      break;
    }
    await browser.waitMs(120);
  }
  await browser.keyUp('w', 'KeyW');
  await browser.waitMs(300);

  const pierHeadSnap = await browser.evaluate('window.__FISH_GAME_TEST__.getSnapshot()');
  // Test side collision on pier head (ensure player cannot step into water)
  await browser.keyDown('d', 'KeyD');
  await browser.waitMs(1000);
  await browser.keyUp('d', 'KeyD');
  const afterPierSideMove = await browser.evaluate('window.__FISH_GAME_TEST__.getSnapshot()');
  await browser.screenshot(screenshotTargets('m2_blue_harbor_pier.png'));

  // 5. Enter Fishing Mode (F), inspect over_shoulder & side_action (BUG-003, BUG-004, BUG-005, Rod orientation)
  await browser.pressKey('f', 'KeyF', 80);
  await browser.waitMs(700);
  const fishingEnteredSnap = await browser.evaluate('window.__FISH_GAME_TEST__.getSnapshot()');
  if (!fishingEnteredSnap.isFishingMode) {
    throw new Error(`Failed to enter fishing mode at pier head: ${JSON.stringify(fishingEnteredSnap.playerPos)}`);
  }
  await browser.screenshot(screenshotTargets('m2_fishing_overshoulder.png'));

  await browser.pressKey('c', 'KeyC', 80);
  await browser.waitMs(650);
  const sideSnap = await browser.evaluate('window.__FISH_GAME_TEST__.getSnapshot()');
  await browser.screenshot(screenshotTargets('m2_fishing_side.png'));

  // Switch back to over_shoulder
  await browser.pressKey('c', 'KeyC', 80);
  await browser.pressKey('c', 'KeyC', 80);
  await browser.waitMs(550);

  // 6. Cast -> Bite -> HookSet -> Fight -> Land -> CatchResult (Keep to Fish Bag)
  let biteReached = false;
  let fightScreenshotTaken = false;
  let catchReached = false;

  for (let attempt = 0; attempt < 3 && !biteReached; attempt++) {
    await browser.keyDown(' ', 'Space');
    await browser.waitMs(650);
    await browser.keyUp(' ', 'Space');
    await browser.waitMs(1400);

    await browser.keyDown(' ', 'Space');
    let sawInWater = false;
    const biteDeadline = Date.now() + 25000;
    while (Date.now() < biteDeadline) {
      const snap = await browser.evaluate('window.__FISH_GAME_TEST__.getSnapshot()');
      const phase = snap.fishingTelemetry?.phase;
      if (phase === 'LureInWater' || phase === 'Retrieving' || phase === 'FishInterested') {
        sawInWater = true;
      }
      if (phase === 'FishBite') {
        biteReached = true;
        break;
      }
      if (sawInWater && phase === 'Idle') break;
      await browser.waitMs(90);
    }
    await browser.keyUp(' ', 'Space');
  }

  if (!biteReached) throw new Error('Did not reach FishBite within 3 casts');

  await browser.pressKey(' ', 'Space', 60);
  await browser.waitMs(250);

  let spaceHeld = false;
  const fightDeadline = Date.now() + 45000;
  while (Date.now() < fightDeadline) {
    const snap = await browser.evaluate('window.__FISH_GAME_TEST__.getSnapshot()');
    const t = snap.fishingTelemetry;
    const phase = t?.phase;

    if (phase === 'FishFighting' && !fightScreenshotTaken && t?.fishLocalPos) {
      await browser.screenshot(screenshotTargets('m2_fishing_fight.png'));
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
  if (spaceHeld) await browser.keyUp(' ', 'Space');

  await browser.waitForSelector('[data-screen="catch_result"]:not(.ui-hidden)', 5000);
  await browser.waitMs(450);
  const catchCardInfo = await browser.evaluate(`(() => {
    const modal = document.querySelector('[data-screen="catch_result"]');
    const canvas = document.getElementById('catch-fish-preview-canvas');
    return {
      species: modal?.querySelector('.catch-species-name')?.textContent?.trim() || '',
      has3DPreviewVisible: Boolean(canvas && !canvas.classList.contains('ui-hidden')),
      metrics: [...(modal?.querySelectorAll('.catch-metric-value') || [])].map((e) => e.textContent?.trim()),
    };
  })()`);
  await browser.screenshot(screenshotTargets('m2_catch_result_3d.png'));

  // Keep fish into bag ("Giữ vào giỏ cá" -> .fw-btn-primary)
  await browser.clickSelector('[data-screen="catch_result"] .fw-btn-primary');
  await browser.waitMs(350);

  // Exit fishing mode
  await browser.pressKey('f', 'KeyF', 80);
  await browser.waitMs(350);

  const afterCatchSummary = await browser.evaluate('window.__FISH_GAME_TEST__.getRpgSummary()');

  // 7. Open Fish Market & sell kept fish
  await browser.evaluate(`window.__FISH_GAME_TEST__.openScreen('fish_market')`);
  await browser.waitForSelector('[data-screen="fish_market"]:not(.ui-hidden)', 4000);
  await browser.waitMs(250);
  const marketLayout = await browser.inspectLayout('#ui-root');
  await browser.screenshot(screenshotTargets('m2_fish_market.png'));
  const soldFishInMarket = await browser.evaluate(`(() => {
    const modal = document.querySelector('[data-screen="fish_market"]');
    const btns = [...(modal?.querySelectorAll('button') || [])];
    const sellBtn = btns.find((b) => b.textContent && (b.textContent.includes('Bán tất cả') || b.textContent.includes('Bán')));
    if (!sellBtn) return false;
    sellBtn.click();
    return true;
  })()`);
  await browser.waitMs(300);
  await browser.pressKey('Escape', 'Escape', 80);
  await browser.waitMs(250);

  const afterMarketSummary = await browser.evaluate('window.__FISH_GAME_TEST__.getRpgSummary()');

  // 8. Open Shop & buy an affordable starter lure
  await browser.evaluate(`window.__FISH_GAME_TEST__.openScreen('shop')`);
  await browser.waitForSelector('[data-screen="shop"]:not(.ui-hidden)', 4000);
  await browser.waitMs(250);
  const shopLayout = await browser.inspectLayout('#ui-root');
  await browser.screenshot(screenshotTargets('m2_shop.png'));
  const boughtGearInShop = await browser.evaluate(`(() => {
    const modalBody = document.querySelector('[data-screen="shop"] .fw-modal-body');
    const btns = [...(modalBody?.querySelectorAll('button') || [])];
    const buyBtn = btns.find((b) => !b.disabled && b.textContent && b.textContent.trim() === 'Mua ngay');
    if (!buyBtn) return false;
    buyBtn.click();
    return true;
  })()`);
  await browser.waitMs(300);
  await browser.pressKey('Escape', 'Escape', 80);
  await browser.waitMs(250);

  const afterShopSummary = await browser.evaluate('window.__FISH_GAME_TEST__.getRpgSummary()');

  // 9. Inspect remaining RPG screens for layout overlap/clipping
  const screenLayouts = {};
  for (const scr of ['inventory', 'equipment', 'quest_journal', 'encyclopedia', 'world_map', 'profile_skills']) {
    await browser.evaluate(`window.__FISH_GAME_TEST__.openScreen(${JSON.stringify(scr)})`);
    await browser.waitMs(200);
    screenLayouts[scr] = await browser.inspectLayout('#ui-root');
    await browser.pressKey('Escape', 'Escape', 80);
    await browser.waitMs(150);
  }

  // 10. Save via Pause Menu -> Reload -> Click Continue -> Verify persistence
  await browser.pressKey('Escape', 'Escape', 80);
  await browser.waitForSelector('[data-screen="pause"]:not(.ui-hidden)', 4000);
  await browser.evaluate(`(() => {
    const pause = document.querySelector('[data-screen="pause"]');
    const btn = [...(pause?.querySelectorAll('button') || [])].find((b) => b.textContent?.includes('Lưu trò chơi'));
    btn?.click();
  })()`);
  await browser.waitMs(600);
  await browser.pressKey('Escape', 'Escape', 80);
  await browser.waitMs(200);

  const preReloadSummary = await browser.evaluate('window.__FISH_GAME_TEST__.getRpgSummary()');

  // Reload page and Continue
  await browser.navigate(targetUrl, 2200);
  await browser.waitForSelector('[data-screen="main_menu"]:not(.ui-hidden)', 8000);
  const continueEnabled = await browser.evaluate(
    `!(document.querySelector('[data-action="continue-game"]')?.disabled ?? true)`,
  );
  if (continueEnabled) {
    await browser.clickSelector('[data-action="continue-game"]');
    await browser.waitForSelector('[data-screen="exploration_hud"]:not(.ui-hidden)', 5000);
    await browser.waitMs(400);
  }
  const postReloadSummary = await browser.evaluate('window.__FISH_GAME_TEST__.getRpgSummary()');

  // 11. Map 02 (Silver River) bridge walk + Map 03 (Emerald Island) Visual & Dock Walk Check
  await browser.evaluate(`window.__FISH_GAME_TEST__.switchLocation('silver_river')`);
  await browser.waitMs(600);
  await browser.keyDown('w', 'KeyW');
  await browser.waitMs(2600);
  await browser.keyUp('w', 'KeyW');
  const silverRiverPos = (await browser.evaluate('window.__FISH_GAME_TEST__.getSnapshot()')).playerPos;
  await browser.screenshot(screenshotTargets('m2_silver_river.png'));

  await browser.evaluate(`window.__FISH_GAME_TEST__.switchLocation('emerald_island')`);
  await browser.waitMs(600);
  await browser.keyDown('w', 'KeyW');
  await browser.waitMs(1800);
  await browser.keyUp('w', 'KeyW');
  const emeraldIslandPos = (await browser.evaluate('window.__FISH_GAME_TEST__.getSnapshot()')).playerPos;
  await browser.screenshot(screenshotTargets('m2_emerald_island.png'));

  await browser.evaluate(`window.__FISH_GAME_TEST__.switchLocation('blue_harbor')`);
  await browser.waitMs(700);

  // 12. Responsive 1080p & 1440p + BUG-006 line-wrap check + FPS
  const perf1280 = await browser.samplePerformance(1400);

  await browser.setViewport(1920, 1080);
  await browser.waitMs(500);
  const layout1920 = await browser.inspectLayout('#ui-root');
  const topRightWrap1080 = await browser.evaluate(`(() => {
    const jpy = document.querySelector('.hud-jpy-pill');
    const btns = [...document.querySelectorAll('.hud-top-right .hud-icon-btn')];
    const items = [jpy, ...btns].filter(Boolean);
    return items.map((el) => ({
      text: el.textContent?.trim(),
      height: Math.round(el.getBoundingClientRect().height),
    }));
  })()`);
  const perf1920 = await browser.samplePerformance(1200);
  await browser.screenshot(screenshotTargets('m2_harbor_1080p.png'));

  await browser.setViewport(2560, 1440);
  await browser.waitMs(400);
  const layout2560 = await browser.inspectLayout('#ui-root');

  const errors = browser.getErrorSummary();
  const report = {
    tutorialVisible,
    bug002_pierWalk: {
      reachedPierHead,
      pierHeadPos: pierHeadSnap.playerPos,
      afterPierSideMovePos: afterPierSideMove.playerPos,
    },
    fishingAngleToggle: {
      initial: fishingEnteredSnap.fishingAngle,
      afterC: sideSnap.fishingAngle,
    },
    biteReached,
    catchReached,
    catchCardInfo,
    rpgFlow: {
      afterCatchSummary,
      soldFishInMarket,
      afterMarketSummary,
      boughtGearInShop,
      afterShopSummary,
    },
    persistence: {
      continueEnabled,
      preReloadSummary,
      postReloadSummary,
    },
    mapTraversal: {
      silverRiverPos,
      emeraldIslandPos,
    },
    layouts: {
      mainMenu: mainMenuLayout,
      market: marketLayout,
      shop: shopLayout,
      screens: screenLayouts,
      exploration1920: layout1920,
      exploration2560: layout2560,
    },
    topRightWrap1080,
    perf: { p1280: perf1280, p1920: perf1920 },
    errors,
  };

  console.log(JSON.stringify(report, null, 2));

  const anyScreenOverlap = Object.values(screenLayouts).some(
    (l) => l.clipped.length > 0 || l.overlaps.length > 0,
  );
  const anyWrap = topRightWrap1080.some((x) => x.height > 44);

  const failed =
    !tutorialVisible ||
    !reachedPierHead ||
    afterPierSideMove.playerPos.y < 0.9 ||
    !biteReached ||
    !catchReached ||
    !catchCardInfo.species ||
    !soldFishInMarket ||
    afterMarketSummary.balanceJpy <= afterCatchSummary.balanceJpy ||
    !boughtGearInShop ||
    afterShopSummary.balanceJpy >= afterMarketSummary.balanceJpy ||
    !continueEnabled ||
    postReloadSummary.balanceJpy !== preReloadSummary.balanceJpy ||
    postReloadSummary.gearBagCount !== preReloadSummary.gearBagCount ||
    mainMenuLayout.clipped.length > 0 ||
    marketLayout.clipped.length > 0 ||
    marketLayout.overlaps.length > 0 ||
    shopLayout.clipped.length > 0 ||
    shopLayout.overlaps.length > 0 ||
    anyScreenOverlap ||
    layout1920.clipped.length > 0 ||
    layout1920.overlaps.length > 0 ||
    layout2560.clipped.length > 0 ||
    layout2560.overlaps.length > 0 ||
    anyWrap ||
    errors.totalErrors > 0;

  if (failed) {
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  if (server?.proc && !server.proc.HasExited) {
    server.proc.kill('SIGTERM');
  }
}
