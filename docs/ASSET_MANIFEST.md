# Asset Manifest & Procedural Pipeline — Fishing World: Legendary Angler

**Owner:** `@asset-artist`  
**Style:** Stylized Low Poly (Modern Japanese Coastal Indie)  
**License:** 100% Original Procedural (no third-party models, textures, or paid assets)  
**Last Updated:** 2026-12-14

---

## 1. Procedural Asset Philosophy & Quality Bar

1. **Zero Bare Placeholders:** Every character, fish, rod, lure, boat, and building uses recognizable stylized low-poly silhouettes built from custom `BufferGeometry`, lathe/extrude profiles, tapered limbs, layered roofs, fins, guides, and distinct color-blocking.
2. **GPU Memory Discipline:**
   - All shared base geometries and `MeshStandardMaterial` / `MeshToonMaterial` instances are cached inside a centralized `AssetCache` (`src/assets/core/AssetCache.ts`).
   - Repeated world props (rocks, trees, bollards, tetrapods, streetlights, baitfish) expose `InstancedMesh` builders or share geometry/material references.
   - Every builder returns an object or attaches a `dispose()` helper (`disposeObject3D`) that safely cleans up only non-cached geometries/materials unless full teardown is requested.
3. **Art Direction Alignment:** Colors, proportions (~1.75m angler height), roughness/metalness values, polygon budgets, and lighting compatibility follow `docs/ART_BIBLE.md`.
4. **Data-Driven Variants:** Fish species (`20+` species), rods (`10`), reels (`10`), and lures (`15` types) map cleanly to IDs defined in `src/data/` so gameplay data and 3D visuals stay synchronized.

---

## 2. Scale, Orientation & Naming Conventions

- **Units:** 1 Three.js unit = 1 meter.
- **Axes:** `+Y` Up, `+Z` Forward (character/fish facing `+Z` in local space unless documented otherwise), `+X` Right/Starboard.
- **Origin:**
  - Characters & Props: `(0, 0, 0)` at ground/base center (`y = 0` touches ground or dock deck).
  - Fish: `(0, 0, 0)` at body center of mass; nose points `+Z`, dorsal up `+Y`, tail `-Z`.
  - Rods: `(0, 0, 0)` at grip butt/reel seat mount; rod extends along `+Z`/`+Y` in local space with dynamic tip bend offset.
  - Lures: `(0, 0, 0)` at line-tie eye.
- **Polygon Budgets (Target 60 FPS @ 1080p):**
  - Angler / NPC: 800 – 1,800 tris
  - Fish species mesh: 250 – 700 tris (baitfish instanced: 60 – 120 tris)
  - Rod + Reel: 400 – 900 tris
  - Lure: 80 – 250 tris
  - Buildings / Lighthouse / Boats: 500 – 2,500 tris
  - Foliage / Rocks / Street props: 80 – 450 tris

---

## 3. Asset Inventory

### 3.1 Core Asset Pipeline & Tools
| Asset Name | Path | Creator | Generation Method | Date | License | Status |
|---|---|---|---|---|---|---|
| Asset Pipeline Guide | `tools/asset-generation/README.md` | `@asset-artist` | Markdown spec & builder conventions | 2026-12-14 | Original Procedural | Complete |
| Asset Cache & Disposal | `src/assets/core/AssetCache.ts` | `@asset-artist` | TypeScript shared geometry/material registry + `disposeAssetRoot` | 2026-12-14 | Original Procedural | Complete |
| Geometry & Color Utils | `src/assets/core/GeometryUtils.ts` | `@asset-artist` | Procedural vertex-color, taper, lathe, and normal-smoothing helpers | 2026-12-14 | Original Procedural | Complete |
| Canvas Texture Generator | `src/assets/textures/CanvasTextures.ts` | `@asset-artist` | HTML5 Canvas2D procedural wood, concrete, stone, wave foam, fish scale, sign textures | 2026-12-14 | Original Procedural | Complete |
| Asset Audit Script | `tools/asset-generation/asset-audit.mjs` | `@asset-artist` | Node static/geometry budget & manifest checker | 2026-12-14 | Original Procedural | Complete |

