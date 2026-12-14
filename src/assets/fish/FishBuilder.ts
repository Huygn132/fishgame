import * as THREE from 'three';
import { disposeObject3D, sharedAssetCache } from '../core/AssetCache';
import {
  createExtrudedPolygonGeometry,
  createLoftedGeometry,
  enableShadows,
  type LoftSection,
} from '../core/GeometryUtils';
import {
  resolveFishVisualProfile,
  type FishTailShape,
  type FishVisualProfile,
} from './FishSpeciesCatalog';

export interface FishBuildOptions {
  /** Species ID from src/data/fishData.ts or FishSpeciesCatalog. */
  readonly speciesId: string;
  /** Real-world or caught length in cm (automatically scaled to meters + readability boost for tiny fish). */
  readonly lengthCm?: number;
  /** If true (default), clones body geometry so FishAnimator can bend its spine smoothly. */
  readonly animated?: boolean;
  readonly name?: string;
}

export interface FishRig {
  readonly root: THREE.Group;
  readonly species: FishVisualProfile;
  readonly lengthMeters: number;
  readonly bodyMesh: THREE.Mesh;
  readonly tailGroup: THREE.Group;
  readonly pectoralL: THREE.Group;
  readonly pectoralR: THREE.Group;
  readonly restPositions: Float32Array | null;
  dispose: () => void;
}

function buildBodySections(p: FishVisualProfile, lengthM: number): LoftSection[] {
  const halfL = lengthM * 0.5;
  const maxRx = lengthM * p.widthRatio * 0.5;
  const maxRy = lengthM * p.heightRatio * 0.5;
  const snoutRx = maxRx * (1 - p.snoutTaper * 0.72);
  const snoutRy = maxRy * (1 - p.snoutTaper * 0.7);
  const peduncleScale = p.tailShape === 'ribbon' ? 0.06 : 0.22;

  // 9 longitudinal cross-sections from nose (+halfL) to caudal peduncle (-halfL)
  const stations: Array<{ t: number; rxF: number; ryF: number; yOff: number }> = [
    { t: 1.0, rxF: 0.05, ryF: 0.06, yOff: 0 },
    { t: 0.9, rxF: Math.max(0.24, snoutRx / maxRx), ryF: Math.max(0.28, snoutRy / maxRy), yOff: 0.02 },
    { t: 0.72, rxF: 0.76, ryF: 0.74, yOff: 0.03 },
    { t: 0.48, rxF: 0.98, ryF: 0.96, yOff: 0.02 },
    { t: 0.18, rxF: 1.0, ryF: 1.0, yOff: 0 },
    { t: -0.18, rxF: 0.86, ryF: 0.88, yOff: 0 },
    { t: -0.52, rxF: 0.54, ryF: 0.58, yOff: 0 },
    { t: -0.82, rxF: peduncleScale * 1.4, ryF: peduncleScale * 1.6, yOff: 0 },
    { t: -1.0, rxF: peduncleScale * 0.75, ryF: peduncleScale, yOff: 0 },
  ];

  return stations.map((s) => ({
    z: s.t * halfL,
    rx: Math.max(0.002, maxRx * s.rxF),
    ry: Math.max(0.002, maxRy * s.ryF),
    yOffset: s.yOff * maxRy,
  }));
}

