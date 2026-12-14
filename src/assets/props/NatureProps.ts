import * as THREE from 'three';
import { ART_PALETTE } from '../../world/lightingAndStyle';
import { sharedAssetCache } from '../core/AssetCache';
import {
  applyVerticalVertexGradient,
  enableShadows,
  jitterVerticesWatertight,
  mulberry32,
} from '../core/GeometryUtils';

/**
 * Builds a stylized Japanese coastal black pine (Matsu) with bent trunk and tiered foliage pads.
 */
export function buildJapanesePine(seed = 1, scale = 1.0, name = 'Prop_JapanesePine'): THREE.Group {
  const root = new THREE.Group();
  root.name = name;
  root.scale.setScalar(scale);

  const barkMat = sharedAssetCache.getOrCreateMaterial('nature-bark', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.woodDark,
      roughness: 0.92,
      flatShading: true,
    })
  );
  const pineMat = sharedAssetCache.getOrCreateMaterial('nature-pine-foliage', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.foliagePine,
      roughness: 0.82,
      flatShading: true,
    })
  );

  const rand = mulberry32(seed);
  const leanX = (rand() - 0.5) * 0.45;
  const leanZ = (rand() - 0.5) * 0.45;

  const trunkLower = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('pine-trunk-lower', () => new THREE.CylinderGeometry(0.18, 0.28, 2.2, 7)),
    barkMat
  );
  trunkLower.position.set(leanX * 0.4, 1.05, leanZ * 0.4);
  trunkLower.rotation.set(leanZ * 0.22, 0, -leanX * 0.22);

  const trunkUpper = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('pine-trunk-upper', () => new THREE.CylinderGeometry(0.1, 0.18, 2.3, 7)),
    barkMat
  );
  trunkUpper.position.set(leanX * 1.1, 3.0, leanZ * 1.1);
  trunkUpper.rotation.set(-leanZ * 0.14, 0, leanX * 0.18);
  root.add(trunkLower, trunkUpper);

  // 3 tiered flat-shaded foliage clouds
  const cloudGeo = sharedAssetCache.getOrCreateGeometry('pine-foliage-pad', () => {
    const g = new THREE.DodecahedronGeometry(1.15, 0);
    g.scale(1.25, 0.42, 1.1);
    return jitterVerticesWatertight(g, 0.12, 0.06, 0.12, 77);
  });

  const pads = [
    { x: leanX * 0.8 - 0.7, y: 2.8, z: leanZ * 0.8 + 0.3, s: 0.88 },
    { x: leanX * 1.2 + 0.65, y: 3.55, z: leanZ * 1.2 - 0.35, s: 0.8 },
    { x: leanX * 1.35, y: 4.35, z: leanZ * 1.35, s: 1.02 },
  ];
  for (const p of pads) {
    const pad = new THREE.Mesh(cloudGeo, pineMat);
    pad.position.set(p.x, p.y, p.z);
    pad.scale.setScalar(p.s);
    pad.rotation.y = rand() * Math.PI;
    root.add(pad);
  }

  enableShadows(root, true, true);
  return root;
}

/**
 * Builds a sunlit coastal broadleaf tree (#589A54) for hillside/riverbanks.
 */
export function buildBroadleafTree(seed = 1, scale = 1.0, name = 'Prop_BroadleafTree'): THREE.Group {
  const root = new THREE.Group();
  root.name = name;
  root.scale.setScalar(scale);

  const barkMat = sharedAssetCache.getOrCreateMaterial('nature-bark', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.woodDark,
      roughness: 0.92,
      flatShading: true,
    })
  );
  const leafMat = sharedAssetCache.getOrCreateMaterial('nature-broadleaf-foliage', () =>
    new THREE.MeshStandardMaterial({
      color: ART_PALETTE.foliageSun,
      roughness: 0.8,
      flatShading: true,
    })
  );

  const rand = mulberry32(seed + 41);
  const trunk = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('leaf-trunk', () => new THREE.CylinderGeometry(0.14, 0.25, 2.4, 7)),
    barkMat
  );
  trunk.position.y = 1.2;
  root.add(trunk);

  const crownGeo = sharedAssetCache.getOrCreateGeometry('leaf-crown', () => {
    const g = new THREE.IcosahedronGeometry(1.15, 0);
    return jitterVerticesWatertight(g, 0.14, 0.12, 0.14, 99);
  });

  const clusters = [
    { x: 0, y: 3.1, z: 0, s: 1.15 },
    { x: 0.65, y: 2.75, z: 0.35, s: 0.78 },
    { x: -0.6, y: 2.8, z: -0.3, s: 0.82 },
  ];
  for (const c of clusters) {
    const mesh = new THREE.Mesh(crownGeo, leafMat);
    mesh.position.set(c.x, c.y, c.z);
    mesh.scale.setScalar(c.s);
    mesh.rotation.set(rand() * 0.4, rand() * Math.PI, rand() * 0.4);
    root.add(mesh);
  }

  enableShadows(root, true, true);
  return root;
}