### 3.2 Characters & Animations
| Asset Name | Path | Creator | Generation Method | Date | License | Status |
|---|---|---|---|---|---|---|
| Angler Character Rig | `src/assets/characters/AnglerBuilder.ts` | `@asset-artist` | Articulated low-poly rig (hat/hair, head, torso vest, backpack, upper/lower arms, legs, boots) | 2026-12-14 | Original Procedural | Complete |
| Angler Procedural Animator | `src/assets/characters/AnglerAnimator.ts` | `@asset-artist` | Keyframe/procedural pose blending for `idle`, `walk`, `run`, `cast`, `retrieve`, `fight`, `land` | 2026-12-14 | Original Procedural | Complete |
| Coastal NPC Pack | `src/assets/characters/NpcBuilder.ts` | `@asset-artist` | Parameterized NPC variants (Tackle Shopkeeper, Fishmonger, Veteran Angler, Tourist/Chef) | 2026-12-14 | Original Procedural | Complete |

### 3.3 Fish Species & Animations (20+ Species)
| Asset Name | Path | Creator | Generation Method | Date | License | Status |
|---|---|---|---|---|---|---|
| Fish Mesh Builder & Registry | `src/assets/fish/FishBuilder.ts` | `@asset-artist` | Profile-driven `BufferGeometry` + fins (dorsal, pectoral, pelvic, anal, forked/lunate/rounded caudal) + vertex patterns | 2026-12-14 | Original Procedural | Complete |
| Fish Procedural Animator | `src/assets/fish/FishAnimator.ts` | `@asset-artist` | Spine wave / shader-or-vertex swim, struggle thrash, and surface jump arcs | 2026-12-14 | Original Procedural | Complete |
| Core Harbor Species (Aji, Saba, Iwashi, Chinu, Seabass) | `src/assets/fish/FishSpeciesCatalog.ts` | `@asset-artist` | Species silhouette profiles, markings, scale tints | 2026-12-14 | Original Procedural | Complete |
| Rockfish & Bottom Species (Kasago, Mebaru, Kisu, Haze, Karei, Hirame) | `src/assets/fish/FishSpeciesCatalog.ts` | `@asset-artist` | Flatfish asymmetric profile + rockfish spiny fin profiles | 2026-12-14 | Original Procedural | Complete |
| Pelagic & Trophy Species (Tachiuo, Sagoshi, Sawara, Hamachi, Buri, Kanpachi, Madai, Tuna, Ryujin Leviathan + River Species) | `src/assets/fish/FishSpeciesCatalog.ts` | `@asset-artist` | Ribbon body (Tachiuo), fusiform mackerel/tuna scutes, sea bream crown, legendary glowing crest | 2026-12-14 | Original Procedural | Complete |
| Baitfish School Instancer | `src/assets/fish/BaitfishSchool.ts` | `@asset-artist` | `InstancedMesh` schooling iwashi/fry particles | 2026-12-14 | Original Procedural | Complete |

### 3.4 Fishing Gear (Rods, Reels, Lures, Line)
| Asset Name | Path | Creator | Generation Method | Date | License | Status |
|---|---|---|---|---|---|---|
| Procedural Fishing Rod | `src/assets/gear/RodBuilder.ts` | `@asset-artist` | Segmented/curve-deformed blank, cork/EVA handle, reel seat, SiC line guides, dynamic `setBend(0..1, dir)` | 2026-12-14 | Original Procedural | Complete |
| Procedural Spinning/Baitcast Reel | `src/assets/gear/ReelBuilder.ts` | `@asset-artist` | Body, rotor/bail, anodized spool, rotating crank handle | 2026-12-14 | Original Procedural | Complete |
| Lure Collection (15 Types) | `src/assets/gear/LureBuilder.ts` | `@asset-artist` | Distinct silhouettes + treble/single hooks for Metal Jig, Minnow (lip), Vibration, Popper (cupped mouth), Soft Lure, Jighead, Live Bait, Bottom Bait & variants | 2026-12-14 | Original Procedural | Complete |
| Fishing Line & Bobber/Float | `src/assets/gear/LineRenderer.ts` | `@asset-artist` | Dynamic catenary/tension-curved `Line` / tube ribbon + float mesh | 2026-12-14 | Original Procedural | Complete |

