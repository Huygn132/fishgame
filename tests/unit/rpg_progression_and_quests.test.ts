import { describe, expect, it } from 'vitest';
import { BALANCE_CONFIG } from '@/data';
import { RpgGameStore } from '@/rpg/RpgGameStore';

describe('RPG Progression, Skills, Encyclopedia, Records, Quests & NPCs', () => {
  it('supports Lv1-100 progression curve, 5 skills Lv1-50, and level tiers', () => {
    const store = RpgGameStore.createNewGame();

    expect(store.progression.getTier().id).toBe('amateur');
    const lvRes = store.progression.addPlayerExp(50000);
    expect(lvRes.leveledUp).toBe(true);
    expect(store.progression.getLevel()).toBeGreaterThan(10);
    expect(store.progression.getLevel()).toBeLessThanOrEqual(BALANCE_CONFIG.maxPlayerLevel);

    // Cap cleanly at Lv100
    store.progression.addPlayerExp(100_000_000);
    expect(store.progression.getLevel()).toBe(100);
    expect(store.progression.getTier().id).toBe('legendary_angler');
    expect(store.progression.getExp()).toBe(0);

    // 5 skills cap cleanly at maxSkillLevel (50)
    const skillIds = ['fishing', 'casting', 'fighting', 'equipment', 'business'] as const;
    for (const sid of skillIds) {
      store.progression.addSkillExp(sid, 10_000_000);
      expect(store.progression.getSkill(sid).level).toBe(BALANCE_CONFIG.maxSkillLevel);
    }
  });

  it('tracks Fish Encyclopedia, Personal Records, Achievements (single-grant), and Cooler upgrade', () => {
    const store = RpgGameStore.createNewGame();

    // Equip cooler -> normal catch should preserve as fresh
    const coolerUid = store.inventory.addGear('support_cooler_basic', 1).data!.uid;
    store.equipment.equip(coolerUid, store.inventory);

    const first = store.processCatch({
      catchId: 'rec_1',
      speciesId: 'seabass',
      weightKg: 3.2,
      lengthCm: 65,
      quality: 'normal',
      locationId: 'blue_harbor',
    });
    expect(first.ok).toBe(true);
    expect(first.data!.finalQuality).toBe('fresh');
    expect(first.data!.isFirstDiscovery).toBe(true);
    expect(first.data!.isNewOverallWeightRecord).toBe(true);
    expect(
      first.data!.unlockedAchievements.some((a) => a.achievementId === 'ach_first_catch'),
    ).toBe(true);

    // Second catch of same species heavier -> new species & overall record, achievement NOT re-granted
    const second = store.processCatch({
      catchId: 'rec_2',
      speciesId: 'seabass',
      weightKg: 5.4,
      lengthCm: 79,
      quality: 'trophy',
      locationId: 'blue_harbor',
    });
    expect(second.data!.isFirstDiscovery).toBe(false);
    expect(second.data!.isNewSpeciesRecord).toBe(true);
    expect(second.data!.isNewOverallWeightRecord).toBe(true);
    expect(
      second.data!.unlockedAchievements.some((a) => a.achievementId === 'ach_first_catch'),
    ).toBe(false);

    const entry = store.progression.getEncyclopediaEntry('seabass');
    expect(entry.catchCount).toBe(2);
    expect(entry.bestWeightKg).toBe(5.4);
    expect(entry.bestLengthCm).toBe(79);
    expect(entry.bestQuality).toBe('trophy');
    expect(store.progression.getPersonalRecords().heaviestCatch?.weightKg).toBe(5.4);
  });

  it('advances data-driven quests, enforces prerequisites, and blocks double-claiming rewards', () => {
    const store = RpgGameStore.createNewGame();

    const q1 = store.quests.getQuestState('q_tut_first_cast')!;
    expect(q1.status).toBe('active');
    expect(store.quests.getQuestState('q_tut_first_market')!.status).toBe('locked');

    // Cannot claim incomplete quest
    expect(store.claimQuestReward('q_tut_first_cast').ok).toBe(false);

    // Complete cast + 2 catches
    store.recordCast();
    store.processCatch({
      catchId: 'q_c1',
      speciesId: 'aji',
      weightKg: 0.3,
      lengthCm: 22,
      quality: 'normal',
      locationId: 'blue_harbor',
    });
    store.processCatch({
      catchId: 'q_c2',
      speciesId: 'iwashi',
      weightKg: 0.12,
      lengthCm: 18,
      quality: 'normal',
      locationId: 'blue_harbor',
    });

    expect(store.quests.getQuestState('q_tut_first_cast')!.status).toBe('completed_unclaimed');

    // NPC interaction sees turn-in quest
    const npcView = store.talkToNpc('npc_kenji');
    expect(npcView?.turnInQuests.some((q) => q.def.id === 'q_tut_first_cast')).toBe(true);

    // Claim reward once -> succeeds, unlocks q_tut_first_market
    const balBefore = store.wallet.getBalance();
    const claim1 = store.claimQuestReward('q_tut_first_cast');
    expect(claim1.ok).toBe(true);
    expect(store.wallet.getBalance()).toBe(balBefore + 1200);
    expect(store.quests.getQuestState('q_tut_first_cast')!.status).toBe('claimed');
    expect(store.quests.getQuestState('q_tut_first_market')!.status).toBe('active');

    // Attempt double-claim -> strictly rejected!
    const claim2 = store.claimQuestReward('q_tut_first_cast');
    expect(claim2.ok).toBe(false);
    expect(claim2.errorCode).toBe('QUEST_ALREADY_CLAIMED');
    expect(store.wallet.getBalance()).toBe(balBefore + 1200);
  });

  it('gates locked maps until unlocked via fee or quest', () => {
    const store = RpgGameStore.createNewGame();
    expect(store.travelToLocation('silver_river').ok).toBe(false);

    // Give player level >= 8 and 10,000 JPY, unlock Silver River
    store.progression.addPlayerExp(25000);
    expect(store.progression.getLevel()).toBeGreaterThanOrEqual(8);
    store.wallet.credit(10000, 'test_grant');
    const unlockRes = store.unlockLocationWithFee('silver_river');
    expect(unlockRes.ok).toBe(true);
    expect(store.progression.isLocationUnlocked('silver_river')).toBe(true);
    expect(store.travelToLocation('silver_river').ok).toBe(true);
    expect(store.currentLocationId).toBe('silver_river');
  });
});
