import '../styles/tokens.css';
import '../styles/base.css';
import '../styles/hud.css';
import '../styles/menus.css';
import '../styles/screens.css';

import type { EventBus } from '@/core/EventBus';
import { CatchResultModal } from './CatchResultModal';
import { ConfirmModal } from './ConfirmModal';
import { ExplorationHud } from './ExplorationHud';
import { FishingHud } from './FishingHud';
import { getLevelTitleVi } from './localeVi';
import { MainMenuScreen } from './MainMenuScreen';
import { PauseMenuModal } from './PauseMenuModal';
import { SettingsModal } from './SettingsModal';
import { ToastNotifications } from './ToastNotifications';
import { TooltipManager } from './TooltipManager';
import { TutorialModal } from './TutorialModal';
import {
  DEFAULT_GAME_SETTINGS,
  type CatchResultViewModel,
  type ConfirmDialogOptions,
  type ExplorationHudState,
  type FishingHudTelemetry,
  type GameSettings,
  type SavePreviewSummary,
  type UIActionCallbacks,
  type UIPanelRegistration,
  type UIScreenId,
} from './types';

export type UIMode = 'main_menu' | 'exploration' | 'fishing';

const DEFAULT_EXPLORATION_STATE: ExplorationHudState = {
  playerLevel: 1,
  expCurrent: 0,
  expRequired: 100,
  titleVi: 'Nghiệp dư',
  locationId: 'blue_harbor',
  timeOfDayHours: 8.5,
  weather: 'sunny',
  tide: 'rising',
  windSpeedMps: 2.2,
  windDirectionDeg: 45,
  waterTempC: 21,
  balanceJpy: 5000,
  activeQuest: null,
  interactionPrompt: null,
  canStartFishing: false,
};

const DEFAULT_PANEL_SLOTS: UIPanelRegistration[] = [
  {
    id: 'inventory',
    labelVi: 'Túi đồ',
    shortcut: 'I',
    available: false,
    unavailableReasonVi: 'Túi đồ cá & mồi đang được kết nối ở M2',
    onOpen: () => {},
  },
  {
    id: 'equipment',
    labelVi: 'Trang bị',
    shortcut: 'C',
    available: false,
    unavailableReasonVi: 'Trang bị cần/máy/dây đang được kết nối ở M2',
    onOpen: () => {},
  },
  {
    id: 'quest_journal',
    labelVi: 'Nhiệm vụ',
    shortcut: 'J',
    available: false,
    unavailableReasonVi: 'Nhật ký nhiệm vụ đang được kết nối ở M2/M3',
    onOpen: () => {},
  },
  {
    id: 'encyclopedia',
    labelVi: 'Bách khoa',
    shortcut: 'B',
    available: false,
    unavailableReasonVi: 'Bách khoa 24 loài cá mở khóa ở M3',
    onOpen: () => {},
  },
  {
    id: 'world_map',
    labelVi: 'Bản đồ',
    shortcut: 'M',
    available: false,
    unavailableReasonVi: 'Bản đồ 3 khu vực mở khóa ở M4',
    onOpen: () => {},
  },
];

export interface UIManagerOptions {
  root?: HTMLElement;
  events: EventBus;
  initialSettings?: Partial<GameSettings>;
  callbacks?: UIActionCallbacks;
}

/**
 * Central UI controller managing HUDs, Main Menu, Settings, Pause, Tutorial,
 * Catch Result, Confirmations, Toasts, Tooltips, and M2-M5 screen registrations.
 */
export class UIManager {
  private readonly root: HTMLElement;
  private readonly events: EventBus;
  private callbacks: UIActionCallbacks;
  private mode: UIMode = 'main_menu';

  private explorationState: ExplorationHudState = { ...DEFAULT_EXPLORATION_STATE };
  private settings: GameSettings;
  private readonly panelRegistry = new Map<UIScreenId, UIPanelRegistration>();
  private readonly unsubscribers: Array<() => void> = [];
  private externalModalHandlers: {
    isOpen: () => boolean;
    closeTop: () => boolean;
  } | null = null;

