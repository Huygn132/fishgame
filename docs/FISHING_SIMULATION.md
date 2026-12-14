# Fishing Simulation Specification (`docs/FISHING_SIMULATION.md`)

**Project:** Fishing World: Legendary Angler  
**Owner:** `@fishing-engineer`  
**Status:** M0 Specification (Decoupled Headless Pure-TypeScript Simulation)

---

## 1. Architectural Principles

1. **Zero Rendering / DOM Coupling:**  
   All modules under `src/fishing/` MUST be pure TypeScript with **no imports** from `three`, DOM APIs (`window`, `document`), or Web Audio. The simulation runs deterministically via a fixed timestep (`FIXED_DT = 1 / 60` s, with an accumulator pattern for variable frame deltas).
2. **Telemetry-Driven Rendering & UI:**  
   Every tick produces/updates an immutable or read-only snapshot (`FishingTelemetry`) containing everything `src/world/`, `src/player/`, `src/ui/`, and `src/audio/` need:
   - FSM state & state timer
   - Rod bend (`0..1`), rod tip angle/flex direction
   - Line tension (`0..1` normalized to weakest link), absolute tension (kgf / N), line out (m), slack state
   - Lure 3D position (`{ x, y, z }` in local fishing frame: `x` lateral, `y` elevation/depth where `0` is water surface and `< 0` is underwater, `z` forward distance from angler), velocity, active retrieve technique, lure depth layer
   - Fish 3D position (`{ x, y, z }`), heading, stamina (`0..1`), jump height (`>= 0`), airborne flag, headshake intensity, species ID
   - Hook window progress (`0..1`), hook stability (`0..1`), leader integrity (`0..1`)
   - Active warning cues (near-snap tension, leader abrasion, hook slip / slack line, low spool)
   - Final `CatchResult` (on `Success`) or `FailureDetails` (on `Failed`)
3. **Seeded / Injectable RNG:**  
   All randomness flows through an injectable `IRng` interface (`next(): number` in `[0, 1)`) so unit tests are 100% deterministic and reproducible.

---

## 2. 12-State Finite State Machine (FSM)

### 2.1 States

| # | State | Purpose |
|---|-------|---------|
| 1 | `Idle` | Angler is in fishing mode (or standing at spot) with rod ready, not charging a cast. |
| 2 | `Preparing` | Charging cast power / aiming cast direction and angle; validating tackle & water zone. |
| 3 | `Casting` | Lure is airborne following ballistic + wind trajectory toward water target. |
| 4 | `LureInWater` | Lure has splashed down and is sinking / resting stationary in water. |
| 5 | `Retrieving` | Player is actively retrieving or working the lure (Steady, Fast, Slow, Stop & Go, Jigging, Twitching, Rod Lift). |
| 6 | `FishInterested` | A nearby fish has locked onto the lure and is approaching / inspecting / nipping. |
| 7 | `FishBite` | Fish strikes the lure; hook-set reaction window is open. |
| 8 | `HookSet` | Player triggered hook-set within the valid window; brief impact/settle transition (`~0.35s`) resolving hook penetration into `FishFighting`. |
| 9 | `FishFighting` | Active tug-of-war: fish AI runs/dives/jumps vs. player drag, reeling, rod pumping. |
| 10 | `LandingFish` | Fish is within landing range (`<= LANDING_DISTANCE_M`) and stamina/control allows landing; checks landing net requirement for large fish. |
| 11 | `Success` | Catch finalized! Emits unique `CatchResult` once; prevents duplicate reward/sell grants. |
| 12 | `Failed` | Attempt ended without catch (snap, leader break, hook slip, early/late hook-set, spooked, net missing, aborted). |

### 2.2 Strictly Validated State Transition Matrix

Any transition not explicitly listed below is **rejected** (throws or returns `{ ok: false, reason: 'INVALID_TRANSITION' }` in strict validator; never silently mutates into an illegal state).

