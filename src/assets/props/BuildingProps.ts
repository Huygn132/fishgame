import * as THREE from 'three';
import { ART_PALETTE } from '../../world/lightingAndStyle';
import { sharedAssetCache } from '../core/AssetCache';
import { enableShadows } from '../core/GeometryUtils';
import {
  getNorenCurtainTexture,
  getRoofTileTexture,
  getSignboardTexture,
  getWoodPlankTexture,
} from '../textures/CanvasTextures';

function getBuildingMaterials() {
  return {
    plaster: sharedAssetCache.getOrCreateMaterial('bld-plaster', () =>
      new THREE.MeshStandardMaterial({
        color: ART_PALETTE.plasterCream,
        roughness: 0.85,
        flatShading: true,
      })
    ),
    cedar: sharedAssetCache.getOrCreateMaterial('bld-cedar', () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: getWoodPlankTexture('cedar', 2, 2),
        roughness: 0.84,
        flatShading: true,
      })
    ),
    darkWood: sharedAssetCache.getOrCreateMaterial('bld-dark-wood', () =>
      new THREE.MeshStandardMaterial({
        color: ART_PALETTE.woodDark,
        roughness: 0.88,
        flatShading: true,
      })
    ),
    roof: sharedAssetCache.getOrCreateMaterial('bld-roof-kawara', () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: getRoofTileTexture(3, 2),
        roughness: 0.72,
        flatShading: true,
      })
    ),
    stoneBase: sharedAssetCache.getOrCreateMaterial('bld-stone-base', () =>
      new THREE.MeshStandardMaterial({
        color: ART_PALETTE.rockSlate,
        roughness: 0.92,
        flatShading: true,
      })
    ),
    windowGlow: sharedAssetCache.getOrCreateMaterial('bld-window-glass', () =>
      new THREE.MeshStandardMaterial({
        color: 0x385773,
        emissive: new THREE.Color(ART_PALETTE.accentAmber),
        emissiveIntensity: 0.25,
        roughness: 0.2,
      })
    ),
    awningRed: sharedAssetCache.getOrCreateMaterial('bld-awning-red', () =>
      new THREE.MeshStandardMaterial({
        color: ART_PALETTE.accentVermilion,
        roughness: 0.82,
        flatShading: true,
      })
    ),
    awningTeal: sharedAssetCache.getOrCreateMaterial('bld-awning-teal', () =>
      new THREE.MeshStandardMaterial({
        color: ART_PALETTE.seaMid,
        roughness: 0.82,
        flatShading: true,
      })
    ),
  };
}

/**
 * Builds the Harbor Tackle & Gear Shop (6.5m x 5.0m x 4.2m) with kawara gable roof,
 * awning, exterior rod rack, glowing paper lantern, and Vietnamese signboard.
 */
