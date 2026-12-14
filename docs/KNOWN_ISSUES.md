# Known Issues — Fishing World: Legendary Angler

> Maintainer: `@verifier` (Independent QA & Verification)

## Open / Accepted Limitations

1. **Headless WebGL Software Rasterizer (`ANGLE/SwiftShader`)**: Automated Chrome CDP E2E benchmarks run against software WebGL (`60 FPS` vsync-capped with `16.5–16.8ms` frame deltas); hardware GPU draw-call/triangle profiling at uncapped refresh rates can be inspected interactively via `START_GAME.bat`.
2. **E2E Suite Uses Direct Chrome CDP (`tests/e2e/*.mjs`)**: `package.json` includes `test:e2e: "playwright test"`, while independent browser E2E automation runs directly on Node 22 + Chrome DevTools Protocol (`tests/e2e/m2-full-loop.mjs`) without requiring Playwright binary downloads.
