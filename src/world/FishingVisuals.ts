import * as THREE from 'three';
import {
  FishAnimator,
  buildFishMesh,
  buildFishingLineRig,
  buildLureMesh,
  type FishRig,
  type FishingLineRig,
} from '../assets';
import type { FishingPhase } from '../core/GameEvents';
import type { CoastalWater } from './CoastalWater';

export interface FishingVisualTelemetry {
  phase: FishingPhase;
  rodBend: number;
  lineTension: number;
  castCharge?: number;
  /** Local fishing frame: x lateral, y elevation/depth (0 = water surface), z forward distance */
  lureLocalPos: { x: number; y: number; z: number };
  fishLocalPos?: { x: number; y: number; z: number };
  fishAirborne?: boolean;
  speciesId?: string;
}

/**
 * Renders the procedural 3D fishing line, lure, and animated fighting fish in world space
 * using the decoupled telemetry snapshot from the fishing simulation.
 */
export class FishingVisuals {
  public readonly root = new THREE.Group();

  private readonly lineRig: FishingLineRig;
  private lureMesh: THREE.Object3D;
  private fishRig: FishRig;
  private activeSpeciesId = 'seabass';
  private readonly fishAnimator = new FishAnimator();

  private readonly lureWorldPos = new THREE.Vector3();
  private readonly fishWorldPos = new THREE.Vector3();
  private wasLureInWater = false;
  private elapsedTime = 0;

  constructor(private readonly water: CoastalWater) {
    this.root.name = 'FX_FishingVisuals';

    this.lineRig = buildFishingLineRig(0xeaf7fa);
    this.lineRig.line.visible = false;
    this.lineRig.bobber.visible = false;
    this.root.add(this.lineRig.line, this.lineRig.bobber);

    this.lureMesh = buildLureMesh('jighead_3g');
    this.lureMesh.visible = false;
    this.root.add(this.lureMesh);

    this.fishRig = buildFishMesh({ speciesId: this.activeSpeciesId, lengthCm: 55 });
    this.fishRig.root.visible = false;
    this.root.add(this.fishRig.root);
  }

  public localToWorld(
    origin: THREE.Vector3,
    yaw: number,
    local: { x: number; y: number; z: number },
    out: THREE.Vector3,
  ): THREE.Vector3 {
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    const wx = origin.x + fwdX * local.z + rightX * local.x;
    const wz = origin.z + fwdZ * local.z + rightZ * local.x;
    const waterY = this.water.sampleWaveHeight(wx, wz);

    out.set(wx, waterY + local.y, wz);
    return out;
  }

  public update(
    dt: number,
    anglerOrigin: THREE.Vector3,
    anglerYaw: number,
    rodTipWorld: THREE.Vector3,
    telemetry: FishingVisualTelemetry | null,
  ): void {
    this.elapsedTime += dt;
    if (!telemetry || telemetry.phase === 'Idle' || telemetry.phase === 'Preparing') {
      this.lineRig.line.visible = false;
      this.lineRig.bobber.visible = false;
      this.lureMesh.visible = false;
      this.fishRig.root.visible = false;
      this.wasLureInWater = false;
      return;
    }

    this.localToWorld(anglerOrigin, anglerYaw, telemetry.lureLocalPos, this.lureWorldPos);

    const inWater =
      telemetry.phase === 'LureInWater' ||
      telemetry.phase === 'Retrieving' ||
      telemetry.phase === 'FishInterested' ||
      telemetry.phase === 'FishBite' ||
      telemetry.phase === 'HookSet' ||
      telemetry.phase === 'FishFighting' ||
      telemetry.phase === 'LandingFish';

    if (inWater && !this.wasLureInWater) {
      this.water.spawnSplash(this.lureWorldPos.x, this.lureWorldPos.z, 0.75);
    }
    this.wasLureInWater = inWater;

    this.lureMesh.visible = true;
    this.lureMesh.position.copy(this.lureWorldPos);
    this.lureMesh.rotation.y = anglerYaw;

    this.lineRig.line.visible = true;
    this.lineRig.update(rodTipWorld, this.lureWorldPos, telemetry.lineTension, false);

    if (telemetry.lineTension > 0.82) {
      this.lineRig.setLineColor(0xff6b6b);
    } else if (telemetry.lineTension > 0.55) {
      this.lineRig.setLineColor(0xffd166);
    } else {
      this.lineRig.setLineColor(0xeaf7fa);
    }

    if (
      telemetry.fishLocalPos &&
      (telemetry.phase === 'FishFighting' ||
        telemetry.phase === 'LandingFish' ||
        telemetry.phase === 'HookSet' ||
        telemetry.phase === 'Success')
    ) {
      if (telemetry.speciesId && telemetry.speciesId !== this.activeSpeciesId) {
        this.root.remove(this.fishRig.root);
        this.fishRig.dispose();
        this.activeSpeciesId = telemetry.speciesId;
        this.fishRig = buildFishMesh({ speciesId: this.activeSpeciesId });
        this.root.add(this.fishRig.root);
      }

      this.localToWorld(anglerOrigin, anglerYaw, telemetry.fishLocalPos, this.fishWorldPos);
      this.fishRig.root.visible = true;
      this.fishRig.root.position.copy(this.fishWorldPos);
      this.fishRig.root.rotation.y = anglerYaw + Math.sin(this.elapsedTime * 4.0) * 0.75;
      this.fishAnimator.update(
        this.fishRig,
        telemetry.fishAirborne ? 'jump' : 'struggle',
        this.elapsedTime,
        0.7 + telemetry.lineTension * 0.5,
      );

      if (telemetry.fishAirborne) {
        this.water.spawnSplash(this.fishWorldPos.x, this.fishWorldPos.z, 0.95);
      }
    } else {
      this.fishRig.root.visible = false;
    }
  }

  public dispose(): void {
    this.lineRig.dispose();
    this.fishRig.dispose();
  }
}
