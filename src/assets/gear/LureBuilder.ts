import * as THREE from 'three';
import { ART_PALETTE } from '../../world/lightingAndStyle';
import { sharedAssetCache } from '../core/AssetCache';
import { createLoftedGeometry, enableShadows } from '../core/GeometryUtils';

export type LureVisualCategory =
  | 'metal_jig'
  | 'metal_jig_pink'
  | 'minnow_floating'
  | 'minnow_sinking'
  | 'vibration'
  | 'popper'
  | 'pencil_topwater'
  | 'crankbait'
  | 'soft_grub'
  | 'soft_shad'
  | 'jighead'
  | 'spoon'
  | 'egi_squid'
  | 'live_bait'
  | 'bottom_bait';

export interface LureVisualSpec {
  readonly id: LureVisualCategory;
  readonly bodyColor: number;
  readonly bellyColor: number;
  readonly accentColor: number;
  readonly lengthM: number;
  readonly metallic: boolean;
}

export const LURE_VISUAL_SPECS: Record<LureVisualCategory, LureVisualSpec> = {
  metal_jig: {
    id: 'metal_jig',
    bodyColor: 0x3b82c4,
    bellyColor: 0xe6eef4,
    accentColor: 0xf4b942,
    lengthM: 0.11,
    metallic: true,
  },
  metal_jig_pink: {
    id: 'metal_jig_pink',
    bodyColor: 0xec6b9f,
    bellyColor: 0xfde8f1,
    accentColor: 0xffffff,
    lengthM: 0.12,
    metallic: true,
  },
  minnow_floating: {
    id: 'minnow_floating',
    bodyColor: 0x3fa796,
    bellyColor: 0xf5f8fa,
    accentColor: ART_PALETTE.accentVermilion,
    lengthM: 0.11,
    metallic: false,
  },
  minnow_sinking: {
    id: 'minnow_sinking',
    bodyColor: 0x2a4f78,
    bellyColor: 0xe6edf2,
    accentColor: 0xf59e0b,
    lengthM: 0.125,
    metallic: false,
  },
  vibration: {
    id: 'vibration',
    bodyColor: 0xd94e3b,
    bellyColor: 0xf4b942,
    accentColor: 0xffffff,
    lengthM: 0.085,
    metallic: true,
  },
  popper: {
    id: 'popper',
    bodyColor: 0xf2f4f7,
    bellyColor: 0xf9fafb,
    accentColor: 0xe5484d,
    lengthM: 0.1,
    metallic: false,
  },
  pencil_topwater: {
    id: 'pencil_topwater',
    bodyColor: 0x2fa8b8,
    bellyColor: 0xf3ebd8,
    accentColor: 0xf4b942,
    lengthM: 0.115,
    metallic: false,
  },
  crankbait: {
    id: 'crankbait',
    bodyColor: 0xa7d948,
    bellyColor: 0xfaf6d8,
    accentColor: 0xd94e3b,
    lengthM: 0.075,
    metallic: false,
  },
  soft_grub: {
    id: 'soft_grub',
    bodyColor: 0xf4b942,
    bellyColor: 0xf9d889,
    accentColor: 0xe5484d,
    lengthM: 0.08,
    metallic: false,
  },
  soft_shad: {
    id: 'soft_shad',
    bodyColor: 0xdcebf2,
    bellyColor: 0xffffff,
    accentColor: 0x3b82c4,
    lengthM: 0.095,
    metallic: false,
  },
  jighead: {
    id: 'jighead',
    bodyColor: 0xe5484d,
    bellyColor: 0xfaf0f0,
    accentColor: 0x262b33,
    lengthM: 0.07,
    metallic: false,
  },
  spoon: {
    id: 'spoon',
    bodyColor: 0xe5a93c,
    bellyColor: 0xf7e09c,
    accentColor: 0xd94e3b,
    lengthM: 0.075,
    metallic: true,
  },
  egi_squid: {
    id: 'egi_squid',
    bodyColor: 0xf26b5b,
    bellyColor: 0xfbe0dc,
    accentColor: 0x43b581,
    lengthM: 0.11,
    metallic: false,
  },
  live_bait: {
    id: 'live_bait',
    bodyColor: 0x5c82a6,
    bellyColor: 0xebf2f7,
    accentColor: 0x1e2a38,
    lengthM: 0.11,
    metallic: false,
  },
  bottom_bait: {
    id: 'bottom_bait',
    bodyColor: 0x8c4d3b,
    bellyColor: 0xc98a73,
    accentColor: 0x58626b,
    lengthM: 0.085,
    metallic: false,
  },
};

