import * as THREE from 'three';
import { AudioManager } from '../audio';
import type { EventBus } from '../core/EventBus';
import type { FishingPhase, LocationId, TideState, WeatherType } from '../core/GameEvents';
import { CameraRig, type FishingCameraAngle } from '../player/CameraRig';
import { PlayerController } from '../player/PlayerController';
import { BlueHarborWorld, type InteractableSpot } from '../world/BlueHarborWorld';
import { CoastalWater } from '../world/CoastalWater';
import { CollisionSystem } from '../world/CollisionSystem';
import { EnvironmentController } from '../world/EnvironmentController';
import { FishingVisuals, type FishingVisualTelemetry } from '../world/FishingVisuals';
import { FishingZoneSystem, type FishingZoneCheck } from '../world/FishingZoneSystem';
import {
  applyAtmosphereToScene,
  computeAtmosphereState,
  getWaterStyleForLocation,
} from '../world/lightingAndStyle';
import { WorldManager } from '../world/WorldManager';
import type { SceneManager } from '../engine/SceneManager';

export interface FishingWorldContext {
  locationId: LocationId;
  zoneId: string;
  waterDepthM: number;
  maxCastRangeM: number;
  baitfishRichness: number;
  weather: WeatherType;
  tide: TideState;
  timeOfDayHours: number;
  windSpeedMps: number;
  windDirectionDeg: number;
  waterTempC: number;
}

export interface FishingBridge {
  enterFishingMode(context: FishingWorldContext): void;
  exitFishingMode(): void;
  update(dt: number, context: FishingWorldContext): FishingVisualTelemetry;
  handleActionPress?(): void;
  handleActionRelease?(): void;
  setReeling?(active: boolean): void;
  triggerRodAction?(action: 'none' | 'twitch' | 'jerk' | 'lift'): void;
  adjustDrag?(deltaRatio: number): void;
}

export interface UiBridge {
  updateWorldState?(snapshot: GameWorldSnapshot): void;
  onInteract?(spot: InteractableSpot): void;
}

export interface GameWorldSnapshot {
  locationId: LocationId;
  timeOfDayHours: number;
  weather: WeatherType;
  tide: TideState;
  windSpeedMps: number;
  waterTempC: number;
  playerPos: { x: number; y: number; z: number };
  playerYaw: number;
  isFishingMode: boolean;
  fishingAngle: FishingCameraAngle;
  fishingZone: FishingZoneCheck;
  nearestInteractable: InteractableSpot | null;
  fishingTelemetry: FishingVisualTelemetry | null;
}

/**
 * Central M1 gameplay coordinator tying together World, Atmosphere, Collision,
 * Water, PlayerController, CameraRig, AudioManager, and external Fishing/RPG/UI bridges.
 */
export class GameCoordinator {
  public readonly collision = new CollisionSystem(0.42);
  public readonly fishingZones = new FishingZoneSystem();
  public readonly environment: EnvironmentController;
  public readonly water: CoastalWater;
  public readonly worldManager: WorldManager;
  public readonly harbor: BlueHarborWorld;
  public readonly player: PlayerController;
  public readonly cameraRig: CameraRig;
  public readonly fishingVisuals: FishingVisuals;
  public readonly audio: AudioManager;

  private fishingBridge: FishingBridge | null = null;
  private uiBridge: UiBridge | null = null;
  private isFishingMode = false;
  private uiModalOpen = false;
  private lastTelemetry: FishingVisualTelemetry | null = null;
  private lastSnapshotEmit = 0;

  private readonly onKeyDownBound = (e: KeyboardEvent): void => {
    if (e.repeat || this.uiModalOpen) return;

    if (e.code === 'KeyF') {
      this.toggleFishingMode();
      return;
    }

    if (!this.isFishingMode) {
      if (e.code === 'KeyE') {
        this.triggerNearestInteraction();
      }
      return;
    }

    // Active fishing mode controls
    if (e.code === 'KeyC') {
      this.cameraRig.cycleFishingAngle();
    } else if (e.code === 'KeyQ') {
      this.fishingBridge?.adjustDrag?.(-0.05);
    } else if (e.code === 'KeyE') {
      this.fishingBridge?.adjustDrag?.(0.05);
    } else if (e.code === 'Space') {
      e.preventDefault();
      this.handlePrimaryFishingDown();
    }
  };

  private readonly onKeyUpBound = (e: KeyboardEvent): void => {
    if (this.uiModalOpen || !this.isFishingMode) return;
    if (e.code === 'Space') {
      this.handlePrimaryFishingUp();
    }
  };

  private readonly onCanvasPointerDownBound = (e: PointerEvent): void => {
    if (this.uiModalOpen || !this.isFishingMode) return;
    if (e.button === 0) {
      this.handlePrimaryFishingDown();
    } else if (e.button === 2) {
      this.fishingBridge?.triggerRodAction?.('twitch');
    }
  };

