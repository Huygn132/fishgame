# Fishing World: Legendary Angler — Game Design Document (GDD)

> **Version:** 0.1.0 (M0 Baseline)
> **Genre:** Stylized 3D Low-Poly Fishing Simulation + RPG + Exploration + Business Management (Single-Player Web Game)
> **Tech Stack:** TypeScript (strict), Three.js, Vite, Web Audio API, IndexedDB
> **Primary UI Language:** Tiếng Việt (Vietnamese, with authentic Japanese coastal fishing terminology)
> **Currency:** JPY (¥ — Yên Nhật)

---

## 1. High Concept & Design Pillars

**Fishing World: Legendary Angler** đưa người chơi vào vai một cần thủ mới khởi nghiệp tại vùng duyên hải Nhật Bản lấy cảm hứng từ Osaka & vịnh Seto. Người chơi khám phá các địa điểm ven biển và sông ngòi bằng góc nhìn 3D tự do, làm chủ kỹ thuật câu cá dựa trên vật lý thực tế (chọn cần, máy, dây, mồi, kỹ thuật thu dây, thủy triều, thời tiết), bán cá tại Chợ Cá hoặc cung ứng đơn hàng cho Nhà hàng để phát triển sự nghiệp từ **Nghiệp dư** đến **Legendary Angler**.

### 4 Trụ Cột Thiết Kế
1. **Mô Phỏng Câu Cá Có Chiều Sâu Nhưng Vui Nhộn (Tactile & Fair Simulation):**
   - Vật lý quăng cần, lực căng dây, sức bền cá, phanh máy (drag), và hành vi đặc trưng từng loài (nhảy mặt nước như Seabass, cắn đứt dây như Sawara, kéo sâu bền bỉ như Tuna).
   - Nhịp độ chờ cá hợp lý cho game (10–35 giây khi chọn đúng mồi/địa điểm/kỹ thuật), không gây nhàm chán như chờ thực tế hàng giờ.
2. **Tiến Trình RPG & Trang Bị Rõ Ràng (Meaningful Gear & Skill Progression):**
   - 100 cấp độ chia thành 5 danh hiệu lớn, 5 nhánh kỹ năng chủ động cải thiện thông số thực tế.
   - Hệ thống ngư cụ đồng bộ: Cần (UL→XH), Máy, Dây chính (Nylon/PE), Dây ngọn (Fluorocarbon Leader), 15 loại mồi chuyên biệt, và Phụ kiện hỗ trợ (Vợt, Thùng lạnh, Máy dò cá).
3. **Kinh Tế & Kinh Doanh Hải Sản (Coastal Economy & Restaurant Orders):**
   - Thị trường cá biến động giá theo ngày/phiên; độ tươi, trọng lượng, độ hiếm ảnh hưởng giá bán.
   - Nhận đơn hàng trực tiếp từ Nhà hàng/Quán ăn ven cảng để kiếm lợi nhuận cao và danh tiếng.
4. **Không Gian Nhật Bản Ven Biển Ấm Áp (Cozy Stylized Japanese Coastline):**
   - 3 bản đồ đặc trưng với chu kỳ ngày/đêm, 4 kiểu thời tiết, thủy triều (Lên/Đỉnh/Xuống/Đáy) và luồng cá mồi sinh động.

---

## 2. Trạng Thái Khởi Đầu (Starting State)

Khi bắt đầu New Game, người chơi sở hữu:
- **Tiền mặt:** `5,000 JPY`
- **Cấp độ:** Level 1 (0 EXP), Danh hiệu: **Nghiệp dư**
- **Bản đồ mở khóa:** `blue_harbor` (Cảng Xanh / Blue Harbor — miễn phí)
- **Trang bị mặc định (Starter Loadout):**
  - **Cần:** `rod_harbor_ul` — Cần Tập Sự Bến Cảng (UL, 2.1m, tải mồi 2–12g)
  - **Máy:** `reel_starter_2000` — Máy Đứng Cơ Bản 2000 (Max Drag 3.5 kg)
  - **Dây chính:** `line_nylon_6lb` — Dây Nylon 6lb (2.7 kg, 100m)
  - **Dây ngọn (Leader):** Không có (tùy chọn mua thêm Fluorocarbon Leader khi săn cá răng sắc/cá lớn)
  - **Mồi khởi đầu:**
    - `lure_jighead_3g` x2 (Đầu Chì Mồi Mềm 3g)
    - `lure_soft_worm` x3 (Trùn Mềm Tự Nhiên)
    - `lure_live_shrimp` x3 (Tôm Sống Bến Cảng)