  private readonly tooltips: TooltipManager;
  private readonly toasts: ToastNotifications;
  private readonly confirmModal: ConfirmModal;
  private readonly mainMenu: MainMenuScreen;
  private readonly explorationHud: ExplorationHud;
  private readonly fishingHud: FishingHud;
  private readonly catchModal: CatchResultModal;
  private readonly settingsModal: SettingsModal;
  private readonly pauseModal: PauseMenuModal;
  private readonly tutorialModal: TutorialModal;

  constructor(options: UIManagerOptions) {
    const resolvedRoot = options.root ?? document.getElementById('ui-root');
    if (!resolvedRoot) {
      throw new Error('Missing #ui-root element for UIManager');
    }
    this.root = resolvedRoot;
    this.root.replaceChildren();

    this.events = options.events;
    this.callbacks = options.callbacks ?? {};
    this.settings = { ...DEFAULT_GAME_SETTINGS, ...options.initialSettings };

    this.tooltips = new TooltipManager(this.root);
    this.toasts = new ToastNotifications(this.root);
    this.confirmModal = new ConfirmModal(this.root);

    this.mainMenu = new MainMenuScreen(this.root, {
      onNewGame: () => this.handleNewGameRequest(),
      onContinue: () => this.handleContinueRequest(),
      onOpenTutorial: () => this.tutorialModal.open(),
      onOpenSettings: () => this.settingsModal.open(),
    });

    this.explorationHud = new ExplorationHud(this.root, {
      onInteract: (id, type) => this.callbacks.onInteract?.(id, type),
      onStartFishing: () => this.callbacks.onStartFishing?.(),
      onOpenPause: () => this.openPauseMenu(),
      onOpenTutorial: () => this.tutorialModal.open(),
      onOpenSettings: () => this.settingsModal.open(),
      onOpenPanel: (id) => this.openRegisteredPanel(id),
    });

    this.fishingHud = new FishingHud(this.root, {
      onAdjustDrag: (delta) => this.callbacks.onAdjustDrag?.(delta),
      onHookSet: () => this.callbacks.onHookSet?.(),
      onCutLine: () => this.handleCutLineRequest(),
      onExitFishing: () => {
        this.events.emit('player:interact', { targetId: 'exit_fishing', targetType: 'fishing' });
      },
    });

    this.catchModal = new CatchResultModal(this.root, {
      onKeep: (catchId) => {
        this.playUiSfx('menu_click');
        this.callbacks.onCatchKeep?.(catchId);
        this.callbacks.onCatchClosed?.();
        this.syncPauseState();
      },
      onQuickSell: (catchId) => {
        this.playUiSfx('menu_click');
        this.callbacks.onCatchQuickSell?.(catchId);
        this.callbacks.onCatchClosed?.();
        this.syncPauseState();
      },
      onRelease: (catchId) => {
        this.playUiSfx('menu_click');
        this.callbacks.onCatchRelease?.(catchId);
        this.callbacks.onCatchClosed?.();
        this.syncPauseState();
      },
    });

    this.settingsModal = new SettingsModal(this.root, this.settings, {
      onSettingsChanged: (next) => this.applySettings(next),
      onRequestResetSave: () => this.handleResetSaveRequest(),
      onClose: () => this.syncPauseState(),
    });

    this.pauseModal = new PauseMenuModal(this.root, {
      onResume: () => {
        this.pauseModal.close();
        this.syncPauseState();
      },
      onSaveGame: () => {
        void this.handleSaveGame();
      },
      onOpenSettings: () => {
        this.pauseModal.close();
        this.settingsModal.open();
      },
      onOpenTutorial: () => {
        this.pauseModal.close();
        this.tutorialModal.open();
      },
      onReturnToMainMenu: () => this.handleReturnToMainMenuRequest(),
    });

    this.tutorialModal = new TutorialModal(this.root, () => {
      this.syncPauseState();
    });

    this.registerPanels(DEFAULT_PANEL_SLOTS);
    this.pauseModal.setSaveEnabled(Boolean(this.callbacks.onSaveGame));
    this.settingsModal.setResetAvailable(Boolean(this.callbacks.onResetSave));

    this.bindEvents();
    window.addEventListener('keydown', this.handleKeyDown);

    this.setMode('main_menu');
    this.explorationHud.update(this.explorationState);
  }