  private readonly onCanvasPointerUpBound = (e: PointerEvent): void => {
    if (!this.isFishingMode) return;
    if (e.button === 0) {
      this.handlePrimaryFishingUp();
    }
  };

  constructor(
    private readonly sceneManager: SceneManager,
    private readonly events: EventBus,
  ) {
    this.environment = new EnvironmentController({ events });
    this.water = new CoastalWater({ size: 380, segments: 96 });
    this.worldManager = new WorldManager(this.collision, this.fishingZones, this.water);
    this.harbor = this.worldManager.blueHarbor;
    this.player = new PlayerController(this.collision, events);
    this.cameraRig = new CameraRig(sceneManager.camera, sceneManager.renderer.domElement);
    this.fishingVisuals = new FishingVisuals(this.water);
    this.audio = new AudioManager({ autoUnlockOnGesture: true });
    this.audio.bindEventBus(events);

    this.sceneManager.scene.add(this.water.mesh);
    this.sceneManager.scene.add(this.water.splashGroup);
    this.sceneManager.scene.add(this.worldManager.root);
    this.sceneManager.scene.add(this.player.root);
    this.sceneManager.scene.add(this.fishingVisuals.root);

    this.cameraRig.snapToTarget(this.player.position, this.player.yaw);
    this.syncAtmosphere();

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    sceneManager.renderer.domElement.addEventListener('pointerdown', this.onCanvasPointerDownBound);
    window.addEventListener('pointerup', this.onCanvasPointerUpBound);
  }

  public attachFishingBridge(bridge: FishingBridge): void {
    this.fishingBridge = bridge;
  }

  public attachUiBridge(bridge: UiBridge): void {
    this.uiBridge = bridge;
  }

  public setUiModalOpen(open: boolean): void {
    this.uiModalOpen = open;
    this.player.setInputEnabled(!open);
    this.cameraRig.setInputEnabled(!open);
    if (open) {
      this.fishingBridge?.setReeling?.(false);
    }
  }

  public toggleFishingMode(): boolean {
    if (this.isFishingMode) {
      this.exitFishingMode();
      return false;
    }
    return this.enterFishingMode();
  }

  public enterFishingMode(): boolean {
    const zoneCheck = this.fishingZones.evaluate(
      this.player.position.x,
      this.player.position.z,
      this.player.yaw,
    );
    if (!zoneCheck.inZone) {
      this.events.emit('ui:notification', {
        message: 'Hãy tiến ra mép cầu tàu hoặc đê chắn sóng để câu cá!',
        level: 'info',
      });
      return false;
    }

    this.isFishingMode = true;
    const faceYaw = zoneCheck.facingWater ? this.player.yaw : zoneCheck.recommendedYawRad;
    this.player.setFishingMode(true, faceYaw);
    this.cameraRig.setMode('fishing');

    this.fishingBridge?.enterFishingMode(this.buildFishingContext(zoneCheck));
    this.events.emit('fishing:stateChanged', { from: 'Idle', to: 'Idle', reason: 'enter_mode' });
    return true;
  }

  public exitFishingMode(): void {
    if (!this.isFishingMode) return;
    this.isFishingMode = false;
    this.lastTelemetry = null;
    this.player.setFishingMode(false);
    this.player.setFishingTelemetry('Idle', 0);
    this.cameraRig.setMode('exploration');
    this.fishingBridge?.exitFishingMode();
  }

  public switchLocation(locationId: LocationId): void {
    this.exitFishingMode();
    this.worldManager.switchLocation(locationId);
    this.environment.setLocation(locationId);
    this.player.teleportToSafeSpawn();
    this.cameraRig.snapToTarget(this.player.position, this.player.yaw);
    this.syncAtmosphere();
  }

  public triggerNearestInteraction(): InteractableSpot | null {
    const spot = this.worldManager.getNearestInteractable(
      this.player.position.x,
      this.player.position.z,
    );
    if (!spot) return null;

    this.events.emit('player:interact', { targetId: spot.id, targetType: spot.type });
    this.events.emit('audio:playSfx', { id: 'menu_open', intensity: 0.7 });
    this.uiBridge?.onInteract?.(spot);
    return spot;
  }

  public update(dt: number): void {
    this.environment.update(dt);
    this.syncAtmosphere();

    this.water.update(dt);
    this.worldManager.update(dt);
    this.player.update(dt, this.cameraRig);

    const zoneCheck = this.fishingZones.evaluate(
      this.player.position.x,
      this.player.position.z,
      this.player.yaw,
    );

    if (this.isFishingMode) {
      if (this.fishingBridge) {
        this.lastTelemetry = this.fishingBridge.update(dt, this.buildFishingContext(zoneCheck));
      } else {
        this.lastTelemetry = {
          phase: 'Idle',
          rodBend: 0,
          lineTension: 0,
          lureLocalPos: { x: 0, y: 0.4, z: 2.2 },
        };
      }
      this.player.setFishingTelemetry(
        this.lastTelemetry.phase,
        this.lastTelemetry.rodBend,
        this.lastTelemetry.lineTension,
        this.lastTelemetry.castCharge ?? 0,
      );
    }

    this.audio.updateFishingAudio(dt, this.lastTelemetry);

    const rodTip = this.player.getRodTipWorldPosition(new THREE.Vector3());
    this.fishingVisuals.update(
      dt,
      this.player.position,
      this.player.yaw,
      rodTip,
      this.lastTelemetry,
    );

    const lureDist = this.lastTelemetry?.lureLocalPos.z ?? 10;
    this.cameraRig.update(dt, this.player.position, this.player.yaw, lureDist);

    this.lastSnapshotEmit += dt;
    if (this.lastSnapshotEmit >= 0.05) {
      this.lastSnapshotEmit = 0;
      this.uiBridge?.updateWorldState?.(this.getSnapshot(zoneCheck));
    }
  }