const LURE_ALIASES: Record<string, LureVisualCategory> = {
  minnow: 'minnow_floating',
  soft_lure: 'soft_grub',
  worm: 'soft_grub',
  topwater: 'popper',
  squid_jig: 'egi_squid',
  jig: 'metal_jig',
  bait: 'live_bait',
  lure_jighead_3g: 'jighead',
  lure_jighead_10g: 'jighead',
  lure_soft_worm: 'soft_grub',
  lure_soft_shad: 'soft_shad',
  lure_live_shrimp: 'egi_squid',
  lure_live_aji_bait: 'live_bait',
  lure_bottom_lugworm: 'bottom_bait',
  lure_minnow_9g: 'minnow_floating',
  lure_minnow_22g: 'minnow_sinking',
  lure_vib_16g: 'vibration',
  lure_metal_jig_18g: 'metal_jig',
  lure_metal_jig_45g: 'metal_jig_pink',
  lure_metal_jig_85g: 'metal_jig',
  lure_popper_24g: 'popper',
  lure_popper_65g: 'popper',
};

export function resolveLureSpec(lureIdOrType: string): LureVisualSpec {
  const key = lureIdOrType.toLowerCase().trim();
  const mapped =
    (LURE_VISUAL_SPECS[key as LureVisualCategory] ? (key as LureVisualCategory) : undefined) ??
    LURE_ALIASES[key] ??
    'minnow_floating';
  return LURE_VISUAL_SPECS[mapped];
}

function buildHookCluster(hookMat: THREE.Material): THREE.Group {
  const cluster = new THREE.Group();
  const shankGeo = sharedAssetCache.getOrCreateGeometry('lure-hook-shank', () =>
    new THREE.CylinderGeometry(0.0014, 0.0014, 0.018, 4)
  );
  const barbGeo = sharedAssetCache.getOrCreateGeometry('lure-hook-barb', () =>
    new THREE.TorusGeometry(0.007, 0.0014, 3, 5, Math.PI * 1.15)
  );
  const shank = new THREE.Mesh(shankGeo, hookMat);
  shank.position.y = -0.009;
  cluster.add(shank);

  for (let i = 0; i < 3; i++) {
    const barb = new THREE.Mesh(barbGeo, hookMat);
    barb.position.y = -0.017;
    barb.rotation.y = (i * Math.PI * 2) / 3;
    barb.rotation.z = Math.PI;
    cluster.add(barb);
  }
  return cluster;
}

/**
 * Builds a recognizable stylized low-poly fishing lure with diving lip / cupped face /
 * jighead / paddle tail and treble or single hooks. Origin is at the nose line-tie (+Z forward).
 */
