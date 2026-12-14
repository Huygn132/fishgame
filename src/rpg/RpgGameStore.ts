import type { EventBus } from '@/core/EventBus';
import { OrderManager } from '@/business/OrderManager';
import {
  calculateCatchExp,
  getFishSpeciesById,
  getLocationById,
  STARTER_STATE,
} from '@/data';
import type {
  FishQuality,
  LocationId,
  SkillId,
} from '@/data/types';
import { FishMarketService } from '@/economy/FishMarketService';
import { ShopService } from '@/economy/ShopService';
import { Wallet } from '@/economy/Wallet';
import { EquipmentManager } from '@/equipment/EquipmentManager';
import { InventoryManager } from '@/inventory/InventoryManager';
import type { OperationResult } from '@/inventory/types';
import { NpcManager } from '@/npc/NpcManager';
import { QuestManager } from '@/quests/QuestManager';
import { ProgressionManager } from './ProgressionManager';
import type {
  CatchProcessingOutput,
  ProcessCatchInput,
  RpgSettingsData,
  UnlockedAchievementGrant,
} from './types';

export const DEFAULT_RPG_SETTINGS: RpgSettingsData = {
  shadowQuality: 'high',
  renderDistance: 'medium',
  particleDensity: 'high',
  pixelRatio: 1.5,
  showFps: false,
  masterVolume: 0.8,
  musicVolume: 0.65,
  ambientVolume: 0.75,
  sfxVolume: 0.85,
  muted: false,
};

export interface RpgHydrationData {
  playerName: string;
  currentLocationId: LocationId;
  timeOfDayHours: number;
  settings?: Partial<RpgSettingsData>;
  wallet: ReturnType<Wallet['getSnapshot']>;
  inventory: {
    fishBag: ReturnType<InventoryManager['getFishBag']>;
    gearBag: ReturnType<InventoryManager['getGearBag']>;
    processedCatchIds: string[];
  };
  equipment: ReturnType<EquipmentManager['getLoadout']>;
  progression: ReturnType<ProgressionManager['getSnapshot']>;
  market: ReturnType<FishMarketService['getMarketState']>;
  business: ReturnType<OrderManager['getSnapshot']>;
  quests: ReturnType<QuestManager['getAllStates']>;
}

/**
 * Pure TypeScript central RPG, Economy, Quest & Business State Store.
 * Coordinates atomic mutations across Inventory, Equipment, Wallet, Shop,
 * Fish Market, Orders, Quests, NPCs, and RPG Progression.
 */
export class RpgGameStore {
  public playerName: string;
  public currentLocationId: LocationId;
  public timeOfDayHours: number;
  public settings: RpgSettingsData;

  public readonly wallet: Wallet;
  public readonly inventory: InventoryManager;
  public readonly equipment: EquipmentManager;
  public readonly progression: ProgressionManager;
  public readonly market: FishMarketService;
  public readonly shop: ShopService;
  public readonly orders: OrderManager;
  public readonly quests: QuestManager;
  public readonly npcs: NpcManager;

  private eventBus: EventBus | null;

  private constructor(params: {
    playerName: string;
    currentLocationId: LocationId;
    timeOfDayHours: number;
    settings: RpgSettingsData;
    wallet: Wallet;
    inventory: InventoryManager;
    equipment: EquipmentManager;
    progression: ProgressionManager;
    market: FishMarketService;
    orders: OrderManager;
    quests: QuestManager;
    eventBus?: EventBus | null;
  }) {
    this.playerName = params.playerName;
    this.currentLocationId = params.currentLocationId;
    this.timeOfDayHours = params.timeOfDayHours;
    this.settings = { ...params.settings };
    this.wallet = params.wallet;
    this.inventory = params.inventory;
    this.equipment = params.equipment;
    this.progression = params.progression;
    this.market = params.market;
    this.shop = new ShopService();
    this.orders = params.orders;
    this.quests = params.quests;
    this.npcs = new NpcManager();
    this.eventBus = params.eventBus ?? null;
  }

