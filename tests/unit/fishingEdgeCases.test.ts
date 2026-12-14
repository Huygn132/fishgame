import { describe, expect, it } from 'vitest';
import { FISH_SPECIES } from '../../src/data/fishData';
import { LEADERS, LINES, LURES, REELS, RODS, SUPPORT_GEAR } from '../../src/data/equipmentData';
import { stepFightPhysics, createFightMutableState } from '../../src/fishing/FightPhysics';
import { FishingBridgeController } from '../../src/fishing/FishingBridgeController';
import { FishingSimulation, validateTackleSetup } from '../../src/fishing/FishingSimulation';
import { adaptFishSpecies, buildTackleSetupFromDefs } from '../../src/fishing/dataAdapter';
import { spawnHookedFish } from '../../src/fishing/BiteModel';
import {
  FIXED_DT,
  createSeededRng,
  type TackleSetup,
} from '../../src/fishing/types';

function makeStarterTackle(): TackleSetup {
  return buildTackleSetupFromDefs({
    rod: RODS.find((r) => r.isStarter) ?? RODS[0]!,
    reel: REELS.find((r) => r.isStarter) ?? REELS[0]!,
    line: LINES.find((l) => l.isStarter) ?? LINES[0]!,
    leader: LEADERS[0] ?? null,
    lure: LURES.find((l) => l.isStarter) ?? LURES[0]!,
    landingNet: SUPPORT_GEAR.find((s) => s.supportCategory === 'landing_net') ?? null,
  });
}

function makeProTackle(): TackleSetup {
  return buildTackleSetupFromDefs({
    rod: RODS[RODS.length - 1]!,
    reel: REELS[REELS.length - 1]!,
    line: LINES[LINES.length - 1]!,
    leader: LEADERS[LEADERS.length - 1]!,
    lure: LURES[0]!,
    landingNet: SUPPORT_GEAR.find((s) => s.supportCategory === 'landing_net') ?? null,
  });
}

const HARBOR_CTX = {
  locationId: 'blue_harbor' as const,
  zoneId: 'bh_lighthouse_point',
  waterDepthM: 10,
  maxCastRangeM: 60,
  baitfishRichness: 1.3,
  weather: 'cloudy' as const,
  tide: 'rising' as const,
  timeOfDayHours: 18,
  windSpeedMps: 2,
  windDirectionDeg: 0,
  waterTempC: 20,
};

