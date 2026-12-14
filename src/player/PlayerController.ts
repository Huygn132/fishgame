import * as THREE from 'three';
import {
  AnglerAnimator,
  buildCharacterRig,
  buildReelRig,
  buildRodRig,
  type AnglerAnimState,
  type CharacterRig,
  type ReelRig,
  type RodRig,
} from '../assets';
import type { EventBus } from '../core/EventBus';
import type { FishingPhase } from '../core/GameEvents';
import type { CollisionSystem } from '../world/CollisionSystem';
import type { CameraRig } from './CameraRig';

/**
 * Third-person angler controller: WASD/Arrow movement, walk/run,
 * solid harbor collision resolution, articulated procedural character & rod animation.
 */
export class PlayerController {
  public readonly root = new THREE.Group();
  public readonly position = new THREE.Vector3();
  public yaw = 0; // 0 = facing -Z (north toward sea)
  public isMoving = false;
  public isRunning = false;

  private readonly keysDown = new Set<string>();
  private inputEnabled = true;
  private fishingPhase: FishingPhase = 'Idle';
  private isFishingMode = false;
  private rodBend = 0;
  private lineTension = 0;
  private castCharge = 0;
  private moveEmitTimer = 0;
  private stepAudioTimer = 0;
  private crankPhase = 0;

  private readonly characterRig: CharacterRig;
  private readonly animator = new AnglerAnimator();
  private readonly rodRig: RodRig;
  private readonly reelRig: ReelRig;

  private readonly walkSpeedMps = 3.2;
  private readonly runSpeedMps = 5.8;

  private readonly onKeyDownBound = (e: KeyboardEvent): void => {
    this.keysDown.add(e.code);
  };

