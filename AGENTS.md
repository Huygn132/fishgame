# Studio Agent Architecture & Ownership (`AGENTS.md`)

> Quy ước phân công vai trò và quyền sở hữu tệp cho dự án **Fishing World: Legendary Angler**.  
> Nguyên tắc cốt lõi: mỗi agent chỉ chỉnh sửa các tệp trong phạm vi sở hữu của mình để tránh xung đột khi phát triển song song.

---

## Agent Roles & File Ownership Matrix

| Agent | Role | Owned Files / Directories |
|---|---|---|
| `coordinator` | Tech Lead & Producer | Điều phối milestone, giải quyết phụ thuộc liên module, quản lý cổng nghiệm thu |
| `game-designer` | Game & Balance Designer | `docs/GAME_DESIGN_DOCUMENT.md`, `docs/ECONOMY_BALANCE.md`, `docs/ROADMAP.md`, `docs/TASK_BOARD.md`, `docs/ARCHITECTURE.md`, `docs/DECISION_LOG.md`, `docs/CHANGELOG.md`, `docs/PROJECT_STATE.md`, `docs/NEXT_SESSION.md`, `README.md`, `AGENTS.md`, `src/data/**`, `tools/balance/**` |
| `art-director` | Art Director | `docs/ART_BIBLE.md`, `src/world/lightingAndStyle.ts`, duyệt mỹ thuật trên screenshot |
| `world-developer` | World, Player & Engine Developer | `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `.gitignore`, `START_GAME.bat`, `index.html` (M0), `src/main.ts`, `src/core/**`, `src/engine/**`, `src/world/**` (trừ `lightingAndStyle.ts`), `src/player/**`, `src/game/**` |
| `fishing-engineer` | Core Fishing Simulation Engineer | `docs/FISHING_SIMULATION.md`, `src/fishing/**`, `tests/unit/fishing*.test.ts` |
| `asset-artist` | Procedural 3D Artist & Animator | `docs/ASSET_MANIFEST.md`, `src/assets/**`, `public/assets/**`, `tools/asset-generation/**` |
| `rpg-developer` | RPG, Economy, Quest & Save Engineer | `src/rpg/**`, `src/inventory/**`, `src/equipment/**`, `src/economy/**`, `src/business/**`, `src/quests/**`, `src/npc/**`, `src/save/**`, `tests/unit/rpg*.test.ts`, `tests/unit/save*.test.ts` |
| `ui-developer` | Vietnamese UI/UX Engineer | `src/ui/**`, `src/styles/**`, `index.html` (sau M0) |
| `audio-designer` | Procedural Web Audio Engineer | `src/audio/**`, `public/assets/audio/**`, `tests/unit/audio*.test.ts` |
| `verifier` | Independent QA & Performance Tester | `tests/integration/**`, `tests/e2e/**`, `docs/TEST_RESULTS.md`, `docs/BUG_REPORT.md`, `docs/KNOWN_ISSUES.md`, `docs/PERFORMANCE_REPORT.md`, `docs/evidence/**` |

---

## Environment & Engineering Rules

1. **Node.js Version:** Windows 11 cài mặc định Node v16 trên PATH hệ thống, nhưng dự án yêu cầu **Node v22.12.0** tại `C:\nvm\v22.12.0`. Luôn chạy `$env:PATH = "C:\nvm\v22.12.0;$env:PATH"` trước khi gọi `node`, `npm`, `npx`, `vite`, `vitest`.
2. **Headless Simulation Separation:** `src/fishing/**`, `src/rpg/**`, `src/inventory/**`, `src/economy/**`, `src/quests/**`, `src/save/**`, và `src/data/**` tuyệt đối không import `three` hoặc DOM UI trực tiếp, đảm bảo toàn bộ logic chạy được trong Vitest.
3. **Strict TypeScript:** `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noUncheckedIndexedAccess: true`.
4. **Zero Paid / External Assets:** Mọi model 3D, texture Canvas, icon SVG và âm thanh Web Audio API phải tự sinh thủ tục trong repo.
5. **Independent QA Gate:** Chỉ `@verifier` được phép ký xác nhận PASS cho một milestone sau khi tự chạy kiểm thử `tsc`, `build`, `vitest` và kiểm tra trình duyệt thực tế.
