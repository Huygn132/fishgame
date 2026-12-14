import * as THREE from 'three';
import type { CharacterRig } from './AnglerBuilder';

export type AnglerAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'prepare'
  | 'cast_windup'
  | 'cast_release'
  | 'retrieve'
  | 'hook_set'
  | 'fight'
  | 'land';

export interface AnglerAnimParams {
  readonly state: AnglerAnimState;
  /** Movement speed in m/s (used to scale walk/run cadence). */
  readonly moveSpeed?: number;
  /** Normalized line tension 0..1 (used for fight lean & brace). */
  readonly tension?: number;
  /** Normalized rod bend 0..1. */
  readonly rodBend?: number;
  /** Cast windup charge 0..1. */
  readonly castCharge?: number;
  /** Retrieve cranking speed multiplier (0 = paused, 1 = normal, 2 = fast). */
  readonly retrieveRate?: number;
}

interface PoseTarget {
  pelvisY: number;
  pelvisYaw: number;
  torsoPitch: number;
  torsoYaw: number;
  headPitch: number;
  headYaw: number;
  upperArmLX: number;
  upperArmLZ: number;
  forearmLX: number;
  upperArmRX: number;
  upperArmRZ: number;
  forearmRX: number;
  thighLX: number;
  shinLX: number;
  thighRX: number;
  shinRX: number;
}

const DEFAULT_POSE: PoseTarget = {
  pelvisY: 0.82,
  pelvisYaw: 0,
  torsoPitch: 0,
  torsoYaw: 0,
  headPitch: 0,
  headYaw: 0,
  upperArmLX: 0.08,
  upperArmLZ: -0.1,
  forearmLX: -0.18,
  upperArmRX: 0.08,
  upperArmRZ: 0.1,
  forearmRX: -0.18,
  thighLX: 0,
  shinLX: 0,
  thighRX: 0,
  shinRX: 0,
};

/**
 * Smooth procedural character animator driven by deltaTime and gameplay state.
 * Zero heap allocations per frame.
 */
export class AnglerAnimator {
  private time = 0;
  private stridePhase = 0;
  private retrievePhase = 0;
  private readonly current: PoseTarget = { ...DEFAULT_POSE };
  private readonly target: PoseTarget = { ...DEFAULT_POSE };