export function buildTackleShop(name = 'Prop_TackleShop'): THREE.Group {
  const root = new THREE.Group();
  root.name = name;
  const m = getBuildingMaterials();

  // Foundation plinth
  const plinth = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('shop-plinth', () => new THREE.BoxGeometry(6.7, 0.3, 5.2)),
    m.stoneBase
  );
  plinth.position.y = 0.15;
  root.add(plinth);

  // Main plaster body
  const body = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('shop-body', () => new THREE.BoxGeometry(6.4, 3.0, 4.9)),
    m.plaster
  );
  body.position.y = 1.8;
  root.add(body);

  // Lower cedar wainscoting
  const wainscot = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('shop-wainscot', () => new THREE.BoxGeometry(6.46, 1.05, 4.96)),
    m.cedar
  );
  wainscot.position.y = 0.82;
  root.add(wainscot);

  // Gable pitched roof (two angled slabs + ridge cap)
  const roofPanelGeo = sharedAssetCache.getOrCreateGeometry('shop-roof-panel', () =>
    new THREE.BoxGeometry(7.3, 0.16, 3.25)
  );
  const roofFront = new THREE.Mesh(roofPanelGeo, m.roof);
  roofFront.position.set(0, 3.78, 1.32);
  roofFront.rotation.x = 0.38;
  const roofBack = new THREE.Mesh(roofPanelGeo, m.roof);
  roofBack.position.set(0, 3.78, -1.32);
  roofBack.rotation.x = -0.38;
  const ridge = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('shop-roof-ridge', () => new THREE.BoxGeometry(7.45, 0.24, 0.34)),
    m.darkWood
  );
  ridge.position.set(0, 4.38, 0);
  root.add(roofFront, roofBack, ridge);

  // Front doorway & display window
  const door = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('shop-door', () => new THREE.BoxGeometry(1.3, 2.15, 0.1)),
    m.darkWood
  );
  door.position.set(-1.3, 1.38, 2.48);
  const displayWin = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('shop-win', () => new THREE.BoxGeometry(2.3, 1.45, 0.1)),
    m.windowGlow
  );
  displayWin.position.set(1.2, 1.65, 2.48);
  root.add(door, displayWin);

  // Slanted front awning
  const awning = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('shop-awning', () => new THREE.BoxGeometry(6.1, 0.1, 1.5)),
    m.awningRed
  );
  awning.position.set(0, 2.65, 3.1);
  awning.rotation.x = 0.28;
  root.add(awning);

  // Procedural Canvas signboard
  const signMat = sharedAssetCache.getOrCreateMaterial('shop-sign-mat', () =>
    new THREE.MeshStandardMaterial({
      map: getSignboardTexture('tackle-shop', 'TIỆM ĐỒ CÂU', 'Cần • Máy • Mồi Câu'),
      roughness: 0.72,
    })
  );
  const signboard = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('shop-signboard', () => new THREE.BoxGeometry(3.2, 1.15, 0.12)),
    signMat
  );
  signboard.position.set(0, 3.35, 2.55);
  root.add(signboard);

  // Exterior rod display rack on right side of entrance
  const rackBase = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('shop-rack-base', () => new THREE.BoxGeometry(0.95, 0.12, 0.4)),
    m.darkWood
  );
  rackBase.position.set(2.4, 0.36, 2.68);
  root.add(rackBase);
  const rodGeo = sharedAssetCache.getOrCreateGeometry('shop-disp-rod', () =>
    new THREE.CylinderGeometry(0.015, 0.024, 1.9, 6)
  );
  for (let i = 0; i < 3; i++) {
    const rod = new THREE.Mesh(rodGeo, m.awningTeal);
    rod.position.set(2.15 + i * 0.25, 1.32, 2.68);
    rod.rotation.x = -0.1;
    root.add(rod);
  }

  // Hanging amber paper lantern
  const lanternMat = sharedAssetCache.getOrCreateMaterial('shop-lantern-mat', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.accentAmber,
      emissive: new THREE.Color(ART_PALETTE.accentAmber),
      emissiveIntensity: 0.85,
      roughness: 0.5,
    })
  );
  const lantern = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('shop-lantern', () => new THREE.CylinderGeometry(0.16, 0.16, 0.42, 8)),
    lanternMat
  );
  lantern.position.set(-2.3, 2.25, 2.85);
  root.add(lantern);

  enableShadows(root, true, true);
  return root;
}

/**
 * Builds the open-front Fish Market Stall (8.0m x 4.5m x 3.8m) with noren curtains,
 * counter, ice tubs/crates, and Vietnamese signboard.
 */
