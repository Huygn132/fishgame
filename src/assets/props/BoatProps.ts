import * as THREE from 'three';
import { ART_PALETTE } from '../../world/lightingAndStyle';
import { disposeObject3D, sharedAssetCache } from '../core/AssetCache';
import { createLoftedGeometry, enableShadows } from '../core/GeometryUtils';
import { getWoodPlankTexture } from '../textures/CanvasTextures';

export interface FishingBoatOptions {
  readonly hullColor?: number;
  readonly trimColor?: number;
  readonly flagColor?: number;
  readonly name?: string;
}

/**
 * Builds a 7.5 m stylized Japanese coastal fishing boat (gyosen) with flared bow,
 * wooden work deck, wheelhouse cabin, radar mast, pennant flag, and tire fenders.
 */
export function buildFishingBoat(options: FishingBoatOptions = {}): THREE.Group {
  const hullColor = options.hullColor ?? 0xf3ebd8;
  const trimColor = options.trimColor ?? 0x1d5f82;
  const flagColor = options.flagColor ?? ART_PALETTE.accentVermilion;

  const root = new THREE.Group();
  root.name = options.name ?? 'Prop_FishingBoat';

  const hullMat = sharedAssetCache.getOrCreateMaterial(`boat-hull-${hullColor.toString(16)}`, () =>
    new THREE.MeshStandardMaterial({
      color: hullColor,
      roughness: 0.48,
      metalness: 0.22,
      flatShading: false,
    })
  );
  const trimMat = sharedAssetCache.getOrCreateMaterial(`boat-trim-${trimColor.toString(16)}`, () =>
    new THREE.MeshStandardMaterial({
      color: trimColor,
      roughness: 0.5,
      metalness: 0.2,
      flatShading: true,
    })
  );
  const deckMat = sharedAssetCache.getOrCreateMaterial('boat-deck-wood', () =>
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: getWoodPlankTexture('pier', 2, 4),
      roughness: 0.84,
      flatShading: true,
    })
  );
  const glassMat = sharedAssetCache.getOrCreateMaterial('boat-cabin-glass', () =>
    new THREE.MeshStandardMaterial({
      color: 0x22384d,
      roughness: 0.18,
      metalness: 0.6,
    })
  );
  const tireMat = sharedAssetCache.getOrCreateMaterial('boat-tire-rubber', () =>
    new THREE.MeshStandardMaterial({
      color: 0x202429,
      roughness: 0.9,
      flatShading: true,
    })
  );
  const flagMat = sharedAssetCache.getOrCreateMaterial(`boat-flag-${flagColor.toString(16)}`, () =>
    new THREE.MeshStandardMaterial({
      color: flagColor,
      roughness: 0.78,
      side: THREE.DoubleSide,
    })
  );

  // Flared bow to square stern hull along Z (+3.8 bow -> -3.7 stern)
  const hullGeo = sharedAssetCache.getOrCreateGeometry('boat-gyosen-hull', () =>
    createLoftedGeometry(
      [
        { z: 3.8, rx: 0.04, ry: 0.24, yOffset: 0.48 },
        { z: 2.9, rx: 0.55, ry: 0.52, yOffset: 0.3 },
        { z: 1.5, rx: 1.08, ry: 0.62, yOffset: 0.15 },
        { z: -0.4, rx: 1.22, ry: 0.62, yOffset: 0.08 },
        { z: -2.4, rx: 1.15, ry: 0.58, yOffset: 0.08 },
        { z: -3.65, rx: 1.0, ry: 0.5, yOffset: 0.12 },
      ],
      10
    )
  );
  const hullMesh = new THREE.Mesh(hullGeo, hullMat);
  root.add(hullMesh);

  // Colored sheer stripe / gunwale trim
  const gunwaleGeo = sharedAssetCache.getOrCreateGeometry('boat-gunwale-box', () =>
    new THREE.BoxGeometry(2.38, 0.16, 5.4)
  );
  const gunwale = new THREE.Mesh(gunwaleGeo, trimMat);
  gunwale.position.set(0, 0.62, -0.8);
  root.add(gunwale);

  // Wooden work deck
  const deckGeo = sharedAssetCache.getOrCreateGeometry('boat-deck', () =>
    new THREE.BoxGeometry(2.1, 0.1, 6.2)
  );
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.set(0, 0.58, -0.3);
  root.add(deck);

  // Wheelhouse cabin
  const cabin = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('boat-cabin', () => new THREE.BoxGeometry(1.45, 1.35, 1.9)),
    hullMat
  );
  cabin.position.set(0, 1.28, -0.65);
  const cabinRoof = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('boat-cabin-roof', () => new THREE.BoxGeometry(1.62, 0.12, 2.2)),
    trimMat
  );
  cabinRoof.position.set(0, 1.98, -0.6);
  const frontWindow = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('boat-front-win', () => new THREE.BoxGeometry(1.18, 0.52, 0.06)),
    glassMat
  );
  frontWindow.position.set(0, 1.48, 0.31);
  const sideWindow = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('boat-side-win', () => new THREE.BoxGeometry(1.5, 0.45, 0.95)),
    glassMat
  );
  sideWindow.position.set(0, 1.48, -0.55);
  root.add(cabin, cabinRoof, frontWindow, sideWindow);

  // Mast + pennant flag
  const mast = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('boat-mast', () => new THREE.CylinderGeometry(0.035, 0.055, 2.1, 6)),
    trimMat
  );
  mast.position.set(0, 2.95, -0.85);
  const crossYard = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('boat-yard', () => new THREE.CylinderGeometry(0.02, 0.02, 0.95, 6)),
    trimMat
  );
  crossYard.rotation.z = Math.PI / 2;
  crossYard.position.set(0, 3.35, -0.85);

  const flag = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('boat-flag-geo', () => new THREE.PlaneGeometry(0.65, 0.32)),
    flagMat
  );
  flag.position.set(0, 3.82, -1.18);
  flag.rotation.y = Math.PI / 2;
  root.add(mast, crossYard, flag);

  // Tire fenders on port & starboard sides
  const tireGeo = sharedAssetCache.getOrCreateGeometry('boat-tire', () =>
    new THREE.TorusGeometry(0.22, 0.08, 6, 10)
  );
  for (const side of [-1, 1]) {
    for (const z of [0.6, -1.2, -2.6]) {
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.rotation.y = Math.PI / 2;
      tire.position.set(side * 1.24, 0.46, z);
      root.add(tire);
    }
  }

  // Blue fish crate on stern deck
  const crate = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('boat-fish-crate', () => new THREE.BoxGeometry(0.75, 0.36, 0.55)),
    trimMat
  );
  crate.position.set(0.42, 0.8, -2.55);
  root.add(crate);

  enableShadows(root, true, true);
  return root;
}

