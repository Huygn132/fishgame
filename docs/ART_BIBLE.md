# ART BIBLE — Fishing World: Legendary Angler

**Version:** 1.0 (M0 Baseline)  
**Art Director:** `@art-director`  
**Target Platform:** Desktop Web (Chrome / Edge, 1280×720, 1920×1080, 2560×1440)  
**Performance Target:** Locked **60 FPS @ 1080p** (reference hardware: RTX 2070 + i5-12400F, 1×–2× `devicePixelRatio` capped at `2`)  
**Asset Policy:** **100% Original Procedural 3D & 2D** (Three.js geometry/BufferGeometry, Canvas2D procedural textures, SVG/Canvas UI icons, WebGL shaders). Zero paid or third-party external models/textures.

---

## 1. Visual Pillar & Aesthetic Direction

**"Warm Sunlit Coastal Japan"** — Inspired by Seto Inland Sea / Osaka Bay harbors (*Blue Harbor*), clear mountain-fed Japanese rivers (*Silver River*), and lush coastal headlands (*Emerald Island*).

- **Mood:** Cozy, breezy, golden-hour coastal slice-of-life mixed with focused sport-fishing readability.
- **Form Language:** Clean, deliberate **Stylized Low Poly** — crisp silhouettes, readable proportions, bevels/tapers instead of raw primitives, warm-vs-cool contrast between sunlit wood/terracotta/plaster and deep teal/cobalt coastal water.
- **Anti-Placeholder Rule:** **NO bare single-box characters, NO single-sphere fish, NO untextured flat gray slabs** in any milestone deliverable beyond M0 scaffold. Every mesh must have distinct silhouette landmarks (fins/tails on fish, collar/hat/limbs/hands on characters, eaves/trim/signage on buildings, guides/reel seat/cork grip on rods).

---

## 2. Master Color Palette

All 3D linear/sRGB colors below are defined in **Hex (sRGB)**. In Three.js (`THREE.Color`), ensure `renderer.outputColorSpace = THREE.SRGBColorSpace` and `THREE.ColorManagement.enabled = true`.

### 2.1 Environment & Architecture Palette

| Category | Token Name | Hex | RGB | Usage |
|---|---|---|---|---|
| **Sky (Day Zenith)** | `sky-day-zenith` | `#3B82C4` | `59, 130, 196` | Upper sky dome gradient |
| **Sky (Day Horizon)** | `sky-day-horizon` | `#B8E1F5` | `184, 225, 245` | Horizon haze & atmospheric blend |
| **Sky (Sunrise)** | `sky-sunrise-warm` | `#FF9E6D` | `255, 158, 109` | Dawn horizon glow |
| **Sky (Sunset)** | `sky-sunset-coral` | `#F26B5B` | `242, 107, 91` | Golden hour horizon / cloud rim |
| **Sky (Night Zenith)** | `sky-night-zenith` | `#0B1528` | `11, 21, 40` | Starlit coastal night sky |
| **Sea (Shallow Coastal)** | `sea-shallow` | `#2FA8B8` | `47, 168, 184` | Shore, harbor basin, sandbar tint |
| **Sea (Mid Depth)** | `sea-mid` | `#166B8A` | `22, 107, 138` | Main pier / breakwater water |
| **Sea (Deep Offshore)** | `sea-deep` | `#0D3B5E` | `13, 59, 94` | Outer ocean & horizon water |
| **River (Clear Stream)** | `river-clear` | `#3A9E9C` | `58, 158, 156` | Silver River translucent flow |
| **Sea Foam & Crest** | `water-foam` | `#EAF7FA` | `234, 247, 250` | Shore edge foam, wake, splash |
| **Weathered Pier Wood** | `wood-pier` | `#8C6239` | `140, 98, 57` | Planks, pilings, boat gunwales |
| **Warm Cedar Trim** | `wood-cedar` | `#A66D42` | `166, 109, 66` | Shop awnings, benches, Japanese eaves |
| **Dark Timber** | `wood-dark` | `#4E3629` | `78, 54, 41` | Structural beams, dock bollards |
| **Sunlit Concrete** | `concrete-light` | `#CFCBC2` | `207, 203, 194` | Breakwater wall, quay deck |
| **Wet Sea Concrete** | `concrete-wet` | `#7E8482` | `126, 132, 130` | Tidal zone concrete, tetrapods |
| **Coastal Stone / Rock** | `rock-slate` | `#697077` | `105, 112, 119` | Cliff faces, river boulders |
| **Sand & Gravel** | `sand-warm` | `#DFCAA0` | `223, 202, 160` | Beach, riverbed, shoals |
| **Foliage (Pine/Matsu)** | `foliage-pine` | `#2E6F4E` | `46, 111, 78` | Coastal Japanese black pine |
| **Foliage (Sunlit Leaf)** | `foliage-sun` | `#589A54` | `88, 154, 84` | Shrubs, hillside grass, island canopy |
| **Plaster Wall** | `plaster-cream` | `#F3EBD8` | `243, 235, 216` | Harbor shops, lighthouse body |
| **Roof Tile (Kawara)** | `roof-navy` | `#2C3E55` | `44, 62, 85` | Traditional Japanese tiled roofs |
| **Accent (Lighthouse/Buoy)**| `accent-vermilion` | `#D94E3B` | `217, 78, 59` | Lighthouse stripes, buoys, torii/flags |
| **Accent (Lantern/Sign)** | `accent-amber` | `#F4B942` | `244, 185, 66` | Warm paper lanterns, streetlamp glow |

