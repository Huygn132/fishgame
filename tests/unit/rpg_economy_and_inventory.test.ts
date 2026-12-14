import { describe, expect, it } from 'vitest';
import { EventBus } from '@/core/EventBus';
import { BALANCE_CONFIG, STARTER_STATE } from '@/data';
import { FishMarketService } from '@/economy/FishMarketService';
import { Wallet } from '@/economy/Wallet';
import { EquipmentManager } from '@/equipment/EquipmentManager';
import { InventoryManager } from '@/inventory/InventoryManager';
import { RpgGameStore } from '@/rpg/RpgGameStore';

describe('RPG Starting State, Inventory, Equipment, Shop, Market & Business', () => {
  it('initializes with exact starting state: 5,000 JPY, starter gear equipped, Blue Harbor unlocked', () => {
    const store = RpgGameStore.createNewGame({ playerName: 'Minh' });

    expect(store.wallet.getBalance()).toBe(5000);
    expect(store.currentLocationId).toBe('blue_harbor');
    expect(store.progression.getLevel()).toBe(1);
    expect(store.progression.getUnlockedLocations()).toEqual(['blue_harbor']);

    const loadout = store.equipment.getLoadout();
    expect(loadout.rodUid).toBeTruthy();
    expect(loadout.reelUid).toBeTruthy();
    expect(loadout.lineUid).toBeTruthy();
    expect(loadout.lureUid).toBeTruthy();

    const rodInst = store.inventory.getGearByUid(loadout.rodUid!);
    const reelInst = store.inventory.getGearByUid(loadout.reelUid!);
    const lineInst = store.inventory.getGearByUid(loadout.lineUid!);
    expect(rodInst?.defId).toBe(STARTER_STATE.starterEquipmentIds.rod);
    expect(reelInst?.defId).toBe(STARTER_STATE.starterEquipmentIds.reel);
    expect(lineInst?.defId).toBe(STARTER_STATE.starterEquipmentIds.line);

    const compat = store.equipment.validateCompatibility(store.inventory);
    expect(compat.canFish).toBe(true);
    expect(compat.isOptimal).toBe(true);

    const tackle = store.equipment.toFishingTackleSetup(store.inventory);
    expect(tackle.ok).toBe(true);
    expect(tackle.data?.rod.id).toBe('rod_harbor_ul');
    expect(tackle.data?.line.material).toBe('nylon');
  });

  it('strictly prevents negative wallet balance and invalid amounts', () => {
    expect(() => new Wallet({ balanceJpy: -1 })).toThrow();

    const wallet = new Wallet({ balanceJpy: 1000 });
    expect(wallet.debit(1500, 'too_expensive').ok).toBe(false);
    expect(wallet.getBalance()).toBe(1000);

    expect(wallet.debit(-50, 'neg').ok).toBe(false);
    expect(wallet.debit(0, 'zero').ok).toBe(false);
    expect(wallet.credit(-100, 'neg_credit').ok).toBe(false);
    expect(wallet.credit(Number.NaN, 'nan').ok).toBe(false);
    expect(wallet.getBalance()).toBe(1000);

    expect(wallet.debit(400, 'valid').ok).toBe(true);
    expect(wallet.getBalance()).toBe(600);
  });

  it('strictly prevents negative item quantities, duplicate catchIds, and double-selling fish', () => {
    const store = RpgGameStore.createNewGame();

    // First catch
    const c1 = store.processCatch({
      catchId: 'catch_unique_001',
      speciesId: 'aji',
      weightKg: 0.45,
      lengthCm: 28,
      quality: 'fresh',
      locationId: 'blue_harbor',
    });
    expect(c1.ok).toBe(true);
    expect(c1.data?.keptInBag).toBe(true);
    const fishUid = c1.data!.fishUid!;

    // Duplicate catchId must be rejected
    const dupCatch = store.processCatch({
      catchId: 'catch_unique_001',
      speciesId: 'aji',
      weightKg: 0.45,
      lengthCm: 28,
      quality: 'fresh',
      locationId: 'blue_harbor',
    });
    expect(dupCatch.ok).toBe(false);
    expect(dupCatch.errorCode).toBe('DUPLICATE_CATCH');
    expect(store.inventory.getUnsoldFish()).toHaveLength(1);

    // Sell fish once -> succeeds
    const balanceBefore = store.wallet.getBalance();
    const sale1 = store.sellFishToMarket(fishUid);
    expect(sale1.ok).toBe(true);
    expect(sale1.data!.totalEarnedJpy).toBeGreaterThan(0);
    expect(store.wallet.getBalance()).toBe(balanceBefore + sale1.data!.totalEarnedJpy);

    // Attempt to sell the exact same fish again -> strictly rejected!
    const sale2 = store.sellFishToMarket(fishUid);
    expect(sale2.ok).toBe(false);
    expect(store.wallet.getBalance()).toBe(balanceBefore + sale1.data!.totalEarnedJpy);

    // Negative / over-quantity gear removal rejected
    const lureUid = store.inventory.getGearByDefId('lure_soft_worm')[0]!.uid;
    expect(store.inventory.removeGearQuantity(lureUid, -1).ok).toBe(false);
    expect(store.inventory.removeGearQuantity(lureUid, 999).ok).toBe(false);
    expect(store.inventory.getGearByUid(lureUid)?.quantity).toBe(3);
  });

  it('rejects duplicate UIDs in bulk market sale and fluctuates daily prices within bounds', () => {
    const store = RpgGameStore.createNewGame();
    const c1 = store.processCatch({
      catchId: 'c_bulk_1',
      speciesId: 'saba',
      weightKg: 0.8,
      lengthCm: 36,
      quality: 'normal',
      locationId: 'blue_harbor',
    });
    const uid1 = c1.data!.fishUid!;

    const dupBulk = store.market.sellBulkFish({
      uids: [uid1, uid1],
      wallet: store.wallet,
      inventory: store.inventory,
    });
    expect(dupBulk.ok).toBe(false);
    expect(store.inventory.getUnsoldFish()).toHaveLength(1);

    const day1 = FishMarketService.generateMarketState(1);
    const day2 = FishMarketService.generateMarketState(2);
    expect(day1.hotSpeciesIds).toHaveLength(BALANCE_CONFIG.hotSpeciesCount);
    expect(day2.hotSpeciesIds).toHaveLength(BALANCE_CONFIG.hotSpeciesCount);

    for (const [id, mult] of Object.entries(day1.speciesMultipliers)) {
      if (day1.hotSpeciesIds.includes(id as typeof day1.hotSpeciesIds[number])) {
        expect(mult).toBeGreaterThanOrEqual(BALANCE_CONFIG.hotSpeciesMultiplierRange[0]);
        expect(mult).toBeLessThanOrEqual(BALANCE_CONFIG.hotSpeciesMultiplierRange[1]);
      } else {
        expect(mult).toBeGreaterThanOrEqual(BALANCE_CONFIG.marketTrendRange[0]);
        expect(mult).toBeLessThanOrEqual(BALANCE_CONFIG.marketTrendRange[1]);
      }
    }
  });

  it('handles Shop buy, sell, repair, compare and Equipment compatibility/broken-gear guards', () => {
    const bus = new EventBus();
    const store = RpgGameStore.createNewGame({ eventBus: bus });

    // Cannot buy level-locked rod
    const lockedBuy = store.buyGearFromShop('rod_coastal_l', 1);
    expect(lockedBuy.ok).toBe(false);
    expect(lockedBuy.errorCode).toBe('LEVEL_LOCKED');

    // Buy level-1 lure
    const buyLure = store.buyGearFromShop('lure_jighead_3g', 2);
    expect(buyLure.ok).toBe(true);
    expect(store.wallet.getBalance()).toBe(5000 - 350 * 2);

    // Cannot sell currently equipped rod
    const rodUid = store.equipment.getLoadout().rodUid!;
    const sellEquipped = store.sellGearToShop(rodUid);
    expect(sellEquipped.ok).toBe(false);
    expect(sellEquipped.errorCode).toBe('GEAR_EQUIPPED');

    // Wear rod to 0 durability -> cannot fish or re-equip until repaired
    store.inventory.updateGearDurability(rodUid, 0);
    const compatBroken = store.equipment.validateCompatibility(store.inventory);
    expect(compatBroken.canFish).toBe(false);

    store.equipment.unequip('rod');
    expect(store.equipment.equip(rodUid, store.inventory).ok).toBe(false);

    // Repair rod and verify durability restored and JPY deducted
    const beforeRepair = store.wallet.getBalance();
    const repairRes = store.repairGearInShop(rodUid);
    expect(repairRes.ok).toBe(true);
    expect(repairRes.data!.durabilityAfter).toBe(100);
    expect(store.wallet.getBalance()).toBe(beforeRepair - repairRes.data!.costJpy);
    expect(store.equipment.equip(rodUid, store.inventory).ok).toBe(true);

    // Compare two rods
    const cmp = store.shop.compareGear('rod_harbor_ul', 'rod_coastal_l');
    expect(cmp.ok).toBe(true);
    expect(cmp.metrics.some((m) => m.key === 'maxLoadKg')).toBe(true);

    // Compatibility warning when equipping heavy lure on UL rod
    const inv = new InventoryManager();
    const eq = new EquipmentManager();
    const r = inv.addGear('rod_harbor_ul', 1).data!;
    const re = inv.addGear('reel_starter_2000', 1).data!;
    const l = inv.addGear('line_nylon_6lb', 1).data!;
    const heavyJig = inv.addGear('lure_metal_jig_45g', 1).data!;
    eq.equip(r.uid, inv);
    eq.equip(re.uid, inv);
    eq.equip(l.uid, inv);
    eq.equip(heavyJig.uid, inv);

    const warnReport = eq.validateCompatibility(inv);
    expect(warnReport.canFish).toBe(true);
    expect(warnReport.isOptimal).toBe(false);
    expect(warnReport.issues.some((i) => i.code === 'LURE_TOO_HEAVY')).toBe(true);
  });

  it('fulfills restaurant orders atomically and isolates fish stall inventory from market', () => {
    const store = RpgGameStore.createNewGame();

    // Catch 3 qualifying Aji (>= 0.25kg) for ord_izakaya_aji
    for (let i = 1; i <= 3; i++) {
      store.processCatch({
        catchId: `aji_ord_${i}`,
        speciesId: 'aji',
        weightKg: 0.35,
        lengthCm: 25,
        quality: 'fresh',
        locationId: 'blue_harbor',
      });
    }

    const overview = store.orders.getOrdersOverview({
      playerLevel: store.progression.getLevel(),
      businessSkillLevel: store.getSkillLevel('business'),
      inventory: store.inventory,
    });
    const ajiOrder = overview.find((o) => o.order.id === 'ord_izakaya_aji')!;
    expect(ajiOrder.canFulfill).toBe(true);
    expect(ajiOrder.matchedFishUids).toHaveLength(3);

    const balBefore = store.wallet.getBalance();
    const fulfill = store.fulfillOrder('ord_izakaya_aji');
    expect(fulfill.ok).toBe(true);
    expect(fulfill.data!.consumedFish).toHaveLength(3);
    expect(store.wallet.getBalance()).toBe(balBefore + fulfill.data!.rewardJpy);
    expect(store.inventory.getUnsoldFish()).toHaveLength(0);

    // Stocking fish to coastal stall removes it from fish bag so it cannot be sold twice
    const catchStall = store.processCatch({
      catchId: 'stall_fish_1',
      speciesId: 'saba',
      weightKg: 0.9,
      lengthCm: 38,
      quality: 'normal',
      locationId: 'blue_harbor',
    });
    const stallFishUid = catchStall.data!.fishUid!;
    const stockRes = store.orders.stockFishToStall({
      fishUid: stallFishUid,
      inventory: store.inventory,
      businessSkillLevel: store.getSkillLevel('business'),
    });
    expect(stockRes.ok).toBe(true);
    expect(store.inventory.getUnsoldFish()).toHaveLength(0);
    expect(store.sellFishToMarket(stallFishUid).ok).toBe(false);

    const stallSale = store.orders.sellStallFish({
      fishUid: stallFishUid,
      wallet: store.wallet,
    });
    expect(stallSale.ok).toBe(true);
    expect(store.orders.getStallListings()).toHaveLength(0);
  });
});
