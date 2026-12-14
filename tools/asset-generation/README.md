# Procedural Asset Generation Tools & Guidelines

Owned by `@asset-artist`.

## Purpose
Because Blender is not used and all assets in **Fishing World: Legendary Angler** must be 100% original procedural Three.js assets, this directory holds:
1. Documentation and design formulas for procedural geometry, textures, and animations.
2. Node/TypeScript verification scripts (`asset-audit.mjs`) that inspect `src/assets/` and `docs/ASSET_MANIFEST.md` to ensure:
   - Triangle budgets stay within `docs/ART_BIBLE.md` targets.
   - Shared geometries/materials are properly cached and disposed.
   - All 20+ fish species, 15 lure types, rods, reels, characters, and coastal props have valid builders and manifest entries.

## Procedural Geometry Techniques Used
- **Custom Tapered Hulls (`GeometryUtils.createProfileMesh`)**: Cross-sectional ring lofting along the Z-axis for fish bodies, boat hulls, and lures with crisp low-poly flat/smooth-faceted shading and per-vertex colors (countershading: dark dorsal, metallic/warm lateral, pale belly).
- **Articulated Character Hierarchy**: Hierarchical `THREE.Group` joints (`hips -> torso -> head`, `shoulder -> elbow -> hand`, `hip -> knee -> foot`) enabling clean procedural animation blending without heavy skinning overhead.
- **Dynamic Curve Rod Bending**: Multi-segment tapered blank whose vertices/bones deform smoothly along a quadratic/cubic Bezier arc driven by `bend = 0..1` from the fishing simulation.
- **Procedural Canvas2D Textures**: Deterministic pixel/canvas generators for weathered timber planks, concrete seawalls, tatami/noren fabric, fish scale shimmer, and water foam masks—wrapped cleanly with `SRGBColorSpace` and mipmap settings.

## Running Asset Audit
Once Node/TypeScript scaffold is ready (`package.json` + `src/assets/`):
```powershell
$env:PATH = "C:\nvm\v22.12.0;$env:PATH"
node tools/asset-generation/asset-audit.mjs
```
