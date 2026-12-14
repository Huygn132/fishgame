import * as THREE from 'three';
import { ART_PALETTE } from '../../world/lightingAndStyle';
import { sharedAssetCache } from '../core/AssetCache';
import { enableShadows } from '../core/GeometryUtils';
import { getSignboardTexture } from '../textures/CanvasTextures';

/**
 * Builds a 1.6m coastal wooden slat bench with cast-iron legs (seat at 0.44m).
 */
export function buildBench(name = 'Prop_Bench'): THREE.Group {
  const root = new THREE.Group();
  root.name = name;

  const woodMat = sharedAssetCache.getOrCreateMaterial('street-cedar', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.woodCedar,
      roughness: 0.84,
      flatShading: true,
    })
  );
  const ironMat = sharedAssetCache.getOrCreateMaterial('street-iron', () =>
    new THREE.MeshStandardMaterial({
      color: 0x252d36,
      roughness: 0.52,
      metalness: 0.65,
      flatShading: true,
    })
  );

  // Cast iron side frames
  const legGeo = sharedAssetCache.getOrCreateGeometry('bench-leg', () => new THREE.BoxGeometry(0.08, 0.44, 0.5));
  const armGeo = sharedAssetCache.getOrCreateGeometry('bench-arm', () => new THREE.BoxGeometry(0.07, 0.42, 0.08));
  for (const side of [-0.68, 0.68]) {
    const leg = new THREE.Mesh(legGeo, ironMat);
    leg.position.set(side, 0.22, 0);
    const backPost = new THREE.Mesh(armGeo, ironMat);
    backPost.position.set(side, 0.62, -0.22);
    backPost.rotation.x = -0.14;
    root.add(leg, backPost);
  }

  // Seat & backrest slats
  const slatGeo = sharedAssetCache.getOrCreateGeometry('bench-slat', () => new THREE.BoxGeometry(1.56, 0.045, 0.14));
  for (const z of [-0.14, 0.02, 0.18]) {
    const seatSlat = new THREE.Mesh(slatGeo, woodMat);
    seatSlat.position.set(0, 0.44, z);
    root.add(seatSlat);
  }
  for (const y of [0.62, 0.78]) {
    const backSlat = new THREE.Mesh(slatGeo, woodMat);
    backSlat.position.set(0, y, -0.23);
    backSlat.rotation.x = Math.PI * 0.44;
    root.add(backSlat);
  }

  enableShadows(root, true, true);
  return root;
}

export interface StreetlightRig {
  readonly root: THREE.Group;
  readonly bulbMaterial: THREE.MeshStandardMaterial;
  setNightFactor: (factor01: number) => void;
}

/**
 * Builds a 3.6m Japanese coastal gooseneck streetlamp with warm evening emissive globe.
 */
export function buildStreetlight(name = 'Prop_Streetlight'): StreetlightRig {
  const root = new THREE.Group();
  root.name = name;

  const poleMat = sharedAssetCache.getOrCreateMaterial('street-pole', () =>
    new THREE.MeshStandardMaterial({
      color: 0x2a394a,
      roughness: 0.45,
      metalness: 0.68,
      flatShading: true,
    })
  );
  // Dedicated material instance so night glow transitions smoothly
  const bulbMaterial = new THREE.MeshStandardMaterial({
    color: 0xfff0c2,
    emissive: new THREE.Color(ART_PALETTE.accentAmber),
    emissiveIntensity: 0.1,
    roughness: 0.25,
  });

  const base = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('lamp-base', () => new THREE.CylinderGeometry(0.12, 0.18, 0.45, 8)),
    poleMat
  );
  base.position.y = 0.225;

  const post = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('lamp-post', () => new THREE.CylinderGeometry(0.05, 0.08, 3.2, 8)),
    poleMat
  );
  post.position.y = 1.95;

  const arm = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('lamp-arm', () => new THREE.BoxGeometry(0.07, 0.07, 0.75)),
    poleMat
  );
  arm.position.set(0, 3.5, 0.32);

  const hood = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('lamp-hood', () => new THREE.ConeGeometry(0.24, 0.16, 8)),
    poleMat
  );
  hood.position.set(0, 3.46, 0.64);

  const bulb = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('lamp-bulb', () => new THREE.SphereGeometry(0.12, 8, 6)),
    bulbMaterial
  );
  bulb.position.set(0, 3.33, 0.64);

  root.add(base, post, arm, hood, bulb);
  enableShadows(root, true, true);

  return {
    root,
    bulbMaterial,
    setNightFactor: (factor01: number) => {
      const f = THREE.MathUtils.clamp(factor01, 0, 1);
      bulbMaterial.emissiveIntensity = THREE.MathUtils.lerp(0.05, 1.85, f);
    },
  };
}