export function buildLureMesh(lureIdOrType: string, visualScale = 1.0): THREE.Group {
  const spec = resolveLureSpec(lureIdOrType);
  const root = new THREE.Group();
  root.name = `Gear_Lure_${spec.id}`;
  root.scale.setScalar(visualScale);

  const bodyMat = sharedAssetCache.getOrCreateMaterial(`lure-mat-${spec.id}`, () =>
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: spec.metallic ? 0.2 : 0.36,
      metalness: spec.metallic ? 0.85 : 0.15,
      flatShading: spec.id === 'metal_jig' || spec.id === 'metal_jig_pink',
    })
  );

  const accentMat = sharedAssetCache.getOrCreateMaterial(`lure-accent-${spec.id}`, () =>
    new THREE.MeshStandardMaterial({
      color: spec.accentColor,
      roughness: 0.35,
      metalness: 0.25,
    })
  );

  const hookMat = sharedAssetCache.getOrCreateMaterial('lure-hook-steel', () =>
    new THREE.MeshStandardMaterial({
      color: 0xbac4ce,
      roughness: 0.22,
      metalness: 0.9,
    })
  );

  const lipMat = sharedAssetCache.getOrCreateMaterial('lure-diving-lip', () =>
    new THREE.MeshStandardMaterial({
      color: 0xdff4fc,
      roughness: 0.12,
      metalness: 0.05,
      transparent: true,
      opacity: 0.72,
    })
  );

  const len = spec.lengthM;
  const bodyGeo = sharedAssetCache.getOrCreateGeometry(`lure-body-geo-${spec.id}`, () => {
    const cTop = new THREE.Color(spec.bodyColor);
    const cBelly = new THREE.Color(spec.bellyColor);
    const cAcc = new THREE.Color(spec.accentColor);
    const rxMult =
      spec.id === 'crankbait' ? 0.2 : spec.id === 'vibration' || spec.id === 'spoon' ? 0.06 : 0.11;
    const ryMult =
      spec.id === 'crankbait' ? 0.22 : spec.id === 'vibration' ? 0.21 : spec.id === 'popper' ? 0.15 : 0.13;

    const sections =
      spec.id === 'popper'
        ? [
            { z: 0, rx: len * 0.14, ry: len * 0.14 },
            { z: -len * 0.18, rx: len * 0.15, ry: len * 0.15 },
            { z: -len * 0.55, rx: len * 0.12, ry: len * 0.12 },
            { z: -len, rx: len * 0.04, ry: len * 0.04 },
          ]
        : [
            { z: 0, rx: len * 0.03, ry: len * 0.035 },
            { z: -len * 0.22, rx: len * rxMult, ry: len * ryMult },
            { z: -len * 0.58, rx: len * rxMult * 0.9, ry: len * ryMult * 0.85 },
            { z: -len, rx: len * 0.025, ry: len * 0.03 },
          ];

    return createLoftedGeometry(sections, 8, (u, _a, ny, _nx, out) => {
      out.copy(ny > 0 ? cTop : cBelly);
      if (u < 0.25 && spec.id !== 'spoon') out.lerp(cAcc, 0.3);
    });
  });

  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  root.add(bodyMesh);

  // Line-tie eye ring at origin
  const tieEye = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('lure-tie-eye', () => new THREE.TorusGeometry(0.004, 0.0012, 4, 8)),
    hookMat
  );
  root.add(tieEye);

  // Category-specific landmarks
  if (spec.id === 'minnow_floating' || spec.id === 'minnow_sinking' || spec.id === 'crankbait') {
    const lipLen = spec.id === 'crankbait' ? 0.03 : 0.022;
    const lipGeo = sharedAssetCache.getOrCreateGeometry(`lure-lip-${spec.id}`, () =>
      new THREE.BoxGeometry(0.018, 0.0025, lipLen)
    );
    const lip = new THREE.Mesh(lipGeo, lipMat);
    lip.position.set(0, -0.008, 0.006);
    lip.rotation.x = spec.id === 'crankbait' ? 0.68 : 0.45;
    root.add(lip);
  }

  if (spec.id === 'popper') {
    const cup = new THREE.Mesh(
      sharedAssetCache.getOrCreateGeometry('lure-popper-cup', () =>
        new THREE.CylinderGeometry(0.013, 0.006, 0.01, 8, 1, true)
      ),
      accentMat
    );
    cup.rotation.x = Math.PI / 2;
    cup.position.set(0, 0, -0.002);
    root.add(cup);
  }

  if (spec.id === 'jighead' || spec.id === 'soft_grub' || spec.id === 'soft_shad') {
    const head = new THREE.Mesh(
      sharedAssetCache.getOrCreateGeometry('lure-jighead-ball', () => new THREE.SphereGeometry(0.011, 7, 5)),
      accentMat
    );
    head.position.set(0, 0, -0.008);
    root.add(head);

    if (spec.id === 'soft_shad') {
      const paddle = new THREE.Mesh(
        sharedAssetCache.getOrCreateGeometry('lure-paddle-tail', () => new THREE.BoxGeometry(0.004, 0.02, 0.014)),
        accentMat
      );
      paddle.position.set(0, -0.004, -len - 0.005);
      paddle.rotation.x = 0.35;
      root.add(paddle);
    }
  }

  if (spec.id === 'egi_squid') {
    for (const side of [-1, 1]) {
      const feather = new THREE.Mesh(
        sharedAssetCache.getOrCreateGeometry('lure-egi-feather', () => new THREE.BoxGeometry(0.012, 0.002, 0.018)),
        accentMat
      );
      feather.position.set(side * 0.014, -0.004, -0.028);
      feather.rotation.z = side * 0.4;
      root.add(feather);
    }
  }

  if (spec.id === 'bottom_bait') {
    const sinker = new THREE.Mesh(
      sharedAssetCache.getOrCreateGeometry('lure-bottom-sinker', () => new THREE.ConeGeometry(0.011, 0.025, 6)),
      hookMat
    );
    sinker.position.set(0, -0.018, -0.012);
    root.add(sinker);
  }

  // Painted eyes
  if (spec.id !== 'spoon' && spec.id !== 'bottom_bait') {
    const eyeGeo = sharedAssetCache.getOrCreateGeometry('lure-eye', () => new THREE.SphereGeometry(0.0035, 6, 4));
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, accentMat);
      eye.position.set(side * 0.009, 0.004, -0.015);
      root.add(eye);
    }
  }

  // Hooks
  const tailHook = buildHookCluster(hookMat);
  tailHook.position.set(0, -0.005, -len);
  root.add(tailHook);

  if (spec.id === 'minnow_floating' || spec.id === 'minnow_sinking' || spec.id === 'vibration' || spec.id === 'crankbait') {
    const bellyHook = buildHookCluster(hookMat);
    bellyHook.position.set(0, -0.015, -len * 0.45);
    root.add(bellyHook);
  }

  enableShadows(root, true, false);
  return root;
}
