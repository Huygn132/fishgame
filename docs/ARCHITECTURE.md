# System Architecture (`docs/ARCHITECTURE.md`)

> **Project:** Fishing World: Legendary Angler  
> **Architecture Style:** Decoupled Pure-TypeScript Simulation & RPG Core + Three.js Renderer + EventBus Orchestration  

---

## 1. High-Level Design & Dependency Rules

Hệ thống được chia thành các tầng độc lập để **toàn bộ logic mô phỏng câu cá, RPG, kinh tế, lưu trữ và audio** có thể chạy và kiểm thử bằng Vitest (không cần WebGL/GPU), đồng thời kết nối sạch sẽ với lớp hiển thị Three.js và DOM UI.

### Quy tắc phụ thuộc (Dependency Boundaries)
1. **`src/core/` & `src/data/` (Foundation Layer):** Không import Three.js, DOM, hay module gameplay nào.
2. **`src/fishing/` (Headless Simulation):** Chỉ import từ `src/data/` và `src/core/`. Tuyệt đối không import `three` hoặc `window`/`document`.
3. **`src/rpg/`, `src/inventory/`, `src/equipment/`, `src/economy/`, `src/business/`, `src/quests/`, `src/npc/`, `src/save/` (Headless RPG & Persistence):** Thuần TypeScript, chỉ phụ thuộc `src/data/` và `src/core/` (trừ adapter IndexedDB/Storage).
4. **`src/audio/` (Procedural Web Audio):** Chỉ dùng Web Audio API (`AudioContext` có thể mock khi test) và `EventBusLike`.
5. **`src/engine/`, `src/world/`, `src/player/`, `src/assets/` (Three.js 3D Presentation Layer):** Render thế giới, nước, ánh sáng, nhân vật, cá và ngư cụ dựa trên telemetry & state.
6. **`src/ui/` & `src/styles/` (Vietnamese DOM UI Layer):** Đọc snapshot state và phát hành động qua bridge/callbacks, không chứa công thức kinh tế hay vật lý câu cá riêng.
7. **`src/game/GameCoordinator.ts` & `src/main.ts` (Composition Root):** Nối `SceneManager`, `GameCoordinator`, `FishingSimulation`, RPG/Save, `AudioManager`, và `UIManager` thông qua `EventBus`, `FishingBridge`, và `UiBridge`.

```mermaid
flowchart TD
    DATA["src/data/ (Types, Fish, Gear, Locations, Quests, Balance)"]
    CORE["src/core/ (EventBus, GameEvents)"]
    SIM["src/fishing/ (12-State FSM, Casting, Retrieve, Bite, Fight)"]
    RPG["src/rpg/, inventory/, economy/, quests/, save/"]
    AUDIO["src/audio/ (AudioManager, BGM, Ambient, SFX)"]
    UI["src/ui/ + src/styles/ (UIManager, HUD, Modals)"]
    WORLD["src/engine/, world/, player/, assets/ (Three.js)"]
    COORD["src/game/GameCoordinator.ts + src/main.ts"]

    DATA --> SIM
    DATA --> RPG
    DATA --> UI
    DATA --> WORLD
    CORE --> COORD
    CORE --> AUDIO
    CORE --> WORLD
    SIM --> COORD
    RPG --> COORD
    UI --> COORD
    WORLD --> COORD
    AUDIO --> COORD
```

---

## 2. Directory & Module Breakdown

### 2.1 `src/core/`
- `EventBus.ts`: Lớp `EventBus` (`on`, `once`, `off`, `emit`, `clear`) và singleton `gameEvents`.
- `GameEvents.ts`: Định nghĩa `GameEventMap` mạnh kiểu cho toàn bộ sự kiện liên module:
  - Engine: `engine:ready`, `engine:tick`, `engine:resize`
  - World: `world:locationChanged`, `world:environmentUpdated`
  - Player: `player:moved`, `player:interact`
  - Fishing: `fishing:stateChanged`, `fishing:cast`, `fishing:bite`, `fishing:caught`, `fishing:failed`
  - RPG & Save: `rpg:currencyChanged`, `rpg:expGained`, `rpg:questUpdated`, `save:completed`
  - Audio & UI: `audio:playSfx`, `audio:settingsChanged`, `ui:notification`

