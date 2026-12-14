import * as THREE from 'three';
import { ART_PALETTE } from '../../world/lightingAndStyle';
import { disposeObject3D, sharedAssetCache } from '../core/AssetCache';
import { applyVerticalVertexGradient, enableShadows } from '../core/GeometryUtils';
import { getConcreteTexture, getWoodPlankTexture } from '../textures/CanvasTextures';

export interface LighthouseRig {
  readonly root: THREE.Group;
  readonly beaconHead: THREE.Group;
  readonly beaconMaterial: THREE.MeshStandardMaterial;
  update: (dt: number, nightFactor: number) => void;
  dispose: () => void;
}

/**
 * Builds an 18 m stylized low-poly Japanese coastal lighthouse with vermilion/cream bands,
 * observation gallery railing, glass lantern room, and rotating beacon.
 */
export function buildLighthouse(name = 'Prop_Lighthouse_01'): LighthouseRig {
  const root = new THREE.Group();
  root.name = name;

  const concreteMat = sharedAssetCache.getOrCreateMaterial('prop-lighthouse-base', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.concreteLight,
      map: getConcreteTexture(false, 2, 1),
      roughness: 0.88,
      flatShading: true,
    })
  );
  const creamMat = sharedAssetCache.getOrCreateMaterial('prop-plaster-cream', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.plasterCream,
      roughness: 0.82,
      flatShading: true,
    })
  );
  const redMat = sharedAssetCache.getOrCreateMaterial('prop-vermilion', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.accentVermilion,
      roughness: 0.72,
      flatShading: true,
    })
  );
  const darkMetalMat = sharedAssetCache.getOrCreateMaterial('prop-dark-iron', () =>
    new THREE.MeshStandardMaterial({
      color: 0x26313d,
      roughness: 0.45,
      metalness: 0.65,
      flatShading: true,
    })
  );
  const glassMat = sharedAssetCache.getOrCreateMaterial('prop-lantern-glass', () =>
    new THREE.MeshStandardMaterial({
      color: 0xcceeff,
      roughness: 0.15,
      metalness: 0.1,
      transparent: true,
      opacity: 0.55,
    })
  );
  const beaconMaterial = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: new THREE.Color(ART_PALETTE.accentAmber),
    emissiveIntensity: 0.4,
    roughness: 0.2,
  });

  // Stone octagonal plinth
  const plinth = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('lh-plinth', () => new THREE.CylinderGeometry(2.5, 2.8, 1.8, 8)),
    concreteMat
  );
  plinth.position.y = 0.9;
  root.add(plinth);

  // Entry door housing
  const entry = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('lh-entry', () => new THREE.BoxGeometry(1.4, 2.3, 1.3)),
    creamMat
  );
  entry.position.set(0, 2.0, 1.9);
  const door = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('lh-door', () => new THREE.BoxGeometry(0.85, 1.8, 0.12)),
    darkMetalMat
  );
  door.position.set(0, 1.85, 2.55);
  root.add(entry, door);

  // 4 stacked tapered bands (cream -> vermilion -> cream -> vermilion)
  const bands: Array<{ h: number; rBot: number; rTop: number; y: number; mat: THREE.Material }> = [
    { h: 3.4, rBot: 2.15, rTop: 1.88, y: 3.5, mat: creamMat },
    { h: 3.0, rBot: 1.88, rTop: 1.64, y: 6.7, mat: redMat },
    { h: 3.0, rBot: 1.64, rTop: 1.42, y: 9.7, mat: creamMat },
    { h: 2.6, rBot: 1.42, rTop: 1.24, y: 12.5, mat: redMat },
  ];
  for (let i = 0; i < bands.length; i++) {
    const b = bands[i]!;
    const mesh = new THREE.Mesh(
      sharedAssetCache.getOrCreateGeometry(`lh-band-${i}`, () =>
        new THREE.CylinderGeometry(b.rTop, b.rBot, b.h, 12)
      ),
      b.mat
    );
    mesh.position.y = b.y;
    root.add(mesh);
  }

  // Gallery deck + railing posts
  const gallery = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('lh-gallery', () => new THREE.CylinderGeometry(1.75, 1.4, 0.45, 12)),
    darkMetalMat
  );
  gallery.position.y = 14.0;
  root.add(gallery);

  const railRing = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('lh-rail-ring', () => {
      const g = new THREE.TorusGeometry(1.66, 0.045, 5, 12);
      g.rotateX(Math.PI / 2);
      return g;
    }),
    darkMetalMat
  );
  railRing.position.y = 14.9;
  root.add(railRing);

  const postGeo = sharedAssetCache.getOrCreateGeometry('lh-rail-post', () =>
    new THREE.CylinderGeometry(0.035, 0.035, 0.72, 5)
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const post = new THREE.Mesh(postGeo, darkMetalMat);
    post.position.set(Math.cos(a) * 1.66, 14.55, Math.sin(a) * 1.66);
    root.add(post);
  }

  // Lantern room & cupola dome
  const lanternGlass = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('lh-lantern-glass', () => new THREE.CylinderGeometry(1.02, 1.02, 1.55, 10)),
    glassMat
  );
  lanternGlass.position.y = 15.0;
  const dome = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('lh-dome', () => new THREE.ConeGeometry(1.22, 1.3, 10)),
    redMat
  );
  dome.position.y = 16.4;
  const finial = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('lh-finial', () => new THREE.CylinderGeometry(0.03, 0.06, 0.85, 6)),
    darkMetalMat
  );
  finial.position.y = 17.45;
  root.add(lanternGlass, dome, finial);

  // Rotating beacon housing
  const beaconHead = new THREE.Group();
  beaconHead.position.y = 15.0;
  const coreLamp = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('lh-beacon-core', () => new THREE.BoxGeometry(0.65, 0.55, 0.95)),
    beaconMaterial
  );
  beaconHead.add(coreLamp);
  root.add(beaconHead);

  enableShadows(root, true, true);

  return {
    root,
    beaconHead,
    beaconMaterial,
    update: (dt: number, nightFactor: number) => {
      beaconHead.rotation.y += dt * 1.25;
      beaconMaterial.emissiveIntensity = THREE.MathUtils.lerp(0.25, 2.4, THREE.MathUtils.clamp(nightFactor, 0, 1));
    },
    dispose: () => disposeObject3D(root, false),
  };
}