  public static createNewGame(options?: {
    playerName?: string;
    eventBus?: EventBus | null;
  }): RpgGameStore {
    const wallet = new Wallet({ balanceJpy: STARTER_STATE.moneyJpy });
    const inventory = new InventoryManager();
    const equipment = new EquipmentManager();

    const rodRes = inventory.addGear(STARTER_STATE.starterEquipmentIds.rod, 1);
    const reelRes = inventory.addGear(STARTER_STATE.starterEquipmentIds.reel, 1);
    const lineRes = inventory.addGear(STARTER_STATE.starterEquipmentIds.line, 1);

    let firstLureUid: string | null = null;
    for (const lureEntry of STARTER_STATE.starterEquipmentIds.lures) {
      const lureRes = inventory.addGear(lureEntry.defId, lureEntry.quantity);
      if (!firstLureUid && lureRes.ok && lureRes.data) {
        firstLureUid = lureRes.data.uid;
      }
    }

    if (rodRes.data) equipment.equip(rodRes.data.uid, inventory);
    if (reelRes.data) equipment.equip(reelRes.data.uid, inventory);
    if (lineRes.data) equipment.equip(lineRes.data.uid, inventory);
    if (firstLureUid) equipment.equip(firstLureUid, inventory);

    const progression = new ProgressionManager({
      unlockedLocations: [...STARTER_STATE.unlockedLocations],
    });
    const market = new FishMarketService(FishMarketService.generateMarketState(1));
    const orders = new OrderManager();
    const quests = new QuestManager(undefined, 1);

    return new RpgGameStore({
      playerName: options?.playerName?.trim() || 'Cần Thủ Mới',
      currentLocationId: STARTER_STATE.startingLocationId,
      timeOfDayHours: 8.5,
      settings: { ...DEFAULT_RPG_SETTINGS },
      wallet,
      inventory,
      equipment,
      progression,
      market,
      orders,
      quests,
      eventBus: options?.eventBus,
    });
  }

  public static fromHydrationData(
    data: RpgHydrationData,
    eventBus?: EventBus | null,
  ): RpgGameStore {
    const wallet = new Wallet(data.wallet);
    const inventory = new InventoryManager(data.inventory);
    const equipment = new EquipmentManager(data.equipment);
    equipment.sanitizeWithInventory(inventory);

    const progression = new ProgressionManager(data.progression);
    const market = new FishMarketService(data.market);
    const orders = new OrderManager(data.business);
    const quests = new QuestManager(data.quests, progression.getLevel());

    return new RpgGameStore({
      playerName: data.playerName,
      currentLocationId: data.currentLocationId,
      timeOfDayHours: data.timeOfDayHours,
      settings: { ...DEFAULT_RPG_SETTINGS, ...data.settings },
      wallet,
      inventory,
      equipment,
      progression,
      market,
      orders,
      quests,
      eventBus,
    });
  }

  public toHydrationData(): RpgHydrationData {
    return {
      playerName: this.playerName,
      currentLocationId: this.currentLocationId,
      timeOfDayHours: this.timeOfDayHours,
      settings: { ...this.settings },
      wallet: this.wallet.getSnapshot(),
      inventory: {
        fishBag: this.inventory.getFishBag(),
        gearBag: this.inventory.getGearBag(),
        processedCatchIds: this.inventory.getProcessedCatchIds(),
      },
      equipment: this.equipment.getLoadout(),
      progression: this.progression.getSnapshot(),
      market: this.market.getMarketState(),
      business: this.orders.getSnapshot(),
      quests: this.quests.getAllStates(),
    };
  }

  public attachEventBus(eventBus: EventBus | null): void {
    this.eventBus = eventBus;
  }

  public getFishCapacity(): number {
    return this.inventory.getFishCapacity(this.equipment.getExtraFishBagSlots(this.inventory));
  }

  public getGearCapacity(): number {
    return this.inventory.getGearCapacity(this.equipment.getExtraGearBagSlots(this.inventory));
  }

  public getFishingSkillBonuses(): {
    fishing: number;
    casting: number;
    fighting: number;
    equipmentKnowledge: number;
  } {
    return {
      fishing: this.progression.getSkill('fishing').level,
      casting: this.progression.getSkill('casting').level,
      fighting: this.progression.getSkill('fighting').level,
      equipmentKnowledge: this.progression.getSkill('equipment').level,
    };
  }

