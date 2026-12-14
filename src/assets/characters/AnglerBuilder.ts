import * as THREE from 'three';
import { ART_PALETTE } from '../../world/lightingAndStyle';
import { disposeObject3D, sharedAssetCache } from '../core/AssetCache';
import { createTaperedLimbGeometry, enableShadows } from '../core/GeometryUtils';

export type CharacterHatType = 'bucket' | 'cap' | 'straw' | 'headband' | 'none';

export interface CharacterColors {
  readonly skin: number;
  readonly hair: number;
  readonly shirt: number;
  readonly vest: number;
  readonly pants: number;
  readonly boots: number;
  readonly hat: number;
  readonly hatBand?: number;
  readonly accent?: number;
}

export interface CharacterRig {
  readonly root: THREE.Group;
  readonly pelvis: THREE.Group;
  readonly torso: THREE.Group;
  readonly neck: THREE.Group;
  readonly head: THREE.Group;
  readonly shoulderL: THREE.Group;
  readonly upperArmL: THREE.Group;
  readonly forearmL: THREE.Group;
  readonly handL: THREE.Group;
  readonly shoulderR: THREE.Group;
  readonly upperArmR: THREE.Group;
  readonly forearmR: THREE.Group;
  readonly handR: THREE.Group;
  /** Attach fishing rod butt/reel seat directly to this socket. */
  readonly handRSocket: THREE.Group;
  readonly hipL: THREE.Group;
  readonly thighL: THREE.Group;
  readonly shinL: THREE.Group;
  readonly footL: THREE.Group;
  readonly hipR: THREE.Group;
  readonly thighR: THREE.Group;
  readonly shinR: THREE.Group;
  readonly footR: THREE.Group;
  readonly backpack?: THREE.Group;
  readonly apron?: THREE.Mesh;
  dispose: () => void;
}

export const DEFAULT_ANGLER_COLORS: CharacterColors = {
  skin: 0xf1c7a5,
  hair: 0x262124,
  shirt: 0x4b89ac,
  vest: 0xc99e67,
  pants: 0x33475b,
  boots: 0x3e2d23,
  hat: 0x2c4b6e,
  hatBand: ART_PALETTE.accentVermilion,
  accent: ART_PALETTE.accentAmber,
};

function getStdMat(key: string, color: number, roughness = 0.78, metalness = 0.04): THREE.MeshStandardMaterial {
  return sharedAssetCache.getOrCreateMaterial(`char-${key}-${color.toString(16)}`, () =>
    new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      flatShading: true,
    })
  );
}

