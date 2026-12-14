import { describe, expect, it } from 'vitest';
import { STALL_MAX_SLOTS } from '@/business/OrderManager';
import { BALANCE_CONFIG } from '@/data';
import { RpgGameStore } from '@/rpg/RpgGameStore';

describe('RPG & Economy Edge Cases (Capacity, Durability 0, Swap Lock, Double-Reward, Business Stall)', () => {
  it('enforces fish & gear bag capacity limits and expands with cooler / tackle box', () => {
    const store = RpgGameStore.createNewGame();
    expect(store.getFishCapacity()).toBe(BALANCE_CONFIG.baseInventoryFishSlots);
    expect(store.getGearCapacity()).toBe(BALANCE_CONFIG.baseBagGearSlots);

    // Fill fish bag to base capacity (30)
    for (let i = 1; i <= BALANCE_CONFIG.baseInventoryFishSlots; i++) {
      const res = store.processCatch({
        catchId: `cap_fish_${i}`,
        speciesId: 'iwashi',
        weightKg: 0.1,
        lengthCm: 15,
        quality: 'normal',
        locationId: 'blue_harbor',
      });
      expect(res.ok).toBe(true);
      expect(res.data?.keptInBag).toBe(true);
    }

    // 31st fish hits bagFull gracefully without duplicating or losing catch record
    const overflow = store.processCatch({
      catchId: 'cap_fish_overflow',
      speciesId: 'iwashi',
      weightKg: 0.1,
      lengthCm: 15,
      quality: 'normal',
      locationId: 'blue_harbor',
    });
    expect(overflow.ok).toBe(true);
    expect(overflow.data?.keptInBag).toBe(false);
    expect(overflow.data?.bagFull).toBe(true);
    expect(store.inventory.getUnsoldFish()).toHaveLength(BALANCE_CONFIG.baseInventoryFishSlots);

    // Equip cooler (+10 slots) -> can keep more fish!
    const cooler = store.inventory.addGear('support_cooler_basic', 1).data!;
    store.equipGear(cooler.uid);
    expect(store.getFishCapacity()).toBe(BALANCE_CONFIG.baseInventoryFishSlots + 10);

    const extraCatch = store.processCatch({
      catchId: 'cap_fish_after_cooler',
      speciesId: 'aji',
      weightKg: 0.3,
      lengthCm: 22,
      quality: 'normal',
      locationId: 'blue_harbor',
    });
    expect(extraCatch.ok).toBe(true);
    expect(extraCatch.data?.keptInBag).toBe(true);

    // Fill gear bag to capacity and verify shop buy fails cleanly without spending JPY
    store.wallet.credit(500_000, 'test_rich');
    while (store.inventory.getGearBag().length < store.getGearCapacity()) {
      expect(store.inventory.addGear('rod_harbor_ul', 1).ok).toBe(true);
    }
    const balBeforeFullBuy = store.wallet.getBalance();
    const fullBuy = store.buyGearFromShop('rod_harbor_ul', 1);
    expect(fullBuy.ok).toBe(false);
    expect(fullBuy.errorCode).toBe('GEAR_BAG_FULL');
    expect(store.wallet.getBalance()).toBe(balBeforeFullBuy);
  });

  it('blocks fishing when durability reaches 0, repairs cleanly with business discount, and blocks mid-fight swaps', () => {
    const store = RpgGameStore.createNewGame();
    const extraRod = store.inventory.addGear('rod_harbor_ul', 1).data!;

    // Swapping gear blocked while actively fighting or casting
    const blockedSwap = store.equipGear(extraRod.uid, 'FishFighting');
    expect(blockedSwap.ok).toBe(false);
    expect(blockedSwap.errorCode).toBe('SWAP_BLOCKED_WHILE_FISHING');

    const allowedSwap = store.equipGear(extraRod.uid, 'Idle');
    expect(allowedSwap.ok).toBe(true);

    // Deplete rod durability via repeated heavy catches until 0
    for (let i = 1; i <= 40; i++) {
      store.processCatch({
        catchId: `wear_${i}`,
        speciesId: 'seabass',
        weightKg: 6.0,
        lengthCm: 80,
        quality: 'normal',
        locationId: 'blue_harbor',
        resolution: 'release',
      });
    }

    const rodUid = store.equipment.getLoadout().rodUid!;
    const reelUid = store.equipment.getLoadout().reelUid!;
    const lineUid = store.equipment.getLoadout().lineUid!;
    expect(store.inventory.getGearByUid(rodUid)!.durability).toBe(0);
    expect(store.inventory.getGearByUid(reelUid)!.durability).toBe(0);
    expect(store.inventory.getGearByUid(lineUid)!.durability).toBe(0);
    expect(store.equipment.toFishingTackleSetup(store.inventory).ok).toBe(false);

    // Business skill reduces repair cost
    const quoteLv1 = store.shop.quoteRepairCost({
      uid: rodUid,
      businessSkillLevel: 1,
      inventory: store.inventory,
    }).data!;
    const quoteLv20 = store.shop.quoteRepairCost({
      uid: rodUid,
      businessSkillLevel: 20,
      inventory: store.inventory,
    }).data!;
    expect(quoteLv20).toBeLessThan(quoteLv1);

    expect(store.repairGearInShop(rodUid).ok).toBe(true);
    // Still blocked while reel/line remain broken at 0 durability
    expect(store.equipment.toFishingTackleSetup(store.inventory).ok).toBe(false);

    expect(store.repairGearInShop(reelUid).ok).toBe(true);
    expect(store.repairGearInShop(lineUid).ok).toBe(true);
    expect(store.equipment.toFishingTackleSetup(store.inventory).ok).toBe(true);
  });

  it('prevents double-reward across achievements/quests even after save/load roundtrip', () => {
    const store = RpgGameStore.createNewGame();
    store.recordCast();
    const c1 = store.processCatch({
      catchId: 'ach_c1',
      speciesId: 'aji',
      weightKg: 0.35,
      lengthCm: 24,
      quality: 'fresh',
      locationId: 'blue_harbor',
    });
    expect(c1.data?.unlockedAchievements).toHaveLength(1);
    const balAfterFirstAch = store.wallet.getBalance();

    // Hydrate into a fresh store instance (simulating save/load)
    const rehydrated = RpgGameStore.fromHydrationData(store.toHydrationData());
    expect(rehydrated.progression.evaluateAndClaimAchievements()).toHaveLength(0);
    expect(rehydrated.wallet.getBalance()).toBe(balAfterFirstAch);

    // Complete and claim q_tut_first_cast, then hydrate and verify re-claim fails
    rehydrated.processCatch({
      catchId: 'ach_c2',
      speciesId: 'aji',
      weightKg: 0.35,
      lengthCm: 24,
      quality: 'fresh',
      locationId: 'blue_harbor',
    });
    expect(rehydrated.claimQuestReward('q_tut_first_cast').ok).toBe(true);
    const balAfterClaim = rehydrated.wallet.getBalance();

    const rehydrated2 = RpgGameStore.fromHydrationData(rehydrated.toHydrationData());
    const doubleClaim = rehydrated2.claimQuestReward('q_tut_first_cast');
    expect(doubleClaim.ok).toBe(false);
    expect(rehydrated2.wallet.getBalance()).toBe(balAfterClaim);
  });

  it('handles coastal business stall limits, return-to-bag, and multi-requirement order matching', () => {
    const store = RpgGameStore.createNewGame();

    // Stock STALL_MAX_SLOTS fish onto stall
    const stockedUids: string[] = [];
    for (let i = 1; i <= STALL_MAX_SLOTS; i++) {
      const c = store.processCatch({
        catchId: `stall_${i}`,
        speciesId: 'saba',
        weightKg: 0.7,
        lengthCm: 34,
        quality: 'fresh',
        locationId: 'blue_harbor',
      });
      const uid = c.data!.fishUid!;
      stockedUids.push(uid);
      const stock = store.orders.stockFishToStall({
        fishUid: uid,
        inventory: store.inventory,
        businessSkillLevel: store.getSkillLevel('business'),
      });
      expect(stock.ok).toBe(true);
    }

    // 7th fish cannot fit on stall
    const extra = store.processCatch({
      catchId: 'stall_overflow',
      speciesId: 'saba',
      weightKg: 0.8,
      lengthCm: 36,
      quality: 'normal',
      locationId: 'blue_harbor',
    });
    const overStock = store.orders.stockFishToStall({
      fishUid: extra.data!.fishUid!,
      inventory: store.inventory,
      businessSkillLevel: store.getSkillLevel('business'),
    });
    expect(overStock.ok).toBe(false);
    expect(overStock.errorCode).toBe('STALL_FULL');

    // Return one fish from stall back to bag
    const ret = store.orders.returnStallFishToBag({
      fishUid: stockedUids[0]!,
      inventory: store.inventory,
    });
    expect(ret.ok).toBe(true);
    expect(store.orders.getStallListings()).toHaveLength(STALL_MAX_SLOTS - 1);
    expect(store.inventory.getFishByUid(stockedUids[0]!)).toBeDefined();

    // Sell remaining stall fish
    const balBeforeStall = store.wallet.getBalance();
    const sellAllStall = store.orders.sellAllStallFish(store.wallet);
    expect(sellAllStall.ok).toBe(true);
    expect(sellAllStall.data?.soldCount).toBe(STALL_MAX_SLOTS - 1);
    expect(store.wallet.getBalance()).toBe(balBeforeStall + sellAllStall.data!.totalEarnedJpy);

    // Order ord_tempura_kisu requires 2 kisu >= 0.14kg AND 2 iwashi
    store.progression.addPlayerExp(1000);
    store.processCatch({
      catchId: 'ord_k1',
      speciesId: 'kisu',
      weightKg: 0.2,
      lengthCm: 20,
      quality: 'normal',
      locationId: 'blue_harbor',
    });
    store.processCatch({
      catchId: 'ord_k2',
      speciesId: 'kisu',
      weightKg: 0.1, // too light (< 0.14kg)
      lengthCm: 14,
      quality: 'normal',
      locationId: 'blue_harbor',
    });
    store.processCatch({
      catchId: 'ord_i1',
      speciesId: 'iwashi',
      weightKg: 0.1,
      lengthCm: 15,
      quality: 'normal',
      locationId: 'blue_harbor',
    });
    store.processCatch({
      catchId: 'ord_i2',
      speciesId: 'iwashi',
      weightKg: 0.1,
      lengthCm: 15,
      quality: 'normal',
      locationId: 'blue_harbor',
    });

    // Should fail because 2nd kisu is under minWeightKg
    expect(store.fulfillOrder('ord_tempura_kisu').ok).toBe(false);

    // Catch qualifying 2nd kisu -> fulfills cleanly!
    store.processCatch({
      catchId: 'ord_k3',
      speciesId: 'kisu',
      weightKg: 0.18,
      lengthCm: 19,
      quality: 'normal',
      locationId: 'blue_harbor',
    });
    const okOrder = store.fulfillOrder('ord_tempura_kisu');
    expect(okOrder.ok).toBe(true);
    expect(okOrder.data?.consumedFish).toHaveLength(4);
  });
});
