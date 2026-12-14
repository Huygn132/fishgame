import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LAUNCH_ELEVATION_RAD,
  computeLureWeightMatch,
  createCastFlight,
  stepCastFlight,
} from '../../src/fishing/CastingPhysics';
import {
  createInitialRetrieveState,
  stepRetrieve,
} from '../../src/fishing/RetrieveSystem';
import {
  FIXED_DT,
  type FishingEnvironment,
  type FishingInput,
  type PlayerSkillBonuses,
  type TackleSetup,
} from '../../src/fishing/types';

function makeBaseTackle(overrides?: Partial<TackleSetup>): TackleSetup {
  return {
    rod: {
      id: 'rod_m',
      name: 'Coastal M',
      lengthM: 2.6,
      powerClass: 'M',
      lureWeightMinG: 7,
      lureWeightMaxG: 28,
      castPower: 22,
      maxLoadKg: 8,
      shockAbsorption: 1.0,
      durability: 100,
    },
    reel: {
      id: 'reel_2500',
      name: 'Coastal 2500',
      maxDragKg: 6,
      retrieveRateMps: 2.0,
      spoolCapacityM: 150,
      durability: 100,
    },
    line: {
      id: 'line_pe',
      name: 'PE #1.2',
      material: 'PE',
      strengthKg: 8,
      diameterMm: 0.18,
      durability: 100,
    },
    leader: {
      id: 'leader_fc',
      name: 'FC 16lb',
      material: 'fluoro',
      strengthKg: 7.2,
      integrity: 100,
    },
    lure: {
      id: 'lure_minnow',
      name: 'Minnow 14g',
      category: 'minnow',
      weightG: 14,
      sinkRateMps: 0.45,
      targetDepthM: 1.8,
      color: 'silver',
      sizeClass: 'M',
      aerodynamics: 1.0,
      hookQuality: 1.0,
    },
    hasLandingNet: true,
    ...overrides,
  };
}

function makeEnv(overrides?: Partial<FishingEnvironment>): FishingEnvironment {
  return {
    locationId: 'blue_harbor',
    spotId: 'pier',
    timeOfDayHours: 8,
    weather: 'sunny',
    tide: 'rising',
    windSpeedMps: 0,
    windDirectionDeg: 0,
    waterTempC: 20,
    spotDepthM: 8,
    maxCastRangeM: 90,
    minWaterDistanceM: 2,
    hasBaitfishSchool: false,
    ...overrides,
  };
}

const BASE_SKILLS: PlayerSkillBonuses = {
  fishing: 10,
  casting: 10,
  fighting: 10,
  equipmentKnowledge: 10,
};

function simulateCastDistance(
  tackle: TackleSetup,
  skills: PlayerSkillBonuses,
  env: FishingEnvironment,
  charge = 0.9,
  aimYawRad = 0
) {
  const flight = createCastFlight(tackle, skills, env, {
    charge,
    aimYawRad,
    launchElevationRad: DEFAULT_LAUNCH_ELEVATION_RAD,
  });
  for (let i = 0; i < 600; i++) {
    const impact = stepCastFlight(flight, tackle.lure, env, FIXED_DT);
    if (impact) return impact;
  }
  throw new Error('Cast never landed');
}