function buildHat(hatType: CharacterHatType, colors: CharacterColors): THREE.Group | null {
  if (hatType === 'none') return null;
  const hatGroup = new THREE.Group();
  hatGroup.name = `Hat_${hatType}`;

  const hatMat = getStdMat('hat', colors.hat, 0.84);
  const bandMat = getStdMat('hatband', colors.hatBand ?? ART_PALETTE.accentVermilion, 0.75);

  if (hatType === 'bucket') {
    const crownGeo = sharedAssetCache.getOrCreateGeometry('hat-bucket-crown', () =>
      new THREE.CylinderGeometry(0.115, 0.135, 0.11, 10)
    );
    const brimGeo = sharedAssetCache.getOrCreateGeometry('hat-bucket-brim', () =>
      new THREE.CylinderGeometry(0.14, 0.215, 0.04, 12)
    );
    const bandGeo = sharedAssetCache.getOrCreateGeometry('hat-bucket-band', () =>
      new THREE.CylinderGeometry(0.136, 0.138, 0.025, 10)
    );
    const crown = new THREE.Mesh(crownGeo, hatMat);
    crown.position.y = 0.075;
    const brim = new THREE.Mesh(brimGeo, hatMat);
    brim.position.y = 0.018;
    const band = new THREE.Mesh(bandGeo, bandMat);
    band.position.y = 0.038;
    hatGroup.add(crown, brim, band);
  } else if (hatType === 'cap') {
    const domeGeo = sharedAssetCache.getOrCreateGeometry('hat-cap-dome', () =>
      new THREE.SphereGeometry(0.132, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56)
    );
    const visorGeo = sharedAssetCache.getOrCreateGeometry('hat-cap-visor', () => {
      const g = new THREE.CylinderGeometry(0.125, 0.13, 0.016, 8, 1, false, -Math.PI * 0.42, Math.PI * 0.84);
      g.scale(1.0, 1.0, 1.35);
      return g;
    });
    const dome = new THREE.Mesh(domeGeo, hatMat);
    dome.position.y = 0.02;
    const visor = new THREE.Mesh(visorGeo, bandMat);
    visor.position.set(0, 0.02, 0.06);
    visor.rotation.x = 0.12;
    hatGroup.add(dome, visor);
  } else if (hatType === 'straw') {
    const coneGeo = sharedAssetCache.getOrCreateGeometry('hat-straw-cone', () =>
      new THREE.ConeGeometry(0.28, 0.13, 12)
    );
    const bandGeo = sharedAssetCache.getOrCreateGeometry('hat-straw-band', () =>
      new THREE.CylinderGeometry(0.13, 0.135, 0.022, 12)
    );
    const cone = new THREE.Mesh(coneGeo, hatMat);
    cone.position.y = 0.06;
    const band = new THREE.Mesh(bandGeo, bandMat);
    band.position.y = 0.04;
    hatGroup.add(cone, band);
  } else if (hatType === 'headband') {
    const hachiGeo = sharedAssetCache.getOrCreateGeometry('hat-headband', () =>
      new THREE.CylinderGeometry(0.132, 0.132, 0.045, 10)
    );
    const knotGeo = sharedAssetCache.getOrCreateGeometry('hat-headband-knot', () =>
      new THREE.BoxGeometry(0.05, 0.05, 0.04)
    );
    const band = new THREE.Mesh(hachiGeo, bandMat);
    band.position.y = 0.03;
    const knot = new THREE.Mesh(knotGeo, bandMat);
    knot.position.set(0, 0.03, -0.135);
    hatGroup.add(band, knot);
  }

  return hatGroup;
}

export interface CharacterBuildOptions {
  readonly name?: string;
  readonly scale?: number;
  readonly hat?: CharacterHatType;
  readonly hasBackpack?: boolean;
  readonly hasVest?: boolean;
  readonly hasApron?: boolean;
  readonly colors?: Partial<CharacterColors>;
}

/**
 * Builds an articulated stylized low-poly character (~1.75 m tall at scale=1).
 * Uses tapered octagonal limbs, layered vest/collar/hat silhouettes, and explicit sockets.
 */
