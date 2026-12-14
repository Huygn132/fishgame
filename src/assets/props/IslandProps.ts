import * as THREE from 'three';
import { ART_PALETTE } from '../../world/lightingAndStyle';
import { sharedAssetCache } from '../core/AssetCache';
import {
  applyVerticalVertexGradient,
  enableShadows,
  jitterVerticesWatertight,
  mulberry32,
} from '../core/GeometryUtils';
import { getWoodPlankTexture } from '../textures/CanvasTextures';

/**
 * Builds a dramatic stylized sea-cave rock arch & coastal cliff formation for Emerald Island.
 */
export function buildSeaCaveArch(
  widthM = 11,
  heightM = 7.5,
  name = 'Prop_SeaCaveArch'
): THREE.Group {
  const root = new THREE.Group();
  root.name = name;

  const rockMat = sharedAssetCache.getOrCreateMaterial('island-cliff-rock', () =>
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      flatShading: true,
    })
  );
  const mossMat = sharedAssetCache.getOrCreateMaterial('island-cliff-moss', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.foliagePine,
      roughness: 0.84,
      flatShading: true,
    })
  );

  const pillarGeo = sharedAssetCache.getOrCreateGeometry('cave-pillar-geo', () => {
    const g = new THREE.CylinderGeometry(2.1, 3.2, 6.4, 7, 3);
    jitterVerticesWatertight(g, 0.45, 0.25, 0.45, 313);
    applyVerticalVertexGradient(g, ART_PALETTE.concreteWet, ART_PALETTE.rockSlate, -3.2, 2.8);
    return g;
  });

  const leftPillar = new THREE.Mesh(pillarGeo, rockMat);
  leftPillar.position.set(-widthM * 0.36, heightM * 0.4, 0);
  const rightPillar = new THREE.Mesh(pillarGeo, rockMat);
  rightPillar.position.set(widthM * 0.36, heightM * 0.4, 0.3);
  rightPillar.rotation.y = 1.4;
  root.add(leftPillar, rightPillar);

  const archSpanGeo = sharedAssetCache.getOrCreateGeometry('cave-span-geo', () => {
    const g = new THREE.DodecahedronGeometry(3.4, 1);
    g.scale(1.9, 0.65, 1.15);
    jitterVerticesWatertight(g, 0.4, 0.25, 0.35, 617);
    applyVerticalVertexGradient(g, ART_PALETTE.rockSlate, 0x7c838a, -2.0, 2.0);
    return g;
  });

  const archSpan = new THREE.Mesh(archSpanGeo, rockMat);
  archSpan.position.set(0, heightM * 0.85, 0.1);
  root.add(archSpan);

  // Lush emerald moss cap on top of sea arch
  const mossCapGeo = sharedAssetCache.getOrCreateGeometry('cave-moss-cap', () => {
    const g = new THREE.DodecahedronGeometry(2.8, 0);
    g.scale(2.0, 0.35, 1.1);
    return jitterVerticesWatertight(g, 0.25, 0.1, 0.22, 919);
  });
  const mossCap = new THREE.Mesh(mossCapGeo, mossMat);
  mossCap.position.set(0, heightM * 1.05, 0.1);
  root.add(mossCap);

  enableShadows(root, true, true);
  return root;
}

/**
 * Builds a multi-tiered coastal headland cliff cluster with lush emerald canopy cap.
 */
export function buildCoastalCliffCluster(
  seed = 1,
  scale = 1.0,
  name = 'Prop_CoastalCliff'
): THREE.Group {
  const root = new THREE.Group();
  root.name = name;
  root.scale.setScalar(scale);

  const rockMat = sharedAssetCache.getOrCreateMaterial('island-cliff-rock', () =>
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      flatShading: true,
    })
  );
  const grassMat = sharedAssetCache.getOrCreateMaterial('island-cliff-grass', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.foliageSun,
      roughness: 0.82,
      flatShading: true,
    })
  );

  const blockGeo = sharedAssetCache.getOrCreateGeometry('cliff-block-geo', () => {
    const g = new THREE.CylinderGeometry(2.6, 3.6, 6.2, 6, 2);
    jitterVerticesWatertight(g, 0.45, 0.25, 0.45, 421);
    applyVerticalVertexGradient(g, ART_PALETTE.concreteWet, ART_PALETTE.rockSlate, -3.0, 2.8);
    return g;
  });
  const capGeo = sharedAssetCache.getOrCreateGeometry('cliff-cap-geo', () =>
    new THREE.CylinderGeometry(2.55, 2.75, 0.55, 6)
  );

  const rand = mulberry32(seed);
  for (let i = 0; i < 3; i++) {
    const hScale = 0.72 + rand() * 0.55;
    const x = (i - 1) * 3.1 + (rand() - 0.5) * 0.8;
    const z = (rand() - 0.5) * 2.2;
    const block = new THREE.Mesh(blockGeo, rockMat);
    block.position.set(x, 3.0 * hScale, z);
    block.scale.set(0.9 + rand() * 0.3, hScale, 0.9 + rand() * 0.3);
    block.rotation.y = rand() * Math.PI;

    const cap = new THREE.Mesh(capGeo, grassMat);
    cap.position.set(x, 6.1 * hScale, z);
    cap.scale.set(block.scale.x, 1, block.scale.z);
    cap.rotation.y = block.rotation.y;
    root.add(block, cap);
  }

  enableShadows(root, true, true);
  return root;
}

/**
 * Builds a rustic island timber landing dock (for Emerald Island).
 * Deck top at y = 0.
 */