### 2.2 UI Theme Palette (CSS Design Tokens)

Cozy Japanese coastal indie aesthetic — warm parchment cards, deep sea-navy headers, translucent sea-glass overlays, vermilion & jade functional accents.

| CSS Token | Hex / Value | Usage |
|---|---|---|
| `--bg-glass-dark` | `rgba(14, 30, 48, 0.80)` | HUD backing, modal backdrop blur (`backdrop-filter: blur(10px)`) |
| `--bg-parchment` | `#F7F1E3` | Quest journal, encyclopedia cards, shop ledger |
| `--bg-parchment-alt` | `#EDE3CE` | Table row zebra / inner inset panels |
| `--bg-navy-panel` | `#162B42` | Header bars, navigation tabs, primary cards |
| `--border-brass` | `#C8A46B` | Subtle 1–2px warm trim & card dividers |
| `--border-glass` | `rgba(255, 255, 255, 0.16)` | Glassmorphic HUD borders |
| `--text-primary-dark` | `#1E2A38` | Text on parchment |
| `--text-primary-light` | `#F4F6F8` | Text on navy/glass HUD |
| `--text-muted` | `#6E7D8C` | Secondary labels, captions |
| `--accent-primary` | `#E06D53` | Primary CTA (*Ra khơi*, *Bán cá*, *Thả câu*) |
| `--accent-secondary` | `#2E9E9B` | Calm confirmations, equip, river/sea accents |
| `--accent-gold` | `#E5A93C` | JPY currency, EXP, New Record badge |
| `--status-safe` | `#43B581` | Low line tension / healthy gear |
| `--status-warn` | `#F0A535` | Medium-high tension (60–82%) |
| `--status-danger` | `#E5484D` | Critical tension (>82%), snap alert |
| `--rarity-common` | `#8D99AE` | Phổ thông |
| `--rarity-uncommon` | `#3FA796` | Ít gặp |
| `--rarity-rare` | `#3B82F6` | Hiếm |
| `--rarity-epic` | `#9B5DE5` | Cực hiếm |
| `--rarity-legendary` | `#F59E0B` | Huyền thoại |

---

## 3. Scale, Proportions & Silhouette Rules

**World Unit:** `1.0 unit = 1.0 meter` (`+Y` up, `-Z` forward/north by default).

### 3.1 Character Proportions (Stylized Low Poly Human)

- **Total Height (Angler):** `1.75 m` (without hat; `~1.82 m` with bucket/fishing cap).
- **Stylized Heroic-Cozy Proportions:** Slightly broader shoulders and expressive head-to-body ratio (**~1 : 6.0** heads tall instead of realistic 1:7.5) so the character reads cleanly from third-person exploration camera (`3.5–5.5 m` away) and fishing camera.
- **Breakdown (`1.75 m` total):**
  - Head + neck: `0.29 m` (with distinct nose bridge, jaw taper, hair silhouette, and fishing cap or straw/bucket hat)
  - Torso (vest + jacket): `0.54 m` (utility fishing vest with pocket volumes over rolled-sleeve shirt)
  - Pelvis / belt: `0.14 m` (tackle pouch / pliers holster on hip)
  - Legs (rolled trousers + boots): `0.78 m` (thigh `0.38 m`, calf `0.30 m`, coastal deck boots `0.10 m`)
  - Arms (articulated shoulder → elbow → wrist → hand): `0.62 m` reach; right hand has an explicit **Grip Socket (`hand_R_socket`)** for rod attachment.
