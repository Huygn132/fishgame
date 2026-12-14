import { describe, expect, it } from 'vitest';
import {
  computeSpeciesBiteScore,
  createFishInterest,
  evaluateBiteCandidates,
  rollFishInterest,
  stepFishInterest,
} from '../../src/fishing/BiteModel';
import { FishingSimulation } from '../../src/fishing/FishingSimulation';
import {
  FIXED_DT,
  createSeededRng,
  type FishSpeciesProfile,
  type FishingEnvironment,
  type LureProfile,
  type PlayerSkillBonuses,
  type TackleSetup,
} from '../../src/fishing/types';

const SEABASS: FishSpeciesProfile = {
  id: 'seabass',
  nameVi: 'Cá vược biển',
  rarity: 'uncommon',
  locations: ['blue_harbor'],
  depthLayers: ['surface', 'mid'],
  minDepthM: 0.5,
  maxDepthM: 5,
  minWeightKg: 1.2,
  maxWeightKg: 5.5,
  minLengthCm: 42,
  maxLengthCm: 85,
  baseEncounterWeight: 1.5,
  basePowerKg: 3.4,
  baseStamina: 95,
  baseSpeedMps: 3.8,
  hookWindowSec: 1.2,
  preferredLures: ['minnow', 'vibration'],
  preferredTechniques: ['steady', 'stop_and_go', 'twitching'],
  preferredColors: ['silver', 'pearl'],
  preferredTimes: ['dawn', 'dusk', 'night'],
  preferredTides: ['rising', 'high'],
  preferredWeather: ['cloudy', 'rain'],
  waterTempMinC: 14,
  waterTempMaxC: 24,
  fightStyle: 'seabass_jump',
  leaderAbrasionFactor: 0.1,
  shyness: 0.25,
};

const RIVER_AYU: FishSpeciesProfile = {
  id: 'ayu',
  nameVi: 'Cá Ayu',
  rarity: 'common',
  locations: ['silver_river'],
  depthLayers: ['surface', 'mid'],
  minDepthM: 0.3,
  maxDepthM: 2.5,
  minWeightKg: 0.15,
  maxWeightKg: 0.45,
  minLengthCm: 16,
  maxLengthCm: 26,
  baseEncounterWeight: 2.0,
  basePowerKg: 0.6,
  baseStamina: 35,
  baseSpeedMps: 2.0,
  hookWindowSec: 0.9,
  preferredLures: ['minnow'],
  preferredTechniques: ['slow', 'steady'],
  waterTempMinC: 12,
  waterTempMaxC: 22,
  fightStyle: 'light_harbor',
  leaderAbrasionFactor: 0,
  shyness: 0.2,
};

const HARBOR_ENV: FishingEnvironment = {
  locationId: 'blue_harbor',
  spotId: 'pier',
  timeOfDayHours: 18.5, // dusk
  weather: 'cloudy',
  tide: 'rising',
  windSpeedMps: 2,
  windDirectionDeg: 0,
  waterTempC: 19,
  spotDepthM: 8,
  maxCastRangeM: 90,
  minWaterDistanceM: 2,
  hasBaitfishSchool: true,
};

const MINNOW: LureProfile = {
  id: 'minnow_1',
  name: 'Minnow',
  category: 'minnow',
  weightG: 14,
  sinkRateMps: 0.35,
  targetDepthM: 1.6,
  color: 'silver',
  sizeClass: 'M',
  aerodynamics: 1.0,
  hookQuality: 1.05,
};

const SKILLS: PlayerSkillBonuses = {
  fishing: 20,
  casting: 10,
  fighting: 10,
  equipmentKnowledge: 10,
};