function buildFishBodyTemplateGeometry(
  profile: FishVisualProfile,
  unitLength = 1.0
): THREE.BufferGeometry {
  const sections = buildBodySections(profile, unitLength);
  const cDorsal = new THREE.Color(profile.dorsalColor);
  const cFlank = new THREE.Color(profile.flankColor);
  const cBelly = new THREE.Color(profile.bellyColor);
  const cAccent = new THREE.Color(profile.accentColor);

  return createLoftedGeometry(sections, 12, (u, _angle, ny, _nx, out) => {
    // Vertical countershading: ny in [-1..1] (belly -> dorsal)
    if (ny >= 0.15) {
      const t = Math.min(1, (ny - 0.15) / 0.85);
      out.copy(cFlank).lerp(cDorsal, t);
    } else if (ny <= -0.2) {
      const t = Math.min(1, (-0.2 - ny) / 0.8);
      out.copy(cFlank).lerp(cBelly, t);
    } else {
      out.copy(cFlank);
    }

    // Species markings
    switch (profile.pattern) {
      case 'mackerel_stripes': {
        if (ny > 0.25 && u > 0.14 && u < 0.88) {
          const wave = Math.sin(u * 38 + ny * 6);
          if (wave > 0.25) out.lerp(cAccent, 0.72);
        }
        break;
      }
      case 'lateral_stripe': {
        if (Math.abs(ny) < 0.18 && u > 0.15 && u < 0.9) {
          out.lerp(cAccent, 0.75);
        }
        break;
      }
      case 'bars': {
        if (ny > -0.25 && u > 0.16 && u < 0.86) {
          const band = Math.sin(u * 26);
          if (band > 0.35) out.lerp(cAccent, 0.55);
        }
        break;
      }
      case 'spots': {
        if (ny > -0.1 && u > 0.14 && u < 0.88) {
          const spot = Math.sin(u * 42) * Math.cos(ny * 14);
          if (spot > 0.48) out.lerp(cAccent, 0.65);
        }
        break;
      }
      case 'legendary': {
        const shimmer = 0.5 + 0.5 * Math.sin(u * 18);
        if (Math.abs(ny) < 0.25) {
          out.lerp(cAccent, 0.45 * shimmer);
        }
        break;
      }
      default:
        break;
    }
  });
}

function getTailGeometry(shape: FishTailShape): THREE.BufferGeometry {
  return sharedAssetCache.getOrCreateGeometry(`fish-tail-${shape}`, () => {
    let pts: ReadonlyArray<readonly [number, number]>;
    switch (shape) {
      case 'lunate':
        pts = [
          [0, 0.04],
          [-0.22, 0.28],
          [-0.26, 0.27],
          [-0.1, 0.04],
          [-0.1, -0.04],
          [-0.26, -0.27],
          [-0.22, -0.28],
          [0, -0.04],
        ];
        break;
      case 'rounded':
        pts = [
          [0, 0.06],
          [-0.1, 0.16],
          [-0.2, 0.12],
          [-0.22, 0],
          [-0.2, -0.12],
          [-0.1, -0.16],
          [0, -0.06],
        ];
        break;
      case 'ribbon':
        pts = [
          [0, 0.03],
          [-0.24, 0.04],
          [-0.32, 0],
          [-0.24, -0.04],
          [0, -0.03],
        ];
        break;
      case 'flatfish':
        pts = [
          [0, 0.07],
          [-0.16, 0.18],
          [-0.21, 0.08],
          [-0.21, -0.08],
          [-0.16, -0.18],
          [0, -0.07],
        ];
        break;
      case 'forked':
      default:
        pts = [
          [0, 0.045],
          [-0.2, 0.22],
          [-0.23, 0.18],
          [-0.11, 0],
          [-0.23, -0.18],
          [-0.2, -0.22],
          [0, -0.045],
        ];
        break;
    }
    const geo = createExtrudedPolygonGeometry(pts, 0.018);
    // Extruded in XY -> rotate so -X maps to -Z (tail trailing backward)
    geo.rotateY(-Math.PI / 2);
    return geo;
  });
}

function getDorsalGeometry(profile: FishVisualProfile): THREE.BufferGeometry {
  const key = `fish-dorsal-${profile.spikyDorsal ? 'spiky' : 'smooth'}-${profile.isLegendary ? 'leg' : 'std'}`;
  return sharedAssetCache.getOrCreateGeometry(key, () => {
    const pts: Array<[number, number]> = profile.spikyDorsal
      ? [
          [0.2, 0],
          [0.14, 0.16],
          [0.08, 0.11],
          [0.02, 0.17],
          [-0.04, 0.11],
          [-0.11, 0.14],
          [-0.2, 0],
        ]
      : profile.isLegendary
        ? [
            [0.26, 0],
            [0.18, 0.24],
            [0.02, 0.18],
            [-0.16, 0.28],
            [-0.28, 0.14],
            [-0.24, 0],
          ]
        : [
            [0.18, 0],
            [0.09, 0.17],
            [-0.08, 0.12],
            [-0.2, 0],
          ];
    const geo = createExtrudedPolygonGeometry(pts, 0.015);
    geo.rotateY(-Math.PI / 2);
    return geo;
  });
}