| From State | Allowed Next States | Trigger / Guard |
|---|---|---|
| `Idle` | `Preparing` | Player starts cast charge (valid tackle equipped & facing valid fishing zone). |
| `Preparing` | `Casting` | Player releases cast with `charge >= MIN_CAST_CHARGE`. |
| `Preparing` | `Idle` | Player cancels cast before release. |
| `Casting` | `LureInWater` | Lure `y <= waterLevel` inside valid water bounds. |
| `Casting` | `Failed` | Lure lands out of water bounds (land/obstacle snag) or cast aborted. |
| `LureInWater` | `Retrieving` | Player applies reel/rod action (`reelInput > 0` or `rodAction !== 'none'`). |
| `LureInWater` | `FishInterested` | Bite model rolls an approach while lure is idle/sinking. |
| `LureInWater` | `Idle` | Lure retrieved all the way back to rod tip (`distance <= RETRIEVE_END_M`) or player cancels/reels out cleanly. |
| `Retrieving` | `LureInWater` | Player stops reeling/action (`Stop & Go` pause or free sink). |
| `Retrieving` | `FishInterested` | Bite model triggers fish interest. |
| `Retrieving` | `Failed` | Player triggers hook-set prematurely with no fish biting (`too_early`), or line snags/breaks. |
| `Retrieving` | `Idle` | Lure reaches shore/rod tip (`distance <= RETRIEVE_END_M`) without a catch. |
| `FishInterested` | `FishBite` | Approach timer completes & lure remains attractive (no spook). |
| `FishInterested` | `Retrieving` | Fish loses interest (`interestTimeout`) or spooks mildly without aborting retrieve. |
| `FishInterested` | `LureInWater` | Fish loses interest while lure is stationary. |
| `FishInterested` | `Failed` | Player yanks hook too early during inspection (`too_early` -> fish spooked) or retrieves out. |
| `FishBite` | `HookSet` | Player triggers `hookSet()` while `biteTimer <= hookWindowDuration`. |
| `FishBite` | `Failed` | `biteTimer > hookWindowDuration` (`too_late`) or player drops line/cancels. |
| `HookSet` | `FishFighting` | `hookSetTimer >= HOOKSET_SETTLE_SEC` and hook stability > 0. |
| `HookSet` | `Failed` | Immediate snap on extreme over-drag shock or defective hook stability <= 0. |
| `FishFighting` | `LandingFish` | `fish.distance <= LANDING_DISTANCE_M` AND (`fish.stamina <= LANDING_STAMINA_RATIO` OR `fish.tiredForLanding`). |
| `FishFighting` | `Failed` | `line_snap`, `leader_break`, `hook_slip`, `spool_empty`, or explicit `cutLine()`. |
| `LandingFish` | `Success` | `landingComplete()` — automatic/prompted lift for small fish, or landing net used when `requiresNet === true`. |
| `LandingFish` | `FishFighting` | Fish surges back out beyond `LANDING_ESCAPE_DISTANCE_M` before net/lift completes. |
| `LandingFish` | `Failed` | Net required (`weight >= NET_WEIGHT_KG || length >= NET_LENGTH_CM`) and player attempts bare lift (`net_required`), or line/leader/hook breaks. |
| `Success` | `Idle` | `reset()` / `acknowledgeResult()` after catch is recorded. |
| `Failed` | `Idle` | `reset()` / `acknowledgeResult()` after failure feedback is read. |

### 2.3 Anti-Exploit & Integrity Invariants

1. **No Double-Catch:** `CatchResult` is generated **at most once** upon entering `Success`, stamped with a unique `catchId` and `recorded: false` flag managed by an explicit `claimCatchResult()` guard (subsequent calls return `null`).
2. **No Catching Out of State:** `Success` can ONLY be reached from `LandingFish`, which can ONLY be reached from `FishFighting`, which can ONLY be reached from `HookSet` -> `FishBite`. Calling `landFish()` or `claimCatchResult()` in any other state is strictly rejected.
3. **No Selling Uncaught Fish:** Only `CatchResult` objects produced from a verified `Success` transition carry a valid `catchId` + `verified: true` signature for `src/rpg/` inventory addition.
4. **Reset Gate:** Once in `Success` or `Failed`, no cast or reel input can re-enter gameplay until `acknowledgeResult()` / `reset()` transitions back to `Idle`.

---

## 3. Tackle Compatibility & Effective Stats

The simulation consumes equipment definitions (`RodSpec`, `ReelSpec`, `LineSpec`, `LeaderSpec`, `LureSpec`, `SupportGear`) and computes derived effective ratings:

- **Lure Weight Match (`weightMatchFactor`):**
  - Optimal range: `[rod.lureWeightMinG, rod.lureWeightMaxG]` -> `1.0`.
  - Underweight (`lureG < minG`): ratio down to `0.65` (reduced cast loading & feel).
  - Overweight (`lureG > maxG`): ratio down to `0.60` + rod overload stress (`overloadRisk > 0` increases rod-snap / cast accuracy penalty).