- **Kỹ năng:** Tất cả 5 kỹ năng bắt đầu ở Level 1 (`0` EXP kỹ năng).

---

## 3. Thế Giới & 3 Bản Đồ (Locations & Fishing Zones)

| ID | Tên Tiếng Việt | Cảm Hứng | Yêu Cầu Mở Khóa | Vùng Câu (Zones) |
|---|---|---|---|---|
| `blue_harbor` | **Cảng Xanh (Blue Harbor)** | Cảng Osaka & Đê chắn sóng Kansai | Mở sẵn (Lv 1, 0 JPY) | Cầu Cảng Gỗ (1.5–4m), Đê Chắn Sóng (4–9m), Cửa Hải Đăng (8–15m) |
| `silver_river` | **Sông Bạc (Silver River)** | Sông Yodogawa (ngọt & lợ cửa sông) | Lv 8 + Hoàn thành nhiệm vụ `q_unlock_silver_river` (hoặc phí thuyền 8,000 JPY) | Bờ Đá Hạ Lưu (nước lợ, 2–5m), Bãi Cát Trung Lưu (1.5–4m), Ghềnh Đá Thượng Nguồn (1–3.5m) |
| `emerald_island` | **Đảo Ngọc (Emerald Island)** | Đảo san hô & biển khơi Seto/Okinawa | Lv 20 + Hoàn thành nhiệm vụ `q_unlock_emerald_island` + Vé tàu 25,000 JPY | Rạn San Hô Nông (5–12m), Mũi Đá Biển Sâu (15–35m), Vực Thẳm Hải Lưu (30–60m) |

### Hệ Thống Thời Gian, Thời Tiết & Thủy Triều
- **Thời gian trong ngày:** Bình minh (`dawn` 05:00–07:59), Ban ngày (`day` 08:00–16:59), Hoàng hôn (`dusk` 17:00–19:29), Ban đêm (`night` 19:30–04:59). Một ngày game = ~24 phút thực tế (1 giờ game = 1 phút thực).
- **Thời tiết:** Nắng đẹp (`sunny`), Nhiều mây (`cloudy`), Mưa rào (`rain`), Sương mù (`fog`). Ảnh hưởng tầm nhìn, nhiệt độ nước, độ sâu cá ẩn nấp và tỉ lệ cắn câu của từng loài.
- **Thủy triều:** Triều lên (`rising`), Triều đỉnh (`high`), Triều xuống (`falling`), Triều kiệt (`low`) — chu kỳ 6 giờ game/pha. Triều lên & Triều xuống kích thích cá săn mồi hoạt động mạnh (+15%–25% tỉ lệ cắn câu).
- **Mùa:** Xuân (`spring`), Hạ (`summer`), Thu (`autumn`), Đông (`winter`) — luân chuyển mỗi 7 ngày game, ảnh hưởng loài hiếm và nhiệt độ nước.

---

## 4. Vòng Lặp Câu Cá Cốt Lõi (12-State FSM)

