import { migrateSaveData, validateSaveData } from './SaveSchema';
import type { SaveLoadResult, SaveOperationResult, SaveSlotKey } from './types';

const DB_NAME = 'FishingWorldDB';
const DB_VERSION = 1;
const STORE_SAVES = 'saves';

/**
 * Pure IndexedDB persistence adapter with atomic validation, backup rotation,
 * and automatic fallback recovery. Accepts an injectable IDBFactory for Vitest.
 */
export class SaveStorage {
  private readonly idbFactory: IDBFactory | null;

  constructor(idbFactory?: IDBFactory | null) {
    this.idbFactory =
      idbFactory !== undefined
        ? idbFactory
        : typeof globalThis !== 'undefined' && 'indexedDB' in globalThis
          ? globalThis.indexedDB
          : null;
  }

  public isAvailable(): boolean {
    return this.idbFactory !== null;
  }

  private openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      if (!this.idbFactory) {
        reject(new Error('IndexedDB is not available in this environment.'));
        return;
      }
      const req = this.idbFactory.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_SAVES)) {
          db.createObjectStore(STORE_SAVES);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB.'));
    });
  }

  public async readRawSlot(slot: SaveSlotKey): Promise<unknown | undefined> {
    if (!this.idbFactory) return undefined;
    const db = await this.openDb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_SAVES, 'readonly');
        const store = tx.objectStore(STORE_SAVES);
        const req = store.get(slot);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed.'));
      });
    } finally {
      db.close();
    }
  }

  public async writeRawSlotUnsafe(slot: SaveSlotKey, value: unknown): Promise<void> {
    if (!this.idbFactory) {
      throw new Error('IndexedDB unavailable.');
    }
    const db = await this.openDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_SAVES, 'readwrite');
        const store = tx.objectStore(STORE_SAVES);
        store.put(value, slot);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed.'));
      });
    } finally {
      db.close();
    }
  }

  /**
   * Safely writes a validated SaveDataV1 into the target slot.
   * NEVER overwrites an existing valid save with corrupt data, and rotates the
   * previous valid `main` save into `backup` before updating `main`.
   */
  public async writeValidatedSave(
    slot: SaveSlotKey,
    candidate: unknown,
  ): Promise<SaveOperationResult> {
    if (!this.idbFactory) {
      return {
        ok: false,
        errorCode: 'IDB_UNAVAILABLE',
        errorVi: 'Trình duyệt không hỗ trợ IndexedDB.',
      };
    }

    const migrated = migrateSaveData(candidate);
    if (!migrated.ok) {
      return {
        ok: false,
        errorCode: 'CORRUPT_SAVE_REJECTED',
        errorVi: `Từ chối ghi dữ liệu lỗi: ${migrated.error ?? 'Không hợp lệ'}`,
      };
    }

    const validation = validateSaveData(migrated.data);
    if (!validation.valid || !validation.saveData) {
      return {
        ok: false,
        errorCode: 'CORRUPT_SAVE_REJECTED',
        errorVi: `Dữ liệu lưu không hợp lệ (${validation.errors[0] ?? 'unknown'}). Không ghi đè file lưu cũ.`,
      };
    }

    const validSave = validation.saveData;

    // Rotate current valid main save to backup before overwriting main
    if (slot === 'main') {
      try {
        const existingMain = await this.readRawSlot('main');
        if (existingMain !== undefined) {
          const existingCheck = validateSaveData(existingMain);
          if (existingCheck.valid && existingCheck.saveData) {
            await this.writeRawSlotUnsafe('backup', existingCheck.saveData);
          }
        }
      } catch {
        // Backup rotation best-effort if existing slot was unreadable
      }
    }

    await this.writeRawSlotUnsafe(slot, validSave);
    return {
      ok: true,
      slot,
      timestamp: validSave.savedAt,
    };
  }

  public async loadSlot(slot: SaveSlotKey): Promise<SaveLoadResult> {
    if (!this.idbFactory) {
      return {
        ok: false,
        errorCode: 'IDB_UNAVAILABLE',
        errorVi: 'IndexedDB không khả dụng.',
      };
    }

    let raw: unknown;
    try {
      raw = await this.readRawSlot(slot);
    } catch {
      return {
        ok: false,
        errorCode: 'IDB_READ_ERROR',
        errorVi: 'Lỗi đọc dữ liệu lưu từ IndexedDB.',
      };
    }

    if (raw === undefined || raw === null) {
      return {
        ok: false,
        errorCode: 'SAVE_NOT_FOUND',
        errorVi: 'Không tìm thấy bản lưu.',
      };
    }

    const migrated = migrateSaveData(raw);
    if (!migrated.ok) {
      return {
        ok: false,
        errorCode: 'CORRUPT_SAVE',
        errorVi: `Bản lưu bị hỏng: ${migrated.error ?? 'unknown'}`,
      };
    }

    const validation = validateSaveData(migrated.data);
    if (!validation.valid || !validation.saveData) {
      return {
        ok: false,
        errorCode: 'CORRUPT_SAVE',
        errorVi: `Bản lưu không hợp lệ: ${validation.errors[0] ?? 'corrupt'}`,
      };
    }

    return {
      ok: true,
      saveData: validation.saveData,
    };
  }

  /**
   * Attempts to load preferred slot (default 'main'), automatically falling back
   * to 'autosave' and 'backup' if the primary slot is corrupted or missing.
   */
  public async loadWithRecovery(preferredSlot: SaveSlotKey = 'main'): Promise<SaveLoadResult> {
    const order: SaveSlotKey[] =
      preferredSlot === 'main'
        ? ['main', 'autosave', 'backup']
        : preferredSlot === 'autosave'
          ? ['autosave', 'main', 'backup']
          : ['backup', 'main', 'autosave'];

    let sawCorruption = false;
    for (let i = 0; i < order.length; i++) {
      const slot = order[i]!;
      const res = await this.loadSlot(slot);
      if (res.ok && res.saveData) {
        return {
          ok: true,
          saveData: res.saveData,
          recoveredFrom: i > 0 && sawCorruption ? slot : undefined,
        };
      }
      if (res.errorCode === 'CORRUPT_SAVE') {
        sawCorruption = true;
      }
    }

    return {
      ok: false,
      errorCode: sawCorruption ? 'ALL_SAVES_CORRUPT' : 'NO_SAVE_FOUND',
      errorVi: sawCorruption
        ? 'Tất cả bản lưu đều bị hỏng và không thể khôi phục.'
        : 'Chưa có dữ liệu lưu nào.',
    };
  }

  public async clearAllSaves(): Promise<void> {
    if (!this.idbFactory) return;
    const db = await this.openDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_SAVES, 'readwrite');
        const store = tx.objectStore(STORE_SAVES);
        store.clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to clear saves.'));
      });
    } finally {
      db.close();
    }
  }
}
