import type {
  FishingPhase,
  LocationId,
  TideState,
  WeatherType,
} from '@/core/GameEvents';

export type UIScreenId =
  | 'main_menu'
  | 'new_game'
  | 'continue'
  | 'settings'
  | 'pause'
  | 'exploration_hud'
  | 'fishing_hud'
  | 'inventory'
  | 'equipment'
  | 'shop'
  | 'fish_market'
  | 'quest_journal'
  | 'encyclopedia'
  | 'world_map'
  | 'profile_skills'
  | 'statistics'
  | 'achievements'
  | 'tutorial'
  | 'catch_result';

export type FishRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type RetrieveTechniqueId =
  | 'sink'
  | 'steady'
  | 'slow'
  | 'fast'
  | 'stop_and_go'
  | 'jigging'
  | 'twitching'
  | 'rod_lift';

export type ShadowQuality = 'low' | 'medium' | 'high';
export type RenderDistancePreset = 'near' | 'medium' | 'far';
export type ParticleDensityPreset = 'low' | 'medium' | 'high';

export interface GameSettings {
  shadowQuality: ShadowQuality;
  renderDistance: RenderDistancePreset;
  particleDensity: ParticleDensityPreset;
  pixelRatio: 1 | 1.5 | 2;
  showFps: boolean;
  masterVolume: number; // 0..1
  musicVolume: number; // 0..1
  ambientVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
}

export const DEFAULT_GAME_SETTINGS: GameSettings = {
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

export interface SavePreviewSummary {
  exists: boolean;
  playerName?: string;
  level: number;
  titleVi: string;
  balanceJpy: number;
  locationId: LocationId;
  totalCaught: number;
  savedAtTimestamp: number;
}

export interface ActiveQuestSummary {
  questId: string;
  titleVi: string;
  progressText: string;
}

export interface InteractionPromptState {
  visible: boolean;
  keyLabel: string;
  actionText: string;
  targetId?: string;
  targetType?: string;
}

export interface ExplorationHudState {
  playerLevel: number;
  expCurrent: number;
  expRequired: number;
  titleVi: string;
  locationId: LocationId;
  timeOfDayHours: number;
  weather: WeatherType;
  tide: TideState;
  windSpeedMps: number;
  windDirectionDeg: number;
  waterTempC: number;
  balanceJpy: number;
  activeQuest: ActiveQuestSummary | null;
  interactionPrompt: InteractionPromptState | null;
  canStartFishing: boolean;
  fps?: number;
}

export interface FishingHudTelemetry {
  phase: FishingPhase;
  castCharge: number; // 0..1
  castAngleDeg: number;
  distanceM: number;
  lureDepthM: number;
  waterDepthM: number;
  lineTensionRatio: number; // 0..1
  lineTensionKg: number;
  maxSafeTensionKg: number;
  fishStaminaRatio: number; // 0..1
  fishDistanceM: number;
  fishDepthM: number;
  dragRatio: number; // 0..1
  hookWindowRatio: number; // 0..1 remaining in FishBite
  lineConditionRatio: number; // 0..1
  leaderConditionRatio: number; // 0..1 (1 if no leader or full)
  hasLeader: boolean;
  rodDurabilityRatio: number; // 0..1
  reelDurabilityRatio: number; // 0..1
  lureNameVi: string;
  lureWeightG: number;
  retrieveSpeed: number; // 0..1
  technique: RetrieveTechniqueId;
  warningMessageVi?: string;
  requiresNet?: boolean;
  hasLandingNet?: boolean;
  weather: WeatherType;
  tide: TideState;
  windSpeedMps: number;
  timeOfDayHours: number;
}

export interface CatchResultViewModel {
  catchId: string;
  speciesId: string;
  nameVi: string;
  nameJp?: string;
  rarity: FishRarity;
  lengthCm: number;
  weightKg: number;
  qualityStars: 1 | 2 | 3 | 4 | 5;
  estimatedValueJpy: number;
  expGained: number;
  isNewRecord: boolean;
  isFirstDiscovery?: boolean;
  canQuickSell?: boolean;
  canRelease?: boolean;
}

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
}

export interface UIPanelRegistration {
  id: UIScreenId;
  labelVi: string;
  shortcut?: string;
  available: boolean;
  unavailableReasonVi?: string;
  onOpen: () => void;
}

export interface UIActionCallbacks {
  onNewGame?: () => void;
  onContinueGame?: () => void;
  onSaveGame?: () => Promise<boolean> | boolean;
  onResetSave?: () => Promise<boolean> | boolean;
  onReturnToMainMenu?: () => void;
  onPauseChanged?: (paused: boolean) => void;
  onSettingsChanged?: (settings: GameSettings) => void;
  onInteract?: (targetId?: string, targetType?: string) => void;
  onStartFishing?: () => void;
  onAdjustDrag?: (deltaRatio: number) => void;
  onHookSet?: () => void;
  onCutLine?: () => void;
  onCatchKeep?: (catchId: string) => void;
  onCatchQuickSell?: (catchId: string) => void;
  onCatchRelease?: (catchId: string) => void;
  onCatchClosed?: () => void;
  onOpenScreen?: (screenId: UIScreenId) => void;
}