- **NPCs (Shopkeeper, Market Chef, Harbor Elder, Tourist Angler):** `1.62 m – 1.80 m`, differentiated by silhouette props (apron + headband for Fish Market Chef, straw hat + cardigan for Harbor Elder, backpack for Tourist).

### 3.2 Building, Prop & World Scale

| Object | Target Dimensions (W × D × H) | Notes |
|---|---|---|
| **Wooden Pier Deck** | Width `4.0 m`, Height above water `1.1 m` | Plank thickness `0.08 m`, pilings `0.28 m` dia every `3.5 m` |
| **Breakwater Quay** | Width `6.0–8.0 m`, Height above water `1.5 m` | Curb `0.25 m`, bollards every `6 m` |
| **Harbor Shop / Bait Store** | `6.5 m × 5.0 m × 4.2 m` | Door height `2.1 m`, awning overhang `1.4 m` |
| **Fish Market Stall** | `8.0 m × 4.5 m × 3.8 m` | Open-front counter `0.95 m` high, ice crates, hanging lanterns |
| **Lighthouse** | Base dia `4.6 m`, Height `18.0 m` | Tapered octagon/12-sided tower, gallery rail, rotating beacon |
| **Small Japanese Fishing Boat** | `7.5 m × 2.4 m × 2.2 m` | Distinct flared bow, cabin wheelhouse, mast/flags |
| **Streetlamp** | Height `3.6 m` | Curved gooseneck or coastal post + warm emissive lantern |
| **Bench** | `1.6 m × 0.55 m × 0.80 m` | Seat height `0.44 m`, wooden slats + cast-iron legs |
| **Coastal Pine Tree** | Height `4.5 m – 7.0 m` | Multi-tiered skewed canopy pads + bent trunk |
| **Fishing Rod (Visual)** | Length `2.1 m – 3.3 m` (mapped to equipment data) | Cork/EVA grip, reel seat, tapered blank, 6–9 guide rings, flexing tip |

---

## 4. Modeling Style & Procedural Geometry Rules

### 4.1 Shading Strategy
- **Flat-Shaded Faceted (`flatShading: true`)**: Rocks, cliffs, tetrapods, tree foliage pads, wooden planks, concrete walls, roof tiles, low-poly terrain cliffs. Keeps crisp stylized planes that catch sunlit directional gradients.
- **Smooth-Shaded (`flatShading: false` with vertex normals)**: Fish bodies (to look sleek and hydrodynamic with clean silhouette loops), curved boat hulls, rod blanks, buoy domes, water surface, character sleeves/limbs where segmented.
- **Never Mix Awkwardly:** Use split edges or separate sub-meshes between flat architectural trim and smooth organic curves.

### 4.2 Silhouette & Detailing Checklist
- **Fish (All 20 Species):** Must be built from multi-section lofted/lathed cross-sections (snout → gill → mid-body → caudal peduncle → forked/lunate/rounded tail fin) + distinct dorsal, pectoral, pelvic, and anal fins + eye ring/pupil. Scale real-world length (`15 cm` Aji/Haze up to `220+ cm` Tuna/Legendary) proportionally with a **1.15× readability boost** on tiny fish (<20 cm) when held/previewed.
- **Characters:** Articulated hierarchy (`root > pelvis > spine > chest > head`, `shoulder > upperArm > forearm > hand`, `hip > thigh > shin > foot`) with chamfered/tapered limbs (6–8 sided cylinders/extruded boxes, never raw `BoxGeometry` cubes).
- **Lures (15 Types):** Recognizable profile + diving lip (for minnows/cranks), treble/single hook silhouette, treble-ring accent, or soft-tail paddle/curl.
- **Environment Props:** Always include secondary trim (window frames, signboards with procedural Japanese/Vietnamese canvas text, rope coils, cooler boxes, tire fenders on docks).

---

## 5. Materials & Procedural Canvas Textures

All materials use `THREE.MeshStandardMaterial` (or `MeshLambertMaterial` for distant background/LOD props, custom `ShaderMaterial` for water & sky).

### 5.1 PBR Parameter Ranges (Stylized Non-Photorealistic)