/**
 * Shared coastal rock geometry with tidal wet gradient at the base.
 */
export function getCoastalRockGeometry(variant: 0 | 1 = 0): THREE.BufferGeometry {
  return sharedAssetCache.getOrCreateGeometry(`nature-rock-${variant}`, () => {
    const g = new THREE.DodecahedronGeometry(1.0, variant);
    g.scale(1.25, 0.78, 1.05);
    jitterVerticesWatertight(g, 0.22, 0.14, 0.2, variant === 0 ? 501 : 809);
    applyVerticalVertexGradient(g, ART_PALETTE.concreteWet, ART_PALETTE.rockSlate, -0.7, 0.65);
    return g;
  });
}

export function buildCoastalRock(
  scale = 1.0,
  variant: 0 | 1 = 0,
  name = 'Prop_CoastalRock'
): THREE.Mesh {
  const mat = sharedAssetCache.getOrCreateMaterial('nature-rock-mat', () =>
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      flatShading: true,
    })
  );
  const mesh = new THREE.Mesh(getCoastalRockGeometry(variant), mat);
  mesh.name = name;
  mesh.scale.setScalar(scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Instanced coastal boulders/rocks for shoreline & riverbeds (1 draw call).
 */
export function buildCoastalRocksInstanced(
  transforms: ReadonlyArray<{ position: THREE.Vector3; scale: THREE.Vector3; rotY: number }>
): THREE.InstancedMesh {
  const mat = sharedAssetCache.getOrCreateMaterial('nature-rock-mat', () =>
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      flatShading: true,
    })
  );
  const inst = new THREE.InstancedMesh(getCoastalRockGeometry(0), mat, transforms.length);
  inst.name = 'Prop_CoastalRocksInstanced';
  inst.castShadow = true;
  inst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i]!;
    dummy.position.copy(t.position);
    dummy.scale.copy(t.scale);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}

/**
 * Builds a stylized clump of riverside reeds for Silver River.
 */
export function buildRiverReeds(stalkCount = 9, name = 'Prop_RiverReeds'): THREE.Group {
  const root = new THREE.Group();
  root.name = name;

  const reedMat = sharedAssetCache.getOrCreateMaterial('nature-reed-mat', () =>
    new THREE.MeshStandardMaterial({
      color: 0x628c4e,
      roughness: 0.84,
      flatShading: true,
    })
  );
  const headMat = sharedAssetCache.getOrCreateMaterial('nature-reed-head-mat', () =>
    new THREE.MeshStandardMaterial({
      color: 0x6e472b,
      roughness: 0.9,
      flatShading: true,
    })
  );

  const stalkGeo = sharedAssetCache.getOrCreateGeometry('reed-stalk', () =>
    new THREE.CylinderGeometry(0.012, 0.025, 1.35, 5)
  );
  const tipGeo = sharedAssetCache.getOrCreateGeometry('reed-tip', () =>
    new THREE.CylinderGeometry(0.028, 0.028, 0.22, 6)
  );

  const rand = mulberry32(stalkCount * 17);
  for (let i = 0; i < stalkCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = rand() * 0.28;
    const hScale = 0.75 + rand() * 0.45;
    const stalkGroup = new THREE.Group();
    stalkGroup.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    stalkGroup.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI, (rand() - 0.5) * 0.25);

    const stalk = new THREE.Mesh(stalkGeo, reedMat);
    stalk.scale.set(1, hScale, 1);
    stalk.position.y = 0.65 * hScale;
    stalkGroup.add(stalk);

    if (i % 2 === 0) {
      const tip = new THREE.Mesh(tipGeo, headMat);
      tip.position.y = 1.25 * hScale;
      stalkGroup.add(tip);
    }
    root.add(stalkGroup);
  }

  enableShadows(root, true, true);
  return root;
}