- **Line & Leader Effective Breaking Strength:**
  - `mainLineStrengthKg = line.strengthKg * (line.durability / 100)`
  - `leaderStrengthKg = leader ? leader.strengthKg * (leader.integrity / 100) : mainLineStrengthKg`
  - `knotEfficiency` (default `0.90`, boosted by `equipmentKnowledge` skill up to `0.98`).
  - `weakestLinkKg = min(mainLineStrengthKg, leaderStrengthKg) * knotEfficiency`
  - **PE vs Nylon:**
    - `PE` has lower diameter per kg -> higher cast distance (`1.18x`) and low stretch (`0.95` sensitivity, faster hook-set response, slightly sharper tension spikes).
    - `Nylon` has higher stretch -> lower cast distance (`0.92x`), better shock absorption (`+12%` shock damping against sudden jumps/headshakes).
- **Skill Modifiers (`PlayerSkills` 0..100):**
  - `casting`: `+0.25%` max distance & `+0.4%` accuracy per level.
  - `fishing`: `+0.3%` bite attraction & `+0.25%` hook window forgiveness per level.
  - `fighting`: `+0.25%` drag control & hook stability preservation per level.
  - `equipmentKnowledge`: boosts knot efficiency (`0.90 -> 0.98`) and reduces gear wear.

---

## 4. Casting Physics

### 4.1 Charge & Launch Parameters

During `Preparing`:
- `charge` ramps from `0` to `1` over `1.4s` (optionally oscillating/sweet-spot at `0.85..0.98` for bonus accuracy, clamped at `1.0`).
- `aimYawRad`: horizontal aim angle relative to dock forward (`-PI/3 .. +PI/3`).
- `launchElevationRad`: default `~38°` (`0.663 rad`), adjustable within `20°..55°`.

### 4.2 Initial Velocity Calculation

```
baseSpeed = rod.castPower * (0.45 + 0.55 * charge)
lineFactor = line.type === 'PE' ? 1.15 : 0.94
weightFactor = computeLureWeightMatch(rod, lure)
skillFactor = 1 + skills.casting * 0.0025
windAlignment = dot(castDir2D, windDir2D)

v0 = baseSpeed * lineFactor * weightFactor * skillFactor * lure.aerodynamics
vx0 = v0 * cos(launchElevationRad) * sin(aimYawRad)
vy0 = v0 * sin(launchElevationRad)
vz0 = v0 * cos(launchElevationRad) * cos(aimYawRad)
```

### 4.3 Ballistic Step (`FIXED_DT`)

With gravity `g = 9.81 m/s²`, quadratic air drag `kDrag` (scaled by lure aerodynamics & line thickness), and wind acceleration `aWind`:
```
vRel = velocity - windVelocity
aDrag = -kDrag * |vRel| * vRel
accel = { x: aDrag.x, y: -g + aDrag.y, z: aDrag.z }
velocity += accel * dt
position += velocity * dt
```
- **Water Impact (`position.y <= 0`):**
  - `splashIntensity = clamp(abs(velocity.y) * lure.weightG / 400, 0.1, 1.0)`
  - High splash scares nearby shallow shy fish briefly (e.g. Chinu) unless using a Popper/topwater lure, while attracting predatory surface feeders.
  - Transitions `Casting -> LureInWater` (or `Failed` if outside water zone / snag).

---

## 5. Retrieve Techniques & Lure Motion

In `LureInWater` and `Retrieving`, the simulation tracks reel speed (`0..1`), rod twitch/jerk/lift inputs, pause duration, and lure sink rate.

### 5.1 Supported Techniques