/**
 * Builds a compact 3.8 m wooden harbor rowing skiff.
 */
export function buildRowingSkiff(name = 'Prop_RowingSkiff'): THREE.Group {
  const root = new THREE.Group();
  root.name = name;

  const woodMat = sharedAssetCache.getOrCreateMaterial('skiff-wood', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.woodCedar,
      map: getWoodPlankTexture('cedar', 1, 2),
      roughness: 0.84,
      flatShading: true,
    })
  );
  const darkWoodMat = sharedAssetCache.getOrCreateMaterial('skiff-dark-wood', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.woodDark,
      roughness: 0.86,
      flatShading: true,
    })
  );

  const hullGeo = sharedAssetCache.getOrCreateGeometry('boat-skiff-hull', () =>
    createLoftedGeometry(
      [
        { z: 1.9, rx: 0.03, ry: 0.16, yOffset: 0.28 },
        { z: 1.0, rx: 0.52, ry: 0.3, yOffset: 0.14 },
        { z: -0.2, rx: 0.66, ry: 0.3, yOffset: 0.1 },
        { z: -1.4, rx: 0.58, ry: 0.28, yOffset: 0.12 },
        { z: -1.85, rx: 0.44, ry: 0.25, yOffset: 0.16 },
      ],
      8
    )
  );
  const hull = new THREE.Mesh(hullGeo, woodMat);
  root.add(hull);

  // Thwart benches
  const benchGeo = sharedAssetCache.getOrCreateGeometry('skiff-bench', () =>
    new THREE.BoxGeometry(1.12, 0.06, 0.28)
  );
  for (const z of [0.55, -0.55]) {
    const bench = new THREE.Mesh(benchGeo, darkWoodMat);
    bench.position.set(0, 0.36, z);
    root.add(bench);
  }

  enableShadows(root, true, true);
  return root;
}

/**
 * Gently animates boat heave and roll on coastal swells.
 */
export function animateBoatBob(
  boat: THREE.Object3D,
  elapsedSec: number,
  baseY = 0,
  phaseOffset = 0
): void {
  const t = elapsedSec + phaseOffset;
  boat.position.y = baseY + Math.sin(t * 1.45) * 0.07;
  boat.rotation.z = Math.sin(t * 1.15) * 0.038;
  boat.rotation.x = Math.cos(t * 0.95) * 0.022;
}

export function disposePropGroup(group: THREE.Object3D): void {
  disposeObject3D(group, false);
}
