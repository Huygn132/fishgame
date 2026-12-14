# Project State (`docs/PROJECT_STATE.md`)

> **Last Updated:** 2026-12-14  
> **Current Release:** **Release Candidate v0.1 (M0–M6 DONE — QA & Art Sign-Off PASSED)**

---

## 1. Trạng Thái Từng Phân Hệ

| Phân hệ | Đường dẫn | Trạng thái | Kết quả xác minh thực tế |
|---|---|---|---|
| **Game Design, Balance & Docs** | `src/data/**`, `tools/balance/**`, `docs/**`, `README.md`, `AGENTS.md` | **DONE** | Strict `tsc` 0 lỗi; `auditEconomy.ts` (`auditOk: true`) & `simulateProgression.ts` (`allChecksOk: true`) |
| **Core, Engine, World & Player** | `src/core/**`, `src/engine/**`, `src/world/**`, `src/player/**`, `src/game/**` | **DONE** | 3 bản đồ (`BlueHarborWorld`, `SilverRiverWorld`, `EmeraldIslandWorld`), `WorldManager`, `CollisionSystem` union-rect, `CoastalWater` per-map SDF |
| **Art Direction & Lighting** | `docs/ART_BIBLE.md`, `src/world/lightingAndStyle.ts` | **DONE (Signed Off)** | `@art-director` duyệt toàn bộ screenshot RC v0.1 Run #3 (bao gồm fix `BUG-007` & sculpted sea stacks) |
| **Fishing Simulation** | `src/fishing/**`, `tests/unit/fishing*.test.ts` | **DONE** | 12-state FSM thuần TS, 6/6 unit test files (27/27 tests) pass; nhịp cắn 4.51s–13.00s |
| **RPG, Economy, Quests & Save** | `src/rpg/`, `inventory/`, `equipment/`, `economy/`, `business/`, `quests/`, `npc/`, `save/` | **DONE** | 5/5 unit test files (21/21 tests) pass; chống bán trùng, chống nhận thưởng 2 lần, phục hồi IndexedDB/JSON |
| **Procedural 3D Assets** | `src/assets/**`, `public/assets/**` | **DONE** | 71/71 assets đạt ngưỡng polygon (`ASSET_MANIFEST.md`); 24 loài cá, 10 cần, 10 máy, 15 mồi, props & SVG icons |
| **Procedural Web Audio** | `src/audio/**`, `tests/unit/audio.test.ts` | **DONE** | Web Audio API không file ngoài; `tests/unit/audio.test.ts` 7/7 pass |
| **Vietnamese UI** | `src/ui/**`, `src/styles/**`, `index.html` | **DONE** | Toàn bộ 19 màn hình tiếng Việt + live 3D `CatchPreviewRenderer`, responsive `1280x720`, `1920x1080`, `2560x1440` |
| **QA & Performance Verification** | `tests/integration/**`, `tests/e2e/**`, `docs/TEST_RESULTS.md` | **DONE (PASSED)** | `@verifier` ký xác nhận RC v0.1 PASS (0 lỗi `BUG-001`..`BUG-007` mở) |

---

## 2. Kết Quả Kiểm Thử Xác Nhận Cuối Cùng (RC v0.1 Run #3 — 2026-12-14)

- **`npx tsc --noEmit`:** PASS (`0` lỗi).
- **`npm run build`:** PASS (`1.20s`, `120` modules; `dist/index.html` 2.18 kB, CSS 25.74 kB, Three chunk 513.86 kB, App chunk 515.25 kB).
- **`npx vitest run`:** PASS (`16/16` test files, `63/63` tests: 12 unit files / 55 tests + 4 integration files / 8 tests).
- **E2E Browser (`tests/e2e/m2-full-loop.mjs`, Chrome headless, `?testSeed=1337&testMode=1`):** PASS (exit `0`, `0` console/page/log/network errors):
  - Xác nhận sửa triệt để `BUG-001`..`BUG-007`.
  - Chạy trọn vòng lặp: Main Menu → New Game → Tutorial → Pier T-Head (`z=-18.47`) → Cast/Bite/Hook/Fight/Land → Catch Result với 3D preview `Cá Bống Nhật (Haze)` → Market sell (`5.500 → 5.668 ¥`) → Shop buy (`5.668 → 3.868 ¥`) → 6 màn hình RPG → Save → Reload → Continue (`3.868 ¥`, Lv2, 7 gear persisted) → Di chuyển sang Silver River & Emerald Island.
  - Responsive `1280x720`, `1920x1080`, `2560x1440`: `0` clipped, `0` overlaps.
- **Performance (`docs/PERFORMANCE_REPORT.md`):**
  - `1280x720`: `60.7 FPS` (frame delta `16.5–16.8ms`), JS heap `24.91 MB`.
  - `1920x1080`: `60.8 FPS` (frame delta `16.6–16.8ms`), JS heap `24.97 MB`.
