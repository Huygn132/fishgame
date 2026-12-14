import * as THREE from 'three';
import { ART_PALETTE } from '../../world/lightingAndStyle';
import { sharedAssetCache } from '../core/AssetCache';
import {
  applyVerticalVertexGradient,
  enableShadows,
  jitterVerticesWatertight,
  mulberry32,
} from '../core/GeometryUtils';
import { getConcreteTexture, getWoodPlankTexture } from '../textures/CanvasTextures';

/**
 * Builds a stylized Japanese riverside wooden footbridge spanning Silver River.
 * Span runs along X axis (-lengthM/2 to +lengthM/2) with gentle arch peak at center.
 * Deck surface at center is ~y = 0.65m above end abutments (y = 0).
 */
export function buildRiverBridge(
  lengthM = 16,
  widthM = 3.2,
  name = 'Prop_RiverBridge'
): THREE.Group {
  const root = new THREE.Group();
  root.name = name;

  const deckMat = sharedAssetCache.getOrCreateMaterial('river-bridge-deck', () =>
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: getWoodPlankTexture('pier', 3, 1),
      roughness: 0.85,
      flatShading: true,
    })
  );
  const railMat = sharedAssetCache.getOrCreateMaterial('river-bridge-cedar', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.woodCedar,
      roughness: 0.82,
      flatShading: true,
    })
  );
  const stoneMat = sharedAssetCache.getOrCreateMaterial('river-bridge-stone', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.concreteLight,
      map: getConcreteTexture(false, 2, 1),
      roughness: 0.9,
      flatShading: true,
    })
  );
  const finialMat = sharedAssetCache.getOrCreateMaterial('river-bridge-finial', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.accentAmber,
      emissive: new THREE.Color(ART_PALETTE.accentAmber),
      emissiveIntensity: 0.25,
      roughness: 0.35,
      metalness: 0.55,
    })
  );

  // Stone bank abutments at both ends
  const abutmentGeo = sharedAssetCache.getOrCreateGeometry(`bridge-abut-${widthM}`, () =>
    new THREE.BoxGeometry(1.4, 1.4, widthM + 0.5)
  );
  for (const side of [-1, 1]) {
    const abut = new THREE.Mesh(abutmentGeo, stoneMat);
    abut.position.set(side * (lengthM * 0.5 - 0.3), -0.65, 0);
    root.add(abut);
  }

  // Segmented arched deck & side stringers (7 segments)
  const segCount = 7;
  const segLen = lengthM / segCount;
  const segGeo = sharedAssetCache.getOrCreateGeometry(`bridge-seg-${segCount}-${widthM}`, () =>
    new THREE.BoxGeometry(segLen + 0.08, 0.16, widthM)
  );
  const beamGeo = sharedAssetCache.getOrCreateGeometry(`bridge-beam-${segCount}`, () =>
    new THREE.BoxGeometry(segLen + 0.08, 0.22, 0.18)
  );
  const postGeo = sharedAssetCache.getOrCreateGeometry('bridge-post', () =>
    new THREE.BoxGeometry(0.14, 1.05, 0.14)
  );
  const finialGeo = sharedAssetCache.getOrCreateGeometry('bridge-finial', () =>
    new THREE.SphereGeometry(0.1, 7, 5)
  );
  const topRailGeo = sharedAssetCache.getOrCreateGeometry(`bridge-toprail-${segCount}`, () =>
    new THREE.BoxGeometry(segLen + 0.12, 0.1, 0.14)
  );

  const archHeight = 0.68;
  const evalArchY = (x: number): number => {
    const u = x / (lengthM * 0.5);
    return Math.max(0, 1 - u * u) * archHeight;
  };
  const evalSlope = (x: number): number => {
    const u = x / (lengthM * 0.5);
    return (-2 * u * archHeight) / (lengthM * 0.5);
  };

  for (let i = 0; i < segCount; i++) {
    const cx = -lengthM * 0.5 + (i + 0.5) * segLen;
    const cy = evalArchY(cx);
    const rotZ = Math.atan(evalSlope(cx));

    const deckSeg = new THREE.Mesh(segGeo, deckMat);
    deckSeg.position.set(cx, cy - 0.08, 0);
    deckSeg.rotation.z = rotZ;
    root.add(deckSeg);

    for (const zSide of [-1, 1]) {
      const rz = zSide * (widthM * 0.5 - 0.12);
      const beam = new THREE.Mesh(beamGeo, railMat);
      beam.position.set(cx, cy - 0.22, rz);
      beam.rotation.z = rotZ;

      const topRail = new THREE.Mesh(topRailGeo, railMat);
      topRail.position.set(cx, cy + 0.92, rz);
      topRail.rotation.z = rotZ;
      root.add(beam, topRail);
    }
  }

  // Railing posts & decorative giboshi finials at piers
  const postCount = segCount + 1;
  for (let i = 0; i < postCount; i++) {
    const px = -lengthM * 0.5 + i * segLen;
    const py = evalArchY(px);
    for (const zSide of [-1, 1]) {
      const rz = zSide * (widthM * 0.5 - 0.12);
      const post = new THREE.Mesh(postGeo, railMat);
      post.position.set(px, py + 0.45, rz);
      root.add(post);

      if (i === 0 || i === postCount - 1 || i === Math.floor(postCount / 2)) {
        const finial = new THREE.Mesh(finialGeo, finialMat);
        finial.position.set(px, py + 1.04, rz);
        root.add(finial);
      }
    }
  }

  // Twin wooden support pilings under bridge span
  const pilingGeo = sharedAssetCache.getOrCreateGeometry('bridge-piling', () =>
    new THREE.CylinderGeometry(0.16, 0.18, 3.2, 7)
  );
  for (const px of [-lengthM * 0.24, lengthM * 0.24]) {
    for (const zSide of [-1, 1]) {
      const piling = new THREE.Mesh(pilingGeo, railMat);
      piling.position.set(px, -1.05, zSide * (widthM * 0.42));
      root.add(piling);
    }
  }

  enableShadows(root, true, true);
  return root;
}

