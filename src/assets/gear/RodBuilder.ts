import * as THREE from 'three';
import { ART_PALETTE } from '../../world/lightingAndStyle';
import { disposeObject3D, sharedAssetCache } from '../core/AssetCache';
import { enableShadows } from '../core/GeometryUtils';

export type RodPowerClass = 'UL' | 'L' | 'ML' | 'M' | 'MH' | 'H' | 'XH';

export interface RodBuildOptions {
  readonly lengthM?: number;
  readonly powerClass?: RodPowerClass;
  readonly blankColor?: number;
  readonly accentColor?: number;
  readonly gripStyle?: 'cork' | 'eva';
  readonly name?: string;
}

export interface RodRig {
  readonly root: THREE.Group;
  readonly lengthM: number;
  readonly reelMountSocket: THREE.Group;
  /** World-space position source for fishing line start at rod tip. */
  readonly tipSocket: THREE.Group;
  /**
   * Bends the rod smoothly along a realistic t^2.2 fishing parabola.
   * @param bend01 Vertical downward flex [0..1]
   * @param lateral01 Optional sideways pull [-1..1]
   */
  setBend: (bend01: number, lateral01?: number) => void;
  dispose: () => void;
}

const POWER_COLORS: Record<RodPowerClass, number> = {
  UL: 0x3fa796,
  L: 0x3b82c4,
  ML: 0x2c6e8a,
  M: 0x26323d,
  MH: 0x612b29,
  H: 0x23262b,
  XH: 0x16191e,
};

const BLANK_SEGMENTS = 14;
const BLANK_RADIAL = 6;
const GUIDE_FRACTIONS = [0.24, 0.36, 0.48, 0.6, 0.72, 0.83, 0.92, 1.0] as const;

/**
 * Builds a stylized low-poly fishing rod extending along +Y (or angled via parent socket).
 * Origin (0,0,0) is at the main grip center so hand_R_socket holds it naturally.
 */
