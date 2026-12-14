import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { RpgGameStore } from '@/rpg/RpgGameStore';
import { SaveManager } from '@/save/SaveManager';
import { validateSaveData } from '@/save/SaveSchema';

describe('Save Persistence Edge Cases (Multi-Slot Corruption, Recovery, Strict Validation)', () => {
  it('recovers from autosave when main is corrupt, and fails safely when all slots are corrupt', async () => {
    const idb = new IDBFactory();
    const saveManager = new SaveManager({ idbFactory: idb });

    const store = RpgGameStore.createNewGame({ playerName: 'AutosaveSurvivor' });
    store.wallet.credit(3333, 'auto_earn');
    await saveManager.autosave(store);

    // Corrupt main directly
    await saveManager.storage.writeRawSlotUnsafe('main', { broken: 123 });

    const recovered = await saveManager.loadGame('main');
    expect(recovered.result.ok).toBe(true);
    expect(recovered.result.recoveredFrom).toBe('autosave');
    expect(recovered.store?.playerName).toBe('AutosaveSurvivor');
    expect(recovered.store?.wallet.getBalance()).toBe(5000 + 3333);

    // Corrupt autosave and backup too -> graceful ALL_SAVES_CORRUPT error
    await saveManager.storage.writeRawSlotUnsafe('autosave', 'not-an-object');
    await saveManager.storage.writeRawSlotUnsafe('backup', null);
    const failedAll = await saveManager.loadGame('main');
    expect(failedAll.result.ok).toBe(false);
    expect(failedAll.result.errorCode).toBe('ALL_SAVES_CORRUPT');
  });

  it('rejects every class of invalid/corrupt save payload in validateSaveData & importJson', async () => {
    const idb = new IDBFactory();
    const saveManager = new SaveManager({ idbFactory: idb });
    const store = RpgGameStore.createNewGame({ playerName: 'ValidPlayer' });
    await saveManager.saveGame(store, 'main');

    const base = JSON.parse(saveManager.exportJson(store));

    const mutations: Array<(obj: any) => void> = [
      (o) => { o.payload.progression.level = 0; },
      (o) => { o.payload.progression.level = 101; },
      (o) => { o.payload.progression.exp = -10; },
      (o) => { o.payload.wallet.balanceJpy = -1; },
      (o) => { o.payload.progression.unlockedLocations = ['silver_river']; }, // missing blue_harbor
      (o) => { o.payload.inventory.gearBag[0].quantity = 1.5; },
      (o) => { o.payload.inventory.gearBag[0].durability = -5; },
      (o) => { o.payload.inventory.gearBag[0].defId = 'nonexistent_rod'; },
      (o) => {
        o.payload.inventory.fishBag = [
          {
            uid: 'dup',
            speciesId: 'aji',
            weightKg: 0.3,
            lengthCm: 20,
            quality: 'normal',
            caughtAt: 1000,
            locationId: 'blue_harbor',
            sold: false,
          },
          {
            uid: 'dup',
            speciesId: 'saba',
            weightKg: 0.5,
            lengthCm: 30,
            quality: 'normal',
            caughtAt: 1001,
            locationId: 'blue_harbor',
            sold: false,
          },
        ];
      },
      (o) => {
        o.payload.inventory.fishBag = [
          {
            uid: 'bad_sp',
            speciesId: 'kraken_999',
            weightKg: 1,
            lengthCm: 10,
            quality: 'normal',
            caughtAt: 1000,
            locationId: 'blue_harbor',
            sold: false,
          },
        ];
      },
    ];

    for (const mutate of mutations) {
      const clone = structuredClone(base);
      mutate(clone);
      expect(validateSaveData(clone, { verifyChecksum: false }).valid).toBe(false);
      expect((await saveManager.importJson(JSON.stringify(clone))).ok).toBe(false);
    }

    // Valid main save remains untouched after all rejected imports
    const check = await saveManager.loadGame('main');
    expect(check.result.ok).toBe(true);
    expect(check.store?.playerName).toBe('ValidPlayer');
  });
});