  public update(rig: CharacterRig, dt: number, params: AnglerAnimParams): void {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    this.time += safeDt;

    const tension = Math.min(1, Math.max(0, params.tension ?? 0));
    const castCharge = Math.min(1, Math.max(0, params.castCharge ?? 0.5));
    const retrieveRate = Math.max(0, params.retrieveRate ?? 1.0);
    const moveSpeed = Math.max(0, params.moveSpeed ?? 0);

    Object.assign(this.target, DEFAULT_POSE);

    switch (params.state) {
      case 'idle': {
        const breath = Math.sin(this.time * 2.1);
        this.target.pelvisY = 0.82 + breath * 0.008;
        this.target.torsoPitch = 0.02 + breath * 0.015;
        this.target.headPitch = -0.02 + Math.sin(this.time * 1.1) * 0.02;
        this.target.upperArmLX = 0.12 + breath * 0.02;
        this.target.upperArmRX = -0.22;
        this.target.forearmRX = -0.45;
        break;
      }

      case 'walk':
      case 'run': {
        const isRun = params.state === 'run' || moveSpeed > 4.2;
        const freq = isRun ? 10.5 : 7.0;
        const speedNorm = Math.min(1.4, Math.max(0.5, moveSpeed / (isRun ? 5.6 : 3.2)));
        this.stridePhase += safeDt * freq * speedNorm;

        const swing = Math.sin(this.stridePhase);
        const bob = Math.abs(Math.cos(this.stridePhase));
        const legAmp = isRun ? 0.72 : 0.45;
        const armAmp = isRun ? 0.65 : 0.36;

        this.target.pelvisY = 0.8 + bob * (isRun ? 0.05 : 0.024);
        this.target.pelvisYaw = swing * 0.08;
        this.target.torsoPitch = isRun ? 0.18 : 0.07;
        this.target.torsoYaw = -swing * 0.12;
        this.target.headPitch = isRun ? -0.1 : -0.03;

        this.target.thighLX = swing * legAmp;
        this.target.thighRX = -swing * legAmp;
        this.target.shinLX = Math.max(0, -swing) * (isRun ? 0.85 : 0.45);
        this.target.shinRX = Math.max(0, swing) * (isRun ? 0.85 : 0.45);

        this.target.upperArmLX = -swing * armAmp;
        this.target.forearmLX = isRun ? -0.95 : -0.42;
        // Right hand keeps rod slightly steadied while moving
        this.target.upperArmRX = -0.25 + swing * (armAmp * 0.35);
        this.target.forearmRX = -0.58;
        break;
      }

      case 'prepare': {
        const sway = Math.sin(this.time * 2.5) * 0.02;
        this.target.pelvisY = 0.8;
        this.target.pelvisYaw = -0.15;
        this.target.torsoPitch = 0.06;
        this.target.torsoYaw = 0.12;
        this.target.thighLX = -0.15;
        this.target.thighRX = 0.18;
        this.target.shinLX = 0.14;
        this.target.upperArmRX = -0.65 + sway;
        this.target.forearmRX = -0.75;
        this.target.upperArmLX = -0.45;
        this.target.forearmLX = -0.65;
        break;
      }

      case 'cast_windup': {
        this.target.pelvisY = 0.79;
        this.target.pelvisYaw = -0.25 * castCharge;
        this.target.torsoPitch = -0.18 * castCharge;
        this.target.torsoYaw = -0.35 * castCharge;
        this.target.upperArmRX = -1.9 - castCharge * 0.65;
        this.target.upperArmRZ = 0.25;
        this.target.forearmRX = -0.65;
        this.target.upperArmLX = -0.75;
        this.target.forearmLX = -0.8;
        this.target.thighRX = -0.22;
        this.target.shinRX = 0.22;
        break;
      }

      case 'cast_release': {
        this.target.pelvisY = 0.81;
        this.target.pelvisYaw = 0.18;
        this.target.torsoPitch = 0.22;
        this.target.torsoYaw = 0.28;
        this.target.upperArmRX = -0.55;
        this.target.forearmRX = -0.22;
        this.target.upperArmLX = -0.35;
        this.target.forearmLX = -0.45;
        this.target.thighLX = -0.24;
        this.target.shinLX = 0.2;
        break;
      }

      case 'retrieve': {
        this.retrievePhase += safeDt * 7.5 * retrieveRate;
        const crank = Math.sin(this.retrievePhase);
        const crankCos = Math.cos(this.retrievePhase);

        this.target.pelvisY = 0.81;
        this.target.torsoPitch = 0.07;
        this.target.torsoYaw = 0.08;
        // Right arm holds rod butt steady
        this.target.upperArmRX = -0.58 + crank * 0.03;
        this.target.forearmRX = -0.78;
        // Left hand cranks reel handle
        this.target.upperArmLX = -0.52 + crankCos * 0.08;
        this.target.upperArmLZ = -0.25;
        this.target.forearmLX = -0.92 + crank * 0.18;
        this.target.thighLX = -0.1;
        this.target.thighRX = 0.12;
        break;
      }

      case 'hook_set': {
        this.target.pelvisY = 0.78;
        this.target.torsoPitch = -0.28;
        this.target.torsoYaw = 0.18;
        this.target.upperArmRX = -1.45;
        this.target.forearmRX = -0.55;
        this.target.upperArmLX = -1.15;
        this.target.forearmLX = -0.7;
        this.target.thighLX = -0.28;
        this.target.shinLX = 0.34;
        this.target.thighRX = 0.22;
        this.target.shinRX = 0.15;
        break;
      }

      case 'fight': {
        const strainJitter = tension > 0.75 ? Math.sin(this.time * 18) * 0.03 * tension : 0;
        const leanBack = 0.12 + tension * 0.32;
        this.target.pelvisY = 0.76 - tension * 0.04;
        this.target.torsoPitch = -leanBack + strainJitter;
        this.target.torsoYaw = Math.sin(this.time * 2.4) * 0.08;
        this.target.headPitch = leanBack * 0.65;
        this.target.upperArmRX = -0.82 - tension * 0.38;
        this.target.forearmRX = -0.85;
        this.target.upperArmLX = -0.75 - tension * 0.25;
        this.target.upperArmLZ = -0.18;
        this.target.forearmLX = -0.95;
        this.target.thighLX = -0.34;
        this.target.shinLX = 0.42;
        this.target.thighRX = 0.28;
        this.target.shinRX = 0.25;
        break;
      }

      case 'land': {
        const joyBob = Math.sin(this.time * 3.5) * 0.025;
        this.target.pelvisY = 0.82 + joyBob;
        this.target.torsoPitch = -0.05;
        this.target.upperArmLX = -0.85;
        this.target.upperArmLZ = -0.2;
        this.target.forearmLX = -0.75;
        this.target.upperArmRX = -0.75;
        this.target.forearmRX = -0.65;
        break;
      }
    }

    const blendSpeed = params.state === 'hook_set' || params.state === 'cast_release' ? 20 : 11;
    const alpha = 1 - Math.exp(-blendSpeed * safeDt);

    for (const key of Object.keys(this.current) as Array<keyof PoseTarget>) {
      this.current[key] = THREE.MathUtils.lerp(this.current[key], this.target[key], alpha);
    }

    rig.pelvis.position.y = this.current.pelvisY;
    rig.pelvis.rotation.y = this.current.pelvisYaw;
    rig.torso.rotation.x = this.current.torsoPitch;
    rig.torso.rotation.y = this.current.torsoYaw;
    rig.head.rotation.x = this.current.headPitch;
    rig.head.rotation.y = this.current.headYaw;

    rig.upperArmL.rotation.x = this.current.upperArmLX;
    rig.upperArmL.rotation.z = this.current.upperArmLZ;
    rig.forearmL.rotation.x = this.current.forearmLX;

    rig.upperArmR.rotation.x = this.current.upperArmRX;
    rig.upperArmR.rotation.z = this.current.upperArmRZ;
    rig.forearmR.rotation.x = this.current.forearmRX;

    rig.thighL.rotation.x = this.current.thighLX;
    rig.shinL.rotation.x = this.current.shinLX;
    rig.thighR.rotation.x = this.current.thighRX;
    rig.shinR.rotation.x = this.current.shinRX;
  }
}
