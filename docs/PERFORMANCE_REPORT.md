# Performance Report — Fishing World: Legendary Angler

> Maintainer: `@verifier` (Independent QA & Verification)
> Target Hardware Baseline: 1080p @ 60 FPS (RTX 2070 / i5-12400F class), zero memory/audio node leaks over extended play.

## Benchmark Summary

| Milestone | Resolution | Scene / State | Avg FPS | Min / 1% Low FPS | Frame Time (ms) | Draw Calls | Triangles | JS Heap (MB) | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| M0 | 1280x720 | Basic Coastal 3D Scene (Chrome headless + ANGLE/SwiftShader) | 60.4 | N/A (1s sample) | ~16.6 | N/A | N/A | 5.74 | Baseline OK |
| M1 (Run #1) | 1280x720 | Blue Harbor Full Scene + Exploration HUD | 60.6 | N/A (15.1–18.3ms) | ~16.5 | TBD | TBD | 16.91 | PASS (60 FPS capped) |
| M1 (Run #1) | 1920x1080 | Blue Harbor Full Scene + Exploration HUD | 60.5 | N/A (16.4–16.8ms) | ~16.5 | TBD | TBD | 13.93 | PASS (60 FPS capped) |
| RC v0.1 (Run #3) | 1280x720 | Full 3-Map Switch + Fishing + Catch 3D Preview + Reload | 60.7 | N/A (16.5–16.8ms) | ~16.5 | TBD | TBD | 24.91 | PASS (60 FPS capped) |
| RC v0.1 (Run #3) | 1920x1080 | Blue Harbor Full Scene + Full HUD + Reload | 60.8 | N/A (16.6–16.8ms) | ~16.4 | TBD | TBD | 24.97 | PASS (60 FPS capped) |

---

## Detailed Profiling Notes

### RC v0.1 Run #3 Benchmark — 2026-12-14
- Measured in Chrome headless (ANGLE/SwiftShader) at the end of `tests/e2e/m2-full-loop.mjs` (after fishing catch, 3D catch preview, modal open/close cycles, IndexedDB save/reload, and switching across `blue_harbor` -> `silver_river` -> `emerald_island` -> `blue_harbor`):
  - `1280x720`: `85` frames in `1400.8ms` -> `60.7 FPS` (frame delta `16.5–16.8ms`), JS heap `24.91 MB`.
  - `1920x1080`: `73` frames in `1200.9ms` -> `60.8 FPS` (frame delta `16.6–16.8ms`), JS heap `24.97 MB`.
- Consistent 60 FPS cap with minimal frame variance (`0.2–0.3ms` jitter) and clean heap footprint across full gameplay and map transitions.