/**
 * Builds a cast-iron harbor mooring bollard.
 */
export function buildBollard(name = 'Prop_Bollard'): THREE.Group {
  const root = new THREE.Group();
  root.name = name;
  const ironMat = sharedAssetCache.getOrCreateMaterial('street-iron', () =>
    new THREE.MeshStandardMaterial({
      color: 0x252d36,
      roughness: 0.52,
      metalness: 0.65,
      flatShading: true,
    })
  );
  const base = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('bollard-base', () => new THREE.BoxGeometry(0.38, 0.08, 0.38)),
    ironMat
  );
  base.position.y = 0.04;
  const stem = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('bollard-stem', () => new THREE.CylinderGeometry(0.11, 0.13, 0.42, 8)),
    ironMat
  );
  stem.position.y = 0.25;
  const cap = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('bollard-cap', () => new THREE.CylinderGeometry(0.15, 0.13, 0.1, 8)),
    ironMat
  );
  cap.position.y = 0.49;
  root.add(base, stem, cap);
  enableShadows(root, true, true);
  return root;
}

/**
 * Builds a dockside life-preserver ring post.
 */
export function buildLifeRingPost(name = 'Prop_LifeRingPost'): THREE.Group {
  const root = new THREE.Group();
  root.name = name;
  const woodMat = sharedAssetCache.getOrCreateMaterial('street-cedar', () =>
    new THREE.MeshStandardMaterial({ color: ART_PALETTE.woodCedar, roughness: 0.84, flatShading: true })
  );
  const redMat = sharedAssetCache.getOrCreateMaterial('prop-vermilion', () =>
    new THREE.MeshStandardMaterial({ color: ART_PALETTE.accentVermilion, roughness: 0.72, flatShading: true })
  );
  const whiteMat = sharedAssetCache.getOrCreateMaterial('prop-plaster-cream', () =>
    new THREE.MeshStandardMaterial({ color: ART_PALETTE.plasterCream, roughness: 0.82, flatShading: true })
  );

  const post = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('lifering-post', () => new THREE.BoxGeometry(0.12, 1.25, 0.12)),
    woodMat
  );
  post.position.y = 0.625;
  const ring = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('lifering-torus', () => new THREE.TorusGeometry(0.28, 0.075, 7, 12)),
    redMat
  );
  ring.position.set(0, 0.92, 0.1);
  const stripe = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('lifering-stripe', () => new THREE.BoxGeometry(0.16, 0.17, 0.17)),
    whiteMat
  );
  stripe.position.set(0, 1.2, 0.1);
  root.add(post, ring, stripe);
  enableShadows(root, true, true);
  return root;
}

/**
 * Builds an angler cooler box (tackle/ice box) for dockside flavor.
 */