Hệ thống câu cá vận hành trên 12 trạng thái chuẩn (chi tiết vật lý xem `docs/FISHING_SIMULATION.md`):
1. `Idle` — Đứng/di chuyển tự do trên bản đồ.
2. `Preparing` — Vào tư thế câu tại vùng hợp lệ, kiểm tra tương thích cần/mồi.
3. `Casting` — Giữ chuột/phím Space nạp lực quăng (power bar + góc hướng), tính quỹ đạo bay theo sức gió & kỹ năng Casting.
4. `LureInWater` — Mồi chìm theo trọng lượng và mật độ nước, phát hiện tầng nước (`surface`, `mid`, `bottom`).
5. `Retrieving` — Người chơi thu dây với 8 kỹ thuật: `steady` (đều), `fast` (nhanh), `slow` (chậm), `stop_and_go` (dừng-kéo), `jigging` (nhấp đứng), `twitching` (giật nhẹ), `sink` (thả chìm), `rod_lift` (nâng cần).
6. `FishInterested` — Cá tiếp cận mồi (tín hiệu gợn sóng / rung nhẹ đầu cần / sonar).
7. `FishBite` — Cá táp mồi! Mở cửa sổ giật cần (`HookWindow`: 0.9s–1.8s tùy loài & kỹ năng).
8. `HookSet` — Người chơi giật cần đúng nhịp → Đóng lưỡi thành công (hoặc báo trượt: *Quá sớm!* / *Quá muộn!*).
9. `FishFighting` — Đấu cá thời gian thực: cân bằng lực kéo (Drag), lực căng dây (Line Tension 0–100%), độ cong cần, sức bền cá (Fish Stamina), khoảng cách và độ sâu. Cảnh báo khi lực căng >80% hoặc cá răng sắc làm mòn leader.
10. `LandingFish` — Cá kiệt sức về gần bờ (<3.5m); cá lớn vượt ngưỡng vợt cần trang bị Vợt (`landing_net`) để vớt thành công.
11. `Success` — Hiện thẻ chiến lợi phẩm (3D preview, chiều dài, cân nặng, độ hiếm, giá ước tính, EXP, huy hiệu Kỷ Lục Mới).
12. `Failed` — Đứt dây chính, đứt leader, tuột lưỡi hoặc hụt cú giật — giữ nguyên trạng thái an toàn, trả về `Idle` hoặc `Preparing`.

---

## 5. Hệ Thống Tiến Trình RPG & Kỹ Năng (Levels 1–100)

### 5 Cấp Bậc Danh Hiệu (Tiers)
| Cấp Độ | Danh Hiệu (VN) | Đặc Quyền & Cột Mốc |
|---|---|---|
| **Lv 1–10** | **Nghiệp dư** | Làm quen Cảng Xanh, mở khóa Shop cơ bản & Đơn hàng quán ăn nhỏ, mở Sông Bạc ở Lv 8. |
| **Lv 11–25** | **Ven biển** | Săn cá tầm trung (Seabass, Chinu, Tachiuo, Sagoshi), mở Đảo Ngọc ở Lv 20, dùng dây PE & Leader. |
| **Lv 26–40** | **Chuyên nghiệp** | Làm chủ Jigging & câu xa bờ, săn Sawara, Hamachi, Madai; mở khóa cần Heavy & đơn hàng nhà hàng lớn. |
| **Lv 41–60** | **Thợ săn biển sâu** | Đấu với Buri, Kanpachi, cá ngừ đại dương ở Vực Thẳm Hải Lưu; mở phụ kiện Sonar & Thùng lạnh cao cấp. |
| **Lv 61–100** | **Legendary Angler** | Săn Cá Ngừ Vây Xanh khổng lồ và Thần Ngư Long Vương (`ryujin_leviathan`), nhận danh hiệu Huyền Thoại. |

### 5 Nhánh Kỹ Năng (Skills — Lv 1 đến Lv 50)
1. **`fishing` — Cảm Nhận & Câu Cá:** +1.2% tỉ lệ cá cắn câu/cấp, +0.015s cửa sổ đóng lưỡi/cấp, tăng cơ hội gặp cá kích thước lớn (Big/Trophy).
2. **`casting` — Kỹ Thuật Quăng Cần:** +1.5% tầm quăng tối đa/cấp, giảm -1.5% độ lệch do gió/cấp, mở rộng vùng "Perfect Cast".
3. **`fighting` — Kỹ Thuật Kéo Cá:** +1% lực kéo hiệu quả mà không tăng căng dây/cấp, giảm -1.2% hao mòn dây khi cá giãy/cấp.
4. **`equipment` — Kiến Thức Ngư Cụ:** Giảm -1.5% hao mòn độ bền cần & máy/cấp, tăng hiệu quả sửa chữa, giảm tỉ lệ rối/tuột nút thắt leader.
5. **`business` — Kinh Doanh & Thương Lượng:** +1.2% giá bán cá tại Chợ Cá/cấp, +1.5% thưởng đơn hàng Nhà hàng/cấp, giảm -0.8% giá mua & sửa tại Cửa hàng ngư cụ (tối đa -25%).

---