/**
 * Builds a concrete riverside drainage culvert / sluice gate structure (for Silver River).
 */
export function buildRiverCulvert(widthM = 4.2, name = 'Prop_RiverCulvert'): THREE.Group {
  const root = new THREE.Group();
  root.name = name;

  const concreteMat = sharedAssetCache.getOrCreateMaterial('culvert-concrete', () =>
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: getConcreteTexture(true, 2, 2),
      roughness: 0.92,
      flatShading: true,
    })
  );
  const ironMat = sharedAssetCache.getOrCreateMaterial('culvert-iron', () =>
    new THREE.MeshStandardMaterial({
      color: 0x2c3640,
      roughness: 0.48,
      metalness: 0.68,
      flatShading: true,
    })
  );
  const accentMat = sharedAssetCache.getOrCreateMaterial('culvert-wheel', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.accentVermilion,
      roughness: 0.55,
      metalness: 0.3,
      flatShading: true,
    })
  );
  const darkTunnelMat = sharedAssetCache.getOrCreateMaterial('culvert-tunnel', () =>
    new THREE.MeshStandardMaterial({
      color: 0x0d1b26,
      roughness: 0.95,
    })
  );

  // Wing walls + headwall
  const wallGeo = sharedAssetCache.getOrCreateGeometry(`culvert-wall-${widthM}`, () =>
    new THREE.BoxGeometry(widthM, 2.4, 0.9)
  );
  const headwall = new THREE.Mesh(wallGeo, concreteMat);
  headwall.position.set(0, 1.0, 0);
  root.add(headwall);

  const wingGeo = sharedAssetCache.getOrCreateGeometry('culvert-wing', () =>
    new THREE.BoxGeometry(0.45, 2.0, 2.1)
  );
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, concreteMat);
    wing.position.set(side * (widthM * 0.5 - 0.1), 0.8, 1.2);
    wing.rotation.y = side * 0.25;
    root.add(wing);
  }

  // Culvert arch tunnel mouth
  const mouth = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('culvert-mouth', () => new THREE.CylinderGeometry(0.92, 0.92, 1.0, 10)),
    darkTunnelMat
  );
  mouth.rotation.x = Math.PI / 2;
  mouth.position.set(0, 0.55, 0.04);
  root.add(mouth);

  // Steel sluice gate frame + handwheel on top
  const framePostGeo = sharedAssetCache.getOrCreateGeometry('culvert-frame-post', () =>
    new THREE.BoxGeometry(0.14, 3.2, 0.14)
  );
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(framePostGeo, ironMat);
    post.position.set(side * 0.95, 1.7, 0.52);
    root.add(post);
  }
  const crossBar = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('culvert-crossbar', () => new THREE.BoxGeometry(2.15, 0.16, 0.2)),
    ironMat
  );
  crossBar.position.set(0, 3.25, 0.52);
  const wheel = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('culvert-wheel-torus', () => new THREE.TorusGeometry(0.24, 0.035, 5, 10)),
    accentMat
  );
  wheel.rotation.x = Math.PI / 2;
  wheel.position.set(0, 3.5, 0.52);
  const screw = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('culvert-screw', () => new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6)),
    ironMat
  );
  screw.position.set(0, 2.7, 0.52);
  root.add(crossBar, wheel, screw);

  enableShadows(root, true, true);
  return root;
}

