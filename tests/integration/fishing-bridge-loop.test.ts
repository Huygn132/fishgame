import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/EventBus';
import {
  createSeededRng,
  FishingBridgeController,
  type CatchResult,
  type WorldContextLike,
} from '../../src/fishing';

const BLUE_HARBOR_CONTEXT: WorldContextLike = {
  locationId: 'blue_harbor',
  zoneId: 'pier_north_tip',
  waterDepthM: 6.5,
  maxCastRangeM: 45,
  baitfishRichness: 1.25,
  weather: 'sunny',
  tide: 'rising',
  timeOfDayHours: 8.5,
  windSpeedMps: 2.5,
  windDirectionDeg: 135,
  waterTempC: 20.5,
};

describe('Integration: FishingBridgeController + EventBus + src/data', () => {
  it('completes a deterministic full M1 fishing loop from Idle to verified CatchResult', () => {
    const bus = new EventBus();
    const caughtEvents: string[] = [];
    const verifiedCatches: CatchResult[] = [];

    bus.on('fishing:caught', (evt) => {
      caughtEvents.push(evt.speciesId);
    });

    const bridge = new FishingBridgeController({
      eventBus: bus,
      rng: createSeededRng(1337),
      onCatchVerified: (res) => verifiedCatches.push(res),
    });

    bridge.enterFishingMode(BLUE_HARBOR_CONTEXT);
    expect(bridge.getFullTelemetry().phase).toBe('Idle');

    // Charge and release cast
    bridge.handleActionPress();
    expect(bridge.getFullTelemetry().phase).toBe('Preparing');
    for (let i = 0; i < 45; i++) {
      bridge.update(1 / 60, BLUE_HARBOR_CONTEXT);
    }
    bridge.handleActionRelease();
    expect(bridge.getFullTelemetry().phase).toBe('Casting');

    // Wait for lure to land and retrieve until bite
    bridge.setReeling(true);
    let steps = 0;
    while (steps < 60 * 45) {
      const vis = bridge.update(1 / 60, BLUE_HARBOR_CONTEXT);
      steps++;
      if (vis.phase === 'FishBite') {
        break;
      }
      // Keep lure in water if retrieved all the way back without a bite
      if (vis.phase === 'Idle') {
        bridge.handleActionPress();
        for (let i = 0; i < 40; i++) bridge.update(1 / 60, BLUE_HARBOR_CONTEXT);
        bridge.handleActionRelease();
        bridge.setReeling(true);
      }
    }

    expect(bridge.getFullTelemetry().phase).toBe('FishBite');

    // Set hook during FishBite
    bridge.setReeling(false);
    bridge.handleActionPress();
    expect(['HookSet', 'FishFighting']).toContain(bridge.getFullTelemetry().phase);

    // Fight fish with tension-aware drag/reeling until LandingFish
    bridge.setDragRatio(0.5);
    let fightSteps = 0;
    while (fightSteps < 60 * 90) {
      const t = bridge.getFullTelemetry();
      if (t.phase === 'LandingFish') {
        break;
      }
      if (t.phase === 'Failed') {
        throw new Error(`Unexpected fight failure: ${t.lastFailure?.reason}`);
      }
      bridge.setReeling(t.lineTension < 0.72);
      bridge.update(1 / 60, BLUE_HARBOR_CONTEXT);
      fightSteps++;
    }

    expect(bridge.getFullTelemetry().phase).toBe('LandingFish');

    // Land the fish
    bridge.setReeling(false);
    bridge.handleActionPress();

    const finalTelemetry = bridge.getFullTelemetry();
    expect(finalTelemetry.phase).toBe('Success');
    expect(finalTelemetry.lastCatch).not.toBeNull();
    expect(verifiedCatches).toHaveLength(1);
    expect(verifiedCatches[0]!.verified).toBe(true);
    expect(verifiedCatches[0]!.weightKg).toBeGreaterThan(0);
    expect(verifiedCatches[0]!.lengthCm).toBeGreaterThan(0);
    expect(caughtEvents).toEqual([verifiedCatches[0]!.speciesId]);

    // Exits cleanly back to Idle
    bridge.exitFishingMode();
    expect(bridge.getFullTelemetry().phase).toBe('Idle');
  });
});
