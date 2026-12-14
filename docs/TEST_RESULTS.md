# Test Results — Fishing World: Legendary Angler

> Maintainer: `@verifier` (Independent QA & Verification)
> Last Updated: 2026-12-14

## Summary Matrix

| Milestone | Scope | Typecheck (`tsc --noEmit`) | Build (`npm run build`) | Unit / Integration / E2E | Browser / Visual | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| M0 | Scaffold & Basic 3D Scene | PASS (exit 0) | PASS (687ms) | E2E smoke (`m0-smoke.mjs`) | PASS (`BUG-001` fixed in M1) | PASS |
| M1–M6 (RC v0.1) | Full 3-Map Playable Game, Fishing Sim, RPG, Economy, Quests, Save/Load, 19 UI Screens, Procedural 3D & Web Audio | PASS (exit 0) | PASS (1.20s, 120 modules) | Vitest 16/16 files, 63/63 PASS; E2E `m2-full-loop.mjs` PASS (exit 0) | PASS (`BUG-001`..`BUG-007` all verified fixed; 0 overlaps, 0 errors) | **PASS** |

---

## Detailed Run Log

### RC v0.1 Final Verification Run #3 — 2026-12-14
- **Static & Unit/Integration Suite**:
  - `npx tsc --noEmit` -> exit `0`
  - `npm run build` -> exit `0` (`dist/index.html` 2.18 kB, `dist/assets/index-DE9OcCqv.css` 25.74 kB, `dist/assets/three-D0oS3bq-.js` 513.86 kB, `dist/assets/index-DDtkD4-L.js` 515.25 kB; built in 1.20s, 120 modules)
  - `npx vitest run` -> `16` test files passed, `63/63` tests passed (4 integration files / 8 tests in `tests/integration/` + 12 unit files / 55 tests in `tests/unit/`).
- **Full E2E Browser Run (`tests/e2e/m2-full-loop.mjs`, `?testSeed=1337&testMode=1`, Chrome Headless)**:
  - `BUG-001`..`BUG-007` all **VERIFIED FIXED** (`docs/evidence/m2_emerald_island.png`, `docs/evidence/m2_silver_river.png`).
  - **End-to-End Loop Verified**:
    1. Main Menu -> New Game -> Tutorial (`H`) -> Pier T-Head traversal (`z = -18.47`, `y = 1.12`) & solid edge collision (`y = 1.12`).
    2. Fishing Mode (`F`) -> Camera angle toggle (`over_shoulder` <-> `side_action`) -> Cast (`Space`) -> Bite (`FishBite`) -> HookSet -> Tension Fight (`FishFighting`) -> Land -> Catch Result (`Cá Bống Nhật (Haze)`, `19.7 cm`, `0.22 kg`, `168 ¥`, `+40 EXP`) with **live 3D fish preview** (`has3DPreviewVisible: true`) -> Keep in Fish Bag.
    3. Fish Market -> Sold fish (`5.500 -> 5.668 ¥`, `fishBagCount: 1 -> 0`).
    4. Tackle Shop -> Bought rod `Cần Tập Sự Bến Cảng` (`5.668 -> 3.868 ¥`, `gearBagCount: 6 -> 7`).
    5. Inspected `inventory`, `equipment`, `quest_journal`, `encyclopedia`, `world_map`, `profile_skills`: `0` clipped, `0` overlaps.
    6. Pause Menu -> Save -> Full Page Reload -> Main Menu `Tiếp tục hành trình` -> Verified `3.868 ¥`, `level: 2`, `gearBagCount: 7` persisted.
    7. Map 02 (`silver_river`, bridge walk `y = 1.82`, `z = 6.28`) & Map 03 (`emerald_island`, dock walk `x = -14`, `y = 1.08`, `z = 0.44`) with clean per-map water shaders & sculpted sea stacks.
    8. Responsive layouts verified at `1280x720`, `1920x1080`, `2560x1440` (`0` clipped, `0` overlaps, top-right pills `30–39px` single-line).
    9. Zero JS console errors, zero uncaught page errors, zero log errors, zero 4xx/5xx network errors (`totalErrors: 0`).
