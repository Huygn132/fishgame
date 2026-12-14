# Fishing World: Legendary Angler

> **Trò chơi mô phỏng câu cá 3D Low-Poly phong cách duyên hải Nhật Bản kết hợp RPG, Khám phá & Kinh doanh hải sản**  
> Ngôn ngữ giao diện chính: **Tiếng Việt** • Nền tảng: Web (TypeScript + Three.js + Vite)

---

## Tổng Quan (Overview)

**Fishing World: Legendary Angler** đưa người chơi khởi nghiệp từ một tay câu tập sự với `5,000 JPY` và bộ cần cơ bản tại **Cảng Xanh (Blue Harbor)** — vùng cảng lấy cảm hứng từ Osaka. Bạn có thể tự do đi lại trên cầu cảng, đê chắn sóng, nói chuyện với NPC, nhận đơn hàng từ Nhà hàng, bán cá tại Chợ Cá, nâng cấp ngư cụ và mở khóa **Sông Bạc (Silver River)** cùng **Đảo Ngọc (Emerald Island)** để chinh phục **24 loài cá** từ cá bến cảng tới Cá Ngừ Vây Xanh và **Thần Ngư Long Vương**.

### Tính Năng Chính
- **Hệ thống mô phỏng câu cá 12 trạng thái (12-State FSM):** Quăng cần theo lực & hướng gió, 8 kỹ thuật thu dây (`steady`, `slow`, `fast`, `stop_and_go`, `jigging`, `twitching`, `sink`, `rod_lift`), mô hình cá cắn câu đa nhân tố (thời gian, thủy triều, thời tiết, nhiệt độ nước, độ sâu, mồi), đóng lưỡi theo nhịp, đấu cá (lực căng dây, phanh Drag, nhảy mặt nước, mài Leader) và vớt vợt cá lớn.
- **3 Bản đồ 3D Low-Poly & Môi trường động:** `blue_harbor` (Cảng Xanh), `silver_river` (Sông Bạc), `emerald_island` (Đảo Ngọc) với chu kỳ ngày/đêm, 4 kiểu thời tiết (`sunny`, `cloudy`, `rain`, `fog`), thủy triều 4 pha và đàn cá mồi.
- **Tiến trình RPG & Kinh doanh:** Cấp độ 1–100 (5 danh hiệu), 5 kỹ năng (`fishing`, `casting`, `fighting`, `equipment`, `business`), 10 cần (`UL`–`XH`), 10 máy câu, 9 dây chính (`Nylon`/`PE`), 4 dây ngọn `Fluorocarbon Leader`, 15 loại mồi, 7 phụ kiện hỗ trợ, Chợ Cá biến động giá, 8 mẫu đơn hàng Nhà hàng, 10 nhiệm vụ, Thành tựu và Bách khoa toàn thư 24 loài cá.
- **100% Tài nguyên thủ tục (Zero Paid Assets):** Mô hình 3D Three.js + texture Canvas 2D + biểu tượng SVG + âm thanh & nhạc nền pentatonic Nhật Bản tổng hợp bằng Web Audio API.
- **Lưu trữ bền vững:** IndexedDB (`SaveManager`) hỗ trợ lưu tự động (Autosave), bản sao lưu phục hồi lỗi và Export/Import JSON.

---

## Yêu Cầu Hệ Thống (System Requirements)

- **Hệ điều hành:** Windows 10/11 (hoặc macOS/Linux có Node.js)
- **Node.js:** **v22.12.0+** (trên máy phát triển cài sẵn tại `C:\nvm\v22.12.0`)
- **Trình duyệt:** Chrome / Edge phiên bản mới hỗ trợ WebGL 2.0, Web Audio API và IndexedDB

---

## Cài Đặt & Khởi Chạy (Setup & Run)

### Chạy nhanh trên Windows
Nhấp đúp vào [`START_GAME.bat`](START_GAME.bat) — script sẽ tự ưu tiên dùng `C:\nvm\v22.12.0`, chạy `npm install` nếu thiếu `node_modules`, khởi chạy server ở cổng `5173` và mở trình duyệt tới `http://localhost:5173/`.

### Chạy thủ công bằng dòng lệnh (PowerShell)
```powershell
$env:PATH = "C:\nvm\v22.12.0;$env:PATH"
npm install
npm run dev
```

### Các lệnh kiểm tra & build
```powershell
npm run typecheck   # Kiểm tra TypeScript (tsc --noEmit)
npm run build       # Typecheck + Vite production build (dist/)
npm run preview     # Xem trước bản build production
npm test            # Chạy Vitest unit & integration tests (vitest run)
```

---

## Hướng Dẫn Điều Khiển (Controls)

### Khám phá (Exploration Mode)
- **`W / A / S / D`**: Di chuyển trên cầu cảng / bờ sông / đảo
- **`Shift`**: Chạy nhanh
- **Chuột / Kéo chuột**: Xoay góc nhìn camera 3D
- **`E`**: Tương tác với NPC (Chú Kenji, Chị Haruka, Ông Takahashi, Đầu bếp Mei) hoặc Bảng Du Hành
- **`F`**: Vào / Thoát chế độ câu cá (khi đứng tại vùng câu hợp lệ hướng ra mặt nước)
- **`I` / `J` / `B` / `M` / `H` / `Esc`**: Mở Túi đồ / Nhiệm vụ / Bách khoa cá / Bản đồ thế giới / Hướng dẫn / Tạm dừng

### Câu cá (Fishing Mode)
- **`Space` hoặc Chuột trái (nhấn giữ -> thả)**: Nạp lực và quăng cần (vùng vàng 82–96% cho cú quăng chuẩn nhất)
- **Chuột trái (giữ)**: Thu dây; nhả ra để dừng (`Stop & Go` / thả chìm)
- **Chuột phải**: Giật / nhấp cần (`Jigging` / `Twitching`)
- **`Space` hoặc Chuột trái (khi báo CÁ TÁP MỒI)**: Đóng lưỡi (`HookSet`) trong thanh thời gian vàng
- **`Q` / `E` (khi đang đấu cá)**: Giảm / Tăng lực phanh máy (`Drag`) để kiểm soát lực căng dây
- **`C`**: Chuyển đổi 3 góc camera câu cá

---

## Cấu Trúc Thư Mục & Tài Liệu

- `src/data/` — Data contracts (`types.ts`), bảng cá (`fishData.ts`), ngư cụ (`equipmentData.ts`), bản đồ (`locationData.ts`), nhiệm vụ (`questData.ts`), NPC & đơn hàng (`npcData.ts`), công thức cân bằng (`balanceConfig.ts`)
- `src/fishing/` — Mô phỏng câu cá thuần TypeScript (12-state FSM, vật lý quăng/kéo/cắn câu)
- `src/rpg/`, `src/inventory/`, `src/equipment/`, `src/economy/`, `src/business/`, `src/quests/`, `src/npc/`, `src/save/` — Logic RPG, kinh tế, nhiệm vụ và lưu trữ IndexedDB
- `src/world/`, `src/player/`, `src/engine/`, `src/game/` — Thế giới 3D Three.js, nước, thời tiết, va chạm, điều khiển nhân vật & `GameCoordinator`
- `src/assets/` — Thư viện tạo hình 3D thủ tục & SVG icons
- `src/audio/` — Hệ thống âm thanh thủ tục Web Audio API
- `src/ui/`, `src/styles/` — 19 màn hình giao diện tiếng Việt & CSS responsive
- `docs/` — GDD, Kiến trúc, Kinh tế, Art Bible, Mô phỏng câu cá, Nhật ký quyết định & Báo cáo QA