| Material Type | `roughness` | `metalness` | Notes |
|---|---|---|---|
| **Wood / Planks** | `0.78 – 0.90` | `0.00` | Procedural grain + plank seam `CanvasTexture` |
| **Concrete / Stone** | `0.85 – 0.95` | `0.00` | Subtle noise speckle + tidal darkening gradient near `y = 0..0.4 m` |
| **Foliage / Grass** | `0.75 – 0.88` | `0.00` | Subtle vertex color variation (`#2E6F4E` to `#589A54`) |
| **Plaster / Painted Wall** | `0.80 – 0.90` | `0.00` | Warm matte bounce |
| **Painted Metal / Boat** | `0.42 – 0.60` | `0.20 – 0.35` | Clean satin boat paint |
| **Reel / Rod Guides / Hooks**| `0.22 – 0.38` | `0.75 – 0.90` | Anodized aluminum / chrome glints |
| **Fish Scales (Wet)** | `0.25 – 0.38` | `0.15 – 0.30` | Iridescent specular highlight on dorsal flank |
| **Emissive Lanterns/Windows**| `1.00` | `0.00` | `emissive: #F4B942`, `emissiveIntensity: 0.0` (day) → `1.4` (night/rain) |

### 5.2 Procedural Canvas2D Texture Guidelines
- **Resolution Caps:**
  - World tiling textures (wood planks, concrete, roof tiles, sand): `256×256` or `512×512` max.
  - Fish skin patterns (stripes for Saba/Sawara/Tachiuo, spots for Kasago/Hirame, counter-shading for Aji/Seabass/Tuna): `256×128` `CanvasTexture`.
  - Shop signboards / harbor banners: `512×256` `CanvasTexture`.
- **Caching & Disposal:** Every procedural texture MUST be cached in a shared registry (`src/assets/textures/`) and never regenerated per-frame or per-instance. Set `texture.colorSpace = THREE.SRGBColorSpace` for albedo maps and `anisotropy = 4` (clamped by `renderer.capabilities.getMaxAnisotropy()`).

---

## 6. Lighting, Atmosphere & Time-of-Day Presets

Owned implementation target: `src/world/lightingAndStyle.ts`.  
All lighting uses **1 Shadow-Casting Directional Light** (Sun/Moon) + **1 Hemisphere Light** (Sky/Ground bounce) + **1 Subtle Ambient Light** + **Exponential Fog (`THREE.FogExp2`)** + **Optional Local Point Lights** (harbor streetlamps/lanterns at dusk/night, max 4–6 active simultaneously for 60 FPS).

### 6.1 Lighting Preset Matrix

| State | Sun/Moon Dir Color | Dir Intensity | Hemisphere (Sky / Ground) | Hemi Intensity | Ambient Intensity | Fog Color & Density (`FogExp2`) |
|---|---|---|---|---|---|---|
| **Sunrise (05:30–07:30)** | `#FFB07A` | `1.85` | `#FFA87E` / `#4A5568` | `0.85` | `0.20` | `#F4BEA0`, `0.0038` |
| **Day Clear (08:00–16:00)** | `#FFF6E0` | `2.30` | `#9BD4F5` / `#5C6F68` | `0.95` | `0.22` | `#C7E5F5`, `0.0022` |
| **Sunset (16:30–18:30)** | `#FF7F50` | `1.95` | `#F28C72` / `#3D3B54` | `0.80` | `0.20` | `#E89B7C`, `0.0036` |
| **Night (19:00–05:00)** | `#8FB8EE` | `0.70` | `#1C3154` / `#0D1520` | `0.55` | `0.25` | `#0E1A2E`, `0.0045` |
| **Cloudy / Overcast** | `#DCE6EE` | `1.15` | `#A9BAC8` / `#556066` | `1.00` | `0.30` | `#B5C4CE`, `0.0048` |
| **Rain / Squall** | `#9FB3C6` | `0.75` | `#74899B` / `#38434D` | `0.85` | `0.28` | `#7B8E9E`, `0.0072` |
| **Dense Coastal Fog** | `#DCE4EA` | `0.90` | `#C2CFD8` / `#5F6A70` | `0.95` | `0.32` | `#C8D4DC`, `0.0145` |