### 2.2 `src/data/`
- `types.ts`: Toàn bộ data contract chung (`FishSpecies`, `CaughtFish`, `RodDef`, `ReelDef`, `LineDef`, `LeaderDef`, `LureDef`, `SupportGearDef`, `LocationDef`, `FishingZoneDef`, `QuestDef`, `NpcDef`, `OrderDef`, `SkillDef`, `LevelTierDef`, `AchievementDef`, `BalanceConfig`).
- `balanceConfig.ts`: Hằng số cân bằng (`BALANCE_CONFIG`, `STARTER_STATE`, `LEVEL_TIERS`, `SKILLS`, `ACHIEVEMENTS`) và các hàm toán học thuần (`getExpToNextLevel`, `getSkillExpToNext`, `getLevelTier`, `calculateFishPriceJpy`, `calculateCatchExp`, `calculateGearRepairCost`, `calculateGearResaleValue`).
- `fishData.ts`: 24 loài cá (5 loài cốt lõi Cảng Xanh M1/M2 + 15 loài biển & Thần Ngư Long Vương + 4 loài nước ngọt Sông Bạc).
- `equipmentData.ts`: 10 Cần (`UL`–`XH`), 10 Máy, 9 Dây (`nylon`/`PE`), 4 Leader (`fluoro`), 15 Mồi (đủ 8 nhóm), 7 Phụ kiện hỗ trợ (`support`).
- `locationData.ts`: 3 bản đồ (`blue_harbor`, `silver_river`, `emerald_island`) cùng 9 vùng câu (`FishingZoneDef`).
- `questData.ts` & `npcData.ts`: 10 nhiệm vụ (tân thủ, tiến trình, mở khóa bản đồ, huyền thoại), 4 NPC, và 8 đơn hàng Nhà hàng *Bếp Biển Seto*.

### 2.3 `src/engine/`, `src/world/`, `src/player/`, `src/game/`
- `src/engine/SceneManager.ts`: Quản lý `WebGLRenderer`, `PerspectiveCamera`, `Scene`, `DirectionalLight`, `HemisphereLight`, `AmbientLight`, vòng lặp render `requestAnimationFrame`, hook cập nhật và resize.
- `src/world/`:
  - `WorldState.ts`: Kiểu trạng thái thế giới & môi trường.
  - `lightingAndStyle.ts`: `ART_PALETTE`, `TIME_PRESETS`, `computeAtmosphereState`, `applyAtmosphereToScene`, `configureShadowQuality`.
  - `CoastalWater.ts`: Mặt nước stylized low-poly có sóng theo gió, độ sâu và vòng sóng quăng mồi (`splashGroup`).
  - `BlueHarborWorld.ts`: Dựng cảng cá Cảng Xanh (cầu gỗ, đê chắn sóng, hải đăng 18m, tiệm ngư cụ, chợ cá, nhà hàng/bảng du hành, tàu thuyền, phao, các điểm tương tác `InteractableSpot`).
  - `CollisionSystem.ts`: Va chạm 2D/3D giúp nhân vật không đi xuyên vật cản hay rơi xuống biển.
  - `FishingZoneSystem.ts`: Phát hiện người chơi đang đứng ở vùng câu hợp lệ hướng ra mặt nước (`FishingZoneCheck`).
  - `EnvironmentController.ts`: Chu kỳ ngày/đêm, 4 thời tiết, thủy triều, hướng/tốc độ gió, nhiệt độ nước.
  - `FishingVisuals.ts`: Hiển thị dây câu, mồi và cá đang đấu trong thế giới 3D từ `FishingVisualTelemetry`.
- `src/player/`:
  - `PlayerController.ts`: Di chuyển WASD/Shift, tư thế câu, hook `replaceCharacterRig` / `replaceRodModel`.
  - `CameraRig.ts`: Camera quỹ đạo tự do + chuyển mượt sang Fishing Camera (nút `[C]` đổi 3 góc).
- `src/game/GameCoordinator.ts`: Kết nối World, Water, Player, Camera và định nghĩa `FishingBridge` & `UiBridge` để gắn `src/fishing/`, `src/rpg/`, `src/ui/`.