  private bindEvents(): void {
    this.unsubscribers.push(
      this.events.on('ui:notification', (payload) => {
        this.toasts.push(payload.message, payload.level);
      }),
      this.events.on('world:environmentUpdated', (env) => {
        this.updateExplorationHud({
          timeOfDayHours: env.timeOfDayHours,
          weather: env.weather,
          tide: env.tide,
          windSpeedMps: env.windSpeed,
          windDirectionDeg: env.windDirectionDeg,
          waterTempC: env.waterTempC,
        });
      }),
      this.events.on('world:locationChanged', ({ locationId }) => {
        this.updateExplorationHud({ locationId });
      }),
      this.events.on('rpg:currencyChanged', ({ balanceJpy }) => {
        this.updateExplorationHud({ balanceJpy });
      }),
      this.events.on('rpg:expGained', ({ totalExp, level }) => {
        this.updateExplorationHud({
          playerLevel: level,
          expCurrent: totalExp,
          titleVi: getLevelTitleVi(level),
        });
      }),
      this.events.on('fishing:failed', ({ reason }) => {
        this.toasts.push(reason, 'warning');
      }),
    );
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') {
      return;
    }

    if (e.key === 'Escape') {
      if (this.confirmModal.isOpen) {
        this.confirmModal.cancel();
        return;
      }
      if (this.catchModal.isOpen) {
        return;
      }
      if (this.settingsModal.isOpen) {
        this.settingsModal.close();
        return;
      }
      if (this.tutorialModal.isOpen) {
        this.tutorialModal.close();
        return;
      }
      if (this.externalModalHandlers?.closeTop()) {
        this.syncPauseState();
        return;
      }
      if (this.pauseModal.isOpen) {
        this.pauseModal.close();
        this.syncPauseState();
        return;
      }
      if (this.mode !== 'main_menu') {
        this.openPauseMenu();
      }
      return;
    }

    if (e.key === 'h' || e.key === 'H') {
      if (!this.confirmModal.isOpen && !this.catchModal.isOpen) {
        if (this.tutorialModal.isOpen) {
          this.tutorialModal.close();
        } else {
          this.tutorialModal.open();
        }
      }
      return;
    }

