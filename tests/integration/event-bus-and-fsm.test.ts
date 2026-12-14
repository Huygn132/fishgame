import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/EventBus';
import { FishingStateMachine } from '../../src/fishing/FishingStateMachine';
import { createSeededRng, type CatchResult } from '../../src/fishing/types';

function makeSampleCatch(): CatchResult {
  return {
    catchId: 'catch-test-001',
    verified: true,
    speciesId: 'aji',
    speciesNameVi: 'Cá sòng Nhật (Aji)',
    rarity: 'common',
    weightKg: 0.35,
    lengthCm: 24,
    quality: 'fresh',
    locationId: 'blue_harbor',
    spotId: 'harbor_pier_east',
    lureId: 'lure_jighead_starter',
    fightDurationSec: 12.4,
    hookQuality: 'good',
    caughtAtMs: 1_700_000_000_000,
  };
}

describe('Integration: EventBus + FishingStateMachine contracts', () => {
  it('propagates valid state transitions onto EventBus and enforces single-use catch claims', () => {
    const bus = new EventBus();
    const fsm = new FishingStateMachine();
    const transitions: string[] = [];

    const offFsm = fsm.onPhaseChange((from, to, reason) => {
      bus.emit('fishing:stateChanged', { from, to, reason });
    });
    const offBus = bus.on('fishing:stateChanged', ({ from, to }) => {
      transitions.push(`${from}->${to}`);
    });

    expect(fsm.transition('Preparing').ok).toBe(true);
    expect(fsm.transition('Casting').ok).toBe(true);
    expect(fsm.transition('LureInWater').ok).toBe(true);
    expect(fsm.transition('Retrieving').ok).toBe(true);
    expect(fsm.transition('FishInterested').ok).toBe(true);
    expect(fsm.transition('FishBite').ok).toBe(true);
    expect(fsm.transition('HookSet').ok).toBe(true);
    expect(fsm.transition('FishFighting').ok).toBe(true);
    expect(fsm.transition('LandingFish').ok).toBe(true);

    const sampleCatch = makeSampleCatch();
    const completeRes = fsm.completeCatch(sampleCatch);
    expect(completeRes.ok).toBe(true);
    expect(fsm.phase).toBe('Success');

    // Double-catch must be blocked (phase is already Success)
    const doubleComplete = fsm.completeCatch(sampleCatch);
    expect(doubleComplete.ok).toBe(false);
    expect(doubleComplete.reason).toContain('OUT_OF_STATE_CATCH');

    // Claiming catch works exactly once
    const firstClaim = fsm.claimCatchResult();
    expect(firstClaim).not.toBeNull();
    expect(firstClaim?.catchId).toBe('catch-test-001');
    expect(fsm.claimCatchResult()).toBeNull();

    expect(transitions).toEqual([
      'Idle->Preparing',
      'Preparing->Casting',
      'Casting->LureInWater',
      'LureInWater->Retrieving',
      'Retrieving->FishInterested',
      'FishInterested->FishBite',
      'FishBite->HookSet',
      'HookSet->FishFighting',
      'FishFighting->LandingFish',
      'LandingFish->Success',
    ]);

    offFsm();
    offBus();
  });

  it('blocks invalid skips, out-of-state catches, and entering Success without CatchResult', () => {
    const fsm = new FishingStateMachine();

    expect(fsm.transition('Success').ok).toBe(false);
    expect(fsm.completeCatch(makeSampleCatch()).ok).toBe(false);

    expect(fsm.transition('Preparing').ok).toBe(true);
    expect(fsm.transition('Casting').ok).toBe(true);
    expect(fsm.transition('LureInWater').ok).toBe(true);
    expect(fsm.transition('FishInterested').ok).toBe(true);
    expect(fsm.transition('FishBite').ok).toBe(true);
    expect(fsm.transition('HookSet').ok).toBe(true);
    expect(fsm.transition('FishFighting').ok).toBe(true);
    expect(fsm.transition('LandingFish').ok).toBe(true);

    const rawSuccess = fsm.transition('Success');
    expect(rawSuccess.ok).toBe(false);
    expect(rawSuccess.reason).toContain('MISSING_CATCH_RESULT');
  });

  it('produces deterministic sequences from createSeededRng for repeatable QA runs', () => {
    const a = createSeededRng(4242);
    const b = createSeededRng(4242);
    const seqA = Array.from({ length: 10 }, () => a.next());
    const seqB = Array.from({ length: 10 }, () => b.next());

    expect(seqA).toEqual(seqB);
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
