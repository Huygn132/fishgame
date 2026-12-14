import * as THREE from 'three';
import { ART_PALETTE } from '../../world/lightingAndStyle';
import { disposeObject3D, sharedAssetCache } from '../core/AssetCache';
import { enableShadows } from '../core/GeometryUtils';

export interface ReelBuildOptions {
  readonly bodyColor?: number;
  readonly spoolColor?: number;
  readonly sizeScale?: number;
  readonly name?: string;
}

export interface ReelRig {
  readonly root: THREE.Group;
  readonly rotor: THREE.Group;
  readonly crankGroup: THREE.Group;
  setCrankAngle: (radians: number) => void;
  dispose: () => void;
}

/**
 * Builds a stylized low-poly spinning reel with mounting foot, body housing,
 * anodized spool with wound line, rotating rotor bail, and crank handle.
 */
export function buildReelRig(options: ReelBuildOptions = {}): ReelRig {
  const bodyColor = options.bodyColor ?? 0x262f3b;
  const spoolColor = options.spoolColor ?? ART_PALETTE.accentAmber;
  const scale = options.sizeScale ?? 1.0;

  const root = new THREE.Group();
  root.name = options.name ?? 'Gear_Reel';
  root.scale.setScalar(scale);

  const bodyMat = sharedAssetCache.getOrCreateMaterial(`reel-body-${bodyColor.toString(16)}`, () =>
    new THREE.MeshStandardMaterial({
      color: bodyColor,
      roughness: 0.34,
      metalness: 0.72,
      flatShading: true,
    })
  );

  const spoolMat = sharedAssetCache.getOrCreateMaterial(`reel-spool-${spoolColor.toString(16)}`, () =>
    new THREE.MeshStandardMaterial({
      color: spoolColor,
      roughness: 0.25,
      metalness: 0.85,
      flatShading: true,
    })
  );

  const lineMat = sharedAssetCache.getOrCreateMaterial('reel-wound-line', () =>
    new THREE.MeshStandardMaterial({
      color: 0xdbe6ec,
      roughness: 0.45,
      metalness: 0.1,
    })
  );

  const knobMat = sharedAssetCache.getOrCreateMaterial('reel-knob', () =>
    new THREE.MeshStandardMaterial({
      color: 0x1a1e24,
      roughness: 0.78,
      metalness: 0.05,
    })
  );

  // Reel foot + stem connecting to rod seat
  const foot = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('reel-foot', () => new THREE.BoxGeometry(0.018, 0.055, 0.012)),
    bodyMat
  );
  foot.position.set(0, 0, -0.008);

  const stem = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('reel-stem', () => new THREE.BoxGeometry(0.016, 0.018, 0.055)),
    bodyMat
  );
  stem.position.set(0, -0.012, 0.018);

  // Main gearbox body
  const housing = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('reel-housing', () => new THREE.BoxGeometry(0.036, 0.052, 0.055)),
    bodyMat
  );
  housing.position.set(0, -0.025, 0.048);

  root.add(foot, stem, housing);

  // Rotating rotor & bail arm facing forward (+Y along rod)
  const rotor = new THREE.Group();
  rotor.name = 'ReelRotor';
  rotor.position.set(0, 0.015, 0.052);
  root.add(rotor);

  const rotorCup = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('reel-rotor-cup', () => new THREE.CylinderGeometry(0.03, 0.022, 0.024, 10)),
    bodyMat
  );
  const bail = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('reel-bail', () =>
      new THREE.TorusGeometry(0.031, 0.0025, 5, 10, Math.PI * 1.15)
    ),
    spoolMat
  );
  bail.position.y = 0.018;
  bail.rotation.x = Math.PI * 0.15;
  rotor.add(rotorCup, bail);

  // Spool + line core
  const spool = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('reel-spool', () => new THREE.CylinderGeometry(0.024, 0.024, 0.032, 10)),
    spoolMat
  );
  spool.position.set(0, 0.028, 0.052);
  const woundLine = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('reel-line-core', () => new THREE.CylinderGeometry(0.021, 0.021, 0.022, 10)),
    lineMat
  );
  woundLine.position.copy(spool.position);
  const dragKnob = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('reel-drag-knob', () => new THREE.CylinderGeometry(0.013, 0.016, 0.01, 8)),
    knobMat
  );
  dragKnob.position.set(0, 0.047, 0.052);
  root.add(spool, woundLine, dragKnob);

  // Left-side crank handle
  const crankGroup = new THREE.Group();
  crankGroup.name = 'ReelCrank';
  crankGroup.position.set(-0.02, -0.025, 0.048);
  root.add(crankGroup);

  const crankArm = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('reel-crank-arm', () => new THREE.BoxGeometry(0.008, 0.048, 0.01)),
    spoolMat
  );
  crankArm.position.set(-0.006, 0.02, 0);
  const crankKnob = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('reel-crank-knob', () => new THREE.CylinderGeometry(0.008, 0.006, 0.024, 8)),
    knobMat
  );
  crankKnob.rotation.z = Math.PI / 2;
  crankKnob.position.set(-0.018, 0.042, 0);
  crankGroup.add(crankArm, crankKnob);

  enableShadows(root, true, false);

  return {
    root,
    rotor,
    crankGroup,
    setCrankAngle: (radians: number) => {
      crankGroup.rotation.x = radians;
      rotor.rotation.y = radians * 4.8;
    },
    dispose: () => disposeObject3D(root, false),
  };
}