/**
 * Builds a modular weathered timber pier section (4.0m wide default, deck top at y = 0).
 * Place the pier group at y = 1.1m above waterline per ART_BIBLE.md.
 */
export function buildPierSection(lengthM = 12, widthM = 4.0, name = 'Prop_Pier'): THREE.Group {
  const root = new THREE.Group();
  root.name = name;

  const woodMat = sharedAssetCache.getOrCreateMaterial(`pier-wood-${lengthM}x${widthM}`, () =>
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: getWoodPlankTexture('pier', Math.max(1, Math.round(widthM * 0.6)), Math.max(1, Math.round(lengthM * 0.4))),
      roughness: 0.86,
      flatShading: true,
    })
  );
  const darkWoodMat = sharedAssetCache.getOrCreateMaterial('pier-dark-wood', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.woodDark,
      roughness: 0.88,
      flatShading: true,
    })
  );
  const wetCollarMat = sharedAssetCache.getOrCreateMaterial('pier-wet-collar', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.concreteWet,
      roughness: 0.92,
      flatShading: true,
    })
  );

  // Deck slab (top surface at y = 0)
  const deckGeo = sharedAssetCache.getOrCreateGeometry(`pier-deck-${lengthM}x${widthM}`, () =>
    new THREE.BoxGeometry(widthM, 0.14, lengthM)
  );
  const deck = new THREE.Mesh(deckGeo, woodMat);
  deck.position.y = -0.07;
  root.add(deck);

  // Side timber curb rails
  const curbGeo = sharedAssetCache.getOrCreateGeometry(`pier-curb-${lengthM}`, () =>
    new THREE.BoxGeometry(0.16, 0.12, lengthM)
  );
  for (const side of [-1, 1]) {
    const curb = new THREE.Mesh(curbGeo, darkWoodMat);
    curb.position.set(side * (widthM * 0.5 - 0.09), 0.06, 0);
    root.add(curb);
  }

  // Longitudinal stringers underneath
  const stringerGeo = sharedAssetCache.getOrCreateGeometry(`pier-stringer-${lengthM}`, () =>
    new THREE.BoxGeometry(0.18, 0.24, lengthM - 0.2)
  );
  for (const xOff of [-widthM * 0.38, 0, widthM * 0.38]) {
    const stringer = new THREE.Mesh(stringerGeo, darkWoodMat);
    stringer.position.set(xOff, -0.25, 0);
    root.add(stringer);
  }

  // Pilings every ~3.5m extending down into seabed + cross-beams
  const pilingGeo = sharedAssetCache.getOrCreateGeometry('pier-piling', () =>
    new THREE.CylinderGeometry(0.15, 0.17, 4.4, 8)
  );
  const collarGeo = sharedAssetCache.getOrCreateGeometry('pier-piling-collar', () =>
    new THREE.CylinderGeometry(0.185, 0.195, 0.65, 8)
  );
  const crossGeo = sharedAssetCache.getOrCreateGeometry(`pier-cross-${widthM}`, () =>
    new THREE.BoxGeometry(widthM + 0.1, 0.2, 0.22)
  );

  const count = Math.max(2, Math.round(lengthM / 3.5) + 1);
  for (let i = 0; i < count; i++) {
    const z = -lengthM * 0.5 + 0.4 + (i / (count - 1)) * (lengthM - 0.8);
    const cross = new THREE.Mesh(crossGeo, darkWoodMat);
    cross.position.set(0, -0.42, z);
    root.add(cross);

    for (const side of [-1, 1]) {
      const x = side * (widthM * 0.5 - 0.22);
      const piling = new THREE.Mesh(pilingGeo, darkWoodMat);
      piling.position.set(x, -1.95, z);
      // Slight protrusion above deck as mooring post on alternate pilings
      if (i % 2 === 0) {
        piling.position.y = -1.65;
      }
      const collar = new THREE.Mesh(collarGeo, wetCollarMat);
      collar.position.set(x, -1.15, z);
      root.add(piling, collar);
    }
  }

  enableShadows(root, true, true);
  return root;
}