export function buildFishMarketStall(name = 'Prop_FishMarketStall'): THREE.Group {
  const root = new THREE.Group();
  root.name = name;
  const m = getBuildingMaterials();

  const floor = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('mkt-floor', () => new THREE.BoxGeometry(8.2, 0.25, 4.7)),
    m.stoneBase
  );
  floor.position.y = 0.125;
  root.add(floor);

  // Back wall + timber corner posts
  const backWall = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('mkt-backwall', () => new THREE.BoxGeometry(7.8, 2.75, 0.28)),
    m.cedar
  );
  backWall.position.set(0, 1.6, -2.0);
  root.add(backWall);

  const postGeo = sharedAssetCache.getOrCreateGeometry('mkt-post', () => new THREE.BoxGeometry(0.22, 2.9, 0.22));
  for (const x of [-3.75, -1.25, 1.25, 3.75]) {
    for (const z of [-2.0, 2.0]) {
      const post = new THREE.Mesh(postGeo, m.darkWood);
      post.position.set(x, 1.68, z);
      root.add(post);
    }
  }

  // Pitched kawara roof
  const roofGeo = sharedAssetCache.getOrCreateGeometry('mkt-roof', () =>
    new THREE.BoxGeometry(8.8, 0.16, 5.4)
  );
  const roof = new THREE.Mesh(roofGeo, m.roof);
  roof.position.set(0, 3.42, 0);
  roof.rotation.x = 0.16;
  root.add(roof);

  // Noren curtains along front eaves
  const norenMat = sharedAssetCache.getOrCreateMaterial('mkt-noren-mat', () =>
    new THREE.MeshStandardMaterial({
      map: getNorenCurtainTexture('fish-market', 'CHỢ CÁ', '#1D4E75', '#F7F1E3'),
      roughness: 0.85,
      side: THREE.DoubleSide,
    })
  );
  const noren = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('mkt-noren', () => new THREE.PlaneGeometry(5.6, 0.68)),
    norenMat
  );
  noren.position.set(0, 2.65, 2.05);
  root.add(noren);

  // Counter & blue fish crates
  const counter = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('mkt-counter', () => new THREE.BoxGeometry(6.8, 0.95, 1.1)),
    m.cedar
  );
  counter.position.set(0, 0.72, 1.25);
  root.add(counter);

  const crateMat = m.awningTeal;
  const crateGeo = sharedAssetCache.getOrCreateGeometry('mkt-crate', () => new THREE.BoxGeometry(0.85, 0.28, 0.6));
  const iceMat = sharedAssetCache.getOrCreateMaterial('mkt-ice', () =>
    new THREE.MeshStandardMaterial({ color: 0xe6f7fc, roughness: 0.25 })
  );
  const iceGeo = sharedAssetCache.getOrCreateGeometry('mkt-ice-bed', () => new THREE.BoxGeometry(0.75, 0.08, 0.5));

  for (let i = -2; i <= 2; i++) {
    const crate = new THREE.Mesh(crateGeo, crateMat);
    crate.position.set(i * 1.15, 1.32, 1.25);
    const ice = new THREE.Mesh(iceGeo, iceMat);
    ice.position.set(i * 1.15, 1.44, 1.25);
    root.add(crate, ice);
  }

  // Market signboard
  const signMat = sharedAssetCache.getOrCreateMaterial('mkt-sign-mat', () =>
    new THREE.MeshStandardMaterial({
      map: getSignboardTexture('fish-market', 'CHỢ CÁ HẢI SẢN', 'Thu Mua Cá Tươi Giá Cao', '#162B42', '#E5A93C', '#F7F1E3'),
      roughness: 0.7,
    })
  );
  const sign = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('mkt-sign', () => new THREE.BoxGeometry(3.8, 1.05, 0.12)),
    signMat
  );
  sign.position.set(0, 3.65, 2.25);
  root.add(sign);

  enableShadows(root, true, true);
  return root;
}

/**
 * Builds a stylized coastal Japanese house / machiya for harbor town backdrop & streets.
 */
export function buildCoastalHouse(variant: 0 | 1 | 2 = 0, name = 'Prop_CoastalHouse'): THREE.Group {
  const root = new THREE.Group();
  root.name = `${name}_${variant}`;
  const m = getBuildingMaterials();

  const wallMat = variant === 1 ? m.cedar : m.plaster;
  const plinth = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('house-plinth', () => new THREE.BoxGeometry(5.6, 0.35, 5.2)),
    m.stoneBase
  );
  plinth.position.y = 0.175;
  const body = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('house-body', () => new THREE.BoxGeometry(5.2, 3.1, 4.8)),
    wallMat
  );
  body.position.y = 1.9;
  root.add(plinth, body);

  if (variant === 2) {
    // Second story loft
    const upper = new THREE.Mesh(
      sharedAssetCache.getOrCreateGeometry('house-upper', () => new THREE.BoxGeometry(4.4, 2.1, 4.0)),
      m.plaster
    );
    upper.position.y = 4.4;
    root.add(upper);
  }

  const roofY = variant === 2 ? 5.75 : 3.78;
  const roofHalfGeo = sharedAssetCache.getOrCreateGeometry('house-roof-half', () =>
    new THREE.BoxGeometry(6.1, 0.16, 3.1)
  );
  const rf1 = new THREE.Mesh(roofHalfGeo, m.roof);
  rf1.position.set(0, roofY, 1.25);
  rf1.rotation.x = 0.36;
  const rf2 = new THREE.Mesh(roofHalfGeo, m.roof);
  rf2.position.set(0, roofY, -1.25);
  rf2.rotation.x = -0.36;
  root.add(rf1, rf2);

  // Sliding front door + windows
  const door = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('house-door', () => new THREE.BoxGeometry(1.1, 2.0, 0.1)),
    m.darkWood
  );
  door.position.set(-1.1, 1.35, 2.42);
  const win = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('house-win', () => new THREE.BoxGeometry(1.6, 1.15, 0.1)),
    m.windowGlow
  );
  win.position.set(1.1, 1.75, 2.42);
  root.add(door, win);

  enableShadows(root, true, true);
  return root;
}