  public recordCast(): string[] {
    this.progression.recordCast();
    this.progression.addSkillExp('casting', 8);
    const updated = this.quests.recordEvent(
      { type: 'cast', locationId: this.currentLocationId },
      this.progression.getLevel(),
    );
    this.emitQuestUpdates(updated);
    return updated;
  }

  public recordFailedAttempt(): void {
    this.progression.recordFailedFishingAttempt();
    this.equipment.consumeEquippedLureIfNeeded(this.inventory);
  }

  public processCatch(input: ProcessCatchInput): OperationResult<CatchProcessingOutput> {
    if (!input.catchId) {
      return {
        ok: false,
        errorCode: 'MISSING_CATCH_ID',
        errorVi: 'Thiếu mã xác thực cá vừa câu.',
      };
    }
    if (this.inventory.hasProcessedCatchId(input.catchId)) {
      return {
        ok: false,
        errorCode: 'DUPLICATE_CATCH',
        errorVi: 'Con cá này đã được ghi nhận trước đó.',
      };
    }

    const species = getFishSpeciesById(input.speciesId);
    if (!species) {
      return {
        ok: false,
        errorCode: 'UNKNOWN_SPECIES',
        errorVi: 'Loài cá không tồn tại.',
      };
    }

    // Upgrade normal -> fresh if player has an active Cooler equipped
    let finalQuality: FishQuality = input.quality;
    if (
      finalQuality === 'normal' &&
      this.equipment.getFreshnessPreserveFactor(this.inventory) >= 0.9
    ) {
      finalQuality = 'fresh';
    }

    const nowMs = input.caughtAtMs ?? Date.now();
    const prevEntry = this.progression.getEncyclopediaEntry(input.speciesId);
    const isFirstCatch = !prevEntry.discovered;

    const fakeForQuote = {
      uid: 'quote_tmp',
      speciesId: input.speciesId,
      weightKg: input.weightKg,
      lengthCm: input.lengthCm,
      quality: finalQuality,
      caughtAt: nowMs,
      locationId: input.locationId,
      zoneId: input.zoneId,
      sold: false,
    };
    const bizLevel = this.progression.getSkill('business').level;
    const estimatedValueJpy = this.market.quoteFish(fakeForQuote, bizLevel).unitPriceJpy;

    const resolution = input.resolution ?? 'keep';
    let keptInBag = false;
    let quickSold = false;
    let released = false;
    let bagFull = false;
    let quickSellEarnedJpy = 0;
    let fishUid: string | undefined;

    if (resolution === 'keep') {
      const extraCooler = this.equipment.getExtraFishBagSlots(this.inventory);
      const addRes = this.inventory.addFish(
        {
          catchId: input.catchId,
          speciesId: input.speciesId,
          weightKg: input.weightKg,
          lengthCm: input.lengthCm,
          quality: finalQuality,
          caughtAt: nowMs,
          locationId: input.locationId,
          zoneId: input.zoneId,
          estimatedValueJpy,
        },
        extraCooler,
      );
      if (addRes.ok && addRes.data) {
        keptInBag = true;
        fishUid = addRes.data.uid;
      } else if (addRes.errorCode === 'FISH_BAG_FULL') {
        bagFull = true;
        this.inventory.markCatchIdProcessed(input.catchId);
      } else {
        return {
          ok: false,
          errorCode: addRes.errorCode,
          errorVi: addRes.errorVi,
        };
      }
    } else if (resolution === 'quick_sell') {
      this.inventory.markCatchIdProcessed(input.catchId);
      quickSold = true;
      quickSellEarnedJpy = estimatedValueJpy;
      this.wallet.credit(quickSellEarnedJpy, `quick_sell:${input.speciesId}`);
      this.progression.recordFishSale(1, quickSellEarnedJpy);
      this.emitCurrencyChanged(quickSellEarnedJpy, `quick_sell:${input.speciesId}`);
    } else {
      this.inventory.markCatchIdProcessed(input.catchId);
      released = true;
    }

    const recordRes = this.progression.recordCatch({
      speciesId: input.speciesId,
      weightKg: input.weightKg,
      lengthCm: input.lengthCm,
      quality: finalQuality,
      valueJpy: estimatedValueJpy,
      locationId: input.locationId,
      caughtAt: nowMs,
    });

    const expGained = calculateCatchExp({
      species,
      weightKg: input.weightKg,
      quality: finalQuality,
      isFirstCatch,
    });
    const levelRes = this.progression.addPlayerExp(expGained);
    this.progression.addSkillExp('fishing', Math.max(10, Math.round(expGained * 0.45)));
    this.progression.addSkillExp('fighting', Math.max(8, Math.round(expGained * 0.35)));
    this.progression.addSkillExp('equipment', Math.max(5, Math.round(expGained * 0.2)));

    this.equipment.applyCatchDurabilityWear(this.inventory, {
      fishWeightKg: input.weightKg,
      equipmentSkillLevel: this.progression.getSkill('equipment').level,
      fightingSkillLevel: this.progression.getSkill('fighting').level,
    });
    this.equipment.consumeEquippedLureIfNeeded(this.inventory);

    const updatedQuestIds = this.quests.recordEvent(
      {
        type: 'catch',
        speciesId: input.speciesId,
        weightKg: input.weightKg,
        locationId: input.locationId,
      },
      this.progression.getLevel(),
      nowMs,
    );
    if (quickSold) {
      const sellQuestUpdates = this.quests.recordEvent(
        { type: 'sell_fish', count: 1, earnedJpy: quickSellEarnedJpy },
        this.progression.getLevel(),
        nowMs,
      );
      for (const id of sellQuestUpdates) {
        if (!updatedQuestIds.includes(id)) updatedQuestIds.push(id);
      }
    }

    const unlockedAchievements = this.applyAchievements(nowMs);

    this.emitExpGained(expGained);
    this.emitQuestUpdates(updatedQuestIds);

    return {
      ok: true,
      data: {
        catchId: input.catchId,
        keptInBag,
        quickSold,
        released,
        bagFull,
        finalQuality,
        estimatedValueJpy,
        quickSellEarnedJpy,
        expGained,
        leveledUp: levelRes.leveledUp,
        newLevel: levelRes.newLevel,
        isFirstDiscovery: recordRes.isFirstDiscovery,
        isNewSpeciesRecord: recordRes.isNewSpeciesRecord,
        isNewOverallWeightRecord: recordRes.isNewOverallWeightRecord,
        unlockedAchievements,
        updatedQuestIds,
        fishUid,
      },
    };
  }

