import { describe, expect, it } from 'vitest';
import {
  ALL_FISHING_PHASES,
  FishingStateMachine,
} from '../../src/fishing/FishingStateMachine';
import type { CatchResult } from '../../src/fishing/types';

function makeMockCatch(id = 'catch_1'): CatchResult {
  return {
    catchId: id,
    verified: true,
    speciesId: 'seabass',
    speciesNameVi: 'Cá vược biển (Suzuki)',
    rarity: 'uncommon',
    weightKg: 3.1,
    lengthCm: 64,
    quality: 'fresh',
    locationId: 'blue_harbor',
    spotId: 'pier_end',
    lureId: 'minnow_starter',
    fightDurationSec: 18.4,
    hookQuality: 'perfect',
    caughtAtMs: 1700000000000,
  };
}

describe('FishingStateMachine', () => {
  it('defines exactly 12 distinct FSM states', () => {
    expect(ALL_FISHING_PHASES).toHaveLength(12);
    expect(new Set(ALL_FISHING_PHASES).size).toBe(12);
  });

  it('walks through the full 12-state happy path and resets cleanly', () => {
    const fsm = new FishingStateMachine();
    const log: string[] = [];
    fsm.onPhaseChange((from, to) => log.push(`${from}->${to}`));

    expect(fsm.phase).toBe('Idle');
    expect(fsm.transition('Preparing').ok).toBe(true);
    expect(fsm.transition('Casting').ok).toBe(true);
    expect(fsm.transition('LureInWater').ok).toBe(true);
    expect(fsm.transition('Retrieving').ok).toBe(true);
    expect(fsm.transition('FishInterested').ok).toBe(true);
    expect(fsm.transition('FishBite').ok).toBe(true);
    expect(fsm.transition('HookSet').ok).toBe(true);
    expect(fsm.transition('FishFighting').ok).toBe(true);
    expect(fsm.transition('LandingFish').ok).toBe(true);

    const catchRes = fsm.completeCatch(makeMockCatch());
    expect(catchRes.ok).toBe(true);
    expect(fsm.phase).toBe('Success');

    expect(fsm.transition('Idle').ok).toBe(true);
    expect(fsm.phase).toBe('Idle');
    expect(log).toHaveLength(11);
  });

  it('blocks illegal out-of-state transitions and direct Success jumps', () => {
    const fsm = new FishingStateMachine();

    expect(fsm.transition('Success').ok).toBe(false);
    expect(fsm.transition('LandingFish').ok).toBe(false);
    expect(fsm.completeCatch(makeMockCatch()).ok).toBe(false);
    expect(fsm.phase).toBe('Idle');

    fsm.transition('Preparing');
    fsm.transition('Casting');
    fsm.transition('LureInWater');
    expect(fsm.transition('FishFighting').ok).toBe(false);
    expect(fsm.completeCatch(makeMockCatch()).ok).toBe(false);
    expect(fsm.phase).toBe('LureInWater');
  });

  it('prevents double-catch and double-claim on CatchResult', () => {
    const fsm = new FishingStateMachine();
    fsm.transition('Preparing');
    fsm.transition('Casting');
    fsm.transition('LureInWater');
    fsm.transition('FishInterested');
    fsm.transition('FishBite');
    fsm.transition('HookSet');
    fsm.transition('FishFighting');
    fsm.transition('LandingFish');

    expect(fsm.completeCatch(makeMockCatch('c_1')).ok).toBe(true);
    // Attempting a second completeCatch must fail
    expect(fsm.completeCatch(makeMockCatch('c_2')).ok).toBe(false);

    // First claim succeeds, second claim returns null (prevents selling/adding twice)
    const firstClaim = fsm.claimCatchResult();
    expect(firstClaim).not.toBeNull();
    expect(firstClaim?.catchId).toBe('c_1');
    expect(fsm.claimCatchResult()).toBeNull();
    expect(fsm.isCatchClaimed).toBe(true);
  });

  it('enforces Failed -> Idle reset gate before starting another cast', () => {
    const fsm = new FishingStateMachine();
    fsm.transition('Preparing');
    fsm.transition('Casting');
    expect(fsm.fail('out_of_bounds').ok).toBe(true);
    expect(fsm.phase).toBe('Failed');
    expect(fsm.lastFailure?.reason).toBe('out_of_bounds');

    expect(fsm.transition('Preparing').ok).toBe(false);
    expect(fsm.transition('Idle').ok).toBe(true);
    expect(fsm.lastFailure).toBeNull();
  });
});
