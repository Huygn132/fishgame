import { describe, expect, it } from 'vitest';
import { FISH_SPECIES } from '../../src/data/fishData';
import { LURES, LINES, REELS, RODS, SUPPORT_GEAR } from '../../src/data/equipmentData';
import { FishingBridgeController } from '../../src/fishing/FishingBridgeController';
import { adaptFishSpecies, buildTackleSetupFromDefs, toCaughtFishPayload } from '../../src/fishing/dataAdapter';
import { FIXED_DT, createSeededRng, type CatchResult } from '../../src/fishing/types';

describe('Fishing Data Adapter & FishingBridgeController', () => {
  it('adapts all 24 src/data fish species and starter equipment without NaNs', () => {
    expect(FISH_SPECIES.length).toBeGreaterThanOrEqual(20);
    const adapted = FISH_SPECIES.map(adaptFishSpecies);
    for (const sp of adapted) {
      expect(sp.minWeightKg).toBeGreaterThan(0);
      expect(sp.maxWeightKg).toBeGreaterThanOrEqual(sp.minWeightKg);
      expect(sp.hookWindowSec).toBeGreaterThan(0);
      expect(sp.locations.length).toBeGreaterThan(0);
    }

    const rod = RODS.find((r) => r.isStarter) ?? RODS[0]!;
    const reel = REELS.find((r) => r.isStarter) ?? REELS[0]!;
    const line = LINES.find((l) => l.isStarter) ?? LINES[0]!;
    const lure = LURES.find((l) => l.isStarter) ?? LURES[0]!;
    const net = SUPPORT_GEAR.find((s) => s.supportCategory === 'landing_net') ?? null;

    const tackle = buildTackleSetupFromDefs({
      rod,
      reel,
      line,
      leader: null,
      lure,
      landingNet: net,
    });
    expect(tackle.rod.id).toBe(rod.id);
    expect(tackle.reel.maxDragKg).toBe(reel.maxDragKg);
    expect(tackle.hasLandingNet).toBe(true);
  });

  it('runs a full Blue Harbor cast-to-catch cycle through FishingBridgeController with real src/data', () => {
    let verifiedCatch: CatchResult | null = null;
    const bridge = new FishingBridgeController({
      rng: createSeededRng(777),
      onCatchVerified: (c) => {
        verifiedCatch = c;
      },
    });

    const ctx = {
      locationId: 'blue_harbor' as const,
      zoneId: 'zone_pier_north',
      waterDepthM: 6,
      maxCastRangeM: 50,
      baitfishRichness: 1.3,
      weather: 'cloudy' as const,
      tide: 'rising' as const,
      timeOfDayHours: 18,
      windSpeedMps: 2,
      windDirectionDeg: 0,
      waterTempC: 20,
    };

    bridge.enterFishingMode(ctx);
    bridge.handleActionPress(); // Idle -> Preparing
    for (let i = 0; i < 60; i++) {
      bridge.update(FIXED_DT, ctx);
    }
    bridge.handleActionRelease(); // Preparing -> Casting

    bridge.setReeling(true);
    let reachedBite = false;
    for (let i = 0; i < 3600; i++) {
      const vt = bridge.update(FIXED_DT, ctx);
      if (vt.phase === 'FishBite') {
        reachedBite = true;
        // step slightly into hook window then press space
        for (let w = 0; w < 18; w++) bridge.update(FIXED_DT, ctx);
        bridge.handleActionPress();
        break;
      }
    }
    expect(reachedBite).toBe(true);

    bridge.setDragRatio(0.65);
    bridge.setRodLift(0.5);
    let landed = false;
    for (let i = 0; i < 4000; i++) {
      const vt = bridge.update(FIXED_DT, ctx);
      if (vt.phase === 'LandingFish') {
        bridge.handleActionPress();
        landed = true;
        break;
      }
    }
    expect(landed).toBe(true);
    expect(bridge.simulation.phase).toBe('Success');
    expect(verifiedCatch).not.toBeNull();

    const caughtFish = toCaughtFishPayload(verifiedCatch!, 'uid_1');
    expect(caughtFish.catchId).toBe(verifiedCatch!.catchId);
    expect(caughtFish.sold).toBe(false);
    expect(caughtFish.locationId).toBe('blue_harbor');
  });
});
