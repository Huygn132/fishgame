# Bug Report — Fishing World: Legendary Angler

> Maintainer: `@verifier` (Independent QA & Verification)
> Policy: Every bug includes severity, owner `@name`, exact reproduction steps, expected vs. actual behavior, and verification evidence.

## Severity Definitions
- **Critical**: Crash, data loss/save corruption, progression blocker, infinite loop/exploit, blank screen.
- **High**: Core mechanic broken, broken UI layout overlapping controls, severe physics/collision issue, uncaught runtime error.
- **Medium**: Visual artifact, incorrect calculation/display, missing feedback/audio, minor state sync issue.
- **Low**: Polish, typo, minor alignment/spacing nit.

## Active Bugs

*(None — all 7 reported bugs verified fixed in Release Candidate v0.1.)*

---

## Resolved / Verified Fixed Bugs

### BUG-001 — Missing favicon link in `index.html` causes 404 network error
- **Severity**: Low -> **VERIFIED FIXED** (M1 Run #1 & RC v0.1 Run #3)
- **Fix**: `@ui-developer` linked `/assets/icons/favicon.svg` in `index.html`. Zero 4xx/5xx network errors.

### BUG-002 — Invisible collision gap blocks walking from Quay onto Main Pier, Pier T-Head, East Dock, and West Breakwater
- **Severity**: High -> **VERIFIED FIXED** (M1-M5 Run #2 & RC v0.1 Run #3)
- **Fix**: `@world-developer` updated `CollisionSystem.ts` with union-of-rects circular footprint validation + widened overlaps in `BlueHarborWorld.ts` (`>= 0.6m`).
- **Verification**: `tests/e2e/m2-full-loop.mjs` walked seamlessly from spawn `(0, 1.5, 13.8)` onto `main_pier_head` `(0, 1.12, -18.47)`, across `silver_river` arched bridge `(0, 1.82, 6.28)`, and onto `emerald_island` dock `(-14, 1.08, 0.44)` without falling into water.

### BUG-003 — `side_action` fishing camera clips the angler off the left viewport edge
- **Severity**: Medium -> **VERIFIED FIXED** (M1-M5 Run #2 & RC v0.1 Run #3)
- **Fix**: `@world-developer` adjusted `side_action` camera framing in `CameraRig.ts`.
- **Verification**: `docs/evidence/m2_fishing_side.png` frames full angler, rod, lighthouse, and forward water cleanly.

### BUG-004 — Hard rectangular depth-color seam in harbor water shader near breakwater
- **Severity**: Medium -> **VERIFIED FIXED** (M1-M5 Run #2 & RC v0.1 Run #3)
- **Fix**: `@world-developer` replaced the discontinuous ternary in `CoastalWater.ts` with a smooth SDF box distance for Blue Harbor.

### BUG-005 — Angler elbow joints show slight gap when bent in side-view fishing poses
- **Severity**: Low -> **VERIFIED FIXED** (M1-M5 Run #2 & RC v0.1 Run #3)
- **Fix**: `@asset-artist` added `char-elbow-cap` and `char-knee-cap` spheres in `AnglerBuilder.ts`.

### BUG-006 — Top-right Exploration HUD currency & button labels wrap to 2 lines at 1920x1080
- **Severity**: Low -> **VERIFIED FIXED** (M1-M5 Run #2 & RC v0.1 Run #3)
- **Fix**: `@ui-developer` added `white-space: nowrap; flex-shrink: 0` in `src/styles/hud.css`.
- **Verification**: `topRightWrap1080` pill heights `30–39px` single-line across `1280x720`, `1920x1080`, `2560x1440`.

### BUG-007 — `CoastalWater` Blue Harbor breakwater shallow-foam SDF renders as cyan/white rectangle on Emerald Island & Silver River
- **Severity**: Medium -> **VERIFIED FIXED** (RC v0.1 Run #3)
- **Fix**: `@world-developer` added `uMapMode` (`0=blue_harbor`, `1=silver_river`, `2=emerald_island`) in `CoastalWater.ts` + `GameCoordinator.ts` so each map evaluates its own shoreline/bank/island SDF.
- **Verification**: `docs/evidence/m2_emerald_island.png` and `docs/evidence/m2_silver_river.png` show smooth per-map water depth gradients with zero breakwater artifact, plus sculpted `buildCoastalCliffCluster` sea stacks on Emerald Island.