  public sellFishToMarket(uid: string) {
    const res = this.market.sellSingleFish({
      uid,
      wallet: this.wallet,
      inventory: this.inventory,
      businessSkillLevel: this.progression.getSkill('business').level,
    });
    if (res.ok && res.data) {
      this.progression.recordFishSale(1, res.data.totalEarnedJpy);
      this.progression.addSkillExp('business', Math.max(8, Math.round(res.data.totalEarnedJpy / 120)));
      const updated = this.quests.recordEvent(
        { type: 'sell_fish', count: 1, earnedJpy: res.data.totalEarnedJpy },
        this.progression.getLevel(),
      );
      this.applyAchievements();
      this.emitCurrencyChanged(res.data.totalEarnedJpy, 'market_sell');
      this.emitQuestUpdates(updated);
    }
    return res;
  }

  public sellAllFishToMarket() {
    const res = this.market.sellAllFish({
      wallet: this.wallet,
      inventory: this.inventory,
      businessSkillLevel: this.progression.getSkill('business').level,
    });
    if (res.ok && res.data) {
      const count = res.data.soldFish.length;
      this.progression.recordFishSale(count, res.data.totalEarnedJpy);
      this.progression.addSkillExp('business', Math.max(10, Math.round(res.data.totalEarnedJpy / 100)));
      const updated = this.quests.recordEvent(
        { type: 'sell_fish', count, earnedJpy: res.data.totalEarnedJpy },
        this.progression.getLevel(),
      );
      this.applyAchievements();
      this.emitCurrencyChanged(res.data.totalEarnedJpy, 'market_sell_all');
      this.emitQuestUpdates(updated);
    }
    return res;
  }

