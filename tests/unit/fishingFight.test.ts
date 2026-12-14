import { describe, expect, it } from 'vitest';
import {
  createFightMutableState,
  stepFightPhysics,
} from '../../src/fishing/FightPhysics';
import { FishingSimulation } from '../../src/fishing/FishingSimulation';
import {
  FIXED_DT,
  createSeededRng,
  type ActiveFishState,
  type FishSpeciesProfile,
  type FishingEnvironment,
  type PlayerSkillBonuses,
  type TackleSetup,
} from '../../src/fishing/types';

function makeSpecies(overrides: Partial<FishSpeciesProfile>): FishSpeciesProfile {
  return {
    id: 'seabass',
    nameVi: 'Cá vược biển',
    rarity: 'uncommon',
    locations: ['blue_harbor'],
    depthLayers: ['surface', 'mid'],
    minDepthM: 0.5,
    maxDepthM: 6,
    minWeightKg: 2.5,
    maxWeightKg: 4.5,
    minLengthCm: 55,
    maxLengthCm: 80,
    baseEncounterWeight: 2.5,
    basePowerKg: 4.0,
    baseStamina: 80,
    baseSpeedMps: 3.5,
    hookWindowSec: 1.3,
    preferredLures: ['minnow', 'metal_jig'],
    preferredTechniques: ['steady', 'twitching', 'jigging'],
    waterTempMinC: 14,
    waterTempMaxC: 25,
    fightStyle: 'seabass_jump',
    leaderAbrasionFactor: 0.1,
    shyness: 0.1,
    ...overrides,
  };
}

function makeFishState(species: FishSpeciesProfile, weightKg = 3.5): ActiveFishState {
  return {
    species,
    weightKg,
    lengthCm: 66,
    quality: 'fresh',
    stamina: species.baseStamina,
    maxStamina: species.baseStamina,
    position: { x: 0, y: -2.0, z: 25 },
    velocity: { x: 0, y: 0, z: 0 },
    headingRad: 0,
    distanceM: 25,
    jumpHeightM: 0,
    jumpVelocityY: 0,
    isAirborne: false,
    headshakeIntensity: 0,
    aiState: 'burst',
    aiTimer: 0.4,
    hookStability: 90,
    requiresNet: weightKg >= 2.5,
  };
}

function makeTackle(overrides?: Partial<TackleSetup>): TackleSetup {
  return {
    rod: {
      id: 'rod_mh',
      name: 'Coastal MH',
      lengthM: 2.7,
      powerClass: 'MH',
      lureWeightMinG: 10,
      lureWeightMaxG: 40,
      castPower: 24,
      maxLoadKg: 10,
      shockAbsorption: 1.0,
      durability: 100,
    },
    reel: {
      id: 'reel_4000',
      name: 'Spin 4000',
      maxDragKg: 8,
      retrieveRateMps: 2.4,
      spoolCapacityM: 180,
      durability: 100,
    },
    line: {
      id: 'line_pe2',
      name: 'PE #2',
      material: 'PE',
      strengthKg: 10,
      diameterMm: 0.23,
      durability: 100,
    },
    leader: {
      id: 'leader_fc',
      name: 'FC 20lb',
      material: 'fluoro',
      strengthKg: 9,
      integrity: 100,
    },
    lure: {
      id: 'minnow_m',
      name: 'Minnow',
      category: 'minnow',
      weightG: 16,
      sinkRateMps: 0.4,
      targetDepthM: 1.5,
      color: 'silver',
      sizeClass: 'M',
      aerodynamics: 1.0,
      hookQuality: 1.1,
    },
    hasLandingNet: true,
    ...overrides,
  };
}

const ENV: FishingEnvironment = {
  locationId: 'blue_harbor',
  spotId: 'breakwater',
  timeOfDayHours: 18,
  weather: 'cloudy',
  tide: 'rising',
  windSpeedMps: 2,
  windDirectionDeg: 0,
  waterTempC: 20,
  spotDepthM: 12,
  maxCastRangeM: 90,
  minWaterDistanceM: 2,
  hasBaitfishSchool: true,
};

const SKILLS: PlayerSkillBonuses = {
  fishing: 15,
  casting: 15,
  fighting: 15,
  equipmentKnowledge: 15,
};