export function buildRodRig(options: RodBuildOptions = {}): RodRig {
  const lengthM = THREE.MathUtils.clamp(options.lengthM ?? 2.55, 1.8, 3.6);
  const power = options.powerClass ?? 'M';
  const blankColor = options.blankColor ?? POWER_COLORS[power];
  const accentColor = options.accentColor ?? ART_PALETTE.accentAmber;
  const gripStyle = options.gripStyle ?? 'cork';

  const root = new THREE.Group();
  root.name = options.name ?? `Gear_Rod_${power}`;

  const gripMat = sharedAssetCache.getOrCreateMaterial(`rod-grip-${gripStyle}`, () =>
    new THREE.MeshStandardMaterial({
      color: gripStyle === 'cork' ? 0xc79a63 : 0x24282e,
      roughness: gripStyle === 'cork' ? 0.88 : 0.76,
      metalness: 0.02,
      flatShading: true,
    })
  );

  const seatMat = sharedAssetCache.getOrCreateMaterial('rod-reelseat', () =>
    new THREE.MeshStandardMaterial({
      color: 0x2c333b,
      roughness: 0.36,
      metalness: 0.75,
      flatShading: true,
    })
  );

  const accentMat = sharedAssetCache.getOrCreateMaterial(`rod-accent-${accentColor.toString(16)}`, () =>
    new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.32,
      metalness: 0.82,
      flatShading: true,
    })
  );

  const blankMat = sharedAssetCache.getOrCreateMaterial(`rod-blank-${blankColor.toString(16)}`, () =>
    new THREE.MeshStandardMaterial({
      color: blankColor,
      roughness: 0.34,
      metalness: 0.35,
      flatShading: false,
    })
  );

  const guideMat = sharedAssetCache.getOrCreateMaterial('rod-guide-sic', () =>
    new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      roughness: 0.22,
      metalness: 0.88,
    })
  );

  // Butt end & split grip extending from y = -0.32 to y = +0.12
  const buttCap = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('rod-butt-cap', () => new THREE.CylinderGeometry(0.017, 0.02, 0.04, 8)),
    accentMat
  );
  buttCap.position.y = -0.32;

  const rearGrip = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('rod-rear-grip', () => new THREE.CylinderGeometry(0.016, 0.018, 0.14, 8)),
    gripMat
  );
  rearGrip.position.y = -0.23;

  const reelSeat = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('rod-reel-seat', () => new THREE.CylinderGeometry(0.015, 0.015, 0.12, 8)),
    seatMat
  );
  reelSeat.position.y = -0.02;

  const foreGrip = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('rod-fore-grip', () => new THREE.CylinderGeometry(0.013, 0.016, 0.09, 8)),
    gripMat
  );
  foreGrip.position.y = 0.085;

  const windingCheck = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('rod-check-ring', () => new THREE.CylinderGeometry(0.0145, 0.0145, 0.016, 8)),
    accentMat
  );
  windingCheck.position.y = 0.135;

  root.add(buttCap, rearGrip, reelSeat, foreGrip, windingCheck);

  const reelMountSocket = new THREE.Group();
  reelMountSocket.name = 'ReelMountSocket';
  reelMountSocket.position.set(0, -0.02, 0.022);
  root.add(reelMountSocket);

  // Tapered multi-ring blank from y = -0.30 up to y = lengthM - 0.30
  const baseRadius = power === 'UL' || power === 'L' ? 0.0095 : power === 'XH' || power === 'H' ? 0.0135 : 0.0115;
  const tipRadius = 0.0024;
  const blankGeo = new THREE.CylinderGeometry(
    tipRadius,
    baseRadius,
    lengthM,
    BLANK_RADIAL,
    BLANK_SEGMENTS,
    false
  );
  // Shift so base starts at y = -0.30
  blankGeo.translate(0, lengthM * 0.5 - 0.3, 0);

  const posAttr = blankGeo.attributes.position as THREE.BufferAttribute;
  const restPositions = new Float32Array(posAttr.array as Float32Array);

  const blankMesh = new THREE.Mesh(blankGeo, blankMat);
  blankMesh.name = 'RodBlank';
  root.add(blankMesh);

  // SiC Line guides along +Z side of the blank
  const guides: Array<{ group: THREE.Group; t: number }> = [];
  for (let i = 0; i < GUIDE_FRACTIONS.length; i++) {
    const t = GUIDE_FRACTIONS[i]!;
    const ringRadius = THREE.MathUtils.lerp(0.016, 0.0045, t);
    const guideGeo = sharedAssetCache.getOrCreateGeometry(`rod-guide-${i}`, () => {
      const g = new THREE.TorusGeometry(ringRadius, 0.0018, 5, 8);
      g.rotateX(Math.PI / 2);
      return g;
    });
    const footGeo = sharedAssetCache.getOrCreateGeometry(`rod-guide-foot-${i}`, () =>
      new THREE.BoxGeometry(0.0025, 0.003, ringRadius * 1.4)
    );

    const guideGroup = new THREE.Group();
    const ringMesh = new THREE.Mesh(guideGeo, guideMat);
    ringMesh.position.z = ringRadius * 1.15;
    const footMesh = new THREE.Mesh(footGeo, seatMat);
    footMesh.position.z = ringRadius * 0.65;
    guideGroup.add(ringMesh, footMesh);
    root.add(guideGroup);
    guides.push({ group: guideGroup, t });
  }

  const tipSocket = new THREE.Group();
  tipSocket.name = 'RodTipSocket';
  root.add(tipSocket);

  const evalCurve = (t: number, bend: number, lateral: number, out: THREE.Vector3): void => {
    const bendStrength = Math.pow(t, 2.2) * bend * lengthM * 0.42;
    const baseY = t * lengthM - 0.3;
    // As rod bends forward (+Z), tip drops slightly in Y to preserve arc length feel
    const dropY = bendStrength * 0.52;
    const bendZ = bendStrength * 0.92;
    const bendX = Math.pow(t, 2.0) * lateral * lengthM * 0.25;
    out.set(bendX, baseY - dropY, bendZ);
  };

  const tempPos = new THREE.Vector3();
  const tempPrev = new THREE.Vector3();
  const tempDir = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const tempQuat = new THREE.Quaternion();

  const setBend = (bend01: number, lateral01 = 0): void => {
    const bend = THREE.MathUtils.clamp(bend01, 0, 1.15);
    const lateral = THREE.MathUtils.clamp(lateral01, -1, 1);

    const arr = posAttr.array as Float32Array;
    const count = posAttr.count;
    for (let i = 0; i < count; i++) {
      const ix = i * 3;
      const rx = restPositions[ix]!;
      const ry = restPositions[ix + 1]!;
      const rz = restPositions[ix + 2]!;
      const t = THREE.MathUtils.clamp((ry + 0.3) / lengthM, 0, 1);
      evalCurve(t, bend, lateral, tempPos);
      arr[ix] = rx + tempPos.x;
      arr[ix + 1] = tempPos.y;
      arr[ix + 2] = rz + tempPos.z;
    }
    posAttr.needsUpdate = true;

    for (const guide of guides) {
      evalCurve(guide.t, bend, lateral, tempPos);
      evalCurve(Math.max(0, guide.t - 0.04), bend, lateral, tempPrev);
      tempDir.subVectors(tempPos, tempPrev).normalize();
      tempQuat.setFromUnitVectors(upVec, tempDir);
      guide.group.position.copy(tempPos);
      guide.group.quaternion.copy(tempQuat);
    }

    evalCurve(1.0, bend, lateral, tempPos);
    tipSocket.position.copy(tempPos).add(new THREE.Vector3(0, 0, 0.006));
  };

  setBend(0, 0);
  enableShadows(root, true, true);

  return {
    root,
    lengthM,
    reelMountSocket,
    tipSocket,
    setBend,
    dispose: () => disposeObject3D(root, false),
  };
}