### 3.5 Coastal, Harbor & River Props
| Asset Name | Path | Creator | Generation Method | Date | License | Status |
|---|---|---|---|---|---|---|
| Harbor Landmarks (Lighthouse, Pier, Breakwater) | `src/assets/props/HarborProps.ts` | `@asset-artist` | Tapered striped lighthouse w/ lantern gallery & beacon, timber/concrete pier sections, 4-arm tetrapods | 2026-12-14 | Original Procedural | Complete |
| Boats & Marine Vessels | `src/assets/props/BoatProps.ts` | `@asset-artist` | Japanese wooden/fiberglass coastal fishing boat (cabin, mast, buoys, outboards) + moored skiff | 2026-12-14 | Original Procedural | Complete |
| Coastal Buildings & Stalls | `src/assets/props/BuildingProps.ts` | `@asset-artist` | Tackle Shop (awning, rod rack, signage), Fish Market Stall (crates, ice tubs, noren), Coastal Houses | 2026-12-14 | Original Procedural | Complete |
| Nature & Terrain Props | `src/assets/props/NatureProps.ts` | `@asset-artist` | Japanese black pine, broadleaf tree, river reeds, faceted coastal rocks, boulders (with instancing support) | 2026-12-14 | Original Procedural | Complete |
| Street & Dock Props | `src/assets/props/StreetProps.ts` | `@asset-artist` | Wooden bench, coastal streetlight (emissive evening bulb), mooring bollards, life preserver ring, cooler box, vending machine, wooden signage | 2026-12-14 | Original Procedural | Complete |
| Silver River Props (Bridge, Culvert, Bushes, Bamboo) | `src/assets/props/RiverProps.ts` | `@asset-artist` | Arched timber footbridge w/ stone abutments & finials, concrete sluice culvert w/ handwheel, flowering riverside bushes, bamboo grove | 2026-12-14 | Original Procedural | Complete |
| Emerald Island Props (Sea Cave, Cliffs, Dock, Torii, Toro) | `src/assets/props/IslandProps.ts` | `@asset-artist` | Sea-cave rock arch w/ moss cap, tiered headland cliffs, island dock, coastal Torii gate, Ishi-doro stone lantern | 2026-12-14 | Original Procedural | Complete |

### 3.6 UI Icons & Badges
| Asset Name | Path | Creator | Generation Method | Date | License | Status |
|---|---|---|---|---|---|---|
| Procedural SVG Icon Bank | `src/assets/icons/SvgIconBank.ts` | `@asset-artist` | Clean inline/string SVG icons (species silhouettes, rod/reel/lure categories, weather, tide, currency, tools) | 2026-12-14 | Original Procedural | Complete |
| Asset Barrel Exports | `src/assets/index.ts` | `@asset-artist` | Unified exports for world, player, fishing, and UI modules | 2026-12-14 | Original Procedural | Complete |
| Static UI SVG Icons | `public/assets/icons/favicon.svg` | `@asset-artist` | Original stylized coastal sea & fish emblem SVG | 2026-12-14 | Original Procedural | Complete (favicon) |

---

## 4. Integration Contract for Other Agents

- **`@world-developer`**: Import environment prop builders from `src/assets/props/*`, character builders from `src/assets/characters/*`, and register disposals via `AssetCache` on scene unload.
- **`@fishing-engineer` / `@game-designer`**: `RodBuilder.setBend(bendRatio, dir)` accepts `0..1` normalized bend telemetry from `src/fishing/`. `FishBuilder.createFish(speciesId, lengthCm)` scales proportions accurately from `src/data/fishData.ts`.
- **`@ui-developer`**: Use `src/assets/icons/SvgIconBank.ts` for crisp scalable Vietnamese-UI icons and `FishBuilder` / `LureBuilder` for 3D catch preview rendering.