export function buildCoolerBox(color = 0x2fa8b8, name = 'Prop_CoolerBox'): THREE.Group {
  const root = new THREE.Group();
  root.name = name;
  const bodyMat = sharedAssetCache.getOrCreateMaterial(`cooler-${color.toString(16)}`, () =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.45, flatShading: true })
  );
  const lidMat = sharedAssetCache.getOrCreateMaterial('cooler-lid', () =>
    new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.4, flatShading: true })
  );
  const body = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('cooler-body', () => new THREE.BoxGeometry(0.56, 0.34, 0.34)),
    bodyMat
  );
  body.position.y = 0.17;
  const lid = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('cooler-lid-geo', () => new THREE.BoxGeometry(0.59, 0.07, 0.37)),
    lidMat
  );
  lid.position.y = 0.36;
  root.add(body, lid);
  enableShadows(root, true, true);
  return root;
}

/**
 * Builds an iconic Japanese coastal drink vending machine (glowing display window).
 */
export function buildVendingMachine(name = 'Prop_VendingMachine'): THREE.Group {
  const root = new THREE.Group();
  root.name = name;
  const bodyMat = sharedAssetCache.getOrCreateMaterial('vend-body', () =>
    new THREE.MeshStandardMaterial({ color: 0xe8eff5, roughness: 0.42, metalness: 0.15, flatShading: true })
  );
  const accentMat = sharedAssetCache.getOrCreateMaterial('vend-accent', () =>
    new THREE.MeshStandardMaterial({ color: 0x2674a6, roughness: 0.4, flatShading: true })
  );
  const glowMat = sharedAssetCache.getOrCreateMaterial('vend-display', () =>
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xbce8ff),
      emissiveIntensity: 0.55,
      roughness: 0.2,
    })
  );

  const cabinet = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('vend-cabinet', () => new THREE.BoxGeometry(1.05, 1.88, 0.72)),
    bodyMat
  );
  cabinet.position.y = 0.94;
  const stripe = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('vend-stripe', () => new THREE.BoxGeometry(1.07, 0.36, 0.74)),
    accentMat
  );
  stripe.position.y = 1.68;
  const windowPane = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('vend-win', () => new THREE.BoxGeometry(0.82, 0.72, 0.04)),
    glowMat
  );
  windowPane.position.set(0, 1.18, 0.36);
  const slot = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('vend-slot', () => new THREE.BoxGeometry(0.75, 0.24, 0.06)),
    accentMat
  );
  slot.position.set(0, 0.34, 0.36);
  root.add(cabinet, stripe, windowPane, slot);
  enableShadows(root, true, true);
  return root;
}

/**
 * Builds a wooden coastal notice / travel board with crisp Vietnamese Canvas signage.
 */
export function buildNoticeSign(
  id: string,
  title: string,
  subtitle: string,
  name = 'Prop_NoticeSign'
): THREE.Group {
  const root = new THREE.Group();
  root.name = name;

  const woodMat = sharedAssetCache.getOrCreateMaterial('street-dark-wood', () =>
    new THREE.MeshStandardMaterial({ color: ART_PALETTE.woodDark, roughness: 0.88, flatShading: true })
  );
  const signMat = sharedAssetCache.getOrCreateMaterial(`notice-sign-${id}`, () =>
    new THREE.MeshStandardMaterial({
      map: getSignboardTexture(id, title, subtitle),
      roughness: 0.75,
    })
  );

  const postGeo = sharedAssetCache.getOrCreateGeometry('sign-post', () => new THREE.BoxGeometry(0.11, 1.8, 0.11));
  for (const x of [-0.72, 0.72]) {
    const post = new THREE.Mesh(postGeo, woodMat);
    post.position.set(x, 0.9, 0);
    root.add(post);
  }
  const board = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('sign-board', () => new THREE.BoxGeometry(1.72, 0.92, 0.09)),
    signMat
  );
  board.position.set(0, 1.35, 0);
  const roof = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('sign-roof', () => new THREE.BoxGeometry(1.92, 0.1, 0.42)),
    woodMat
  );
  roof.position.set(0, 1.88, 0);
  root.add(board, roof);
  enableShadows(root, true, true);
  return root;
}