  public buyGearFromShop(defId: string, quantity = 1) {
    const res = this.shop.buyGear({
      defId,
      quantity,
      playerLevel: this.progression.getLevel(),
      wallet: this.wallet,
      inventory: this.inventory,
      extraTackleBoxSlots: this.equipment.getExtraGearBagSlots(this.inventory),
    });
    if (res.ok && res.data) {
      this.progression.recordSpend(res.data.totalCostJpy);
      this.progression.addSkillExp('equipment', 12);
      const updated = this.quests.recordEvent(
        { type: 'buy_gear', gearCategory: res.data.purchased.category, count: quantity },
        this.progression.getLevel(),
      );
      this.emitCurrencyChanged(-res.data.totalCostJpy, `buy:${defId}`);
      this.emitQuestUpdates(updated);
    }
    return res;
  }

  public sellGearToShop(uid: string, quantity = 1) {
    const res = this.shop.sellGear({
      uid,
      quantity,
      wallet: this.wallet,
      inventory: this.inventory,
      equipment: this.equipment,
    });
    if (res.ok && res.data && res.data.resaleJpy > 0) {
      this.emitCurrencyChanged(res.data.resaleJpy, `sell_gear:${res.data.defId}`);
    }
    return res;
  }

  public repairGearInShop(uid: string) {
    const res = this.shop.repairGear({
      uid,
      businessSkillLevel: this.progression.getSkill('business').level,
      wallet: this.wallet,
      inventory: this.inventory,
    });
    if (res.ok && res.data && res.data.costJpy > 0) {
      this.progression.recordSpend(res.data.costJpy);
      this.progression.addSkillExp('equipment', 10);
      this.emitCurrencyChanged(-res.data.costJpy, `repair:${uid}`);
    }
    return res;
  }

  public equipGear(uid: string, activeFishingPhase?: string) {
    if (
      activeFishingPhase &&
      activeFishingPhase !== 'Idle' &&
      activeFishingPhase !== 'Preparing' &&
      activeFishingPhase !== 'Success' &&
      activeFishingPhase !== 'Failed'
    ) {
      return {
        ok: false,
        errorCode: 'SWAP_BLOCKED_WHILE_FISHING',
        errorVi: 'Không thể thay đổi ngư cụ khi đang quăng mồi hoặc đấu cá!',
      };
    }
    const res = this.equipment.equip(uid, this.inventory);
    if (res.ok) {
      const inst = this.inventory.getGearByUid(uid);
      if (inst) {
        const updated = this.quests.recordEvent(
          { type: 'equip_gear', gearCategory: inst.category },
          this.progression.getLevel(),
        );
        this.emitQuestUpdates(updated);
      }
    }
    return res;
  }

  public fulfillOrder(orderId: string) {
    const res = this.orders.fulfillOrder({
      orderId,
      playerLevel: this.progression.getLevel(),
      businessSkillLevel: this.progression.getSkill('business').level,
      wallet: this.wallet,
      inventory: this.inventory,
    });
    if (res.ok && res.data) {
      this.progression.recordOrderCompleted(res.data.rewardJpy);
      this.progression.addPlayerExp(res.data.rewardExp);
      this.progression.addSkillExp('business', Math.max(15, Math.round(res.data.rewardExp * 0.4)));
      const updated = this.quests.recordEvent(
        { type: 'complete_order', count: 1, earnedJpy: res.data.rewardJpy },
        this.progression.getLevel(),
      );
      this.applyAchievements();
      this.emitCurrencyChanged(res.data.rewardJpy, `order:${orderId}`);
      this.emitExpGained(res.data.rewardExp);
      this.emitQuestUpdates(updated);
    }
    return res;
  }

  public claimQuestReward(questId: string) {
    const res = this.quests.claimReward(questId, this.progression.getLevel());
    if (!res.ok || !res.data) return res;

    const { rewards } = res.data;
    if (rewards.moneyJpy > 0) {
      this.wallet.credit(rewards.moneyJpy, `quest:${questId}`);
      this.emitCurrencyChanged(rewards.moneyJpy, `quest:${questId}`);
    }
    if (rewards.exp > 0) {
      this.progression.addPlayerExp(rewards.exp);
      this.emitExpGained(rewards.exp);
    }
    if (rewards.items) {
      const extraSlots = this.equipment.getExtraGearBagSlots(this.inventory);
      for (const item of rewards.items) {
        this.inventory.addGear(item.defId, item.quantity, { extraTackleBoxSlots: extraSlots });
      }
    }
    if (rewards.unlockLocationId) {
      this.progression.unlockLocation(rewards.unlockLocationId);
    }

    this.quests.refreshAvailability(this.progression.getLevel());
    this.applyAchievements();
    this.emitQuestUpdates([questId, ...res.data.newlyActivatedQuestIds]);
    return res;
  }