    if (this.mode === 'exploration' && !this.hasBlockingModalOpen()) {
      const keyUpper = e.key.toUpperCase();
      for (const panel of this.panelRegistry.values()) {
        if (panel.shortcut?.toUpperCase() === keyUpper && panel.available) {
          this.openRegisteredPanel(panel.id);
          return;
        }
      }
    }
  };

  private hasBlockingModalOpen(): boolean {
    return (
      this.confirmModal.isOpen ||
      this.settingsModal.isOpen ||
      this.pauseModal.isOpen ||
      this.tutorialModal.isOpen ||
      this.catchModal.isOpen ||
      Boolean(this.externalModalHandlers?.isOpen())
    );
  }

  private syncPauseState(): void {
    const paused =
      this.mode === 'main_menu' ||
      this.pauseModal.isOpen ||
      this.settingsModal.isOpen ||
      this.tutorialModal.isOpen ||
      this.confirmModal.isOpen ||
      this.catchModal.isOpen ||
      Boolean(this.externalModalHandlers?.isOpen());
    this.callbacks.onPauseChanged?.(paused);
  }

  getRootElement(): HTMLElement {
    return this.root;
  }

  setExternalModalHandlers(handlers: {
    isOpen: () => boolean;
    closeTop: () => boolean;
  }): void {
    this.externalModalHandlers = handlers;
  }

  notifyPauseSync(): void {
    this.syncPauseState();
  }

  private handleNewGameRequest(): void {
    if (this.mainMenu.saveExists) {
      this.openConfirm({
        title: 'Bắt đầu trò chơi mới?',
        message:
          'Bạn đã có dữ liệu hành trình trước đó. Bắt đầu mới sẽ thay thế dữ liệu cũ sau khi lưu. Bạn có chắc chắn muốn bắt đầu lại từ Cảng Xanh không?',
        confirmLabel: 'Tạo hành trình mới',
        cancelLabel: 'Quay lại',
        danger: true,
        onConfirm: () => {
          this.callbacks.onNewGame?.();
        },
      });
      return;
    }
    this.callbacks.onNewGame?.();
  }

  private handleContinueRequest(): void {
    if (!this.mainMenu.saveExists) {
      this.notify('Chưa tìm thấy dữ liệu lưu.', 'warning');
      return;
    }
    this.callbacks.onContinueGame?.();
  }

  private async handleSaveGame(): Promise<void> {
    if (!this.callbacks.onSaveGame) {
      this.notify('Chức năng lưu thủ công chưa được gắn kết.', 'warning');
      return;
    }
    const ok = await this.callbacks.onSaveGame();
    if (ok) {
      this.notify('Đã lưu hành trình thành công!', 'success');
    } else {
      this.notify('Không thể lưu dữ liệu. Vui lòng thử lại.', 'error');
    }
  }

  private handleResetSaveRequest(): void {
    this.openConfirm({
      title: 'Cảnh báo: Xóa toàn bộ dữ liệu lưu',
      message:
        'Hành động này sẽ xóa vĩnh viễn nhân vật, tiền Yên, ngư cụ, nhiệm vụ và bộ sưu tập cá đã lưu. Không thể hoàn tác!',
      confirmLabel: 'Xóa vĩnh viễn',
      cancelLabel: 'Giữ lại dữ liệu',
      danger: true,
      onConfirm: () => {
        void (async () => {
          const ok = await this.callbacks.onResetSave?.();
          if (ok) {
            this.notify('Đã đặt lại dữ liệu lưu về mặc định.', 'info');
          }
        })();
      },
    });
  }

  private handleCutLineRequest(): void {
    this.openConfirm({
      title: 'Cắt dây bỏ cá?',
      message: 'Bạn sẽ mất con cá hiện tại nhưng bảo vệ được cần câu và máy câu khỏi gãy hỏng.',
      confirmLabel: 'Cắt dây',
      cancelLabel: 'Tiếp tục kéo',
      danger: true,
      onConfirm: () => {
        this.callbacks.onCutLine?.();
      },
    });
  }

  private handleReturnToMainMenuRequest(): void {
    this.openConfirm({
      title: 'Quay về Menu chính?',
      message: 'Hãy chắc chắn bạn đã lưu trò chơi trước khi thoát ra Menu chính.',
      confirmLabel: 'Về Menu chính',
      cancelLabel: 'Ở lại chơi tiếp',
      onConfirm: () => {
        this.pauseModal.close();
        this.setMode('main_menu');
        this.callbacks.onReturnToMainMenu?.();
      },
    });
  }

  private applySettings(next: GameSettings): void {
    this.settings = { ...next };
    this.callbacks.onSettingsChanged?.({ ...next });
    this.events.emit('audio:settingsChanged', {
      master: next.masterVolume,
      music: next.musicVolume,
      ambient: next.ambientVolume,
      sfx: next.sfxVolume,
      muted: next.muted,
    });
  }

  setCallbacks(callbacks: UIActionCallbacks): void {
    this.callbacks = { ...this.callbacks, ...callbacks };
    this.pauseModal.setSaveEnabled(Boolean(this.callbacks.onSaveGame));
    this.settingsModal.setResetAvailable(Boolean(this.callbacks.onResetSave));
  }

  setSaveSummary(summary: SavePreviewSummary): void {
    this.mainMenu.setSaveSummary(summary);
  }

  setMode(mode: UIMode): void {
    this.mode = mode;
    this.tooltips.hide();
    this.mainMenu.hide();
    this.explorationHud.hide();
    this.fishingHud.hide();

    if (mode === 'main_menu') {
      this.mainMenu.show();
    } else if (mode === 'exploration') {
      this.explorationHud.show();
    } else {
      this.fishingHud.show();
    }
    this.syncPauseState();
  }

  getMode(): UIMode {
    return this.mode;
  }

  updateExplorationHud(patch: Partial<ExplorationHudState>): void {
    this.explorationState = { ...this.explorationState, ...patch };
    this.explorationHud.update(this.explorationState);
  }

  updateFishingTelemetry(telemetry: FishingHudTelemetry): void {
    this.fishingHud.update(telemetry);
  }

  showCatchResult(result: CatchResultViewModel): void {
    this.playUiSfx('menu_open');
    this.catchModal.open(
      result,
      Boolean(this.callbacks.onCatchQuickSell),
      Boolean(this.callbacks.onCatchRelease),
    );
    this.syncPauseState();
  }

  getCatchPreviewCanvas(): HTMLCanvasElement {
    return this.catchModal.getPreviewCanvas();
  }

  setCatch3DPreviewActive(active: boolean): void {
    this.catchModal.setHas3DPreview(active);
  }

  registerPanels(panels: UIPanelRegistration[]): void {
    for (const panel of panels) {
      this.panelRegistry.set(panel.id, panel);
    }
    this.explorationHud.setPanelRegistrations(Array.from(this.panelRegistry.values()));
  }

  openRegisteredPanel(screenId: UIScreenId): void {
    const reg = this.panelRegistry.get(screenId);
    if (!reg || !reg.available) {
      this.notify(
        reg?.unavailableReasonVi ?? 'Tính năng này đang được hoàn thiện.',
        'info',
      );
      return;
    }
    reg.onOpen();
    this.callbacks.onOpenScreen?.(screenId);
  }

  openPauseMenu(): void {
    if (this.mode === 'main_menu') return;
    this.playUiSfx('menu_open');
    this.pauseModal.open();
    this.syncPauseState();
  }

  openSettings(): void {
    this.playUiSfx('menu_open');
    this.settingsModal.open();
    this.syncPauseState();
  }

  openTutorial(): void {
    this.playUiSfx('menu_open');
    this.tutorialModal.open();
    this.syncPauseState();
  }

  private playUiSfx(id: 'menu_open' | 'menu_close' | 'menu_click'): void {
    this.events.emit('audio:playSfx', { id, intensity: 0.7 });
  }

  openConfirm(options: ConfirmDialogOptions): void {
    this.confirmModal.open({
      ...options,
      onConfirm: () => {
        options.onConfirm();
        this.syncPauseState();
      },
      onCancel: () => {
        options.onCancel?.();
        this.syncPauseState();
      },
    });
    this.syncPauseState();
  }

  notify(message: string, level: 'info' | 'success' | 'warning' | 'error' = 'info'): void {
    this.toasts.push(message, level);
  }

  getSettings(): GameSettings {
    return { ...this.settings };
  }

  setSettings(next: Partial<GameSettings>): void {
    const merged: GameSettings = { ...this.settings, ...next };
    this.settingsModal.setSettings(merged);
    this.applySettings(merged);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    for (const off of this.unsubscribers) {
      off();
    }
    this.unsubscribers.length = 0;

    this.tooltips.dispose();
    this.toasts.dispose();
    this.confirmModal.dispose();
    this.mainMenu.dispose();
    this.explorationHud.dispose();
    this.fishingHud.dispose();
    this.catchModal.dispose();
    this.settingsModal.dispose();
    this.pauseModal.dispose();
    this.tutorialModal.dispose();
    this.root.replaceChildren();
  }
}
