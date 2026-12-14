# Swarm Task Board (`docs/TASK_BOARD.md`)

> Bảng theo dõi phân công và trạng thái các module theo Milestone.  
> **Trạng thái hiện tại:** **Release Candidate v0.1 (M0–M6 DONE — QA & Art Sign-Off PASSED)**

## Ownership Matrix

| Role / Agent | Owned Directories & Files | Core Responsibility |
|---|---|---|
| `@game-designer` | `docs/GAME_DESIGN_DOCUMENT.md`, `docs/ECONOMY_BALANCE.md`, `docs/ROADMAP.md`, `docs/TASK_BOARD.md`, `docs/ARCHITECTURE.md`, `docs/DECISION_LOG.md`, `docs/CHANGELOG.md`, `docs/PROJECT_STATE.md`, `docs/NEXT_SESSION.md`, `docs/AGENT_PROGRESS.md`, `README.md`, `AGENTS.md`, `src/data/**`, `tools/balance/**` | Thiết kế game, công thức cân bằng, chuẩn hóa TypeScript data schemas & toàn bộ dữ liệu cá/đồ/bản đồ/nhiệm vụ |
| `@art-director` | `docs/ART_BIBLE.md`, `src/world/lightingAndStyle.ts` | Định hướng mỹ thuật Low-Poly Nhật Bản, bảng màu, ánh sáng, nước, UI aesthetic, duyệt chất lượng hình ảnh |
| `@world-developer` | `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html` (M0), `src/main.ts`, `src/core/**`, `src/engine/**`, `src/world/**` (trừ `lightingAndStyle.ts`), `src/player/**`, `src/game/**`, `START_GAME.bat` | Scaffold M0, EventBus, SceneManager, 3 bản đồ, nhân vật điều khiển 3D, ngày/đêm/thời tiết/thủy triều |
| `@fishing-engineer` | `docs/FISHING_SIMULATION.md`, `src/fishing/**`, `tests/unit/fishing*.test.ts` | Mô phỏng vật lý câu cá thuần TS (12-state FSM, quăng, thu dây, cắn câu, giật, đấu cá, vợt) |
| `@asset-artist` | `docs/ASSET_MANIFEST.md`, `src/assets/**`, `public/assets/**`, `tools/asset-generation/**` | Tạo hình 3D thủ tục (người chơi, NPC, 24 loài cá, cần uốn cong, máy, mồi, kiến trúc cảng/sông/đảo, icon SVG) |
| `@rpg-developer` | `src/rpg/**`, `src/inventory/**`, `src/equipment/**`, `src/economy/**`, `src/business/**`, `src/quests/**`, `src/npc/**`, `src/save/**`, `tests/unit/rpg*.test.ts`, `tests/unit/save*.test.ts` | Kho đồ, Trang bị, Cửa hàng, Chợ cá, Đơn hàng nhà hàng, Nhiệm vụ, EXP/Kỹ năng, Thành tựu, Save/Load IndexedDB |
| `@ui-developer` | `src/ui/**`, `src/styles/**`, `index.html` (sau M0) | Toàn bộ 19 màn hình UI tiếng Việt, HUD câu cá, thẻ chiến lợi phẩm, responsive 720p/1080p/1440p |
| `@audio-designer` | `src/audio/**`, `public/assets/audio/**`, `tests/unit/audio*.test.ts` | Âm thanh Web Audio API thủ tục (sóng biển, gió, mưa, kéo máy, phanh rít, nhạc nền Nhật Bản) |
| `@verifier` | `tests/integration/**`, `tests/e2e/**`, `docs/TEST_RESULTS.md`, `docs/BUG_REPORT.md`, `docs/KNOWN_ISSUES.md`, `docs/PERFORMANCE_REPORT.md`, `docs/evidence/**` | Kiểm thử độc lập, Playwright/Chrome E2E, báo lỗi, kiểm tra hiệu năng & nghiệm thu từng milestone |

---

## Milestone Checklist