describe('FightPhysics & Full Simulation Loop', () => {
  it('triggers lineTension warning before snapping weak main line on locked high drag', () => {
    const tuna = makeSpecies({
      id: 'tuna',
      basePowerKg: 18,
      baseStamina: 300,
      fightStyle: 'tuna_endurance',
    });
    const fish = makeFishState(tuna, 25);
    const tackle = makeTackle({
      reel: { id: 'r_heavy', name: 'Heavy', maxDragKg: 15, retrieveRateMps: 2, spoolCapacityM: 200, durability: 100 },
      line: { id: 'l_light', name: 'Light PE', material: 'PE', strengthKg: 5, diameterMm: 0.14, durability: 100 },
      leader: null,
    });
    const fight = createFightMutableState(fish.distanceM, tackle);
    const rng = createSeededRng(12);

    let sawWarning = false;
    let failure: string | null = null;
    for (let i = 0; i < 200; i++) {
      const m = stepFightPhysics(
        fish,
        fight,
        tackle,
        SKILLS,
        ENV,
        { reelInput: 1, rodAction: 'none', rodLift: 1, dragRatio: 1.0 },
        FIXED_DT,
        rng
      );
      if (m.warnings.lineTension) sawWarning = true;
      if (m.failure) {
        failure = m.failure;
        break;
      }
    }

    expect(sawWarning).toBe(true);
    expect(failure).toBe('line_snap');
  });

  it('models Sawara sharp-teeth leader abrasion and Fluorocarbon advantage over Nylon', () => {
    const sawara = makeSpecies({
      id: 'sawara',
      fightStyle: 'sawara_slash',
      leaderAbrasionFactor: 2.2,
      basePowerKg: 5.5,
      baseStamina: 140,
    });

    const fcTackle = makeTackle({
      leader: { id: 'fc', name: 'FC', material: 'fluoro', strengthKg: 10, integrity: 100 },
    });
    const nyTackle = makeTackle({
      leader: { id: 'ny', name: 'NY', material: 'nylon', strengthKg: 10, integrity: 100 },
    });

    const fcFish = makeFishState(sawara, 4.2);
    const nyFish = makeFishState(sawara, 4.2);
    const fcFight = createFightMutableState(25, fcTackle);
    const nyFight = createFightMutableState(25, nyTackle);
    const rng1 = createSeededRng(5);
    const rng2 = createSeededRng(5);

    let nyBrokeAt = -1;
    let nySawWarning = false;
    for (let i = 0; i < 2400; i++) {
      const mFc = stepFightPhysics(
        fcFish,
        fcFight,
        fcTackle,
        SKILLS,
        ENV,
        { reelInput: 0.4, rodAction: 'none', rodLift: 0.3, dragRatio: 0.55 },
        FIXED_DT,
        rng1
      );
      const mNy = stepFightPhysics(
        nyFish,
        nyFight,
        nyTackle,
        SKILLS,
        ENV,
        { reelInput: 0.4, rodAction: 'none', rodLift: 0.3, dragRatio: 0.55 },
        FIXED_DT,
        rng2
      );
      if (mNy.warnings.leaderDamage) nySawWarning = true;
      if (mNy.failure === 'leader_break' && nyBrokeAt === -1) {
        nyBrokeAt = i;
        break;
      }
      if (mFc.failure) break;
    }

    expect(nySawWarning).toBe(true);
    expect(nyBrokeAt).toBeGreaterThan(0);
    expect(fcFight.leaderIntegrity).toBeGreaterThan(nyFight.leaderIntegrity);
  });

  it('drains hookStability on prolonged slack line until hook_slip', () => {
    const seabass = makeSpecies({ id: 'seabass', fightStyle: 'seabass_jump', basePowerKg: 2.0 });
    const fish = makeFishState(seabass, 2.8);
    const tackle = makeTackle();
    const fight = createFightMutableState(25, tackle);
    const rng = createSeededRng(77);

    // Force an airborne jump + zero reel/lift to simulate slack during jump
    fish.aiState = 'jump';
    fish.isAirborne = true;
    fish.jumpHeightM = 0.8;
    fish.jumpVelocityY = 2.0;

    let sawHookWarning = false;
    let failure: string | null = null;
    for (let i = 0; i < 600; i++) {
      if (i % 45 === 0) {
        fish.isAirborne = true;
        fish.jumpHeightM = 0.7;
        fish.jumpVelocityY = 2.0;
      }
      const m = stepFightPhysics(
        fish,
        fight,
        tackle,
        SKILLS,
        ENV,
        { reelInput: 0, rodAction: 'none', rodLift: 0, dragRatio: 0.05 },
        FIXED_DT,
        rng
      );
      if (m.warnings.hookSlip) sawHookWarning = true;
      if (m.failure) {
        failure = m.failure;
        break;
      }
    }

    expect(sawHookWarning).toBe(true);
    expect(failure).toBe('hook_slip');
  });

  it('triggers species-specific AI behaviors (Seabass jump, Chinu dive)', () => {
    const seabass = makeSpecies({ id: 'seabass', fightStyle: 'seabass_jump' });
    const fish = makeFishState(seabass, 3.0);
    const tackle = makeTackle();
    const fight = createFightMutableState(20, tackle);
    const rng = createSeededRng(3);

    let jumped = false;
    for (let i = 0; i < 600; i++) {
      stepFightPhysics(
        fish,
        fight,
        tackle,
        SKILLS,
        ENV,
        { reelInput: 0.3, rodAction: 'none', rodLift: 0.2, dragRatio: 0.5 },
        FIXED_DT,
        rng
      );
      if (fish.isAirborne && fish.jumpHeightM > 0.1) {
        jumped = true;
        break;
      }
    }
    expect(jumped).toBe(true);
  });

  it('enforces LandingNet requirement for large fish and completes full catch lifecycle', () => {
    const bigSeabass = makeSpecies({
      id: 'seabass',
      minWeightKg: 3.4,
      maxWeightKg: 4.5,
      minLengthCm: 62,
      maxLengthCm: 76,
      basePowerKg: 3.2,
      baseStamina: 45,
      hookWindowSec: 2.0,
      shyness: 0,
    });

    const tackleNoNet = makeTackle({ hasLandingNet: false });
    const simNoNet = new FishingSimulation({
      tackle: tackleNoNet,
      environment: ENV,
      speciesPool: [bigSeabass],
      skills: SKILLS,
      rng: createSeededRng(21),
    });

    const runToLanding = (sim: FishingSimulation) => {
      sim.startPrepare();
      sim.step(0.9, { reelInput: 0, rodAction: 'none', rodLift: 0, dragRatio: 0.6 });
      sim.releaseCast({ charge: 0.65 });

      for (let i = 0; i < 3000 && sim.phase !== 'FishBite'; i++) {
        sim.stepFixed({ reelInput: 0.5, rodAction: 'twitch', rodLift: 0, dragRatio: 0.6 });
      }
      expect(sim.phase).toBe('FishBite');
      // Wait 0.4s into sweet spot
      for (let i = 0; i < 24; i++) {
        sim.stepFixed({ reelInput: 0, rodAction: 'none', rodLift: 0, dragRatio: 0.6 });
      }
      const hook = sim.triggerHookSet();
      expect(hook.ok).toBe(true);

      for (let i = 0; i < 3600 && sim.phase !== 'LandingFish'; i++) {
        sim.stepFixed({ reelInput: 0.85, rodAction: 'none', rodLift: 0.6, dragRatio: 0.7 });
      }
      expect(sim.phase).toBe('LandingFish');
    };

    // Without landing net -> fails with net_required
    runToLanding(simNoNet);
    const failLand = simNoNet.attemptLand(false);
    expect(failLand.ok).toBe(false);
    expect(failLand.reason).toBe('net_required');
    expect(simNoNet.phase).toBe('Failed');

    // With landing net -> succeeds, claims once, resets to Idle
    const tackleWithNet = makeTackle({ hasLandingNet: true });
    const simWithNet = new FishingSimulation({
      tackle: tackleWithNet,
      environment: ENV,
      speciesPool: [bigSeabass],
      skills: SKILLS,
      rng: createSeededRng(21),
      nowMs: () => 1700000001234,
    });
    runToLanding(simWithNet);
    expect(simWithNet.getTelemetry().warnings.netNeeded).toBe(true);

    const okLand = simWithNet.attemptLand(true);
    expect(okLand.ok).toBe(true);
    expect(simWithNet.phase).toBe('Success');
    expect(okLand.catchResult?.speciesId).toBe('seabass');

    const claimed = simWithNet.claimCatchResult();
    expect(claimed?.catchId).toBe(okLand.catchResult?.catchId);
    expect(simWithNet.claimCatchResult()).toBeNull();

    expect(simWithNet.acknowledgeResult().ok).toBe(true);
    expect(simWithNet.phase).toBe('Idle');
  });
});