  public unlockLocationWithFee(locationId: LocationId): OperationResult<LocationId> {
    if (this.progression.isLocationUnlocked(locationId)) {
      return {
        ok: false,
        errorCode: 'ALREADY_UNLOCKED',
        errorVi: 'Khu vực này đã được mở khóa.',
      };
    }
    const loc = getLocationById(locationId);
    if (this.progression.getLevel() < loc.unlockLevel) {
      return {
        ok: false,
        errorCode: 'LEVEL_LOCKED',
        errorVi: `Cần đạt cấp ${loc.unlockLevel} để mở khóa ${loc.nameVi}.`,
      };
    }
    if (loc.unlockCostJpy > 0) {
      const debit = this.wallet.debit(loc.unlockCostJpy, `unlock_location:${locationId}`);
      if (!debit.ok) {
        return {
          ok: false,
          errorCode: debit.errorCode,
          errorVi: debit.errorVi,
        };
      }
      this.progression.recordSpend(loc.unlockCostJpy);
      this.emitCurrencyChanged(-loc.unlockCostJpy, `unlock_location:${locationId}`);
    }
    this.progression.unlockLocation(locationId);
    this.applyAchievements();
    return { ok: true, data: locationId };
  }

  public travelToLocation(locationId: LocationId): OperationResult<LocationId> {
    if (!this.progression.isLocationUnlocked(locationId)) {
      const loc = getLocationById(locationId);
      return {
        ok: false,
        errorCode: 'LOCATION_LOCKED',
        errorVi: `${loc.nameVi} chưa được mở khóa.`,
      };
    }
    this.currentLocationId = locationId;
    const updated = this.quests.recordEvent(
      { type: 'visit_location', locationId },
      this.progression.getLevel(),
    );
    this.emitQuestUpdates(updated);
    this.eventBus?.emit('world:locationChanged', { locationId });
    return { ok: true, data: locationId };
  }

  public talkToNpc(npcId: string) {
    const view = this.npcs.buildInteractionView({
      npcId,
      playerLevel: this.progression.getLevel(),
      quests: this.quests,
    });
    if (!view) return undefined;

    const updated = this.quests.recordEvent(
      { type: 'talk_npc', npcId },
      this.progression.getLevel(),
    );
    this.emitQuestUpdates(updated);
    return view;
  }

  public advanceDay(newDayIndex: number): void {
    this.market.rollNewDay(newDayIndex);
  }

  public getSkillLevel(skillId: SkillId): number {
    return this.progression.getSkill(skillId).level;
  }

  private applyAchievements(nowMs = Date.now()): UnlockedAchievementGrant[] {
    const grants = this.progression.evaluateAndClaimAchievements(nowMs);
    for (const grant of grants) {
      if (grant.rewardJpy > 0) {
        this.wallet.credit(grant.rewardJpy, `achievement:${grant.achievementId}`, nowMs);
        this.emitCurrencyChanged(grant.rewardJpy, `achievement:${grant.achievementId}`);
      }
      if (grant.rewardExp > 0) {
        this.progression.addPlayerExp(grant.rewardExp);
        this.emitExpGained(grant.rewardExp);
      }
    }
    return grants;
  }

  private emitCurrencyChanged(deltaJpy: number, reason: string): void {
    this.eventBus?.emit('rpg:currencyChanged', {
      balanceJpy: this.wallet.getBalance(),
      deltaJpy,
      reason,
    });
  }

  private emitExpGained(amount: number): void {
    this.eventBus?.emit('rpg:expGained', {
      amount,
      totalExp: this.progression.getTotalExp(),
      level: this.progression.getLevel(),
    });
  }

  private emitQuestUpdates(questIds: string[]): void {
    for (const questId of questIds) {
      const st = this.quests.getQuestState(questId);
      if (st) {
        this.eventBus?.emit('rpg:questUpdated', { questId, status: st.status });
      }
    }
  }
}
