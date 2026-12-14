# Architecture & Design Decision Log (`docs/DECISION_LOG.md`)

Ghi lại các quyết định kỹ thuật và thiết kế quan trọng trong quá trình xây dựng **Fishing World: Legendary Angler** (M0–M5).

---

## DEC-001 — Chuẩn Hóa Môi Trường Node v22.12.0 (`C:\nvm\v22.12.0`)
- **Bối cảnh:** PATH mặc định trên máy phát triển trỏ tới Node v16.20.2, không tương thích với Vite 6 / Vitest 3.
- **Quyết định:** Chuẩn hóa mọi script build/test và `START_GAME.bat` ưu tiên prepend `C:\nvm\v22.12.0` vào `PATH`.
- **Hệ quả:** Giữ cấu hình ổn định không đụng tới môi trường hệ thống ngoài workspace.

## DEC-002 — Tách Biệt Tuyệt Đối Simulation & Presentation (Headless Pure TypeScript)
- **Bối cảnh:** Hệ thống câu cá 12 trạng thái và kinh tế/save rất dễ phát sinh lỗi trạng thái (bán trùng cá, nhận thưởng 2 lần, đứt dây không kiểm soát) nếu gắn chặt vào vòng lặp render Three.js.
- **Quyết định:** `src/data/`, `src/fishing/`, `src/rpg/`, `src/inventory/`, `src/equipment/`, `src/economy/`, `src/business/`, `src/quests/`, `src/npc/`, `src/save/` viết hoàn toàn bằng TypeScript thuần không phụ thuộc `three` hay DOM; giao tiếp với `src/world/` và `src/ui/` qua `EventBus`, `FishingBridge`, và `UiBridge`.
- **Hệ quả:** Toàn bộ logic cốt lõi kiểm thử được tức thì qua `npx vitest run` (~1.3s cho 15 file test).

## DEC-003 — Mô Hình Cắn Câu Michaelis-Menten Pool Saturation (`src/fishing/BiteModel.ts`)
- **Bối cảnh:** Khi chạy `tools/balance/simulateProgression.ts` ở M1, tổng điểm cộng tuyến tính của 6 loài tại Cầu Cảng Gỗ (`bh_wooden_pier`) tạo tốc độ cắn `4.65/s` (~`0.21s` đã có cá cắn), quá gấp và mất cảm giác chờ đợi.
- **Quyết định:** Áp dụng đường cong bão hòa Michaelis-Menten (`maxActiveRate = 0.24`, `halfSaturationScore = 4.5`) trong `evaluateBiteCandidates` để chuẩn hóa nhịp cắn câu theo từng vùng nước.
- **Hệ quả:** Thời gian chờ trung bình được đưa về khoảng vui nhộn chuẩn mục tiêu: Cảng Xanh `4.51s–5.75s`, Sông Bạc `6.55s`, Đảo Ngọc Vực Thẳm `13.00s`.

## DEC-004 — Cân Bằng Đường Cong EXP & Giá Cá Chống Lạm Phát (`src/data/balanceConfig.ts`)
- **Bối cảnh:** Mô phỏng Lv 1–30 ban đầu với `levelExpBase = 100, exponent = 1.55` và `fishWeightPriceExponent = 1.12` khiến người chơi cần tới 776 con cá mới lên Lv 20 trong khi tích lũy dư tới >5.4 triệu JPY.
- **Quyết định:** Điều chỉnh `levelExpBase = 55`, `levelExpExponent = 1.42`, `levelExpLinear = 30`, và `fishWeightPriceExponent = 0.92` (giữ nguyên `skillExpBase = 60`, `skillExpExponent = 1.45`).
- **Hệ quả:** Nhịp mở khóa Sông Bạc (Lv 8) và Đảo Ngọc (Lv 20) tự nhiên hơn, cân bằng tốc độ kiếm tiền mua cần MH/H/XH với tiến trình cấp độ.

## DEC-005 — Union-of-Rects Circular Footprint Collision (`src/world/CollisionSystem.ts`)
- **Bối cảnh:** Kiểm thử E2E M1 (`BUG-002`) phát hiện người chơi không thể đi từ bờ cảng (`quay`) sang cầu gỗ (`main_pier_steps`, `pier_head`, `east_dock`, `west_breakwater`) vì từng hình chữ nhật walkable bị thu nhỏ riêng lẻ theo `margin`, tạo dải khe chết ở chỗ tiếp giáp.
- **Quyết định:** Kiểm tra hình tròn chân nhân vật trên hợp (union) của tất cả vùng walkable và mở rộng phần chồng lấn giữa các bến/cầu cảng `>= 0.6m`.
- **Hệ quả:** Nhân vật di chuyển liền mạch qua mọi cầu cảng, đê chắn sóng, cầu gỗ và bãi cát mà không rơi xuống nước.

## DEC-006 — 100% Tài Nguyên 3D & Âm Thanh Thủ Tục (Zero Paid Assets)
- **Bối cảnh:** Không cài Blender và dự án yêu cầu không dùng tài nguyên/API trả phí bên ngoài.
- **Quyết định:** Xây dựng `src/assets/` với bộ sinh hình học low-poly Three.js, `CanvasTextures` và `SvgIconBank`, cùng `src/audio/` tổng hợp sóng biển/sông/gió/mưa/nhạc nền Yo-pentatonic bằng Web Audio API.
- **Hệ quả:** Dự án tự chứa 100%, bundle nhẹ, quản lý bộ nhớ qua `AssetCache` và `disposeObject3D`.

## DEC-007 — Sửa Hướng Gắn Cần & Khoảng Cách Mặt Nước (`PlayerController.ts`, `CoastalWater.ts`)
- **Bối cảnh:** Đánh giá mỹ thuật M1 phát hiện cần câu xoay ngược ra sau vai (`rotation.x = Math.PI * 0.34`) và mặt nước tạo vết cắt hình chữ nhật sắc cạnh gần đê chắn sóng (`BUG-004`).
- **Quyết định:** Đổi góc gắn `RodRig` sang `Math.PI * 0.72` để mũi cần hướng lên trên mặt nước và thay điều kiện ternary trong `CoastalWater.ts` bằng hàm khoảng cách SDF mượt quanh đê chắn sóng.
- **Hệ quả:** Tư thế cầm/kéo cần và độ sâu nước hiển thị tự nhiên hơn ở cả góc nhìn qua vai lẫn góc nhìn ngang.