### M0 — Foundation & Contracts — [DONE]
- [x] `docs/GAME_DESIGN_DOCUMENT.md`, `docs/ECONOMY_BALANCE.md`, `docs/ROADMAP.md`, `docs/TASK_BOARD.md`, `docs/ARCHITECTURE.md` (`@game-designer`)
- [x] `src/data/types.ts`, `balanceConfig.ts`, `fishData.ts`, `equipmentData.ts`, `locationData.ts`, `questData.ts`, `npcData.ts` (`@game-designer`)
- [x] `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, basic 3D scene (`@world-developer`)
- [x] `docs/ART_BIBLE.md` & `src/world/lightingAndStyle.ts` (`@art-director`)
- [x] `docs/FISHING_SIMULATION.md` (`@fishing-engineer`)
- [x] `docs/ASSET_MANIFEST.md` (`@asset-artist`)
- [x] M0 Audio architecture (`@audio-designer`)
- [x] M0 RPG/Save architecture (`@rpg-developer`)
- [x] M0 UI plan (`@ui-developer`)
- [x] M0 Build & Browser Verification PASS (`@verifier`)

### M1 — Core Fishing Vertical Slice (Blue Harbor) — [DONE]
- [x] Blue Harbor docks, fishing zones, player movement, union-rect collision & camera (`@world-developer`)
- [x] 12-state Fishing FSM & 5 core species (`aji`, `saba`, `iwashi`, `chinu`, `seabass`) (`@fishing-engineer`)
- [x] Procedural angler, starter rod/reel/lures, 24 fish meshes, coastal props, SVG icons (`@asset-artist`)
- [x] Main Menu, Exploration HUD, Fishing HUD, Catch Result Card, Controls Tutorial (`@ui-developer`)
- [x] Procedural SFX, Ambient & BGM + Save/Load & RPG core (`@audio-designer`, `@rpg-developer`)
- [x] M1 Browser E2E & Visual Art Review PASS (`BUG-001`..`BUG-006` fixed & verified) (`@verifier`, `@art-director`)

### M2 — Economy, Shop, Market, Quests & Full UI — [DONE]
- [x] Pure-TS Shop, Fish Market, Restaurant Orders, Quests, IndexedDB Save/Load + 21 unit tests (`@rpg-developer`)
- [x] Fishing edge cases & all 24 species fight profile tests (`@fishing-engineer`)
- [x] Full 19 Vietnamese UI screens + 3D `CatchPreviewRenderer` wired to `RpgGameStore` (`@ui-developer`, `@world-developer`)

### M3 — 3 Maps, 24 Fish Species, Full Gear & Dynamic Environment — [DONE]
- [x] Silver River & Emerald Island 3D worlds + `WorldManager` + per-map `CoastalWater` `uMapMode` SDF (`@world-developer`)
- [x] Silver River & Emerald Island procedural props (`RiverProps.ts`, `IslandProps.ts`) (`@asset-artist`)
- [x] Atmosphere & water presets for all 3 maps (`@art-director`)
- [x] All 24 fish species, 10 rods, 10 reels, 15 lures, support gear integrated end-to-end

### M4 — Balance, Encyclopedia, Polish & Optimization — [DONE]
- [x] Balance & Lv 1–30+ progression/bite-rate simulator (`tools/balance/auditEconomy.ts`, `tools/balance/simulateProgression.ts`) (`@game-designer`)
- [x] Fish Encyclopedia, Achievements, Records, Statistics UI (`@ui-developer`)
- [x] Performance verified (`60.7–60.8 FPS`) & Art Director visual sign-off (`@art-director`, `@verifier`)

### M5 & M6 — Final QA, Docs & Release Candidate v0.1 — [DONE]
- [x] Full regression suite: `tsc` (0), `build` (120 modules, 1.20s), `vitest` (16/16 files, 63/63 tests), `m2-full-loop.mjs` PASS (`@verifier`)
- [x] `START_GAME.bat`, `README.md`, `AGENTS.md`, `docs/DECISION_LOG.md`, `docs/CHANGELOG.md`, `docs/PROJECT_STATE.md`, `docs/NEXT_SESSION.md`, `docs/AGENT_PROGRESS.md` (`@world-developer`, `@game-designer`)
