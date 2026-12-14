import { getLevelTier } from '@/data';
import type { EventBus } from '@/core/EventBus';
import { RpgGameStore } from '@/rpg/RpgGameStore';
import { createSignedSaveData, migrateSaveData, validateSaveData } from './SaveSchema';
import { SaveStorage } from './SaveStorage';
import type {
  ResetConfirmationRequest,
  SaveDataV1,
  SaveLoadResult,
  SaveOperationResult,
  SavePreviewData,
  SaveSlotKey,
} from './types';

/**
 * High-level Persistence & Recovery Manager:
 * Save, Autosave, Load with Backup Recovery, JSON Export/Import with strict validation,
 * and Reset Protection requiring explicit confirmation.
 */
export class SaveManager {
  public readonly storage: SaveStorage;
  private pendingResetToken: string | null = null;
  private resetSeq = 1;

  constructor(options?: { idbFactory?: IDBFactory | null }) {
    this.storage = new SaveStorage(options?.idbFactory);
  }

  public buildSaveData(store: RpgGameStore, savedAt = Date.now()): SaveDataV1 {
    return createSignedSaveData(store.toHydrationData(), savedAt);
  }

  public async saveGame(
    store: RpgGameStore,
    slot: SaveSlotKey = 'main',
    eventBus?: EventBus | null,
  ): Promise<SaveOperationResult> {
    const saveData = this.buildSaveData(store);
    const res = await this.storage.writeValidatedSave(slot, saveData);
    if (res.ok) {
      eventBus?.emit('save:completed', {
        slot,
        timestamp: res.timestamp ?? saveData.savedAt,
      });
    }
    return res;
  }

  public async autosave(
    store: RpgGameStore,
    eventBus?: EventBus | null,
  ): Promise<SaveOperationResult> {
    return this.saveGame(store, 'autosave', eventBus);
  }

  public async loadGame(
    preferredSlot: SaveSlotKey = 'main',
    eventBus?: EventBus | null,
  ): Promise<{
    result: SaveLoadResult;
    store?: RpgGameStore;
  }> {
    const result = await this.storage.loadWithRecovery(preferredSlot);
    if (!result.ok || !result.saveData) {
      return { result };
    }
    const store = RpgGameStore.fromHydrationData(result.saveData.payload, eventBus);
    return { result, store };
  }

  public exportJson(store: RpgGameStore): string {
    const saveData = this.buildSaveData(store);
    return JSON.stringify(saveData, null, 2);
  }

  public validateImportedJson(jsonString: string): {
    ok: boolean;
    saveData?: SaveDataV1;
    errorVi?: string;
  } {
    if (typeof jsonString !== 'string' || jsonString.trim().length === 0) {
      return { ok: false, errorVi: 'Nội dung JSON nhập vào đang trống.' };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonString);
    } catch {
      return {
        ok: false,
        errorVi: 'Tệp JSON không đúng cú pháp, không thể nhập dữ liệu.',
      };
    }

    const migrated = migrateSaveData(parsed);
    if (!migrated.ok) {
      return {
        ok: false,
        errorVi: `Phiên bản hoặc cấu trúc file lưu không hợp lệ: ${migrated.error ?? 'unknown'}`,
      };
    }

    const validation = validateSaveData(migrated.data);
    if (!validation.valid || !validation.saveData) {
      return {
        ok: false,
        errorVi: `Dữ liệu nhập vào bị lỗi hoặc không hợp lệ: ${validation.errors[0] ?? 'corrupt'}`,
      };
    }

    return { ok: true, saveData: validation.saveData };
  }

  /**
   * Validates imported JSON completely BEFORE writing to IndexedDB or hydrating store.
   * Never overwrites existing valid save data if imported JSON is invalid or corrupt.
   */
  public async importJson(
    jsonString: string,
    options?: { writeToSlot?: SaveSlotKey; eventBus?: EventBus | null },
  ): Promise<{
    ok: boolean;
    store?: RpgGameStore;
    saveData?: SaveDataV1;
    errorVi?: string;
  }> {
    const checked = this.validateImportedJson(jsonString);
    if (!checked.ok || !checked.saveData) {
      return { ok: false, errorVi: checked.errorVi };
    }

    const slot = options?.writeToSlot ?? 'main';
    if (this.storage.isAvailable()) {
      const writeRes = await this.storage.writeValidatedSave(slot, checked.saveData);
      if (!writeRes.ok) {
        return { ok: false, errorVi: writeRes.errorVi };
      }
    }

    const store = RpgGameStore.fromHydrationData(checked.saveData.payload, options?.eventBus);
    return { ok: true, store, saveData: checked.saveData };
  }

  public requestResetConfirmation(): ResetConfirmationRequest {
    const token = `reset_confirm_${Date.now().toString(36)}_${this.resetSeq++}`;
    this.pendingResetToken = token;
    return {
      token,
      issuedAt: Date.now(),
      warningMessageVi:
        'Cảnh báo: Đặt lại dữ liệu sẽ xóa toàn bộ tiền JPY, cá, ngư cụ, nhiệm vụ và thành tựu hiện tại. Hành động này không thể hoàn tác!',
    };
  }

  public async resetSaveData(confirmation: {
    confirmed: boolean;
    token?: string;
  }): Promise<SaveOperationResult> {
    if (!confirmation.confirmed) {
      return {
        ok: false,
        errorCode: 'RESET_NOT_CONFIRMED',
        errorVi:
          'Cảnh báo: Cần xác nhận rõ ràng trước khi xóa dữ liệu lưu. Dữ liệu hiện tại vẫn được giữ nguyên.',
      };
    }

    if (this.pendingResetToken && confirmation.token !== this.pendingResetToken) {
      return {
        ok: false,
        errorCode: 'INVALID_RESET_TOKEN',
        errorVi: 'Mã xác nhận đặt lại dữ liệu không khớp.',
      };
    }

    this.pendingResetToken = null;
    await this.storage.clearAllSaves();
    return { ok: true, timestamp: Date.now() };
  }

  public async getSavePreview(): Promise<SavePreviewData> {
    const res = await this.storage.loadWithRecovery('main');
    if (!res.ok || !res.saveData) {
      return {
        exists: false,
        level: 1,
        titleVi: getLevelTier(1).nameVi,
        balanceJpy: 0,
        locationId: 'blue_harbor',
        totalCaught: 0,
        savedAtTimestamp: 0,
      };
    }

    const p = res.saveData.payload;
    return {
      exists: true,
      playerName: p.playerName,
      level: p.progression.level,
      titleVi: getLevelTier(p.progression.level).nameVi,
      balanceJpy: p.wallet.balanceJpy,
      locationId: p.currentLocationId,
      totalCaught: p.progression.statistics.totalCatches,
      savedAtTimestamp: res.saveData.savedAt,
    };
  }
}