| Technique ID | Detection / Input Pattern | Depth Behavior | Motion Signature |
|---|---|---|---|
| `sink` | No reel, no rod input | Sinks at `lure.sinkRateMps * (1 - waterDrag)` until `spotDepth` | Vertical drop; attracts bottom/mid-water fish on the fall. |
| `steady` | Continuous reel `0.35..0.65` | Holds `lure.targetDepthM` +/- slight lift | Smooth swimming wobble; versatile for Seabass, Saba, Hamachi. |
| `slow` | Continuous reel `0.10..0.34` | Sinks slowly while advancing | Subtle finesse crawl; ideal for Aji, Mebaru, Kisu, Chinu. |
| `fast` | Continuous reel `0.66..1.00` | Rises toward upper column | High flash/vibration; ideal for Sawara, Sagoshi, Saba, Tuna. |
| `stop_and_go` | Alternating `reel > 0.25` (`0.6..2.0s`) and pause (`0.5..2.0s`) | Rises on reel, flutters down on pause | Triggers reaction strikes on pause/restart (Seabass, Hirame, Chinu). |
| `jigging` | Periodic rod lift/jerk (`yank`) + sink pause | Sawtooth vertical darting (`+0.8m` up, flutter down) | Strong attraction for mid/deep predators (Hamachi, Buri, Tachiuo, Madai). |
| `twitching` | Rapid short rod twitches while slow/medium reeling | Erratic side-to-side darting (`x` oscillation) | Topwater/minnow reaction trigger (Seabass, Popper/Minnow). |
| `rod_lift` | Sustained upward rod tilt (`rodPitch > 0.5`) | Pulls lure upward quickly without fast reel | Clears bottom obstacles / raises fish near surface. |

---

## 6. Fish Bite Probability Model

The simulation evaluates bite probability every `BITE_EVAL_INTERVAL = 0.25s` (or continuously scaled by `dt`) while in `LureInWater` or `Retrieving`.

### 6.1 Pacing Design Goal

- **Fun arcade-sim pacing:** When using an appropriate lure/depth/technique in an active zone, a player should reliably get interest/bites within **5 to 22 seconds** (never empty 3-minute real-life waits), while mismatched lures/depths take noticeably longer or attract only opportunistic species.
- A soft **engagement pity curve** gently ramps encounter probability after `14s` of active well-worked retrieve with zero interest, ensuring responsive gameplay while preserving gear/technique advantage.

### 6.2 Bite Rate Formula

For each candidate species `S` present at the current `locationId` and `zone`:

```
score(S) =
    baseEncounterRate(S)
  * timeOfDayMatch(S, env.timeOfDay)       // 0.25 .. 1.45
  * tideMatch(S, env.tideState)            // 0.60 .. 1.35
  * weatherMatch(S, env.weather)           // 0.70 .. 1.30
  * waterTempMatch(S, env.waterTempC)      // 0.30 .. 1.25
  * depthMatch(S, lure.y, zone.depthM)     // 0.05 .. 1.40
  * lureTypeMatch(S, lure.type)            // 0.15 .. 1.50
  * lureColorMatch(S, lure.color, env)     // 0.75 .. 1.25
  * lureSizeMatch(S, lure.weightG)         // 0.35 .. 1.25
  * techniqueMatch(S, activeTechnique)     // 0.30 .. 1.50
  * baitfishBonus(zone.hasBaitfish)        // 1.00 or 1.35
  * rarityWeight(S.rarity)                 // Common 1.0 .. Legendary 0.06
  * skillBonus(skills.fishing)             // 1.00 .. 1.30
```

- **Hazard / Per-Tick Probability:**  
  `lambda = sum(score(S)) * pacingMultiplier`  
  `pTick = 1 - exp(-lambda * dt)`
- When triggered, weighted sampling picks species `S` proportional to `score(S)` and transitions to `FishInterested`.

### 6.3 `FishInterested` -> `FishBite`

- A fish spawns at `approachDistance = 1.5m .. 4.5m` behind the lure and swims toward it.
- During `FishInterested` (`0.8s .. 2.4s`):
  - **Shy / finesse species** (e.g. Chinu, Kisu, Aji) may perform 1–2 **test nibbles** (`isNibble = true`, subtle rod tip tap + telemetry cue) before committing.
  - **Aggressive predators** (e.g. Seabass, Sawara, Hamachi, Tuna) rush and commit directly.
  - If the player jerks `hookSet()` during a nibble (`FishInterested`), it triggers `Failed` with reason `too_early` ("Giật cần quá sớm! Cá chỉ mới rỉa mồi.").
  - If lure depth/technique stays compatible, transitions to `FishBite`.

---

## 7. Hook-Set Timing Window & Failure Feedback

When entering `FishBite`:
- `hookWindowDuration = species.hookWindowSec * (1 + skills.fishing * 0.0025) * lureHookFactor`
  - Fast/nervous strikers (e.g. Aji, Kisu, Chinu): `0.70s .. 1.05s`
  - Standard predators (e.g. Seabass, Saba, Hamachi): `1.00s .. 1.45s`
  - Heavy/slow gulp (e.g. Karei, Hirame, Tuna): `1.20s .. 1.75s`