describe('M2 Fishing Edge Cases & All 24 Species', () => {
  it('blocks casting when rod, reel, line, or lure is missing', () => {
    const base = makeStarterTackle();
    expect(validateTackleSetup({ ...base, rod: undefined }).reason).toBe('MISSING_ROD');
    expect(validateTackleSetup({ ...base, reel: undefined }).reason).toBe('MISSING_REEL');
    expect(validateTackleSetup({ ...base, line: undefined }).reason).toBe('MISSING_LINE');
    expect(validateTackleSetup({ ...base, lure: undefined }).reason).toBe('MISSING_LURE');

    const simNoLure = new FishingSimulation({
      tackle: { ...base, lure: undefined as unknown as TackleSetup['lure'] },
      environment: {
        locationId: 'blue_harbor',
        spotId: 'pier',
        timeOfDayHours: 10,
        weather: 'sunny',
        tide: 'rising',
        windSpeedMps: 1,
        windDirectionDeg: 0,
        waterTempC: 20,
        spotDepthM: 6,
        maxCastRangeM: 45,
        minWaterDistanceM: 2,
        hasBaitfishSchool: false,
      },
      speciesPool: FISH_SPECIES.map(adaptFishSpecies),
    });
    const prep = simNoLure.startPrepare();
    expect(prep.ok).toBe(false);
    expect(prep.reason).toBe('MISSING_LURE');
    expect(simNoLure.phase).toBe('Idle');
  });

  it('blocks casting when rod, reel, or line durability is 0', () => {
    const base = makeStarterTackle();
    expect(
      validateTackleSetup({ ...base, rod: { ...base.rod, durability: 0 } }).reason
    ).toBe('BROKEN_TACKLE');
    expect(
      validateTackleSetup({ ...base, reel: { ...base.reel, durability: 0 } }).reason
    ).toBe('BROKEN_TACKLE');
    expect(
      validateTackleSetup({ ...base, line: { ...base.line, durability: 0 } }).reason
    ).toBe('BROKEN_TACKLE');

    const bridge = new FishingBridgeController();
    const swapRes = bridge.trySwapTackle({ ...base, rod: { ...base.rod, durability: 0 } });
    expect(swapRes.ok).toBe(false);
    expect(swapRes.reason).toBe('BROKEN_TACKLE');

    const simBroken = new FishingSimulation({
      tackle: { ...base, line: { ...base.line, durability: 0 } },
      environment: {
        locationId: 'blue_harbor',
        spotId: 'pier',
        timeOfDayHours: 10,
        weather: 'sunny',
        tide: 'rising',
        windSpeedMps: 1,
        windDirectionDeg: 0,
        waterTempC: 20,
        spotDepthM: 6,
        maxCastRangeM: 45,
        minWaterDistanceM: 2,
        hasBaitfishSchool: false,
      },
      speciesPool: [],
    });
    expect(simBroken.startPrepare().reason).toBe('BROKEN_TACKLE');
  });

  it('blocks cast on land and flags out_of_bounds when landing short of water', () => {
    const bridge = new FishingBridgeController();
    expect(bridge.canCast(false)).toEqual({ ok: false, reason: 'CAST_ON_LAND_BLOCKED' });
    expect(bridge.canCast(true)).toEqual({ ok: true });

    const sim = new FishingSimulation({
      tackle: makeStarterTackle(),
      environment: {
        locationId: 'blue_harbor',
        spotId: 'pier',
        timeOfDayHours: 10,
        weather: 'sunny',
        tide: 'rising',
        windSpeedMps: 0,
        windDirectionDeg: 0,
        waterTempC: 20,
        spotDepthM: 6,
        maxCastRangeM: 50,
        minWaterDistanceM: 35, // landing at ~20m hits land/obstacle
        hasBaitfishSchool: false,
      },
      speciesPool: [],
    });
    sim.startPrepare();
    sim.releaseCast({ charge: 0.4 });
    for (let i = 0; i < 300 && sim.phase === 'Casting'; i++) {
      sim.stepFixed({ reelInput: 0, rodAction: 'none', rodLift: 0, dragRatio: 0.5 });
    }
    expect(sim.phase).toBe('Failed');
    expect(sim.getTelemetry().lastFailure?.reason).toBe('out_of_bounds');
  });

  it('blocks gear swaps mid-cast, mid-retrieve, and mid-bite, and allows swap back in Idle', () => {
    const bridge = new FishingBridgeController({ rng: createSeededRng(55) });
    const proTackle = makeProTackle();

    // Allowed in Idle
    expect(bridge.swapGearBlocked).toBe(false);
    expect(bridge.trySwapTackle(proTackle).ok).toBe(true);

    // Blocked in Preparing
    bridge.handleActionPress();
    expect(bridge.simulation.phase).toBe('Preparing');
    expect(bridge.swapGearBlocked).toBe(true);
    expect(bridge.trySwapTackle(makeStarterTackle())).toEqual({
      ok: false,
      reason: 'SWAP_BLOCKED_ACTIVE_FISHING',
    });

    // Charge & release -> Casting -> Retrieving -> FishBite -> still blocked
    for (let i = 0; i < 50; i++) bridge.update(FIXED_DT, HARBOR_CTX);
    bridge.handleActionRelease();
    expect(bridge.swapGearBlocked).toBe(true);

    bridge.setReeling(true);
    let sawBite = false;
    for (let i = 0; i < 3000; i++) {
      const vt = bridge.update(FIXED_DT, HARBOR_CTX);
      expect(vt.swapGearBlocked).toBe(true);
      if (vt.phase === 'FishBite') {
        sawBite = true;
        expect(bridge.trySwapTackle(makeStarterTackle()).reason).toBe('SWAP_BLOCKED_ACTIVE_FISHING');
        break;
      }
    }
    expect(sawBite).toBe(true);

    // Exit mode resets to Idle -> swap allowed again
    bridge.exitFishingMode();
    expect(bridge.simulation.phase).toBe('Idle');
    expect(bridge.swapGearBlocked).toBe(false);
    expect(bridge.trySwapTackle(makeStarterTackle()).ok).toBe(true);
  });

  it('supports M2 controls (retrieveMode, adjustDrag, releaseLine, rodDirection, requiresNet)', () => {
    const bridge = new FishingBridgeController({ rng: createSeededRng(17) });

    // adjustDrag clamps 0.05..1.0
    bridge.setDragRatio(0.5);
    expect(bridge.adjustDrag(0.3)).toBeCloseTo(0.8);
    expect(bridge.adjustDrag(0.5)).toBe(1.0);
    expect(bridge.adjustDrag(-2.0)).toBe(0.05);

    // rodDirection affects Preparing aim yaw
    bridge.setRodDirection('left');
    bridge.handleActionPress();
    bridge.update(FIXED_DT, HARBOR_CTX);
    expect(bridge.getFullTelemetry().aimYawRad).toBeLessThan(0);
    bridge.setRodDirection('right');
    for (let i = 0; i < 40; i++) bridge.update(FIXED_DT, HARBOR_CTX);
    expect(bridge.getFullTelemetry().aimYawRad).toBeGreaterThan(0);
    bridge.handleActionRelease();

    // Wait for water impact
    for (let i = 0; i < 200 && bridge.simulation.phase === 'Casting'; i++) {
      bridge.update(FIXED_DT, HARBOR_CTX);
    }

    // retrieveMode jigging & fast
    bridge.setReeling(true);
    bridge.setRetrieveMode('jigging');
    const vtJig = bridge.update(FIXED_DT, HARBOR_CTX);
    expect(vtJig.retrieveMode).toBe('jigging');
    expect(bridge.getFullTelemetry().retrieveTechnique).toBe('jigging');

    // releaseLine drops drag to near free-spool and zeros tension buildup
    bridge.releaseLine(true);
    expect(bridge.isReleasingLine).toBe(true);
    bridge.update(FIXED_DT, HARBOR_CTX);
    expect(bridge.getFullTelemetry().dragSettingRatio).toBeCloseTo(0.06);
  });

  it('simulates all 24 species fight profiles cleanly without NaNs or invalid state', () => {
    expect(FISH_SPECIES).toHaveLength(24);
    const proTackle = makeProTackle();
    const rng = createSeededRng(1234);

    for (const def of FISH_SPECIES) {
      const profile = adaptFishSpecies(def);
      const fish = spawnHookedFish(
        profile,
        { x: 0, y: -3, z: 30 },
        { fishing: 25, casting: 25, fighting: 25, equipmentKnowledge: 25 },
        rng
      );
      const fight = createFightMutableState(fish.distanceM, proTackle);

      for (let tick = 0; tick < 180; tick++) {
        const m = stepFightPhysics(
          fish,
          fight,
          proTackle,
          { fishing: 25, casting: 25, fighting: 25, equipmentKnowledge: 25 },
          {
            locationId: def.habitatMaps[0]!,
            spotId: 'test_spot',
            timeOfDayHours: 12,
            weather: 'sunny',
            tide: 'rising',
            windSpeedMps: 2,
            windDirectionDeg: 0,
            waterTempC: 20,
            spotDepthM: 40,
            maxCastRangeM: 90,
            minWaterDistanceM: 2,
            hasBaitfishSchool: false,
          },
          { reelInput: 0.4, rodAction: 'none', rodLift: 0.3, dragRatio: 0.5 },
          FIXED_DT,
          rng
        );

        expect(Number.isFinite(m.rodBend)).toBe(true);
        expect(Number.isFinite(m.lineTension)).toBe(true);
        expect(Number.isFinite(fish.stamina)).toBe(true);
        expect(Number.isFinite(fish.position.x)).toBe(true);
        expect(Number.isFinite(fish.position.y)).toBe(true);
        expect(Number.isFinite(fish.position.z)).toBe(true);
      }

      if (fish.weightKg >= def.requiresNetThresholdKg || fish.lengthCm >= 55) {
        expect(fish.requiresNet).toBe(true);
      }
    }
  });
});