### 2.4 `src/fishing/` (Headless Fishing Simulation)
- `types.ts`: `FIXED_DT = 1/60`, `IRng`, `createSeededRng`, các profile tackle (`RodProfile`, `ReelProfile`, `LineProfile`, `LeaderProfile`, `LureProfile`) và telemetry.
- `dataAdapter.ts`: Chuyển đổi trực tiếp các định nghĩa từ `src/data/` sang profile mô phỏng (`adaptFishSpecies`, `adaptRod`, `adaptReel`, `adaptLine`, `adaptLeader`, `adaptLure`).
- `FishingStateMachine.ts`: FSM 12 trạng thái (`Idle` → `Preparing` → `Casting` → `LureInWater` ↔ `Retrieving` → `FishInterested` → `FishBite` → `HookSet` → `FishFighting` ↔ `LandingFish` → `Success` / `Failed`) với ma trận chuyển trạng thái nghiêm ngặt và khóa nhận thưởng `CatchResult` một lần duy nhất.
- `CastingPhysics.ts`: Tính tương thích tải mồi, lực quăng theo PE/Nylon, gió và kỹ năng `casting`.
- `RetrieveSystem.ts`: Phân loại 8 kỹ thuật thu dây và cập nhật độ sâu/chuyển động mồi.
- `BiteModel.ts`: Chấm điểm từng loài theo vị trí, độ sâu, thời gian, thủy triều, thời tiết, nhiệt độ nước, mồi, kỹ thuật, đàn cá mồi, độ hiếm và kỹ năng `fishing`.
- `FightPhysics.ts`: Mô phỏng lực kéo cá theo AI từng loài (nhảy, chúi đáy, bứt tốc, mài leader), phanh máy, lực căng dây, độ bền lưỡi và kiểm tra vợt.
- `FishingSimulation.ts`: Bộ điều phối bước cố định `step(dt, input)`.

### 2.5 `src/assets/` (Procedural 3D Models & Textures)
- `core/`: `AssetCache.ts`, `GeometryUtils.ts` (tái sử dụng geometry/material, dọn bộ nhớ).
- `textures/CanvasTextures.ts`: Sinh texture thủ tục bằng Canvas 2D.
- `characters/`: `AnglerBuilder.ts`, `AnglerAnimator.ts`, `NpcBuilder.ts`.
- `fish/`: `FishSpeciesCatalog.ts`, `FishBuilder.ts`, `FishAnimator.ts`, `BaitfishSchool.ts`.
- `gear/`: `RodBuilder.ts`, `ReelBuilder.ts`, `LureBuilder.ts`, `LineRenderer.ts`.

### 2.6 `src/audio/` (Procedural Web Audio)
- `AudioManager.ts`: Quản lý vòng đời `AudioContext` (autoplay unlock khi có tương tác người dùng), `bindEventBus()`, và chẩn đoán node.
- `AudioMixer.ts`: 4 kênh âm lượng (`master`, `music`, `ambient`, `sfx`) + `muted`, lưu vào `localStorage`.
- `AmbientEngine.ts`, `BgmEngine.ts`, `SfxEngine.ts`, `NoiseBufferGenerator.ts`: Tổng hợp sóng biển, sông, gió, mưa, hải âu, nhạc nền pentatonic Nhật Bản và hiệu ứng câu cá/UI hoàn toàn bằng Web Audio API.

### 2.7 `src/ui/` & `src/styles/` (Vietnamese UI)
- `styles/`: `tokens.css`, `base.css`, `hud.css`, `menus.css`.
- `UIManager.ts`: Điều phối các màn hình `UIScreenId` (19 màn hình định nghĩa trong `src/ui/types.ts`).
- Các module M1 đã có: `MainMenuScreen.ts`, `ExplorationHud.ts`, `FishingHud.ts`, `CatchResultModal.ts`, `PauseMenuModal.ts`, `SettingsModal.ts`, `TutorialModal.ts`, `ConfirmModal.ts`, `ToastNotifications.ts`, `TooltipManager.ts`, `localeVi.ts`.

### 2.8 RPG, Economy, Quests & Save Layer (Contracts in `src/data/` & `src/rpg/`, `inventory/`, `economy/`, `quests/`, `save/`)
- **Inventory & Equipment:** Lưu túi cá (`CaughtFish[]`), túi ngư cụ (`GearInstance[]`), loadout đang trang bị (`EquippedLoadout`), kiểm tra tương thích cần/máy/dây/mồi và trừ độ bền an toàn.
- **Shop & Fish Market & Restaurant Business:** Mua/bán/sửa ngư cụ; định giá cá qua `calculateFishPriceJpy`; xoay vòng biến động giá chợ (`[0.80, 1.35]`); giao cá hoàn thành `OrderDef` (đảm bảo `CaughtFish.sold` không bán trùng 2 lần).
- **Quests, RPG & Achievements:** Theo dõi tiến độ `QuestObjectiveDef`, cộng EXP nhân vật (`getExpToNextLevel`) và 5 kỹ năng (`getSkillExpToNext`), mở khóa bản đồ và thành tựu.
- **Save/Load:** Lưu qua IndexedDB (có bản sao dự phòng, kiểm tra schema/checksum khi Export/Import JSON, không ghi đè dữ liệu hợp lệ bằng dữ liệu hỏng).