describe('BiteModel & HookSet Window', () => {
  it('filters out species not inhabiting the current location', () => {
    const score = computeSpeciesBiteScore(RIVER_AYU, {
      speciesPool: [SEABASS, RIVER_AYU],
      env: HARBOR_ENV,
      lure: MINNOW,
      depthM: 1.5,
      depthLayer: 'mid',
      technique: 'steady',
      actionIntensity: 0.7,
      skills: SKILLS,
      activeWorkTimeSec: 5,
      isActivelyWorking: true,
    });
    expect(score).toBe(0);
  });

  it('scores matched lure/depth/technique/baitfish significantly higher than mismatched setup', () => {
    const goodEval = evaluateBiteCandidates({
      speciesPool: [SEABASS],
      env: HARBOR_ENV,
      lure: MINNOW,
      depthM: 1.6,
      depthLayer: 'mid',
      technique: 'twitching',
      actionIntensity: 0.9,
      skills: SKILLS,
      activeWorkTimeSec: 4,
      isActivelyWorking: true,
    });

    const badEval = evaluateBiteCandidates({
      speciesPool: [SEABASS],
      env: { ...HARBOR_ENV, timeOfDayHours: 12, weather: 'sunny', tide: 'low', hasBaitfishSchool: false },
      lure: { ...MINNOW, category: 'bottom_bait', color: 'brown', sizeClass: 'XS' },
      depthM: 7.8,
      depthLayer: 'bottom',
      technique: 'sink',
      actionIntensity: 0.2,
      skills: { ...SKILLS, fishing: 0 },
      activeWorkTimeSec: 1,
      isActivelyWorking: false,
    });

    expect(goodEval.totalRatePerSec).toBeGreaterThan(badEval.totalRatePerSec * 10);
  });

  it('produces deterministic species selection and approach-to-strike progression', () => {
    const ctx = {
      speciesPool: [SEABASS],
      env: HARBOR_ENV,
      lure: MINNOW,
      depthM: 1.6,
      depthLayer: 'mid' as const,
      technique: 'steady' as const,
      actionIntensity: 0.8,
      skills: SKILLS,
      activeWorkTimeSec: 16,
      isActivelyWorking: true,
    };

    const rngA = createSeededRng(42);
    const rngB = createSeededRng(42);
    let pickA: FishSpeciesProfile | null = null;
    let pickB: FishSpeciesProfile | null = null;
    for (let i = 0; i < 40; i++) {
      if (!pickA) pickA = rollFishInterest(ctx, 0.25, rngA);
      if (!pickB) pickB = rollFishInterest(ctx, 0.25, rngB);
    }
    expect(pickA?.id).toBe('seabass');
    expect(pickB?.id).toBe(pickA?.id);

    const interest = createFishInterest(SEABASS, { x: 0, y: -1.5, z: 25 }, createSeededRng(7));
    let struck = false;
    for (let i = 0; i < 300; i++) {
      const res = stepFishInterest(interest, { x: 0, y: -1.5, z: 24 }, FIXED_DT);
      if (res === 'strike') {
        struck = true;
        break;
      }
    }
    expect(struck).toBe(true);
  });

  it('gives clear too_early and too_late hook-set failure feedback', () => {
    const tackle: TackleSetup = {
      rod: {
        id: 'r1',
        name: 'Rod M',
        lengthM: 2.5,
        powerClass: 'M',
        lureWeightMinG: 5,
        lureWeightMaxG: 25,
        castPower: 20,
        maxLoadKg: 8,
        shockAbsorption: 1,
        durability: 100,
      },
      reel: {
        id: 'rl1',
        name: 'Reel',
        maxDragKg: 6,
        retrieveRateMps: 2,
        spoolCapacityM: 120,
        durability: 100,
      },
      line: {
        id: 'ln1',
        name: 'PE',
        material: 'PE',
        strengthKg: 8,
        diameterMm: 0.16,
        durability: 100,
      },
      leader: null,
      lure: MINNOW,
      hasLandingNet: true,
    };

    // Case 1: too_early during Retrieving
    const simEarly = new FishingSimulation({
      tackle,
      environment: HARBOR_ENV,
      speciesPool: [SEABASS],
      rng: createSeededRng(101),
    });
    simEarly.startPrepare();
    simEarly.releaseCast({ charge: 0.85 });
    for (let i = 0; i < 300 && simEarly.phase === 'Casting'; i++) {
      simEarly.stepFixed({ reelInput: 0, rodAction: 'none', rodLift: 0, dragRatio: 0.5 });
    }
    simEarly.stepFixed({ reelInput: 0.5, rodAction: 'none', rodLift: 0, dragRatio: 0.5 });
    expect(simEarly.phase).toBe('Retrieving');
    const earlyRes = simEarly.triggerHookSet();
    expect(earlyRes.ok).toBe(false);
    expect(earlyRes.reason).toBe('too_early');
    expect(simEarly.phase).toBe('Failed');
    expect(simEarly.getTelemetry().lastFailure?.reason).toBe('too_early');

    // Case 2: too_late when FishBite window expires
    const simLate = new FishingSimulation({
      tackle,
      environment: HARBOR_ENV,
      speciesPool: [SEABASS],
      rng: createSeededRng(99),
    });
    simLate.startPrepare();
    simLate.releaseCast({ charge: 0.85 });
    for (let i = 0; i < 2000 && simLate.phase !== 'FishBite'; i++) {
      simLate.stepFixed({ reelInput: 0.45, rodAction: 'twitch', rodLift: 0, dragRatio: 0.5 });
    }
    expect(simLate.phase).toBe('FishBite');
    // Wait out hook window without setting hook
    for (let i = 0; i < 300 && simLate.phase === 'FishBite'; i++) {
      simLate.stepFixed({ reelInput: 0, rodAction: 'none', rodLift: 0, dragRatio: 0.5 });
    }
    expect(simLate.phase).toBe('Failed');
    expect(simLate.getTelemetry().lastFailure?.reason).toBe('too_late');
  });
});