  private readonly onKeyUpBound = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
  };

  private readonly onBlurBound = (): void => {
    this.keysDown.clear();
  };

  constructor(
    private readonly collision: CollisionSystem,
    private readonly events: EventBus,
  ) {
    this.root.name = 'Char_Angler';

    const spawn = collision.getSafeSpawn();
    this.position.set(spawn.x, spawn.y, spawn.z);
    this.root.position.copy(this.position);

    this.characterRig = buildCharacterRig({
      name: 'Char_AnglerRig',
      hat: 'bucket',
      hasVest: true,
    });
    // AnglerBuilder faces +Z; PlayerController yaw=0 faces -Z
    this.characterRig.root.rotation.y = Math.PI;
    this.root.add(this.characterRig.root);

    this.rodRig = buildRodRig({
      lengthM: 2.4,
      powerClass: 'L',
      gripStyle: 'cork',
    });
    // Angle rod naturally forward (+Z in character local space) and upward (+Y)
    this.rodRig.root.rotation.x = Math.PI * 0.72;
    this.characterRig.handRSocket.add(this.rodRig.root);

    this.reelRig = buildReelRig({ sizeScale: 1.0 });
    this.rodRig.reelMountSocket.add(this.reelRig.root);

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
  }

  public setInputEnabled(enabled: boolean): void {
    this.inputEnabled = enabled;
    if (!enabled) this.keysDown.clear();
  }

  public setFishingMode(active: boolean, faceYaw?: number): void {
    this.isFishingMode = active;
    if (active && faceYaw !== undefined) {
      this.yaw = faceYaw;
    }
  }

  public setFishingTelemetry(
    phase: FishingPhase,
    rodBend: number,
    lineTension = 0,
    castCharge = 0,
  ): void {
    this.fishingPhase = phase;
    this.rodBend = THREE.MathUtils.clamp(rodBend, 0, 1.1);
    this.lineTension = THREE.MathUtils.clamp(lineTension, 0, 1);
    this.castCharge = THREE.MathUtils.clamp(castCharge, 0, 1);
  }

  public teleportToSafeSpawn(): void {
    const spawn = this.collision.getSafeSpawn();
    this.position.set(spawn.x, spawn.y, spawn.z);
    this.root.position.copy(this.position);
    this.yaw = 0;
  }

  public getRodTipWorldPosition(out = new THREE.Vector3()): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    return this.rodRig.tipSocket.getWorldPosition(out);
  }

  public update(dt: number, cameraRig: CameraRig): void {
    if (this.inputEnabled && !this.isFishingMode) {
      this.updateLocomotion(dt, cameraRig);
    } else {
      this.isMoving = false;
      this.isRunning = false;
    }

    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;

    this.rodRig.setBend(this.isFishingMode ? this.rodBend : 0.03);
    if (this.fishingPhase === 'Retrieving' || this.fishingPhase === 'FishFighting') {
      this.crankPhase += dt * 10;
      this.reelRig.setCrankAngle(this.crankPhase);
    }

    const animState = this.resolveAnimState();
    this.animator.update(this.characterRig, dt, {
      state: animState,
      moveSpeed: this.isMoving ? (this.isRunning ? this.runSpeedMps : this.walkSpeedMps) : 0,
      tension: this.lineTension,
      rodBend: this.rodBend,
      castCharge: this.castCharge,
      retrieveRate: this.fishingPhase === 'Retrieving' ? 1.1 : 0.9,
    });
  }

  private resolveAnimState(): AnglerAnimState {
    if (this.isFishingMode) {
      switch (this.fishingPhase) {
        case 'Preparing':
          return 'cast_windup';
        case 'Casting':
          return 'cast_release';
        case 'Retrieving':
        case 'FishInterested':
          return 'retrieve';
        case 'HookSet':
          return 'hook_set';
        case 'FishFighting':
          return 'fight';
        case 'LandingFish':
        case 'Success':
          return 'land';
        default:
          return 'prepare';
      }
    }
    if (this.isMoving) {
      return this.isRunning ? 'run' : 'walk';
    }
    return 'idle';
  }

  private updateLocomotion(dt: number, cameraRig: CameraRig): void {
    if (this.keysDown.has('KeyQ')) cameraRig.adjustYaw(1.9 * dt);
    if (this.keysDown.has('KeyE')) cameraRig.adjustYaw(-1.9 * dt);

    let forwardInput = 0;
    let rightInput = 0;

    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) forwardInput += 1;
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) forwardInput -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) rightInput += 1;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) rightInput -= 1;

    if (forwardInput === 0 && rightInput === 0) {
      this.isMoving = false;
      this.isRunning = false;
      return;
    }

    const camYaw = cameraRig.getOrbitYaw();
    const camFwdX = -Math.sin(camYaw);
    const camFwdZ = -Math.cos(camYaw);
    const camRightX = Math.cos(camYaw);
    const camRightZ = -Math.sin(camYaw);

    let moveX = camFwdX * forwardInput + camRightX * rightInput;
    let moveZ = camFwdZ * forwardInput + camRightZ * rightInput;
    const len = Math.hypot(moveX, moveZ);
    if (len > 1e-5) {
      moveX /= len;
      moveZ /= len;
    }

    this.isRunning = this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight');
    const speed = this.isRunning ? this.runSpeedMps : this.walkSpeedMps;
    this.isMoving = true;

    const prevX = this.position.x;
    const prevZ = this.position.z;
    const desiredX = prevX + moveX * speed * dt;
    const desiredZ = prevZ + moveZ * speed * dt;

    const resolved = this.collision.resolveMovement(prevX, prevZ, desiredX, desiredZ);
    this.position.set(resolved.x, resolved.y, resolved.z);

    const targetYaw = Math.atan2(-moveX, -moveZ);
    const diff = Math.atan2(Math.sin(targetYaw - this.yaw), Math.cos(targetYaw - this.yaw));
    this.yaw += diff * Math.min(1, dt * 12);

    this.moveEmitTimer += dt;
    if (this.moveEmitTimer >= 0.1) {
      this.moveEmitTimer = 0;
      this.events.emit('player:moved', {
        x: this.position.x,
        y: this.position.y,
        z: this.position.z,
        yaw: this.yaw,
      });
    }

    this.stepAudioTimer += dt * (this.isRunning ? 1.55 : 1.0);
    if (this.stepAudioTimer >= 0.42) {
      this.stepAudioTimer = 0;
      this.events.emit('audio:playSfx', {
        id: 'footstep',
        intensity: this.isRunning ? 0.75 : 0.45,
      });
    }
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    this.reelRig.dispose();
    this.rodRig.dispose();
    this.characterRig.dispose();
  }
}
