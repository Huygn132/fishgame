import * as THREE from 'three';

export type CameraMode = 'exploration' | 'fishing';
export type FishingCameraAngle = 'over_shoulder' | 'side_action' | 'wide_water';

const FISHING_ANGLE_ORDER: readonly FishingCameraAngle[] = [
  'over_shoulder',
  'side_action',
  'wide_water',
];

/**
 * Smooth spring-damped camera controller supporting third-person exploration orbit
 * and seamless transitions into 3 fishing camera angles.
 */
export class CameraRig {
  public mode: CameraMode = 'exploration';
  public fishingAngle: FishingCameraAngle = 'over_shoulder';

  private yaw = 0; // 0 looks toward -Z
  private pitch = 0.34;
  private distance = 5.2;

  private readonly currentPos = new THREE.Vector3(0, 4.5, 19);
  private readonly currentLookAt = new THREE.Vector3(0, 2.2, 13);
  private readonly targetPos = new THREE.Vector3();
  private readonly targetLookAt = new THREE.Vector3();

  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private inputEnabled = true;

  private readonly domElement: HTMLElement;
  private readonly camera: THREE.PerspectiveCamera;

  private readonly onPointerDownBound = (e: PointerEvent): void => {
    if (!this.inputEnabled) return;
    if (e.button === 2 || e.button === 0) {
      this.isDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private readonly onPointerMoveBound = (e: PointerEvent): void => {
    if (!this.isDragging || !this.inputEnabled) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    this.yaw -= dx * 0.0055;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.0045, 0.12, 1.12);
  };

  private readonly onPointerUpBound = (): void => {
    this.isDragging = false;
  };

  private readonly onWheelBound = (e: WheelEvent): void => {
    if (!this.inputEnabled || this.mode !== 'exploration') return;
    this.distance = THREE.MathUtils.clamp(this.distance + e.deltaY * 0.004, 3.0, 9.5);
  };

  private readonly onContextMenuBound = (e: MouseEvent): void => {
    e.preventDefault();
  };

  constructor(camera: THREE.PerspectiveCamera, domElement: HTMLElement) {
    this.camera = camera;
    this.domElement = domElement;

    this.domElement.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    this.domElement.addEventListener('wheel', this.onWheelBound, { passive: true });
    this.domElement.addEventListener('contextmenu', this.onContextMenuBound);
  }

  public setInputEnabled(enabled: boolean): void {
    this.inputEnabled = enabled;
    if (!enabled) this.isDragging = false;
  }

  public setMode(mode: CameraMode): void {
    this.mode = mode;
  }

  public cycleFishingAngle(): FishingCameraAngle {
    const idx = FISHING_ANGLE_ORDER.indexOf(this.fishingAngle);
    const next = FISHING_ANGLE_ORDER[(idx + 1) % FISHING_ANGLE_ORDER.length] ?? 'over_shoulder';
    this.fishingAngle = next;
    return next;
  }

  public getOrbitYaw(): number {
    return this.yaw;
  }

  public adjustYaw(deltaRad: number): void {
    this.yaw += deltaRad;
  }

  public snapToTarget(playerPos: THREE.Vector3, playerYaw: number): void {
    this.yaw = playerYaw;
    this.computeTargets(playerPos, playerYaw, 0);
    this.currentPos.copy(this.targetPos);
    this.currentLookAt.copy(this.targetLookAt);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    playerYaw: number,
    lureDistM = 8,
  ): void {
    this.computeTargets(playerPos, playerYaw, lureDistM);

    const smooth = 1 - Math.exp(-8.5 * dt);
    this.currentPos.lerp(this.targetPos, smooth);
    this.currentLookAt.lerp(this.targetLookAt, smooth);

    // Keep camera safely above water plane
    if (this.currentPos.y < 0.75) {
      this.currentPos.y = 0.75;
    }

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }

  private computeTargets(playerPos: THREE.Vector3, playerYaw: number, lureDistM: number): void {
    if (this.mode === 'exploration') {
      const horiz = Math.cos(this.pitch) * this.distance;
      const vert = Math.sin(this.pitch) * this.distance;

      // Camera sits behind the yaw direction (yaw=0 looks toward -Z, so camera at +Z)
      this.targetPos.set(
        playerPos.x + Math.sin(this.yaw) * horiz,
        playerPos.y + 1.35 + vert,
        playerPos.z + Math.cos(this.yaw) * horiz,
      );
      this.targetLookAt.set(playerPos.x, playerPos.y + 1.32, playerPos.z);
      return;
    }

    // Fishing Camera angles relative to angler's facing direction (yaw=0 -> -Z)
    const fwdX = -Math.sin(playerYaw);
    const fwdZ = -Math.cos(playerYaw);
    const rightX = Math.cos(playerYaw);
    const rightZ = -Math.sin(playerYaw);

    const focusDist = Math.max(4.5, Math.min(18, lureDistM * 0.45));

    switch (this.fishingAngle) {
      case 'over_shoulder':
        this.targetPos.set(
          playerPos.x - fwdX * 2.4 + rightX * 1.15,
          playerPos.y + 2.05,
          playerPos.z - fwdZ * 2.4 + rightZ * 1.15,
        );
        this.targetLookAt.set(
          playerPos.x + fwdX * focusDist,
          0.45,
          playerPos.z + fwdZ * focusDist,
        );
        break;

      case 'side_action':
        this.targetPos.set(
          playerPos.x + rightX * 4.4 - fwdX * 1.15,
          playerPos.y + 2.05,
          playerPos.z + rightZ * 4.4 - fwdZ * 1.15,
        );
        this.targetLookAt.set(
          playerPos.x + fwdX * 1.45,
          playerPos.y + 1.15,
          playerPos.z + fwdZ * 1.45,
        );
        break;

      case 'wide_water':
        this.targetPos.set(
          playerPos.x - fwdX * 3.8 + rightX * 2.2,
          playerPos.y + 3.8,
          playerPos.z - fwdZ * 3.8 + rightZ * 2.2,
        );
        this.targetLookAt.set(
          playerPos.x + fwdX * Math.max(8, lureDistM * 0.65),
          0.1,
          playerPos.z + fwdZ * Math.max(8, lureDistM * 0.65),
        );
        break;
    }
  }

  public dispose(): void {
    this.domElement.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    this.domElement.removeEventListener('wheel', this.onWheelBound);
    this.domElement.removeEventListener('contextmenu', this.onContextMenuBound);
  }
}
