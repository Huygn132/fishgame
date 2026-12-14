# Next Session & Handoff Guide (`docs/NEXT_SESSION.md`)

> Hướng dẫn nhanh cho phiên làm việc tiếp theo sau **Release Candidate v0.1 (M0–M6 DONE)**.

---

## 1. Trạng Thái Hiện Tại

Release Candidate v0.1 đã đạt cả hai cổng nghiệm thu độc lập từ `@verifier` (Run #3 PASS: `tsc` 0, `npm run build` 1.20s, `vitest` 16/16 files / 63/63 tests, E2E full loop exit 0, `60.7–60.8 FPS`, `BUG-001`..`BUG-007` đã đóng) và `@art-director` (duyệt toàn bộ screenshot 3 bản đồ và UI).

---

## 2. Khởi Chạy Nhanh Để Chơi Thử (Playtest)

- **Windows 1-Click:** Nhấp đúp [`START_GAME.bat`](../START_GAME.bat) (tự dùng Node v22 tại `C:\nvm\v22.12.0` và mở `http://localhost:5173/`).
- **Hoặc PowerShell:**
```powershell
$env:PATH = "C:\nvm\v22.12.0;$env:PATH"
npm run dev
```

---

## 3. Lệnh Kiểm Chứng Hồi Quy (Regression Commands)

```powershell
$env:PATH = "C:\nvm\v22.12.0;$env:PATH"
npx tsc --noEmit
npm run build
npx vitest run
node tests/e2e/m2-full-loop.mjs
```

---

## 4. Gợi Ý Phát Triển Tiếp Cho v0.2 (Future Ideas)

1. Mở rộng thêm thuyền câu khơi điều khiển được ở Đảo Ngọc hoặc giải đấu câu cá theo mùa (Seasonal Fishing Tournament).
2. Bổ sung thêm slot lưu trữ thủ công (multi-slot save UI) và tùy chọn chụp ảnh chiến lợi phẩm (Photo Mode).
3. Giữ nguyên kiến trúc headless tách biệt (`src/data/`, `src/fishing/`, `src/rpg/`, `src/save/`) và chạy lại `tools/balance/simulateProgression.ts` + `npx vitest run` sau mọi thay đổi cân bằng.