/**
 * Builds a single 4-legged Japanese coastal concrete tetrapod geometry (cached).
 */
export function getTetrapodGeometry(): THREE.BufferGeometry {
  return sharedAssetCache.getOrCreateGeometry('prop-tetrapod-geo', () => {
    const legGeo = new THREE.CylinderGeometry(0.32, 0.52, 1.35, 7);
    // Merge 4 tetrahedron-oriented cylinders into one watertight-looking BufferGeometry
    const dirs = [
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0.9428, -0.3333, 0),
      new THREE.Vector3(-0.4714, -0.3333, 0.8165),
      new THREE.Vector3(-0.4714, -0.3333, -0.8165),
    ];

    const positions: number[] = [];
    const normals: number[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    const quat = new THREE.Quaternion();
    const mat4 = new THREE.Matrix4();
    const offset = new THREE.Vector3();

    const nonIndexed = legGeo.toNonIndexed();
    const srcPos = nonIndexed.attributes.position as THREE.BufferAttribute;
    const srcNorm = nonIndexed.attributes.normal as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();

    for (const dir of dirs) {
      quat.setFromUnitVectors(up, dir);
      offset.copy(dir).multiplyScalar(0.55);
      mat4.compose(offset, quat, new THREE.Vector3(1, 1, 1));
      const normalMat = new THREE.Matrix3().getNormalMatrix(mat4);

      for (let i = 0; i < srcPos.count; i++) {
        v.fromBufferAttribute(srcPos, i).applyMatrix4(mat4);
        n.fromBufferAttribute(srcNorm, i).applyMatrix3(normalMat).normalize();
        positions.push(v.x, v.y, v.z);
        normals.push(n.x, n.y, n.z);
      }
    }
    nonIndexed.dispose();
    legGeo.dispose();

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    applyVerticalVertexGradient(merged, ART_PALETTE.concreteWet, ART_PALETTE.concreteLight, -0.8, 1.0);
    return merged;
  });
}

/**
 * Creates an InstancedMesh of breakwater tetrapods (1 draw call for dozens of blocks).
 */
export function buildBreakwaterTetrapods(
  transforms: ReadonlyArray<{ position: THREE.Vector3; rotationEuler?: THREE.Euler; scale?: number }>
): THREE.InstancedMesh {
  const geo = getTetrapodGeometry();
  const mat = sharedAssetCache.getOrCreateMaterial('prop-tetrapod-mat', () =>
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      flatShading: true,
    })
  );
  const inst = new THREE.InstancedMesh(geo, mat, transforms.length);
  inst.name = 'Prop_BreakwaterTetrapods';
  inst.castShadow = true;
  inst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i]!;
    dummy.position.copy(t.position);
    if (t.rotationEuler) {
      dummy.rotation.copy(t.rotationEuler);
    } else {
      dummy.rotation.set(0.15 * (i % 3), i * 1.1, 0.1 * ((i + 1) % 2));
    }
    dummy.scale.setScalar(t.scale ?? 1.0);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}