- **Sweet Spot:** `20% .. 75%` of `hookWindowDuration` yields a **Perfect Hook Set** (`initialHookStability = 1.0`, minor stun `-8%` fish stamina). Early/late valid edge yields **Good Hook Set** (`initialHookStability = 0.78`).
- **Clear Failure Reasons:**
  - `too_early`: Hook-set pressed during `Retrieving` / `FishInterested` before bite commitment.
  - `too_late`: `biteTimer > hookWindowDuration` without hook-set.

---

## 8. Fish Fighting Physics

Fixed timestep (`FIXED_DT = 1/60s`) balances fish propulsion against tackle drag and player actions.

### 8.1 Forces, Tension & Rod Bend

- **Player Drag Setting:** `dragRatio` in `[0.05, 1.0]`.  
  `dragForceKgf = reel.maxDragKg * dragRatio`
- **Fish Pull Force:**  
  `fishPullKgf = species.basePowerKg * weightScale(fish.weightKg) * stateMultiplier * fatigueFactor`
  - `fatigueFactor = 0.35 + 0.65 * (fish.stamina / fish.maxStamina)`
  - `stateMultiplier`:
    - `burst` / `run`: `1.35 .. 1.95`
    - `headshake`: `1.15 .. 1.45` (oscillating spike)
    - `jump`: `0.90` vertical spike + sudden slack drop on landing!
    - `circle` / `rest`: `0.45 .. 0.75`
- **Reeling & Rod Pumping:**
  - Reeling (`reelInput > 0`) adds retrieval tension (`reelTensionBonus`) and pulls fish closer **only when** `fishPullKgf < dragForceKgf + rodLiftForce`.
  - If `fishPullKgf > dragForceKgf`: the drag slips! Line pays out (`distance` increases, spool decreases), preventing immediate snap while keeping tension high (`~ dragForceKgf + slipFriction`).
  - **Rod Pump:** Lifting the rod (`pumpInput`) applies extra lift (`rod.powerForceKg`) to tire/pull heavy fish when combined with lowering & reeling ("pump and wind").
  - **Rod Bend (`0..1`):**  
    `rodBend = clamp(effectiveTensionKgf / rod.ratedMaxLoadKg, 0, 1)`
  - **Normalized Line Tension (`0..1+`):**  
    `lineTension = effectiveTensionKgf / weakestLinkKg`
    - `< 0.12`: **Slack Line** -> `hookStability` drains (`-18%/s`, faster during jumps/headshakes).
    - `0.12 .. 0.72`: **Optimal Fight Zone** -> fish stamina drains efficiently, hook stability holds/recovers slightly.
    - `0.73 .. 0.92`: **High Tension Warning** (`lineTensionWarning = true`) -> drag screech audio + red UI pulse.
    - `>= 1.00` sustained over shock buffer (`0.15s`): **Snap!** (`line_snap` if main line weakest, `leader_break` if leader weakest).

### 8.2 Hook Stability & Leader Integrity

- **Hook Stability (`0..100`):**
  - Drains on slack line (`tension < 0.12`), violent headshakes with excess tension (`tension > 0.88`), or uncompensated jump landing slack.
  - Reaching `0` causes `Failed` with reason `hook_slip` ("Tuột lưỡi!").
- **Leader Abrasion (`0..100`):**
  - Tooth/structure species (especially **Sawara / Sagoshi**, and rocky **Chinu / Kasago** near bottom) deal abrasion damage to leader integrity during runs/headshakes.
  - Fluorocarbon leaders resist abrasion `2.2x` better than Nylon or bare PE.
  - Warning triggers at `leaderIntegrity <= 55%` (`leaderDamageWarning = true`); `0%` triggers `leader_break`.

### 8.3 Species-Specific Fight AI Behaviors

