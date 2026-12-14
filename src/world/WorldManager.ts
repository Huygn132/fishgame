import * as THREE from 'three';
import type { LocationId } from '../core/GameEvents';
import { BlueHarborWorld, type InteractableSpot } from './BlueHarborWorld';
import type { CoastalWater } from './CoastalWater';
import type { CollisionSystem } from './CollisionSystem';
import { EmeraldIslandWorld } from './EmeraldIslandWorld';
import type { FishingZoneSystem } from './FishingZoneSystem';
import { SilverRiverWorld } from './SilverRiverWorld';

export interface WorldLocationView {
  readonly root: THREE.Group;
  activate(): void;
  update(dt: number): void;
  setLanternIntensity(lanternFactor: number): void;
  getNearestInteractable(x: number, z: number): InteractableSpot | null;
}

/**
 * Manages the 3 playable fishing maps (Blue Harbor, Silver River, Emerald Island),
 * swapping scene subtrees, collision bounds, and valid fishing zones cleanly on travel.
 */
export class WorldManager {
  public readonly root = new THREE.Group();
  public readonly blueHarbor: BlueHarborWorld;
  public readonly silverRiver: SilverRiverWorld;
  public readonly emeraldIsland: EmeraldIslandWorld;

  private readonly worlds: Record<LocationId, WorldLocationView>;
  private activeLocationId: LocationId = 'blue_harbor';
  private activeWorld: WorldLocationView;

  constructor(
    collision: CollisionSystem,
    fishingZones: FishingZoneSystem,
    water: CoastalWater,
  ) {
    this.root.name = 'Env_WorldManager';

    this.blueHarbor = new BlueHarborWorld(collision, fishingZones, water);
    this.silverRiver = new SilverRiverWorld(collision, fishingZones, water);
    this.emeraldIsland = new EmeraldIslandWorld(collision, fishingZones, water);

    this.worlds = {
      blue_harbor: this.blueHarbor,
      silver_river: this.silverRiver,
      emerald_island: this.emeraldIsland,
    };

    this.silverRiver.root.visible = false;
    this.emeraldIsland.root.visible = false;

    this.root.add(this.blueHarbor.root, this.silverRiver.root, this.emeraldIsland.root);

    this.activeWorld = this.blueHarbor;
    this.activeWorld.activate();
  }

  public getActiveLocationId(): LocationId {
    return this.activeLocationId;
  }

  public getActiveWorld(): WorldLocationView {
    return this.activeWorld;
  }

  public switchLocation(locationId: LocationId): WorldLocationView {
    if (this.activeLocationId === locationId) {
      return this.activeWorld;
    }

    this.activeWorld.root.visible = false;
    this.activeLocationId = locationId;
    this.activeWorld = this.worlds[locationId];
    this.activeWorld.root.visible = true;
    this.activeWorld.activate();
    return this.activeWorld;
  }

  public getNearestInteractable(x: number, z: number): InteractableSpot | null {
    return this.activeWorld.getNearestInteractable(x, z);
  }

  public setLanternIntensity(lanternFactor: number): void {
    this.activeWorld.setLanternIntensity(lanternFactor);
  }

  public update(dt: number): void {
    this.activeWorld.update(dt);
  }
}
