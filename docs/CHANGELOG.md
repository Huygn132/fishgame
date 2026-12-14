# Changelog (`docs/CHANGELOG.md`)

Tóm tắt tiến trình phát triển theo từng Milestone của **Fishing World: Legendary Angler**.

---

## [0.1.0] — Release Candidate v0.1 (M0–M6 Complete, QA & Art Sign-Off PASSED)
### Added
- **3D Worlds & Travel:** `src/world/SilverRiverWorld.ts`, `src/world/EmeraldIslandWorld.ts`, `src/world/WorldManager.ts`, cùng props thủ tục trong `src/assets/props/RiverProps.ts` & `IslandProps.ts` (71/71 assets đạt ngưỡng polygon trong `ASSET_MANIFEST.md`).
- **Full Vietnamese UI (19 Screens):** `src/ui/RpgUiController.ts`, `InventoryModal.ts`, `EquipmentModal.ts`, `ShopModal.ts`, `FishMarketModal.ts`, `QuestJournalModal.ts`, `EncyclopediaModal.ts`, `WorldMapModal.ts`, `ProfileSkillsModal.ts`, `StatisticsModal.ts`, `AchievementsModal.ts`, `NpcDialogueModal.ts`, `CatchPreviewRenderer.ts` (xem cá 3D trực tiếp).
- **RPG, Economy & Save Core:** `RpgGameStore`, `SaveManager` (IndexedDB + backup recovery + Export/Import JSON), `OrderManager` (đơn hàng nhà hàng + quầy cá), `ShopManager`, `MarketManager`, `QuestManager`, `ProgressionManager`.
- **Audio & Atmosphere:** Ambient & BGM theo bản đồ (`Blue Harbor` D Yo, `Silver River` C Ritsu, `Emerald Island` E Dorian-pentatonic), Legendary catch fanfare, và `WATER_STYLE_BY_LOCATION` trong `lightingAndStyle.ts`.
- **Balance & Documentation:** `docs/ARCHITECTURE.md`, `docs/DECISION_LOG.md`, `docs/AGENT_PROGRESS.md`, `tools/balance/simulateProgression.ts`, `README.md`, `AGENTS.md`, `START_GAME.bat`.

### Changed / Fixed
- **Cân bằng kinh tế (`src/data/balanceConfig.ts`, `docs/ECONOMY_BALANCE.md`):** Chỉnh `levelExpBase = 55`, `levelExpExponent = 1.42`, `levelExpLinear = 30`, `fishWeightPriceExponent = 0.92` và áp dụng đường cong bão hòa Michaelis-Menten trong `src/fishing/BiteModel.ts` (nhịp cắn câu `4.51s–13.00s`).
- **Sửa toàn bộ lỗi QA (`BUG-001`..`BUG-007` VERIFIED FIXED):**
  - `BUG-001`: Thêm `favicon.svg` vào `index.html`.
  - `BUG-002`: Sửa va chạm union-rect trên bến cảng (`CollisionSystem.ts`) & loại phần thân cầu gỗ khỏi vùng câu quay (`BlueHarborWorld.ts`).
  - `BUG-003`: Điều chỉnh góc máy `side_action` (`CameraRig.ts`).
  - `BUG-004` & `BUG-007`: Thay đổi shader mặt nước `CoastalWater.ts` dùng uniform `uMapMode` (`0=blue_harbor`, `1=silver_river`, `2=emerald_island`) với hàm khoảng cách SDF mượt riêng từng bản đồ; nâng cấp núi đá/cột đá biển trên Đảo Ngọc (`EmeraldIslandWorld.ts`) & dãy núi nhiều lớp ở Cảng Xanh (`BlueHarborWorld.ts`).
  - `BUG-005`: Thêm khớp khuỷu tay/đầu gối trên `AnglerBuilder.ts`.
  - `BUG-006`: Chống xuống dòng HUD ở 1080p (`src/styles/hud.css`).
  - Hướng gắn cần câu: Chỉnh góc gắn `RodRig` sang `Math.PI * 0.72` (`PlayerController.ts`).

### Verified (Run #3 — 2026-12-14)
- `npx tsc --noEmit`: 0 errors; `npm run build`: 0 errors (1.20s, 120 modules); `npx vitest run`: 16/16 files, 63/63 tests PASS.
- `node tests/e2e/m2-full-loop.mjs`: exit 0 (`60.7 FPS` @ 720p, `60.8 FPS` @ 1080p, 0 console/page/network errors).

---

## [0.1.0-m1] — M1 Core Fishing Vertical Slice (Blue Harbor)
### Added
- Dựng Cảng Xanh (`BlueHarborWorld.ts`), nước ven biển (`CoastalWater.ts`), điều khiển nhân vật 3D (`PlayerController.ts`, `CameraRig.ts`), và `GameCoordinator.ts`.
- Mô phỏng câu cá 12 trạng thái (`src/fishing/`), bộ chuyển đổi `dataAdapter.ts`, và các bài unit test câu cá.
- Thư viện 3D thủ tục cho nhân vật, 24 loài cá, cần uốn cong, máy câu, 15 mồi, dây câu, NPC và công trình cảng (`src/assets/`).
- Âm thanh Web Audio API thủ tục (`src/audio/`) và UI cốt lõi tiếng Việt.

---

## [0.1.0-m0] — M0 Foundation, GDD & Scaffold
### Added
- `docs/GAME_DESIGN_DOCUMENT.md`, `docs/ECONOMY_BALANCE.md`, `docs/ROADMAP.md`, `docs/TASK_BOARD.md`, `docs/ART_BIBLE.md`, `docs/FISHING_SIMULATION.md`, `docs/ASSET_MANIFEST.md`.
- `src/data/` (`24` loài cá, `10` cần, `10` máy, `9` dây, `4` leader, `15` mồi, `7` phụ kiện, `3` bản đồ, `10` nhiệm vụ, `4` NPC, `8` đơn hàng).
- Scaffold Vite + strict TypeScript + Vitest + Three.js (`60.4 FPS` smoke check).