| Species Group | Signature AI Pattern | Tactical Counterplay |
|---|---|---|
| **Seabass (Suzuki)** | Frequent **surface jumps** (`jumpHeight` up to `1.2m`) + rapid **headshakes** | Lower rod tip / maintain moderate tension during jump so line doesn't go slack or snap on splashdown. |
| **Chinu (Kurodai)** | Sudden **bottom dives** & sharp short **structure bursts** | Keep rod elevated, use steady medium drag (`55–70%`), watch leader abrasion near rocks. |
| **Saba (Mackerel)** | High-speed **lateral zig-zag runs** near mid-upper column | Let drag absorb sudden lateral darts; reel steadily between sprints. |
| **Sawara / Sagoshi** | Razor-sharp teeth causing **leader abrasion** + slashing runs | Equip Fluorocarbon leader; avoid prolonged high-tension tug near mouth; land decisively. |
| **Hamachi / Buri** | Heavy **deep power runs** & stubborn circular resistance | Use rod pumping + higher drag (`65–80%`), watch stamina vs spool capacity. |
| **Tuna (Cá ngừ)** | Extreme **endurance**, long high-speed peeling runs (`50m+`), heavy drag demand | Heavy rod/reel + PE line + large spool; manage drag heat/tension carefully over long fight. |
| **Small Harbor (Aji, Iwashi, Haze, Kisu)** | Light flutter/darts, low stamina | Light drag, careful hook stability on soft-mouthed Aji (`hookSlip` risk if over-reeled). |

### 8.4 Pre-Failure Warning Cues

Telemetry exposes explicit warning booleans & severity (`0..1`) so UI & Audio warn the player **before** failure:
- `warnings.lineTension`: active when `lineTension >= 0.73`
- `warnings.leaderDamage`: active when `leaderIntegrity <= 55` (out of 100)
- `warnings.hookSlip`: active when `hookStability <= 32` (out of 100) or `slackDuration >= 0.55s`
- `warnings.spoolLow`: active when `remainingSpoolM <= 15`
- `warnings.netNeeded`: active in `LandingFish` when fish requires a landing net

---

## 9. Landing & Net Requirement

- When `fish.distance <= LANDING_DISTANCE_M` (`3.0m`) and `fish.stamina <= 0.22 * fish.maxStamina` (or fish weight < `0.8kg` and distance <= `2.0m`), FSM transitions to `LandingFish`.
- **Large Fish Net Threshold:**
  - `requiresNet = fish.weightKg >= 2.5 || fish.lengthCm >= 55`
  - If `requiresNet === false`: `attemptLand({ useNet: false | true })` succeeds -> `Success`.
  - If `requiresNet === true`:
    - `attemptLand({ useNet: true })` with `hasLandingNet === true` -> `Success`.
    - `attemptLand({ useNet: false })` or `hasLandingNet === false` -> `Failed` (`net_required`: "Cá quá lớn! Cần vợt cá (Landing Net) để đưa lên bờ.").
    - If player delays too long in `LandingFish` (`> 6.0s` without action), fish gets a small second wind and surges back to `FishFighting`.

---

## 10. Module Layout (`src/fishing/`)

Planned pure-TypeScript modules for M1:
- `src/fishing/types.ts` — FSM states, inputs, telemetry snapshot, catch/failure types, tackle runtime stats, RNG interface.
- `src/fishing/FishingStateMachine.ts` — Strict transition table, validation guards, single-claim catch token.
- `src/fishing/CastingPhysics.ts` — Tackle weight matching, ballistic + wind trajectory, water impact.
- `src/fishing/RetrieveSystem.ts` — Retrieve technique classifier & lure depth/motion integrator.
- `src/fishing/BiteModel.ts` — Multi-factor bite probability, species selection, interest/nibble/bite pacing.
- `src/fishing/FightPhysics.ts` — Fixed-timestep drag/tension/stamina/hook-stability/leader-abrasion & species AI.
- `src/fishing/FishingSimulation.ts` — Top-level orchestrator (`step(dt, input)`), integrating FSM + subsystems + telemetry export.
- `src/fishing/index.ts` — Clean barrel exports.

Verification suite (`tests/unit/fishing*.test.ts`):
- `fishingFSM.test.ts` — All 12 states, valid/invalid transitions, double-catch prevention, out-of-state guards.
- `fishingCasting.test.ts` — Weight mismatch penalties, PE vs Nylon, wind drift, trajectory landing.
- `fishingBite.test.ts` — Species/depth/lure/weather/time/baitfish sensitivity, deterministic RNG, hook-set early/sweetspot/late.
- `fishingFight.test.ts` — Tension snap, leader break (Sawara), slack hook slip, Seabass jump, Chinu dive, Tuna endurance, net requirement, full end-to-end catch loop.