  public getSnapshot(precomputedZone?: FishingZoneCheck): GameWorldSnapshot {
    const env = this.environment.getState();
    const zoneCheck =
      precomputedZone ??
      this.fishingZones.evaluate(this.player.position.x, this.player.position.z, this.player.yaw);

    return {
      locationId: env.locationId,
      timeOfDayHours: env.timeOfDayHours,
      weather: env.weather,
      tide: env.tide,
      windSpeedMps: env.windSpeedMps,
      waterTempC: env.waterTempC,
      playerPos: {
        x: this.player.position.x,
        y: this.player.position.y,
        z: this.player.position.z,
      },
      playerYaw: this.player.yaw,
      isFishingMode: this.isFishingMode,
      fishingAngle: this.cameraRig.fishingAngle,
      fishingZone: zoneCheck,
      nearestInteractable: this.worldManager.getNearestInteractable(
        this.player.position.x,
        this.player.position.z,
      ),
      fishingTelemetry: this.lastTelemetry,
    };
  }

  public setDebugFishingTelemetry(phase: FishingPhase, rodBend = 0.2): void {
    this.player.setFishingTelemetry(phase, rodBend);
  }

  private handlePrimaryFishingDown(): void {
    const phase = this.lastTelemetry?.phase ?? 'Idle';
    if (
      phase === 'LureInWater' ||
      phase === 'Retrieving' ||
      phase === 'FishFighting' ||
      phase === 'LandingFish'
    ) {
      this.fishingBridge?.setReeling?.(true);
      if (phase === 'LandingFish') {
        this.fishingBridge?.handleActionPress?.();
      }
      return;
    }

    this.fishingBridge?.handleActionPress?.();
  }

  private handlePrimaryFishingUp(): void {
    this.fishingBridge?.setReeling?.(false);
    this.fishingBridge?.handleActionRelease?.();
  }

  private buildFishingContext(zoneCheck: FishingZoneCheck): FishingWorldContext {
    const env = this.environment.getState();
    return {
      locationId: env.locationId,
      zoneId: zoneCheck.zone?.id ?? 'zone_pier_north',
      waterDepthM: zoneCheck.waterDepthM || 4.5,
      maxCastRangeM: zoneCheck.maxCastRangeM || 45,
      baitfishRichness: zoneCheck.zone?.baitfishRichness ?? 1.0,
      weather: env.weather,
      tide: env.tide,
      timeOfDayHours: env.timeOfDayHours,
      windSpeedMps: env.windSpeedMps,
      windDirectionDeg: env.windDirectionDeg,
      waterTempC: env.waterTempC,
    };
  }

  private syncAtmosphere(): void {
    const env = this.environment.getState();
    const atmosphere = computeAtmosphereState(env.timeOfDayHours, env.weather, env.locationId);
    const waterStyle = getWaterStyleForLocation(env.locationId);
    const rig = this.sceneManager.getLightingRig();
    applyAtmosphereToScene(rig, atmosphere);

    this.worldManager.setLanternIntensity(atmosphere.lanternFactor);
    this.water.setAtmosphere({
      shallowColor: atmosphere.waterShallowColor,
      deepColor: atmosphere.waterDeepColor,
      sunColor: atmosphere.dirColor,
      sunPosition: atmosphere.dirPosition,
      fogColor: atmosphere.fogColor,
      fogDensity: atmosphere.fogDensity,
      windSpeedMps: env.windSpeedMps,
      windDirectionDeg: env.windDirectionDeg,
      tideHeightM: this.environment.getTideHeightOffsetM(),
      foamColor: waterStyle.foamColor,
      waveAmplitudeScale: waterStyle.waveAmplitudeScale,
      shoreFoamStrength: waterStyle.shoreFoamStrength,
      locationId: env.locationId,
    });
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    this.sceneManager.renderer.domElement.removeEventListener(
      'pointerdown',
      this.onCanvasPointerDownBound,
    );
    window.removeEventListener('pointerup', this.onCanvasPointerUpBound);
    this.audio.dispose();
    this.player.dispose();
    this.cameraRig.dispose();
    this.water.dispose();
    this.fishingVisuals.dispose();
  }
}
