import type { LocationId } from '@/data/types';
import type { RpgHydrationData } from '@/rpg/RpgGameStore';

export const CURRENT_SAVE_VERSION = 1;

export type SaveSlotKey = 'main' | 'autosave' | 'backup';

export interface SaveDataV1 {
  version: 1;
  savedAt: number;
  checksum: string;
  payload: RpgHydrationData;
}

export interface SaveValidationResult {
  valid: boolean;
  errors: string[];
  saveData?: SaveDataV1;
}

export interface SaveLoadResult {
  ok: boolean;
  saveData?: SaveDataV1;
  recoveredFrom?: SaveSlotKey;
  errorCode?: string;
  errorVi?: string;
}

export interface SaveOperationResult {
  ok: boolean;
  slot?: SaveSlotKey;
  timestamp?: number;
  errorCode?: string;
  errorVi?: string;
}

export interface ResetConfirmationRequest {
  token: string;
  warningMessageVi: string;
  issuedAt: number;
}

export interface SavePreviewData {
  exists: boolean;
  playerName?: string;
  level: number;
  titleVi: string;
  balanceJpy: number;
  locationId: LocationId;
  totalCaught: number;
  savedAtTimestamp: number;
}
