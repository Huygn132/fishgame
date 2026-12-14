import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/EventBus';
import { CollisionSystem } from '../../src/world/CollisionSystem';
import { EnvironmentController } from '../../src/world/EnvironmentController';
import { FishingZoneSystem } from '../../src/world/FishingZoneSystem';

describe('Integration: World Collision, Fishing Zones & Environment', () => {
  it('prevents player from walking off walkable pier/quay into water and slides around obstacles', () => {
    const collision = new CollisionSystem(0.42);
    collision.addWalkableRect({
      id: 'quay',
      minX: -20,
      maxX: 20,
      minZ: 12,
      maxZ: 28,
      elevationY: 1.5,
    });
    collision.addWalkableRect({
      id: 'pier',
      minX: -2.6,
      maxX: 2.6,
      minZ: -14,
      maxZ: 12,
      elevationY: 1.5,
    });
    collision.addObstacleCircle({ id: 'bollard', x: 0, z: 5, radius: 0.4 });
    collision.setSafeSpawn(0, 1.5, 14);

    // Attempt to step off the east side of the pier into open water (x = 5, z = 0)
    const edgeStep = collision.resolveMovement(2.0, 0, 5.0, 0);
    expect(edgeStep.collided).toBe(true);
    expect(edgeStep.x).toBeLessThanOrEqual(2.6);
    expect(collision.findWalkableAt(edgeStep.x, edgeStep.z)).not.toBeNull();

    // Attempt to walk straight into a circular bollard
    const bollardStep = collision.resolveMovement(0, 6.5, 0, 5.0);
    expect(bollardStep.collided).toBe(true);
    const dist = Math.hypot(bollardStep.x - 0, bollardStep.z - 5);
    expect(dist).toBeGreaterThanOrEqual(0.4 + 0.42 - 1e-3);
  });

  it('validates fishing zones and facing-water direction accurately', () => {
    const zones = new FishingZoneSystem();
    zones.addZone({
      id: 'pier_north_tip',
      labelVi: 'Đầu cầu tàu chính',
      minX: -3,
      maxX: 3,
      minZ: -14,
      maxZ: -10,
      waterDirX: 0,
      waterDirZ: -1,
      minFacingDot: 0.35,
      baseDepthM: 6.5,
      maxCastRangeM: 45,
      baitfishRichness: 1.2,
    });

    // Standing at pier tip facing north (-Z -> yaw = 0)
    const facingNorth = zones.evaluate(0, -12, 0);
    expect(facingNorth.inZone).toBe(true);
    expect(facingNorth.facingWater).toBe(true);
    expect(facingNorth.canFish).toBe(true);
    expect(facingNorth.waterDepthM).toBe(6.5);

    // Standing at pier tip facing back south (+Z -> yaw = PI)
    const facingSouth = zones.evaluate(0, -12, Math.PI);
    expect(facingSouth.inZone).toBe(true);
    expect(facingSouth.facingWater).toBe(false);
    expect(facingSouth.canFish).toBe(false);

    // Standing away from any fishing zone
    const away = zones.evaluate(0, 20, 0);
    expect(away.inZone).toBe(false);
    expect(away.canFish).toBe(false);
  });

  it('emits environment updates when time/weather/location change', () => {
    const bus = new EventBus();
    const env = new EnvironmentController({ events: bus, timeScaleHoursPerSec: 1.0 });
    const envEvents: Array<{ timeOfDayHours: number; weather: string }> = [];
    const locEvents: string[] = [];

    bus.on('world:environmentUpdated', (p) => {
      envEvents.push({ timeOfDayHours: p.timeOfDayHours, weather: p.weather });
    });
    bus.on('world:locationChanged', (p) => {
      locEvents.push(p.locationId);
    });

    env.setTimeOfDay(18.5);
    env.setWeather('rain');
    env.setLocation('silver_river');

    expect(envEvents.length).toBeGreaterThanOrEqual(2);
    expect(envEvents.at(-1)?.weather).toBe('rain');
    expect(envEvents.at(-1)?.timeOfDayHours).toBeCloseTo(18.5, 4);
    expect(locEvents).toEqual(['silver_river']);
  });
});