/**
 * Builds a lush riverside shrub / bush cluster with optional coastal blossom accents.
 */
export function buildRiverBush(seed = 1, hasBlossoms = false, name = 'Prop_RiverBush'): THREE.Group {
  const root = new THREE.Group();
  root.name = name;

  const bushMat = sharedAssetCache.getOrCreateMaterial('river-bush-mat', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.foliageSun,
      roughness: 0.84,
      flatShading: true,
    })
  );
  const puffGeo = sharedAssetCache.getOrCreateGeometry('river-bush-puff', () => {
    const g = new THREE.DodecahedronGeometry(0.55, 0);
    return jitterVerticesWatertight(g, 0.08, 0.06, 0.08, 211);
  });

  const rand = mulberry32(seed);
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(puffGeo, bushMat);
    const angle = (i / 4) * Math.PI * 2 + rand() * 0.5;
    const dist = i === 0 ? 0 : 0.35 + rand() * 0.18;
    const s = i === 0 ? 1.05 : 0.68 + rand() * 0.25;
    puff.position.set(Math.cos(angle) * dist, 0.35 * s, Math.sin(angle) * dist);
    puff.scale.set(s * 1.1, s * 0.82, s * 1.1);
    root.add(puff);
  }

  if (hasBlossoms) {
    const blossomMat = sharedAssetCache.getOrCreateMaterial('river-blossom-mat', () =>
      new THREE.MeshStandardMaterial({ color: 0x8bb6f2, roughness: 0.72, flatShading: true })
    );
    const blossomGeo = sharedAssetCache.getOrCreateGeometry('river-blossom-geo', () =>
      new THREE.OctahedronGeometry(0.11, 0)
    );
    for (let i = 0; i < 5; i++) {
      const b = new THREE.Mesh(blossomGeo, blossomMat);
      b.position.set((rand() - 0.5) * 0.75, 0.42 + rand() * 0.28, (rand() - 0.5) * 0.75);
      root.add(b);
    }
  }

  enableShadows(root, true, true);
  return root;
}

/**
 * Builds a stylized Japanese bamboo grove cluster for Silver River banks.
 */
export function buildBambooCluster(seed = 1, name = 'Prop_BambooCluster'): THREE.Group {
  const root = new THREE.Group();
  root.name = name;

  const culmMat = sharedAssetCache.getOrCreateMaterial('river-bamboo-culm', () =>
    new THREE.MeshStandardMaterial({
      color: 0x6ea64b,
      roughness: 0.68,
      flatShading: true,
    })
  );
  const leafMat = sharedAssetCache.getOrCreateMaterial('river-bamboo-leaf', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.foliageSun,
      roughness: 0.78,
      flatShading: true,
    })
  );

  const stalkGeo = sharedAssetCache.getOrCreateGeometry('bamboo-stalk', () => {
    const g = new THREE.CylinderGeometry(0.045, 0.06, 4.4, 6);
    applyVerticalVertexGradient(g, 0x4f7d38, 0x82b85a, -2.2, 2.2);
    return g;
  });
  const leafGeo = sharedAssetCache.getOrCreateGeometry('bamboo-leaf-puff', () =>
    new THREE.ConeGeometry(0.42, 0.85, 5)
  );

  const rand = mulberry32(seed + 71);
  for (let i = 0; i < 5; i++) {
    const x = (rand() - 0.5) * 0.7;
    const z = (rand() - 0.5) * 0.7;
    const hScale = 0.8 + rand() * 0.45;
    const stalk = new THREE.Mesh(stalkGeo, culmMat);
    stalk.position.set(x, 2.1 * hScale, z);
    stalk.scale.set(1, hScale, 1);
    stalk.rotation.set((rand() - 0.5) * 0.14, 0, (rand() - 0.5) * 0.14);

    const canopy = new THREE.Mesh(leafGeo, leafMat);
    canopy.position.set(x, 4.15 * hScale, z);
    canopy.rotation.y = rand() * Math.PI;
    root.add(stalk, canopy);
  }

  enableShadows(root, true, true);
  return root;
}
