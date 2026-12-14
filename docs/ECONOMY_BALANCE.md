# Economy & Progression Balance (`docs/ECONOMY_BALANCE.md`)

> Tài liệu này quy định toàn bộ công thức toán học cho kinh tế, giá cá, độ bền trang bị, đường cong EXP Lv 1–100, kỹ năng và đơn hàng kinh doanh. Tất cả hằng số được đồng bộ hóa 1-1 với `src/data/balanceConfig.ts`.

---

## 1. Bất Biến Kinh Tế (Strict Economic Invariants)

1. Tiền tệ (`JPY`) luôn là số nguyên `>= 0` (làm tròn `Math.floor` hoặc `Math.round` tùy giao dịch, tuyệt đối không âm).
2. Số lượng vật phẩm luôn `>= 0`; bán hoặc sử dụng không được vượt quá số lượng đang có.
3. Mỗi cá thể cá (`CaughtFish.uid`) chỉ được bán **một lần duy nhất** (`sold: true` hoặc xóa khỏi túi cá trong cùng một giao dịch nguyên tử).
4. Tổng tài sản khởi đầu: `5,000 JPY` + Bộ đồ khởi đầu (tổng giá trị thay thế ~`4,200 JPY`).

---

## 2. Công Thức Giá Cá (Fish Valuation & Market Fluctuation)

### Giá Gốc Cá Thể (Individual Base Value)
Mỗi loài có `basePricePerKg` (JPY/kg) và `rarity` (`common`, `uncommon`, `rare`, `epic`, `legendary`).
Giá bán tăng theo trọng lượng với hệ số cân bằng chống lạm phát ở cá đại dương (`exponent = 0.92`):

```text
rawWeightValue = basePricePerKg * (weightKg ^ 0.92)
```

### Hệ Số Nhân (Multipliers)
1. **Độ hiếm (`rarityMultiplier`):**
   - `common`: `1.00`
   - `uncommon`: `1.20`
   - `rare`: `1.45`
   - `epic`: `1.85`
   - `legendary`: `2.60`
2. **Chất lượng / Độ tươi (`qualityMultiplier`):**
   - `normal` (Thường — câu bằng cần yếu hoặc giữ lâu): `1.00`
   - `fresh` (Tươi ngon — mặc định khi mới câu lên): `1.15`
   - `trophy` (Hạng Vàng / Cỡ Lớn >= 85% maxWeight): `1.40`
   - `spoiled` (Giảm độ tươi — nếu giữ quá lâu không có thùng lạnh): `0.75`
3. **Biến động thị trường (`marketMultiplier`):**
   - Mỗi ngày game (hoặc khi làm mới phiên chợ), từng loài có hệ số cầu thị trường ngẫu nhiên có kiểm soát trong khoảng **`[0.80, 1.35]`** (trung bình `1.02`), với 2–3 loài được đánh dấu **"Đang Hot / Nhu Cầu Cao"** (`1.25–1.35`).
4. **Kỹ năng Kinh Doanh (`businessSkillBonus`):**
   - `+1.2%` mỗi cấp kỹ năng `business` (từ Lv 1 là `+0%`, Lv 50 là `+58.8%`):
   - `skillMultiplier = 1 + (businessLevel - 1) * 0.012`

### Giá Bán Cuối Cùng Tại Chợ Cá
```text
finalSellPriceJpy = Math.max(
  10,
  Math.round(rawWeightValue * rarityMultiplier * qualityMultiplier * marketMultiplier * skillMultiplier)
)
```

### Ví Dụ Kiểm Chứng Giá Cá (ở Business Lv 1, Market = 1.0, Fresh = 1.15)
- **Iwashi** (0.15 kg, base 600 JPY/kg, Common): `600 * (0.15^0.92) * 1.0 * 1.15 ≈ 120 JPY`
- **Aji** (0.45 kg, base 900 JPY/kg, Common): `900 * (0.45^0.92) * 1.0 * 1.15 ≈ 497 JPY`
- **Saba** (0.90 kg, base 1,050 JPY/kg, Common): `1050 * (0.90^0.92) * 1.0 * 1.15 ≈ 1,096 JPY`
- **Chinu** (1.80 kg, base 1,500 JPY/kg, Uncommon): `1500 * (1.80^0.92) * 1.2 * 1.15 ≈ 3,556 JPY`
- **Seabass** (4.00 kg, base 1,650 JPY/kg, Uncommon): `1650 * (4.00^0.92) * 1.2 * 1.15 ≈ 8,154 JPY`
- **Sawara** (5.00 kg, base 2,400 JPY/kg, Rare): `2400 * (5.00^0.92) * 1.45 * 1.15 ≈ 17,604 JPY`
- **Tuna** (50.0 kg, base 3,800 JPY/kg, Epic): `3800 * (50^0.92) * 1.85 * 1.15 ≈ 295,627 JPY`

---

## 3. Đơn Hàng Nhà Hàng & Kinh Doanh (Restaurant Orders)

- Nhà hàng *Bếp Biển Seto* (Đầu bếp Mei) mở tối đa **3 đơn hàng đang hoạt động** cùng lúc.
- Thưởng đơn hàng = `1.30x – 1.55x` tổng giá trị chợ cá trung bình của các con cá yêu cầu + Bonus EXP + Bonus uy tín/tiền tip theo kỹ năng `business` (`+1.5% / level`).
- Ví dụ:
  - Đơn Khởi Đầu: *3x Cá Nục Aji (>= 0.25kg)* → Thưởng `1,800 JPY` + `120 EXP`.
  - Đơn Tiệc Hải Sản: *2x Cá Tráp Đen Chinu + 1x Cá Vược Seabass (>= 3kg)* → Thưởng `24,000 JPY` + `650 EXP`.