export function buildCharacterRig(options: CharacterBuildOptions = {}): CharacterRig {
  const colors: CharacterColors = {
    ...DEFAULT_ANGLER_COLORS,
    ...options.colors,
  };
  const scale = options.scale ?? 1.0;
  const hatType = options.hat ?? 'bucket';
  const hasBackpack = options.hasBackpack ?? true;
  const hasVest = options.hasVest ?? true;
  const hasApron = options.hasApron ?? false;

  const skinMat = getStdMat('skin', colors.skin, 0.72);
  const hairMat = getStdMat('hair', colors.hair, 0.85);
  const shirtMat = getStdMat('shirt', colors.shirt, 0.82);
  const vestMat = getStdMat('vest', colors.vest, 0.86);
  const pantsMat = getStdMat('pants', colors.pants, 0.84);
  const bootsMat = getStdMat('boots', colors.boots, 0.75);
  const accentMat = getStdMat('accent', colors.accent ?? ART_PALETTE.accentAmber, 0.65);
  const darkMat = getStdMat('dark', 0x1b2128, 0.6);

  const root = new THREE.Group();
  root.name = options.name ?? 'Char_Angler';
  root.scale.setScalar(scale);

  // Pelvis sits at top of legs (~0.82 m off ground)
  const pelvis = new THREE.Group();
  pelvis.name = 'Pelvis';
  pelvis.position.set(0, 0.82, 0);
  root.add(pelvis);

  const pelvisGeo = sharedAssetCache.getOrCreateGeometry('char-pelvis', () =>
    new THREE.CylinderGeometry(0.155, 0.145, 0.14, 8)
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvisMesh.scale.set(1.15, 1.0, 0.8);
  pelvis.add(pelvisMesh);

  // Belt + side tackle pouch
  const beltGeo = sharedAssetCache.getOrCreateGeometry('char-belt', () =>
    new THREE.CylinderGeometry(0.162, 0.162, 0.045, 8)
  );
  const beltMesh = new THREE.Mesh(beltGeo, bootsMat);
  beltMesh.scale.set(1.15, 1.0, 0.82);
  beltMesh.position.y = 0.045;
  pelvis.add(beltMesh);

  const pouchGeo = sharedAssetCache.getOrCreateGeometry('char-pouch', () =>
    new THREE.BoxGeometry(0.08, 0.11, 0.11)
  );
  const pouchMesh = new THREE.Mesh(pouchGeo, vestMat);
  pouchMesh.position.set(-0.19, 0.01, 0.02);
  pelvis.add(pouchMesh);

  // Torso group pivoted at waist
  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 0.08, 0);
  pelvis.add(torso);

  const torsoGeo = sharedAssetCache.getOrCreateGeometry('char-torso', () =>
    new THREE.CylinderGeometry(0.195, 0.155, 0.44, 8)
  );
  const torsoMesh = new THREE.Mesh(torsoGeo, shirtMat);
  torsoMesh.scale.set(1.16, 1.0, 0.78);
  torsoMesh.position.y = 0.22;
  torso.add(torsoMesh);

  // Collar
  const collarGeo = sharedAssetCache.getOrCreateGeometry('char-collar', () =>
    new THREE.CylinderGeometry(0.105, 0.14, 0.06, 8)
  );
  const collarMesh = new THREE.Mesh(collarGeo, shirtMat);
  collarMesh.position.y = 0.45;
  torso.add(collarMesh);

  if (hasVest) {
    // Open-front utility vest panels + pockets
    const vestBackGeo = sharedAssetCache.getOrCreateGeometry('char-vest-back', () =>
      new THREE.CylinderGeometry(0.205, 0.165, 0.38, 8, 1, false, Math.PI * 0.25, Math.PI * 1.5)
    );
    const vestBack = new THREE.Mesh(vestBackGeo, vestMat);
    vestBack.scale.set(1.16, 1.0, 0.8);
    vestBack.position.y = 0.21;
    vestBack.rotation.y = Math.PI;
    torso.add(vestBack);

    const pocketGeo = sharedAssetCache.getOrCreateGeometry('char-vest-pocket', () =>
      new THREE.BoxGeometry(0.085, 0.1, 0.045)
    );
    const pocketL = new THREE.Mesh(pocketGeo, vestMat);
    pocketL.position.set(-0.11, 0.14, 0.13);
    const pocketR = new THREE.Mesh(pocketGeo, vestMat);
    pocketR.position.set(0.11, 0.14, 0.13);
    const badge = new THREE.Mesh(
      sharedAssetCache.getOrCreateGeometry('char-vest-badge', () => new THREE.BoxGeometry(0.05, 0.03, 0.02)),
      accentMat
    );
    badge.position.set(0.11, 0.31, 0.145);
    torso.add(pocketL, pocketR, badge);
  }

  let apronMesh: THREE.Mesh | undefined;
  if (hasApron) {
    const apronGeo = sharedAssetCache.getOrCreateGeometry('char-apron', () =>
      new THREE.BoxGeometry(0.32, 0.62, 0.04)
    );
    const apronMat = getStdMat('apron', ART_PALETTE.plasterCream, 0.88);
    apronMesh = new THREE.Mesh(apronGeo, apronMat);
    apronMesh.position.set(0, 0.04, 0.14);
    torso.add(apronMesh);
  }

  let backpackGroup: THREE.Group | undefined;
  if (hasBackpack) {
    backpackGroup = new THREE.Group();
    backpackGroup.name = 'Backpack';
    backpackGroup.position.set(0, 0.24, -0.17);
    const packMat = getStdMat('pack', ART_PALETTE.woodCedar, 0.84);
    const packBody = new THREE.Mesh(
      sharedAssetCache.getOrCreateGeometry('char-pack-body', () => new THREE.BoxGeometry(0.26, 0.32, 0.13)),
      packMat
    );
    const packFlap = new THREE.Mesh(
      sharedAssetCache.getOrCreateGeometry('char-pack-flap', () => new THREE.BoxGeometry(0.27, 0.09, 0.145)),
      accentMat
    );
    packFlap.position.y = 0.13;
    const rollGeo = sharedAssetCache.getOrCreateGeometry('char-pack-roll', () =>
      new THREE.CylinderGeometry(0.045, 0.045, 0.26, 8)
    );
    rollGeo.rotateZ(Math.PI / 2);
    const rollMesh = new THREE.Mesh(rollGeo, vestMat);
    rollMesh.position.set(0, -0.17, 0);
    backpackGroup.add(packBody, packFlap, rollMesh);
    torso.add(backpackGroup);
  }

  // Neck & Head
  const neck = new THREE.Group();
  neck.name = 'Neck';
  neck.position.set(0, 0.47, 0);
  torso.add(neck);

  const neckMesh = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('char-neck', () => new THREE.CylinderGeometry(0.058, 0.072, 0.08, 8)),
    skinMat
  );
  neckMesh.position.y = 0.03;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 0.07, 0.01);
  neck.add(head);

  // Tapered stylized head cranium + jaw
  const headGeo = sharedAssetCache.getOrCreateGeometry('char-head', () =>
    new THREE.DodecahedronGeometry(0.128, 1)
  );
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.scale.set(0.95, 1.08, 1.02);
  headMesh.position.y = 0.125;
  head.add(headMesh);

  // Nose bridge
  const noseMesh = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('char-nose', () => new THREE.ConeGeometry(0.022, 0.048, 5)),
    skinMat
  );
  noseMesh.rotation.x = Math.PI * 0.42;
  noseMesh.position.set(0, 0.115, 0.125);
  head.add(noseMesh);

  // Expressive low-poly eyes & brows
  const eyeGeo = sharedAssetCache.getOrCreateGeometry('char-eye', () => new THREE.BoxGeometry(0.026, 0.024, 0.02));
  const eyeL = new THREE.Mesh(eyeGeo, darkMat);
  eyeL.position.set(-0.044, 0.135, 0.115);
  const eyeR = new THREE.Mesh(eyeGeo, darkMat);
  eyeR.position.set(0.044, 0.135, 0.115);
  head.add(eyeL, eyeR);

  // Hair cap at back/sides
  const hairBack = new THREE.Mesh(
    sharedAssetCache.getOrCreateGeometry('char-hair-back', () =>
      new THREE.SphereGeometry(0.131, 10, 6, Math.PI * 0.65, Math.PI * 1.7, 0, Math.PI * 0.72)
    ),
    hairMat
  );
  hairBack.position.set(0, 0.135, -0.01);
  hairBack.rotation.y = Math.PI * 0.5;
  head.add(hairBack);

  const hat = buildHat(hatType, colors);
  if (hat) {
    hat.position.set(0, 0.2, 0);
    head.add(hat);
  }

  // Arms builder helper
  const buildArm = (side: -1 | 1, label: string) => {
    const shoulder = new THREE.Group();
    shoulder.name = `Shoulder_${label}`;
    shoulder.position.set(side * 0.24, 0.4, 0);
    torso.add(shoulder);

    const sleeveCap = new THREE.Mesh(
      sharedAssetCache.getOrCreateGeometry('char-sleeve-cap', () => new THREE.SphereGeometry(0.068, 7, 5)),
      shirtMat
    );
    shoulder.add(sleeveCap);

    const upperArm = new THREE.Group();
    upperArm.name = `UpperArm_${label}`;
    shoulder.add(upperArm);

    const upperArmMesh = new THREE.Mesh(
      sharedAssetCache.getOrCreateGeometry('char-upper-arm', () => createTaperedLimbGeometry(0.062, 0.048, 0.26, 8)),
      shirtMat
    );
    upperArm.add(upperArmMesh);

    const forearm = new THREE.Group();
    forearm.name = `Forearm_${label}`;
    forearm.position.set(0, -0.26, 0);
    upperArm.add(forearm);

    // Rolled sleeve cuff + elbow joint cap sphere so bent elbows never gap (BUG-005)
    const elbowCap = new THREE.Mesh(
      sharedAssetCache.getOrCreateGeometry('char-elbow-cap', () => new THREE.SphereGeometry(0.049, 8, 6)),
      shirtMat
    );
    forearm.add(elbowCap);

    const forearmMesh = new THREE.Mesh(
      sharedAssetCache.getOrCreateGeometry('char-forearm', () => createTaperedLimbGeometry(0.046, 0.036, 0.24, 8)),
      skinMat
    );
    forearm.add(forearmMesh);

    const hand = new THREE.Group();
    hand.name = `Hand_${label}`;
    hand.position.set(0, -0.24, 0);
    forearm.add(hand);

    const handMesh = new THREE.Mesh(
      sharedAssetCache.getOrCreateGeometry('char-hand', () => new THREE.BoxGeometry(0.056, 0.075, 0.064)),
      skinMat
    );
    handMesh.position.y = -0.035;
    hand.add(handMesh);

    return { shoulder, upperArm, forearm, hand };
  };

  const armL = buildArm(-1, 'L');
  const armR = buildArm(1, 'R');

  const handRSocket = new THREE.Group();
  handRSocket.name = 'hand_R_socket';
  handRSocket.position.set(0, -0.04, 0.03);
  armR.hand.add(handRSocket);

  // Legs builder helper
  const buildLeg = (side: -1 | 1, label: string) => {
    const hip = new THREE.Group();
    hip.name = `Hip_${label}`;
    hip.position.set(side * 0.1, -0.04, 0);
    pelvis.add(hip);

    const thigh = new THREE.Group();
    thigh.name = `Thigh_${label}`;
    hip.add(thigh);

    const thighMesh = new THREE.Mesh(
      sharedAssetCache.getOrCreateGeometry('char-thigh', () => createTaperedLimbGeometry(0.088, 0.068, 0.38, 8)),
      pantsMat
    );
    thigh.add(thighMesh);

    const shin = new THREE.Group();
    shin.name = `Shin_${label}`;
    shin.position.set(0, -0.38, 0);
    thigh.add(shin);

    // Knee joint cap sphere so crouching/fighting stances never gap
    const kneeCap = new THREE.Mesh(
      sharedAssetCache.getOrCreateGeometry('char-knee-cap', () => new THREE.SphereGeometry(0.068, 8, 6)),
      pantsMat
    );
    shin.add(kneeCap);

    const shinMesh = new THREE.Mesh(
      sharedAssetCache.getOrCreateGeometry('char-shin', () => createTaperedLimbGeometry(0.066, 0.052, 0.31, 8)),
      pantsMat
    );
    shin.add(shinMesh);

    const foot = new THREE.Group();
    foot.name = `Foot_${label}`;
    foot.position.set(0, -0.31, 0);
    shin.add(foot);

    // Coastal deck boot with cuff + toe box
    const bootCuff = new THREE.Mesh(
      sharedAssetCache.getOrCreateGeometry('char-boot-cuff', () => new THREE.CylinderGeometry(0.062, 0.058, 0.1, 8)),
      bootsMat
    );
    bootCuff.position.set(0, 0.03, 0);

    const bootSole = new THREE.Mesh(
      sharedAssetCache.getOrCreateGeometry('char-boot-sole', () => new THREE.BoxGeometry(0.105, 0.08, 0.21)),
      bootsMat
    );
    bootSole.position.set(0, -0.045, 0.042);

    foot.add(bootCuff, bootSole);

    return { hip, thigh, shin, foot };
  };

  const legL = buildLeg(-1, 'L');
  const legR = buildLeg(1, 'R');

  enableShadows(root, true, true);

  return {
    root,
    pelvis,
    torso,
    neck,
    head,
    shoulderL: armL.shoulder,
    upperArmL: armL.upperArm,
    forearmL: armL.forearm,
    handL: armL.hand,
    shoulderR: armR.shoulder,
    upperArmR: armR.upperArm,
    forearmR: armR.forearm,
    handR: armR.hand,
    handRSocket,
    hipL: legL.hip,
    thighL: legL.thigh,
    shinL: legL.shin,
    footL: legL.foot,
    hipR: legR.hip,
    thighR: legR.thigh,
    shinR: legR.shin,
    footR: legR.foot,
    backpack: backpackGroup,
    apron: apronMesh,
    dispose: () => disposeObject3D(root, false),
  };
}

/**
 * Adapter matching PlayerController.replaceCharacterRig(visualRoot, joints).
 */
export function toPlayerAnimationJoints(rig: CharacterRig) {
  return {
    torso: rig.torso,
    head: rig.head,
    armL: rig.upperArmL,
    armR: rig.upperArmR,
    legL: rig.thighL,
    legR: rig.thighR,
    handRSocket: rig.handRSocket,
  };
}
