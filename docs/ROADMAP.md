# Development Roadmap (`docs/ROADMAP.md`)

> **Project:** Fishing World: Legendary Angler
> **Target:** Complete playable Stylized 3D Low-Poly Coastal Fishing RPG in TypeScript + Three.js

---

## Milestones Overview

### M0 — Architecture, Design Docs & Project Scaffold
- **Mục tiêu:** Thiết lập repo, `package.json` (Vite + TypeScript strict + Three.js + Vitest), cảnh 3D tối giản chạy được trên trình duyệt, `ART_BIBLE.md`, `GAME_DESIGN_DOCUMENT.md`, `ECONOMY_BALANCE.md`, `FISHING_SIMULATION.md`, `ASSET_MANIFEST.md`, `src/data/` contracts & report templates.
- **Tiêu chí hoàn tất:** `npx tsc --noEmit`, `npm run build`, preview trình duyệt không lỗi console, chụp ảnh màn hình M0.

### M1 — Vertical Slice: Core Fishing Loop at Blue Harbor
- **Mục tiêu:** Chơi được vòng lặp cốt lõi tại **Blue Harbor (Cảng Xanh)**: nhân vật 3D di chuyển trên cầu cảng, lại vùng câu hợp lệ, quăng cần (12-state FSM), thu dây, cá cắn, giật cần, đấu cá với HUD lực căng, kéo lên 5 loài cá cốt lõi (`aji`, `saba`, `iwashi`, `chinu`, `seabass`), xem Catch Result card, âm thanh Web Audio cơ bản và lưu/tải cơ bản.
- **Tiêu chí hoàn tất:** Unit tests cho `fishing` + `rpg/save` + `audio` pass; E2E browser test chạy được 1 lượt câu hoàn chỉnh.

### M2 — Blue Harbor Economy, Shop, Fish Market & Quests
- **Mục tiêu:** Hoàn thiện **Cảng Xanh** với đầy đủ công trình (Cầu cảng, Đê chắn sóng, Hải đăng, Tiệm Ngư Cụ, Chợ Cá, Nhà Hàng, Thuyền, NPCs); toàn bộ 19 màn hình UI tiếng Việt; Shop mua/bán/sửa/so sánh đồ; Chợ Cá biến động giá; Đơn hàng nhà hàng; Chuỗi nhiệm vụ Tân thủ & Mở khóa; IndexedDB Save/Load + Export/Import JSON.
- **Tiêu chí hoàn tất:** Chơi mượt chuỗi kiếm tiền từ 5,000 JPY, mua cần/mồi mới, hoàn thành đơn hàng và lưu/tải lại không mất dữ liệu.

### M3 — Full Content Expansion: 3 Maps, 24 Fish Species, 10 Rods/Reels, 15 Lures
- **Mục tiêu:** Mở rộng đầy đủ **Sông Bạc (Silver River)** và **Đảo Ngọc (Emerald Island)**; hoàn thiện tạo hình 3D thủ tục cho tất cả 24 loài cá, 10 cần (uốn cong động), 10 máy, 15 mồi; chu kỳ ngày/đêm, 4 kiểu thời tiết, thủy triều, đàn cá mồi và âm thanh môi trường thích ứng.
- **Tiêu chí hoàn tất:** Di chuyển qua lại cả 3 bản đồ, câu được cá nước ngọt ở Sông Bạc và cá biển sâu/Thần Ngư ở Đảo Ngọc.

### M4 — Polish, Progression Balance, Audio/Visual Juice & Achievements
- **Mục tiêu:** Hoàn thiện Bách khoa toàn thư cá (Fish Encyclopedia), Kỷ lục cá nhân, Thành tựu (Achievements), Bảng thông số (Statistics), hiệu ứng bọt nước/ánh sáng hoàng hôn/ban đêm đèn hải đăng, tối ưu FPS (instancing, geometry sharing, LOD/draw-call budgets) và chạy script cân bằng kinh tế `tools/balance/`.
- **Tiêu chí hoàn tất:** Đạt 60 FPS ổn định ở 1080p, không rò rỉ bộ nhớ GPU/Audio, UI sạch sẽ ở 1280x720, 1920x1080, 2560x1440.

### M5 — Final QA, E2E Verification & Launch Readiness
- **Mục tiêu:** Kiểm thử toàn diện (Unit + Integration + E2E Playwright/Chrome), khắc phục toàn bộ lỗi nghiêm trọng (`Critical`/`High`), hoàn thiện `START_GAME.bat`, `TEST_RESULTS.md`, `PERFORMANCE_REPORT.md` và xác nhận nghiệm thu cuối cùng.
- **Tiêu chí hoàn tất:** 0 console errors, toàn bộ test suite PASS, trải nghiệm chơi từ New Game tới mở bản đồ & đấu cá lớn mượt mà.