export function buildIslandDock(
  lengthM = 9,
  widthM = 3.2,
  name = 'Prop_IslandDock'
): THREE.Group {
  const root = new THREE.Group();
  root.name = name;

  const woodMat = sharedAssetCache.getOrCreateMaterial(`island-dock-wood-${lengthM}`, () =>
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: getWoodPlankTexture('cedar', 1, 3),
      roughness: 0.85,
      flatShading: true,
    })
  );
  const darkWoodMat = sharedAssetCache.getOrCreateMaterial('island-dock-dark', () =>
    new THREE.MeshStandardMaterial({ color: ART_PALETTE.woodDark, roughness: 0.88, flatShading: true })
  );

  const deck = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry(`island-dock-deck-${lengthM}x${widthM}`, () =>
      new THREE.BoxGeometry(widthM, 0.14, lengthM)
    ),
    woodMat
  );
  deck.position.y = -0.07;
  root.add(deck);

  const pilingGeo = sharedAssetCache.getOrCreateGeometry('island-dock-piling', () =>
    new THREE.CylinderGeometry(0.14, 0.16, 4.0, 7)
  );
  for (const z of [-lengthM * 0.42, 0, lengthM * 0.42]) {
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(pilingGeo, darkWoodMat);
      p.position.set(side * (widthM * 0.5 - 0.18), -1.7, z);
      root.add(p);
    }
  }

  enableShadows(root, true, true);
  return root;
}

/**
 * Builds an iconic Japanese coastal vermilion Torii gate overlooking Emerald Island waters.
 */
export function buildToriiGate(scale = 1.0, name = 'Prop_CoastalTorii'): THREE.Group {
  const root = new THREE.Group();
  root.name = name;
  root.scale.setScalar(scale);

  const vermilionMat = sharedAssetCache.getOrCreateMaterial('prop-vermilion', () =>
    new THREE.MeshStandardMaterial({ color: ART_PALETTE.accentVermilion, roughness: 0.72, flatShading: true })
  );
  const darkMat = sharedAssetCache.getOrCreateMaterial('torii-dark', () =>
    new THREE.MeshStandardMaterial({ color: 0x1d232b, roughness: 0.8, flatShading: true })
  );

  const pillarGeo = sharedAssetCache.getOrCreateGeometry('torii-pillar', () =>
    new THREE.CylinderGeometry(0.15, 0.19, 3.6, 8)
  );
  const baseGeo = sharedAssetCache.getOrCreateGeometry('torii-base', () =>
    new THREE.CylinderGeometry(0.22, 0.26, 0.42, 8)
  );
  for (const side of [-1, 1]) {
    const base = new THREE.Mesh(baseGeo, darkMat);
    base.position.set(side * 1.25, 0.21, 0);
    const pillar = new THREE.Mesh(pillarGeo, vermilionMat);
    pillar.position.set(side * 1.25, 1.9, 0);
    pillar.rotation.z = side * 0.04;
    root.add(base, pillar);
  }

  const nuki = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('torii-nuki', () => new THREE.BoxGeometry(3.5, 0.18, 0.16)),
    vermilionMat
  );
  nuki.position.set(0, 2.85, 0);

  const kasagi = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('torii-kasagi', () => new THREE.BoxGeometry(4.2, 0.26, 0.34)),
    darkMat
  );
  kasagi.position.set(0, 3.68, 0);

  const shimaki = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('torii-shimaki', () => new THREE.BoxGeometry(3.9, 0.18, 0.26)),
    vermilionMat
  );
  shimaki.position.set(0, 3.48, 0);

  const tablet = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('torii-tablet', () => new THREE.BoxGeometry(0.32, 0.54, 0.18)),
    darkMat
  );
  tablet.position.set(0, 3.16, 0);

  root.add(nuki, kasagi, shimaki, tablet);
  enableShadows(root, true, true);
  return root;
}

/**
 * Builds a traditional Japanese stone lantern (Ishi-doro) for riverbanks & island shrines.
 */
export function buildStoneLantern(name = 'Prop_StoneLantern'): THREE.Group {
  const root = new THREE.Group();
  root.name = name;

  const stoneMat = sharedAssetCache.getOrCreateMaterial('toro-stone', () =>
    new THREE.MeshStandardMaterial({ color: ART_PALETTE.concreteLight, roughness: 0.92, flatShading: true })
  );
  const glowMat = sharedAssetCache.getOrCreateMaterial('toro-glow', () =>
    new THREE.MeshStandardMaterial({
      color: 0xfff0c2,
      emissive: new THREE.Color(ART_PALETTE.accentAmber),
      emissiveIntensity: 0.9,
      roughness: 0.4,
    })
  );

  const plinth = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('toro-plinth', () => new THREE.CylinderGeometry(0.32, 0.4, 0.26, 6)),
    stoneMat
  );
  plinth.position.y = 0.13;
  const post = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('toro-post', () => new THREE.CylinderGeometry(0.13, 0.16, 0.85, 6)),
    stoneMat
  );
  post.position.y = 0.68;
  const platform = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('toro-platform', () => new THREE.CylinderGeometry(0.34, 0.22, 0.18, 6)),
    stoneMat
  );
  platform.position.y = 1.18;
  const fireBox = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('toro-firebox', () => new THREE.CylinderGeometry(0.18, 0.18, 0.34, 6)),
    glowMat
  );
  fireBox.position.y = 1.44;
  const roof = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('toro-roof', () => new THREE.ConeGeometry(0.46, 0.34, 6)),
    stoneMat
  );
  roof.position.y = 1.76;

  root.add(plinth, post, platform, fireBox, roof);
  enableShadows(root, true, true);
  return root;
}