## 6. Danh Sách 24 Loài Cá (v0.1 Complete Roster)

### 5 Loài Cốt Lõi Cảng Xanh (M1/M2 Core)
1. `aji` — **Cá Nục Nhật (Aji)** | Common | 0.15–0.8 kg | Cảng Xanh | Thích Jighead, Soft Lure, ban đêm gần đèn cảng.
2. `saba` — **Cá Thu Nhật (Saba)** | Common | 0.3–1.5 kg | Cảng Xanh | Bơi nhanh theo đàn tầng giữa, thích Metal Jig & Sabiki/Minnow.
3. `iwashi` — **Cá Mòi (Iwashi)** | Common | 0.05–0.25 kg | Cảng Xanh | Cá mồi tầng mặt, dễ câu cho người mới.
4. `chinu` — **Cá Tráp Đen (Chinu)** | Uncommon | 0.6–3.5 kg | Cảng Xanh, Sông Bạc (cửa sông) | Kéo bứt tốc ngắn sát đáy, thích Bottom Bait & Tôm sống.
5. `seabass` — **Cá Vược Nhật (Suzuki)** | Uncommon | 1.2–8.5 kg | Cảng Xanh, Sông Bạc (hạ lưu) | Nhảy lên mặt nước lắc đầu! Thích Minnow & Vibration lúc hoàng hôn/đêm.