### 6.2 Renderer & Shadow Standards
- **Tone Mapping:** `THREE.ACESFilmicToneMapping`, `toneMappingExposure = 1.05` (day) to `1.15` (sunset/night).
- **Shadows:** `THREE.PCFSoftShadowMap`
  - Shadow map resolution: `2048×2048` (High), `1024×1024` (Medium), `512×512` (Low).
  - Shadow camera frustum tightly fitted around active player zone (`±45 m` ortho bounds, `bias: -0.0005`, `normalBias: 0.02`) to prevent shadow acne on docks and characters.
- **Lantern / Streetlamp Activation:** Automatically smoothly ramps `emissiveIntensity` and local warm `PointLight` (`#FFBE5C`, distance `14 m`, decay `2`) when sun elevation `< 12°` or during Rain/Fog.

---

## 7. Water Rendering Aesthetic

Water is the visual centerpiece of the game and must remain crisp, inviting, and informative for anglers.

- **Vertex Motion:** Sum of 3–4 directional Gerstner/sine wave octaves driven by current `windSpeed` & `windDirection` (calm ripples `0.04 m` in Blue Harbor basin → `0.18 m` chop offshore/rain).
- **Depth-Based Color Gradient:**
  - Shallow (`depth < 1.5 m`): `#2FA8B8` (teal turquoise)
  - Mid (`1.5–5.0 m`): `#166B8A` (coastal cerulean)
  - Deep (`> 5.0 m`): `#0D3B5E` (deep ocean indigo)
- **Shoreline & Obstruction Foam:** Soft stylized white-cyan foam band (`#EAF7FA`) along shoreline/pier pilings/rocks using depth or vertex proximity mask + animated noise band.
- **Specular & Sky Reflection:** Crisp sun specular path (Fresnel-modulated) + stylized sky tint reflection. Avoid overly noisy photoreal normal maps that cause shimmering aliasing at `1080p`.
- **Fishing Gameplay Cues on Water:**
  - **Baitfish school:** Visible shimmering surface ripple rings + circling tiny low-poly fish shadows beneath the surface.
  - **Cast splash & retrieve wake:** Expanding concentric translucent ring decals (`#EAF7FA`).
  - **Lure visibility:** Subtle dark silhouette + high-contrast lure flash when near surface (`depth < 0.8 m`).

---

## 8. UI Aesthetic & Vietnamese Typography

### 8.1 Core Visual Principles
- **NOT an Admin Dashboard:** Avoid sterile dark-gray SaaS cards, rigid spreadsheets, or neon sci-fi boxes. Use soft rounded corners (`10px–16px`), subtle brass/wooden divider hairlines, clean coastal iconography, and generous breathing room.
- **HUD Restraint:** During **Exploration**, only show top-left Player/Location/Time/Weather pill, top-right JPY/Quest tracker, and subtle bottom-center interaction prompt (`[E] Nói chuyện` / `[F] Bắt đầu câu`). Keep >85% of viewport unobstructed for the 3D coast!
- **Fishing HUD Readability:** During active **Fishing**, place the **Line Tension Arc/Bar** and **Fish Stamina Bar** cleanly on the lower-right / lower-center periphery with high-contrast color transitions (`--status-safe` → `--status-warn` → `--status-danger` + gentle pulse above `82%`), plus compact telemetry chips (Distance, Depth, Drag %, Retrieve Speed/Technique).

### 8.2 Vietnamese Typography
- **Font Stack (System-Safe + Google Fonts Optional Fallback):**
  - Display / Headers: `'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif` (weights `600`, `700`) — clean geometric warmth with crisp Vietnamese diacritics (`ă, â, đ, ê, ô, ơ, ư` and all tone marks).
  - Body / HUD Telemetry: `'Inter', 'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif` (weights `400`, `500`, `600`), with `font-variant-numeric: tabular-nums` on **all** counters (JPY, kg, cm, m, tension %, FPS) so numbers never jitter.
- **Safe Margins & Multi-Resolution Targets:**
  - Tested at **1280×720**, **1920×1080**, and **2560×1440**.
  - Use `clamp()` fluid sizing and max-width containers (`max-width: 1120px` for modals) with `16px–24px` outer viewport safe padding. Zero overlapping HUD panels at `1280×720`.

---

## 9. Animation Guidelines

All procedural animations run smoothly from `deltaTime` using damped springs / easing (`lerp` / `smoothstep`) rather than jerky keyframe snaps:

| Subject | Key Animations | Style & Timing Notes |
|---|---|---|
| **Angler (Exploration)** | `Idle` (subtle breathing + weight shift), `Walk` (`~3.2 m/s`), `Run` (`~5.8 m/s`) | Gentle torso counter-rotation, arm swing synced to stride phase |
| **Angler (Fishing)** | `Prepare`, `CastWindup` (0.35s), `CastRelease` (0.20s), `Retrieve` (cranking right arm), `HookSet` (sharp 0.22s upward snap), `Fight` (lean back + dynamic brace proportional to `tension`), `LandFish` (hold catch proudly) | Rod butt stays anchored in `hand_R_socket`; left hand braces foregrip during fight |
| **Fishing Rod** | Dynamic procedural parabolic curve (`rodBend 0..1`) + lateral flex | Tip bends most (exponential curve `t^2.2`), snaps back smoothly on cast release or hook slip |
| **Fish (In Water & Caught)** | `Swim` (sinusoidal S-wave along spine `0.8–2.5 Hz`), `Struggle` (`4–7 Hz` thrash), `Jump` (arch + splash), `HeldFlop` (gentle tail flick on catch card) | Bend weight increases from `0.0` at head to `1.0` at tail tip |
| **Environment** | Boats bobbing (`±0.08 m` heave, `±2.5°` roll), lighthouse beam rotation, swaying pine tops, flag flutter, circling seagulls | Stagger phases by world position hash so props never move in robotic unison |

---

## 10. Naming Conventions & Polygon Budgets

### 10.1 Naming Conventions
- **Scene Graph Nodes:** `PascalCase` with semantic prefix (`Env_BlueHarbor`, `Prop_Lighthouse_01`, `Char_Angler`, `Fish_Aji_01`, `Zone_PierEast`).
- **Asset Files:** `PascalCase` for builders/classes (`AnglerBuilder.ts`, `FishMeshBuilder.ts`, `HarborProps.ts`), `kebab-case` for texture/icon IDs (`wood-pier-albedo`, `fish-saba-pattern`).
- **Art/Style Module:** `src/world/lightingAndStyle.ts` exports typed `LightingPreset`, `TimeOfDay`, `WeatherStyle`, and `COLOR_PALETTE` constants consumed by `SceneManager` and `Water`.

### 10.2 Polygon & Draw Call Budgets (1080p @ 60 FPS Target)

| Category | Max Triangles / Asset | Target Active Total | Notes |
|---|---|---|---|
| **Angler / Hero Character** | `1,800 – 3,000 tris` | `~2,500 tris` | Articulated body + vest + hat |
| **NPC Character** | `1,200 – 2,200 tris` | `8,000 – 15,000 tris` (all visible NPCs) | Shared base rig, distinct prop attachments |
| **Fish Species (Hero/Caught)** | `400 – 900 tris` | `1,000 – 4,000 tris` | Baitfish schools use instanced `24-tri` sprites/meshes |
| **Rod + Reel + Lure** | `600 – 1,100 tris` | `~900 tris` | High detail near camera |
| **Building / Shop / Lighthouse**| `800 – 2,500 tris` | `20,000 – 35,000 tris` | Merge static trim geometries per building |
| **Trees / Rocks / Props** | `150 – 500 tris` | `15,000 – 30,000 tris` | Use `THREE.InstancedMesh` for bollards, rocks, trees, fence posts |
| **Water Mesh (Active Basin)** | `8,000 – 16,000 tris` | `~12,000 tris` | Subdivided near shore/pier, coarser in far distance |
| **Total Scene Frame Budget** | — | **< 120,000 tris**, **< 180 draw calls** | Ensures comfortable 60 FPS headroom on RTX 2070 + i5-12400F |

---

## 11. Art Review & Acceptance Checklist (M1–M5)

Before any milestone is signed off by `@art-director`:
1. **Silhouette Check:** Can you immediately identify the angler, each fish species, pier, boats, and shops in an unlit silhouette or wide harbor screenshot?
2. **Palette Harmony:** Do sky, sea, concrete, and wood follow Section 2 without harsh neon `#FF00FF` / `#00FF00` or pure `#000000` shadows?
3. **Readability in Action:** Is the fishing line, rod bend, lure splash, and tension UI clearly legible against both bright noon sea and warm sunset reflections?
4. **UI Polish:** Zero clipped Vietnamese diacritics, zero overlapping panels at `1280×720` and `1920×1080`, cozy coastal aesthetic maintained.
5. **Performance Check:** Draw calls `< 180`, shared geometries/textures reused, zero per-frame `new THREE.Geometry` or `CanvasTexture` allocations.
