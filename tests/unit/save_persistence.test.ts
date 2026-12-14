import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { RpgGameStore } from '@/rpg/RpgGameStore';
import { CURRENT_SAVE_VERSION } from '@/save/types';
import { SaveManager } from '@/save/SaveManager';
import { validateSaveData } from '@/save/SaveSchema';

describe('Save System, IndexedDB Persistence, Migration, Validation & Recovery', () => {
  it('saves, autosaves, and loads lossless state via IndexedDB', async () => {
    const idb = new IDBFactory();
    const saveManager = new SaveManager({ idbFactory: idb });

    const store = RpgGameStore.createNewGame({ playerName: 'KenjiJr' });
    store.recordCast();
    store.processCatch({
      catchId: 'save_c1',
      speciesId: 'aji',
      weightKg: 0.55,
      lengthCm: 31,
      quality: 'trophy',
      locationId: 'blue_harbor',
    });
    store.wallet.credit(2500, 'bonus');

    const saveRes = await saveManager.saveGame(store, 'main');
    expect(saveRes.ok).toBe(true);

    const preview = await saveManager.getSavePreview();
    expect(preview.exists).toBe(true);
    expect(preview.playerName).toBe('KenjiJr');
    expect(preview.balanceJpy).toBe(store.wallet.getBalance());
    expect(preview.totalCaught).toBe(1);

    const loaded = await saveManager.loadGame('main');
    expect(loaded.result.ok).toBe(true);
    expect(loaded.store).toBeDefined();
    expect(loaded.store!.playerName).toBe('KenjiJr');
    expect(loaded.store!.wallet.getBalance()).toBe(store.wallet.getBalance());
    expect(loaded.store!.inventory.getUnsoldFish()).toHaveLength(1);
    expect(loaded.store!.inventory.hasProcessedCatchId('save_c1')).toBe(true);
    expect(loaded.store!.progression.getEncyclopediaEntry('aji').bestWeightKg).toBe(0.55);
  });

  it('rotates valid main save to backup and recovers when main save is corrupted', async () => {
    const idb = new IDBFactory();
    const saveManager = new SaveManager({ idbFactory: idb });

    // Save v1 state
    const store1 = RpgGameStore.createNewGame({ playerName: 'BackupHero' });
    store1.wallet.credit(1111, 's1');
    await saveManager.saveGame(store1, 'main');

    // Save v2 state -> rotates v1 into backup
    const store2 = RpgGameStore.createNewGame({ playerName: 'MainHero' });
    store2.wallet.credit(2222, 's2');
    await saveManager.saveGame(store2, 'main');

    // Corrupt 'main' slot directly in IndexedDB
    await saveManager.storage.writeRawSlotUnsafe('main', {
      version: CURRENT_SAVE_VERSION,
      savedAt: Date.now(),
      checksum: 'deadbeef00000000',
      payload: { corrupt: true },
    });

    // Load with recovery should automatically recover from backup!
    const recovered = await saveManager.loadGame('main');
    expect(recovered.result.ok).toBe(true);
    expect(recovered.result.recoveredFrom).toBe('backup');
    expect(recovered.store?.playerName).toBe('BackupHero');
    expect(recovered.store?.wallet.getBalance()).toBe(5000 + 1111);
  });

  it('never overwrites existing valid save with corrupt write or invalid imported JSON', async () => {
    const idb = new IDBFactory();
    const saveManager = new SaveManager({ idbFactory: idb });

    const validStore = RpgGameStore.createNewGame({ playerName: 'ProtectedAngler' });
    validStore.wallet.credit(9000, 'hard_work');
    await saveManager.saveGame(validStore, 'main');

    // Attempt direct corrupt write -> rejected, existing save untouched
    const badWrite = await saveManager.storage.writeValidatedSave('main', {
      version: 1,
      savedAt: Date.now(),
      checksum: 'bad',
      payload: { wallet: { balanceJpy: -500 } },
    });
    expect(badWrite.ok).toBe(false);

    // Attempt malformed JSON import -> rejected
    const badJson = await saveManager.importJson('{ invalid json !!!');
    expect(badJson.ok).toBe(false);

    // Attempt tampered checksum JSON import -> rejected
    const exported = saveManager.exportJson(validStore);
    const parsed = JSON.parse(exported);
    parsed.payload.wallet.balanceJpy = 999999999;
    const tampered = await saveManager.importJson(JSON.stringify(parsed));
    expect(tampered.ok).toBe(false);

    // Attempt negative quantity / unknown species import -> rejected
    const negParsed = JSON.parse(exported);
    negParsed.payload.inventory.gearBag[0].quantity = -5;
    expect(validateSaveData(negParsed, { verifyChecksum: false }).valid).toBe(false);

    // Verify original valid save is completely intact!
    const check = await saveManager.loadGame('main');
    expect(check.result.ok).toBe(true);
    expect(check.store!.playerName).toBe('ProtectedAngler');
    expect(check.store!.wallet.getBalance()).toBe(14000);

    // Valid exported JSON imports cleanly
    const goodImport = await saveManager.importJson(exported);
    expect(goodImport.ok).toBe(true);
    expect(goodImport.store?.wallet.getBalance()).toBe(14000);
  });

  it('migrates legacy v0 save data to v1 and rejects unsupported future versions', () => {
    const legacyV0 = {
      version: 0,
      savedAt: 1700000000000,
      playerName: 'OldSaveAngler',
      moneyJpy: 12345,
      level: 7,
      currentLocationId: 'blue_harbor',
    };

    const saveManager = new SaveManager({ idbFactory: null });
    const checkV0 = saveManager.validateImportedJson(JSON.stringify(legacyV0));
    expect(checkV0.ok).toBe(true);
    expect(checkV0.saveData?.version).toBe(1);
    expect(checkV0.saveData?.payload.playerName).toBe('OldSaveAngler');
    expect(checkV0.saveData?.payload.wallet.balanceJpy).toBe(12345);
    expect(checkV0.saveData?.payload.progression.level).toBe(7);

    const futureV99 = { version: 99, savedAt: Date.now(), payload: {} };
    expect(saveManager.validateImportedJson(JSON.stringify(futureV99)).ok).toBe(false);
  });

  it('requires explicit warning & confirmation before resetting save data', async () => {
    const idb = new IDBFactory();
    const saveManager = new SaveManager({ idbFactory: idb });

    const store = RpgGameStore.createNewGame({ playerName: 'KeepMe' });
    await saveManager.saveGame(store, 'main');

    // Unconfirmed reset must fail and preserve save
    const unconfirmed = await saveManager.resetSaveData({ confirmed: false });
    expect(unconfirmed.ok).toBe(false);
    expect((await saveManager.getSavePreview()).exists).toBe(true);

    // Request warning + token, wrong token must fail
    const req = saveManager.requestResetConfirmation();
    expect(req.warningMessageVi).toContain('Cảnh báo');
    const wrongToken = await saveManager.resetSaveData({ confirmed: true, token: 'wrong' });
    expect(wrongToken.ok).toBe(false);
    expect((await saveManager.getSavePreview()).exists).toBe(true);

    // Correct confirmation + token clears save
    const confirmed = await saveManager.resetSaveData({ confirmed: true, token: req.token });
    expect(confirmed.ok).toBe(true);
    expect((await saveManager.getSavePreview()).exists).toBe(false);
  });
});
