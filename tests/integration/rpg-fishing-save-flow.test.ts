import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/EventBus';
import type { FishId } from '../../src/data/types';
import {
  createSeededRng,
  FishingBridgeController,
  type CatchResult,
  type WorldContextLike,
} from '../../src/fishing';
import { RpgGameStore } from '../../src/rpg/RpgGameStore';
import { SaveManager } from '../../src/save/SaveManager';

const HARBOR_CTX: WorldContextLike = {
  locationId: 'blue_harbor',
  zoneId: 'pier_north_tip',
  waterDepthM: 6.5,
  maxCastRangeM: 45,
  baitfishRichness: 1.25,
  weather: 'sunny',
  tide: 'rising',
  timeOfDayHours: 8.5,
  windSpeedMps: 2.0,
  windDirectionDeg: 135,
  waterTempC: 20.5,
};

function runSeededCatch(bus: EventBus, seed: number): CatchResult {
  let verified: CatchResult | null = null;
  const bridge = new FishingBridgeController({
    eventBus: bus,
    rng: createSeededRng(seed),
    onCatchVerified: (res) => {
      verified = res;
    },
  });

  bridge.enterFishingMode(HARBOR_CTX);
  bridge.handleActionPress();
  for (let i = 0; i < 45; i++) bridge.update(1 / 60, HARBOR_CTX);
  bridge.handleActionRelease();

  bridge.setReeling(true);
  for (let step = 0; step < 60 * 45; step++) {
    const vis = bridge.update(1 / 60, HARBOR_CTX);
    if (vis.phase === 'FishBite') break;
    if (vis.phase === 'Idle') {
      bridge.handleActionPress();
      for (let i = 0; i < 40; i++) bridge.update(1 / 60, HARBOR_CTX);
      bridge.handleActionRelease();
      bridge.setReeling(true);
    }
  }

  bridge.setReeling(false);
  bridge.handleActionPress();
  bridge.setDragRatio(0.5);

  for (let step = 0; step < 60 * 90; step++) {
    const t = bridge.getFullTelemetry();
    if (t.phase === 'LandingFish') break;
    if (t.phase === 'Failed') {
      throw new Error(`Unexpected fail: ${t.lastFailure?.reason}`);
    }
    bridge.setReeling(t.lineTension < 0.72);
    bridge.update(1 / 60, HARBOR_CTX);
  }

  bridge.setReeling(false);
  bridge.handleActionPress();
  bridge.exitFishingMode();

  if (!verified) {
    throw new Error('Expected verified catch result');
  }
  return verified;
}

describe('Integration: Fishing -> RPG Store -> Economy -> Quests -> SaveManager', () => {
  it('runs full progression, market sell, shop buy, quest reward, and IndexedDB save/load recovery', async () => {
    const bus = new EventBus();
    const store = RpgGameStore.createNewGame({ playerName: 'Tester', eventBus: bus });
    const saveMgr = new SaveManager({ idbFactory: new IDBFactory() });

    expect(store.wallet.getBalance()).toBe(5000);
    expect(store.progression.isLocationUnlocked('blue_harbor')).toBe(true);

    // 1. Mid-fight gear swap must be blocked
    const firstGear = store.inventory.getGearBag()[0]!;
    const blockedSwap = store.equipGear(firstGear.uid, 'FishFighting');
    expect(blockedSwap.ok).toBe(false);
    expect(blockedSwap.errorCode).toBe('SWAP_BLOCKED_WHILE_FISHING');

    // 2. Record cast + execute real fishing sim catch -> keep in fish bag
    store.recordCast();
    const catchRes = runSeededCatch(bus, 1337);
    const processOut = store.processCatch({
      catchId: catchRes.catchId,
      speciesId: catchRes.speciesId as FishId,
      weightKg: catchRes.weightKg,
      lengthCm: catchRes.lengthCm,
      quality: catchRes.quality,
      locationId: catchRes.locationId,
      zoneId: catchRes.spotId,
      caughtAtMs: catchRes.caughtAtMs,
      fightDurationSec: catchRes.fightDurationSec,
      resolution: 'keep',
    });

    expect(processOut.ok).toBe(true);
    expect(processOut.data?.keptInBag).toBe(true);
    expect(store.inventory.getFishBag()).toHaveLength(1);

    // Duplicate catchId must be rejected
    const dupProcess = store.processCatch({
      catchId: catchRes.catchId,
      speciesId: catchRes.speciesId as FishId,
      weightKg: catchRes.weightKg,
      lengthCm: catchRes.lengthCm,
      quality: catchRes.quality,
      locationId: catchRes.locationId,
      resolution: 'keep',
    });
    expect(dupProcess.ok).toBe(false);
    expect(dupProcess.errorCode).toBe('DUPLICATE_CATCH');

    // 3. Sell fish on Fish Market & verify double-sell is rejected
    const fishUid = processOut.data!.fishUid!;
    const sellRes = store.sellFishToMarket(fishUid);
    expect(sellRes.ok).toBe(true);
    const balanceAfterSell = store.wallet.getBalance();
    expect(balanceAfterSell).toBeGreaterThan(5000);

    const doubleSell = store.sellFishToMarket(fishUid);
    expect(doubleSell.ok).toBe(false);

    // 4. Buy a starter-accessible lure from Shop & verify funds deducted
    const buyRes = store.buyGearFromShop('lure_soft_worm', 1);
    expect(buyRes.ok).toBe(true);
    expect(store.wallet.getBalance()).toBeLessThan(balanceAfterSell);

    // 5. Complete & claim tutorial quest if available
    const tutorialQuest = store.quests.getAllStates().find((q) => q.questId === 'q_tut_first_cast');
    if (tutorialQuest?.status === 'completed_unclaimed') {
      const claim1 = store.claimQuestReward('q_tut_first_cast');
      expect(claim1.ok).toBe(true);
      const claim2 = store.claimQuestReward('q_tut_first_cast');
      expect(claim2.ok).toBe(false);
    }

    // 6. Save -> Export -> Reject invalid import -> Load roundtrip -> Backup verification
    const saved = await saveMgr.saveGame(store, 'main', bus);
    expect(saved.ok).toBe(true);

    const exported = saveMgr.exportJson(store);
    const invalidImport = saveMgr.validateImportedJson('{corrupt json');
    expect(invalidImport.ok).toBe(false);
    const validImport = saveMgr.validateImportedJson(exported);
    expect(validImport.ok).toBe(true);

    const expectedJpy = store.wallet.getBalance();
    const loaded = await saveMgr.loadGame('main', bus);
    expect(loaded.result.ok).toBe(true);
    expect(loaded.store?.wallet.getBalance()).toBe(expectedJpy);
    expect(loaded.store?.progression.getEncyclopediaEntry(catchRes.speciesId as FishId).discovered).toBe(true);
  });
});