### 14 Loài Mở Rộng Ven Biển & Biển Sâu + 1 Thần Ngư Huyền Thoại
6. `kasago` — **Cá Mú Đá Đỏ (Kasago)** | Common | 0.25–1.4 kg | Cảng Xanh, Đảo Ngọc | Sống khe đá đáy, thích Soft Lure & Jighead.
7. `mebaru` — **Cá Nhồng Đá Mắt Lớn (Mebaru)** | Uncommon | 0.2–1.1 kg | Cảng Xanh, Đảo Ngọc | Ăn đêm tầng giữa-đáy, thích Soft Lure nhỏ.
8. `kisu` — **Cá Đục Nhật (Kisu)** | Common | 0.1–0.45 kg | Cảng Xanh | Bãi cát nông ban ngày, thích Bottom Bait.
9. `haze` — **Cá Bống Nhật (Haze)** | Common | 0.05–0.3 kg | Cảng Xanh, Sông Bạc | Đáy cát bùn, dễ cắn Bottom Bait.
10. `karei` — **Cá Bơn Phải (Karei)** | Uncommon | 0.4–2.5 kg | Cảng Xanh | Nằm đáy sâu, nặng ì, thích Bottom Bait.
11. `hirame` — **Cá Bơn Vĩ (Hirame)** | Rare | 1.0–7.5 kg | Cảng Xanh (Hải đăng), Đảo Ngọc | Phục kích tầng đáy, thích Live Bait & Soft Lure lớn.
12. `tachiuo` — **Cá Hố Bạc (Tachiuo)** | Rare | 0.8–4.2 kg | Cảng Xanh (đêm), Đảo Ngọc | Răng sắc nhẹ (mòn leader), thích Metal Jig & Vibration ban đêm.
13. `sagoshi` — **Cá Thu Ngừ Nhỏ (Sagoshi)** | Uncommon | 0.7–2.8 kg | Cảng Xanh, Đảo Ngọc | Lao nhanh tầng mặt-giữa, thích Metal Jig & Minnow thu nhanh.
14. `sawara` — **Cá Thu Vạch (Sawara)** | Rare | 2.5–9.0 kg | Đảo Ngọc | **Răng cực sắc — làm mòn Leader nhanh nếu không dùng Fluorocarbon dày!**
15. `hamachi` — **Cá Cam Nhỏ (Hamachi)** | Rare | 2.0–6.5 kg | Đảo Ngọc, Cảng Xanh (cửa hải đăng hiếm) | Chạy đường dài mạnh mẽ, thích Metal Jig & Popper.
16. `buri` — **Cá Cam Lớn (Buri)** | Epic | 6.0–16.0 kg | Đảo Ngọc (biển sâu) | Sức kéo bùng nổ, cần máy H/XH & dây PE 30lb+.
17. `kanpachi` — **Cá Cam Vằn (Kanpachi)** | Epic | 5.0–18.0 kg | Đảo Ngọc (biển sâu) | Lặn chúi đáy cực mạnh, thử thách Jigging chuyên nghiệp.
18. `madai` — **Cá Tráp Đỏ (Madai)** | Rare | 1.5–10.0 kg | Đảo Ngọc | Biểu tượng may mắn Nhật Bản, kéo giật nhịp nhàng.
19. `tuna` — **Cá Ngừ Vây Xanh (Kuromaguro)** | Epic | 20.0–95.0 kg | Đảo Ngọc (Vực Thẳm Hải Lưu) | Sức bền khổng lồ, đòi hỏi cần XH, máy Big Game, dây PE 50lb+, Vợt đại.
20. `ryujin_leviathan` — **Thần Ngư Long Vương (Ryūjin's Sovereign)** | Legendary | 45.0–140.0 kg | Đảo Ngọc (Vực Thẳm Hải Lưu — Đêm/Bình minh/Mưa hoặc Sương mù) | Cá huyền thoại hư cấu mang vảy ngọc lục bảo phát sáng; kết hợp nhảy mặt nước + chạy đáy + sức bền siêu hạng.

### 4 Loài Nước Ngọt Đặc Trưng Sông Bạc (Silver River Freshwater Roster)
21. `oikawa` — **Cá Suối Oikawa** | Common | 0.05–0.2 kg | Sông Bạc | Tầng mặt ghềnh nước chảy, thích Soft Lure siêu nhỏ & mồi đáy nhỏ.
22. `ayu` — **Cá Hương Ayu** | Uncommon | 0.1–0.45 kg | Sông Bạc | Đặc sản sông Yodogawa, thích Minnow nhỏ & Live Bait.
23. `koi` — **Cá Chép Sông (Koi)** | Uncommon | 1.5–9.0 kg | Sông Bạc | Kéo nặng lì, thích Bottom Bait.
24. `namazu` — **Cá Trê Sông Nhật (Namazu)** | Rare | 1.8–11.0 kg | Sông Bạc (đêm/mưa) | Săn mồi tầng đáy ban đêm, thích Popper mặt nước hoặc Bottom Bait.

---

## 7. Trang Bị, NPC, Nhiệm Vụ & Kinh Doanh

- **10 Cần câu** trải dài từ `UL` (Siêu nhẹ) đến `XH` (Siêu nặng), mỗi cần quy định `lureWeightMinG`–`lureWeightMaxG`, `maxLineLb`, `maxDurability`.
- **10 Máy câu** (`spinning` và `baitcasting` / `offshore`) với `maxDragKg`, `gearRatio`, `lineCapacityM`, `retrieveSpeedMultiplier`.
- **Dây câu & Leader:** 4 loại `Nylon` (độ co giãn tốt, rẻ), 5 loại `PE` (bền cao, ít giãn, quăng xa), 4 loại `Fluorocarbon Leader` (chống răng cá & va đá).
- **15 Mồi câu:** Đủ 8 nhóm `metal_jig`, `minnow`, `vibration`, `popper`, `soft_lure`, `jighead`, `live_bait`, `bottom_bait`.
- **Phụ kiện hỗ trợ (`support`):** Vợt cá (`landing_net` Cỡ Vừa & Đại), Thùng giữ tươi (`cooler` giúp giữ chất lượng cá), Máy dò cá (`sonar`), Đá mài lưỡi (`hook_sharpener`), Hộp mồi (`tackle_box`).
- **4 NPC chính:**
  1. `npc_kenji` — **Chú Kenji** (Người gác hải đăng & Thầy hướng dẫn tại Cảng Xanh — giao nhiệm vụ Tân thủ & Mở khóa).
  2. `npc_haruka` — **Chị Haruka** (Chủ Tiệm Ngư Cụ *Kansai Tackle* — bán & sửa cần/máy/dây/mồi).
  3. `npc_takahashi` — **Ông Takahashi** (Thương lái Chợ Cá Cảng Xanh — thu mua cá lẻ/sỉ theo giá thị trường).
  4. `npc_mei` — **Đầu bếp Mei** (Chủ Nhà Hàng *Bếp Biển Seto* — đặt hàng cá tươi theo yêu cầu với thưởng cao & nhiệm vụ kinh doanh).