---

## 4. Chi Phí Cửa Hàng, Sửa Chữa & Tiêu Hao (Sinks)

1. **Giá bán lại trang bị cũ (Gear Resale):** `50%` giá gốc nhân với tỉ lệ độ bền còn lại (`0.50 * basePrice * (durability / maxDurability)`).
2. **Chi phí sửa chữa (Repair Cost):**
   ```text
   missingRatio = (maxDurability - currentDurability) / maxDurability
   repairCost = Math.ceil(basePrice * 0.35 * missingRatio * discountFactor)
   ```
   Trong đó `discountFactor = Math.max(0.75, 1 - (businessLevel - 1) * 0.008)`.
3. **Chi phí tiêu hao (Consumables):**
   - Mồi giả (`metal_jig`, `minnow`, `vibration`, `popper`, `soft_lure`, `jighead`): Chỉ mất khi **đứt dây / đứt leader / mắc đá thất bại**.
   - Mồi sống & mồi đáy (`live_bait`, `bottom_bait`): Tiêu hao `1` đơn vị mỗi lần cá cắn hoặc sau 1 lần quăng thành công có cá chạm mồi.
   - Dây câu (`nylon`, `pe`) và `leader`: Hao mòn độ bền theo mỗi trận đấu cá; cần thay cuộn mới khi hết hoặc sửa/cắt đoạn mòn.
4. **Chi phí mở khóa bản đồ / nâng cấp lớn:**
   - **Sông Bạc (Silver River):** `8,000 JPY` (khi đạt Lv 8 & xong nhiệm vụ điều kiện).
   - **Đảo Ngọc (Emerald Island):** `25,000 JPY` (khi đạt Lv 20 & xong nhiệm vụ điều kiện).

### Nhịp Tiến Độ Kinh Tế Mục Tiêu (Pacing Targets)
- **0–15 phút đầu (Lv 1–4):** Câu 8–12 con Aji/Iwashi/Saba tại Cảng Xanh + xong 2 nhiệm vụ tân thủ → kiếm ~`6,000–9,000 JPY` → đủ mua Cần L (`7,500 JPY`), Máy 2500 (`6,800 JPY`), hoặc mồi Minnow/Metal Jig.
- **30–60 phút (Lv 5–10):** Săn Chinu & Seabass tại Đê Chắn Sóng → thu nhập ~`15,000–30,000 JPY/giờ` → Mở khóa Sông Bạc (`8,000 JPY`) và lên cấp **Ven biển**.
- **1.5–3 giờ (Lv 11–25):** Tích lũy `50,000–120,000 JPY` → Đầu tư bộ ML/M + Dây PE + Leader + Vé Đảo Ngọc (`25,000 JPY`).
- **4–8 giờ+ (Lv 26–100):** Mua cần H/XH (`95,000–220,000 JPY`), máy Big Game (`110,000–240,000 JPY`), săn Tuna & Thần Ngư Long Vương.

---

## 5. Đường Cong EXP (Levels 1–100)

Công thức EXP cần để lên từ cấp `L` sang `L + 1` (với `1 <= L < 100`):

```text
expToNextLevel(L) = Math.round(55 * Math.pow(L, 1.42) + 30 * L)
```

| Cấp Độ (L) | EXP Lên Cấp Tiếp | Tổng EXP Tích Lũy (đầu cấp L) | Danh Hiệu |
|---|---|---|---|
| Lv 1 → 2 | 85 | 0 | Nghiệp dư |
| Lv 5 → 6 | 691 | 1,158 | Nghiệp dư |
| Lv 8 → 9 | 1,294 | 3,811 | Nghiệp dư (Mở Sông Bạc) |
| Lv 10 → 11 | 1,747 | 6,621 | Nghiệp dư → Ven biển |
| Lv 20 → 21 | 4,471 | 35,779 | Ven biển (Mở Đảo Ngọc) |
| Lv 25 → 26 | 6,064 | 61,267 | Ven biển → Chuyên nghiệp |
| Lv 40 → 41 | 11,558 | 189,465 | Chuyên nghiệp → Thợ săn biển sâu |
| Lv 60 → 61 | 20,222 | 500,672 | Thợ săn biển sâu → Legendary Angler |
| Lv 99 → 100 | 40,482 | 1,661,385 (Lv 100 = 1,701,867) | Legendary Angler |

### EXP Nhận Được Khi Câu Cá
```text
catchExp = Math.round(fish.baseExp * (0.75 + 0.5 * normalizedWeightRatio) * qualityExpBonus * firstCatchBonus)
```
- `normalizedWeightRatio` nằm trong `[0, 1]` dựa trên vị trí trọng lượng trong `[minWeightKg, maxWeightKg]`.
- `qualityExpBonus`: `1.0` (normal), `1.1` (fresh), `1.35` (trophy).
- `firstCatchBonus`: `1.5` nếu là lần đầu câu được loài này (Encyclopedia First Catch).

### Công Thức EXP Kỹ Năng (5 Skills, Lv 1–50)
```text
skillExpToNext(skillLevel) = Math.round(60 * Math.pow(skillLevel, 1.45))
```
- `fishing`: Cộng khi có cá cắn câu & câu thành công.
- `casting`: Cộng mỗi cú quăng cần (thưởng thêm nếu đạt vùng Perfect Cast).
- `fighting`: Cộng theo thời gian & độ căng đấu cá thành công.
- `equipment`: Cộng khi sử dụng đúng mồi/tải trọng, sửa trang bị hoặc gắn leader phù hợp.
- `business`: Cộng khi bán cá ở Chợ Cá hoặc hoàn thành đơn hàng Nhà hàng.