function getPectoralGeometry(): THREE.BufferGeometry {
  return sharedAssetCache.getOrCreateGeometry('fish-pectoral', () => {
    const pts: Array<[number, number]> = [
      [0, 0.02],
      [-0.14, 0.07],
      [-0.18, -0.02],
      [-0.05, -0.04],
    ];
    const geo = createExtrudedPolygonGeometry(pts, 0.012);
    geo.rotateY(-Math.PI / 2);
    return geo;
  });
}

function getAnalGeometry(): THREE.BufferGeometry {
  return sharedAssetCache.getOrCreateGeometry('fish-anal', () => {
    const pts: Array<[number, number]> = [
      [0.08, 0],
      [-0.02, -0.11],
      [-0.11, -0.08],
      [-0.12, 0],
    ];
    const geo = createExtrudedPolygonGeometry(pts, 0.013);
    geo.rotateY(-Math.PI / 2);
    return geo;
  });
}

/**
 * Builds a stylized low-poly procedural fish matching the requested species & length.
 * Origin is at body center; head faces +Z, dorsal up +Y, tail at -Z.
 */
export function buildFishMesh(options: FishBuildOptions): FishRig {
  const profile = resolveFishVisualProfile(options.speciesId);
  const rawCm = options.lengthCm ?? profile.defaultLengthCm;
  // Art Bible Section 4.2: 1.15x readability boost for tiny species (<20 cm)
  const readabilityBoost = rawCm < 20 ? 1.15 : 1.0;
  const lengthMeters = (rawCm / 100) * readabilityBoost;
  const animated = options.animated ?? true;

  const root = new THREE.Group();
  root.name = options.name ?? `Fish_${profile.id}`;

  // Unit-length template cached in AssetCache; scaled cleanly to lengthMeters
  const templateGeo = sharedAssetCache.getOrCreateGeometry(
    `fish-body-${profile.id}`,
    () => buildFishBodyTemplateGeometry(profile, 1.0)
  );
  const bodyGeo = animated ? templateGeo.clone() : templateGeo;

  const bodyMat = sharedAssetCache.getOrCreateMaterial(`fish-body-mat-${profile.id}`, () =>
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: profile.isLegendary ? 0.22 : 0.3,
      metalness: profile.isLegendary ? 0.35 : 0.2,
      emissive: profile.isLegendary ? new THREE.Color(profile.accentColor) : new THREE.Color(0x000000),
      emissiveIntensity: profile.isLegendary ? 0.28 : 0,
      flatShading: false,
    })
  );

  const finMat = sharedAssetCache.getOrCreateMaterial(`fish-fin-mat-${profile.id}`, () =>
    new THREE.MeshStandardMaterial({
      color: profile.finColor,
      roughness: 0.45,
      metalness: 0.1,
      transparent: true,
      opacity: 0.9,
      emissive: profile.isLegendary ? new THREE.Color(profile.finColor) : new THREE.Color(0x000000),
      emissiveIntensity: profile.isLegendary ? 0.32 : 0,
      flatShading: true,
    })
  );

  const bodyScaleGroup = new THREE.Group();
  bodyScaleGroup.scale.setScalar(lengthMeters);
  if (profile.isFlatfish) {
    // Rotate flatfish horizontally so wide disc faces up like flounder/hirame
    bodyScaleGroup.rotation.z = Math.PI * 0.48;
  }
  root.add(bodyScaleGroup);

  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.name = 'FishBody';
  bodyScaleGroup.add(bodyMesh);

  // Dorsal fin
  const dorsalSpanLen = (profile.dorsalSpan[1] - profile.dorsalSpan[0]) / 0.4;
  const dorsalMidU = (profile.dorsalSpan[0] + profile.dorsalSpan[1]) * 0.5;
  const dorsalZ = (0.5 - dorsalMidU) * 1.0;
  const dorsalMesh = new THREE.Mesh(getDorsalGeometry(profile), finMat);
  dorsalMesh.position.set(0, profile.heightRatio * 0.44, dorsalZ);
  dorsalMesh.scale.set(1, profile.dorsalHeight / 0.4, dorsalSpanLen);
  bodyScaleGroup.add(dorsalMesh);

  // Anal & pelvic fins
  const analMesh = new THREE.Mesh(getAnalGeometry(), finMat);
  analMesh.position.set(0, -profile.heightRatio * 0.35, -0.2);
  analMesh.scale.setScalar(0.85);
  bodyScaleGroup.add(analMesh);

  // Optional tuna/mackerel finlets along rear peduncle
  if (profile.hasFinlets) {
    const finletGeo = sharedAssetCache.getOrCreateGeometry('fish-finlet', () =>
      new THREE.ConeGeometry(0.012, 0.032, 4)
    );
    for (let i = 0; i < 4; i++) {
      const zPos = -0.28 - i * 0.045;
      const topF = new THREE.Mesh(finletGeo, finMat);
      topF.position.set(0, profile.heightRatio * (0.22 - i * 0.04), zPos);
      topF.rotation.x = -0.45;
      const botF = new THREE.Mesh(finletGeo, finMat);
      botF.position.set(0, -profile.heightRatio * (0.22 - i * 0.04), zPos);
      botF.rotation.x = Math.PI + 0.45;
      bodyScaleGroup.add(topF, botF);
    }
  }

  // Tail fin group pivoted at caudal peduncle
  const tailGroup = new THREE.Group();
  tailGroup.name = 'FishTail';
  tailGroup.position.set(0, 0, -0.48);
  const tailMesh = new THREE.Mesh(getTailGeometry(profile.tailShape), finMat);
  const tailScaleY = Math.max(0.6, profile.heightRatio / 0.28);
  tailMesh.scale.set(1, tailScaleY, 1);
  tailGroup.add(tailMesh);
  bodyScaleGroup.add(tailGroup);

  // Pectoral fins
  const pecGeo = getPectoralGeometry();
  const pecY = -profile.heightRatio * 0.14;
  const pecZ = 0.2;
  const pecX = profile.widthRatio * 0.42;

  const pectoralL = new THREE.Group();
  pectoralL.position.set(-pecX, pecY, pecZ);
  const pecMeshL = new THREE.Mesh(pecGeo, finMat);
  pecMeshL.rotation.y = -0.42;
  pecMeshL.rotation.z = 0.25;
  pectoralL.add(pecMeshL);

  const pectoralR = new THREE.Group();
  pectoralR.position.set(pecX, pecY, pecZ);
  const pecMeshR = new THREE.Mesh(pecGeo, finMat);
  pecMeshR.rotation.y = 0.42;
  pecMeshR.rotation.z = -0.25;
  pectoralR.add(pecMeshR);
  bodyScaleGroup.add(pectoralL, pectoralR);

  // Eyes (sclera + pupil)
  const scleraMat = sharedAssetCache.getOrCreateMaterial('fish-eye-sclera', () =>
    new THREE.MeshStandardMaterial({ color: 0xf7f2d4, roughness: 0.25, metalness: 0.1 })
  );
  const pupilMat = sharedAssetCache.getOrCreateMaterial('fish-eye-pupil', () =>
    new THREE.MeshStandardMaterial({ color: 0x0e141c, roughness: 0.15, metalness: 0.2 })
  );
  const eyeGeo = sharedAssetCache.getOrCreateGeometry('fish-eye-geo', () =>
    new THREE.SphereGeometry(0.024, 8, 6)
  );
  const pupilGeo = sharedAssetCache.getOrCreateGeometry('fish-pupil-geo', () =>
    new THREE.SphereGeometry(0.015, 6, 5)
  );

  const eyeZ = 0.37;
  const eyeY = profile.heightRatio * 0.12;
  const eyeX = profile.widthRatio * 0.33;
  const eyeScale = profile.id === 'mebaru' ? 1.45 : 1.0;

  for (const side of [-1, 1] as const) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * eyeX, eyeY, eyeZ);
    eyeGroup.scale.setScalar(eyeScale);
    const sclera = new THREE.Mesh(eyeGeo, scleraMat);
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(side * 0.013, 0, 0.005);
    eyeGroup.add(sclera, pupil);
    bodyScaleGroup.add(eyeGroup);
  }

  enableShadows(root, true, true);

  let restPositions: Float32Array | null = null;
  if (animated) {
    const posAttr = bodyGeo.attributes.position as THREE.BufferAttribute;
    restPositions = new Float32Array(posAttr.array as Float32Array);
  }

  return {
    root,
    species: profile,
    lengthMeters,
    bodyMesh,
    tailGroup,
    pectoralL,
    pectoralR,
    restPositions,
    dispose: () => disposeObject3D(root, false),
  };
}