describe('CastingPhysics & RetrieveSystem', () => {
  it('evaluates lure weight match accurately for optimal, under, and overweight lures', () => {
    const tackle = makeBaseTackle();
    const opt = computeLureWeightMatch(tackle.rod, tackle.lure);
    expect(opt.status).toBe('optimal');
    expect(opt.factor).toBe(1.0);
    expect(opt.overloadRatio).toBe(0);

    const under = computeLureWeightMatch(tackle.rod, { ...tackle.lure, weightG: 2 });
    expect(under.status).toBe('underweight');
    expect(under.factor).toBeLessThan(0.85);

    const over = computeLureWeightMatch(tackle.rod, { ...tackle.lure, weightG: 50 });
    expect(over.status).toBe('overweight');
    expect(over.factor).toBeLessThan(0.8);
    expect(over.overloadRatio).toBeGreaterThan(0.5);
  });

  it('casts farther with PE line and higher casting skill', () => {
    const env = makeEnv();
    const peTackle = makeBaseTackle();
    const nylonTackle = makeBaseTackle({
      line: { ...peTackle.line, material: 'nylon', diameterMm: 0.28 },
    });

    const peImpact = simulateCastDistance(peTackle, BASE_SKILLS, env);
    const nylonImpact = simulateCastDistance(nylonTackle, BASE_SKILLS, env);
    expect(peImpact.landedInWater).toBe(true);
    expect(peImpact.distanceM).toBeGreaterThan(nylonImpact.distanceM);

    const proSkills = { ...BASE_SKILLS, casting: 90 };
    const proImpact = simulateCastDistance(peTackle, proSkills, env);
    expect(proImpact.distanceM).toBeGreaterThan(peImpact.distanceM);
  });

  it('applies tailwind, headwind, and lateral crosswind drift', () => {
    const tackle = makeBaseTackle();
    const tailwind = simulateCastDistance(
      tackle,
      BASE_SKILLS,
      makeEnv({ windSpeedMps: 8, windDirectionDeg: 0 })
    );
    const headwind = simulateCastDistance(
      tackle,
      BASE_SKILLS,
      makeEnv({ windSpeedMps: 8, windDirectionDeg: 180 })
    );
    const crosswind = simulateCastDistance(
      tackle,
      BASE_SKILLS,
      makeEnv({ windSpeedMps: 8, windDirectionDeg: 90 })
    );

    expect(tailwind.distanceM).toBeGreaterThan(headwind.distanceM);
    expect(crosswind.position.x).toBeGreaterThan(1.0);
  });

  it('flags out_of_bounds when landing past maxCastRangeM', () => {
    const tackle = makeBaseTackle();
    const tinyPoolEnv = makeEnv({ maxCastRangeM: 12 });
    const impact = simulateCastDistance(tackle, BASE_SKILLS, tinyPoolEnv, 0.95);
    expect(impact.landedInWater).toBe(false);
    expect(impact.failReason).toBe('out_of_bounds');
  });

  it('classifies retrieve techniques (sink, slow, steady, fast, stop_and_go, jigging, twitching, rod_lift)', () => {
    const tackle = makeBaseTackle();
    const env = makeEnv();
    const baseInput: FishingInput = {
      reelInput: 0,
      rodAction: 'none',
      rodLift: 0,
      dragRatio: 0.5,
    };

    const st = createInitialRetrieveState({ x: 0, y: 0, z: 35 });

    // Sink
    let out = stepRetrieve(st, baseInput, tackle.lure, tackle.reel, env, 0.1);
    expect(out.technique).toBe('sink');

    // Slow
    out = stepRetrieve(st, { ...baseInput, reelInput: 0.25 }, tackle.lure, tackle.reel, env, 0.1);
    expect(out.technique).toBe('slow');

    // Steady
    out = stepRetrieve(st, { ...baseInput, reelInput: 0.5 }, tackle.lure, tackle.reel, env, 0.1);
    expect(out.technique).toBe('steady');

    // Fast
    out = stepRetrieve(st, { ...baseInput, reelInput: 0.85 }, tackle.lure, tackle.reel, env, 0.1);
    expect(out.technique).toBe('fast');

    // Stop and go: pause > 0.35s then resume reeling
    const stStopGo = createInitialRetrieveState({ x: 0, y: 0, z: 35 });
    stepRetrieve(stStopGo, baseInput, tackle.lure, tackle.reel, env, 0.6);
    out = stepRetrieve(
      stStopGo,
      { ...baseInput, reelInput: 0.45 },
      tackle.lure,
      tackle.reel,
      env,
      0.1
    );
    expect(out.technique).toBe('stop_and_go');

    // Jigging
    out = stepRetrieve(
      st,
      { ...baseInput, rodAction: 'jerk' },
      tackle.lure,
      tackle.reel,
      env,
      0.05
    );
    expect(out.technique).toBe('jigging');

    // Twitching
    const stTwitch = createInitialRetrieveState({ x: 0, y: 0, z: 35 });
    out = stepRetrieve(
      stTwitch,
      { ...baseInput, reelInput: 0.4, rodAction: 'twitch' },
      tackle.lure,
      tackle.reel,
      env,
      0.05
    );
    expect(out.technique).toBe('twitching');

    // Rod lift
    const stLift = createInitialRetrieveState({ x: 0, y: 0, z: 35 });
    out = stepRetrieve(stLift, { ...baseInput, rodLift: 0.8 }, tackle.lure, tackle.reel, env, 0.1);
    expect(out.technique).toBe('rod_lift');
  });
});
