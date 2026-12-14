import type { EventBus } from '@/core/EventBus';
import type { LocationId } from '@/data/types';
import type { RpgGameStore } from '@/rpg/RpgGameStore';
import type { SaveManager } from '@/save/SaveManager';
import type { InteractableSpot } from '@/world/BlueHarborWorld';
import { AchievementsModal } from './AchievementsModal';
import { CatchPreviewRenderer } from './CatchPreviewRenderer';
import { EncyclopediaModal } from './EncyclopediaModal';
import { EquipmentModal } from './EquipmentModal';
import { FishMarketModal } from './FishMarketModal';
import { InventoryModal } from './InventoryModal';
import { getLevelTitleVi } from './localeVi';
import { NpcDialogueModal } from './NpcDialogueModal';
import { ProfileSkillsModal } from './ProfileSkillsModal';
import { QuestJournalModal } from './QuestJournalModal';
import { ShopModal } from './ShopModal';
import { StatisticsModal } from './StatisticsModal';
import type { CatchResultViewModel, UIScreenId } from './types';
import type { UIManager } from './UIManager';
import { WorldMapModal } from './WorldMapModal';

export interface RpgUiControllerOptions {
  ui: UIManager;
  store: RpgGameStore;
  events: EventBus;
  saveManager?: SaveManager;
  onLocationChanged?: (locationId: LocationId) => void;
  onStoreHydrated?: (newStore: RpgGameStore) => void;
}

/**
 * Connects all 19 mandatory UI screens (including M2-M5 RPG, Shop, Market,
 * Quests, Encyclopedia, World Map, Profile/Skills, Statistics, Achievements)
 * to a live `RpgGameStore` and optional `SaveManager` + 3D Catch Preview.
 */
export class RpgUiController {
  private readonly ui: UIManager;
  private store: RpgGameStore;
  private readonly events: EventBus;
  private readonly saveManager?: SaveManager;
  private readonly onLocationChanged?: (locationId: LocationId) => void;
  private readonly onStoreHydrated?: (newStore: RpgGameStore) => void;

  private readonly catchPreview: CatchPreviewRenderer;
  private inventoryModal!: InventoryModal;
  private equipmentModal!: EquipmentModal;
  private shopModal!: ShopModal;
  private marketModal!: FishMarketModal;
  private questModal!: QuestJournalModal;
  private encyclopediaModal!: EncyclopediaModal;
  private mapModal!: WorldMapModal;
  private profileModal!: ProfileSkillsModal;
  private statsModal!: StatisticsModal;
  private achievementsModal!: AchievementsModal;
  private npcModal!: NpcDialogueModal;

  constructor(options: RpgUiControllerOptions) {
    this.ui = options.ui;
    this.store = options.store;
    this.events = options.events;
    this.saveManager = options.saveManager;
    this.onLocationChanged = options.onLocationChanged;
    this.onStoreHydrated = options.onStoreHydrated;

    this.catchPreview = new CatchPreviewRenderer(this.ui.getCatchPreviewCanvas());
    this.ui.setCallbacks({
      onCatchClosed: () => this.stopCatchPreview(),
    });
    this.mountModals();
    this.registerWithUiManager();
    this.syncHudFromStore();
  }

  setStore(nextStore: RpgGameStore): void {
    if (this.store === nextStore) return;
    this.disposeModalsOnly();
    this.store = nextStore;
    this.mountModals();
    this.syncHudFromStore();
  }

  private disposeModalsOnly(): void {
    for (const modal of [
      this.inventoryModal,
      this.equipmentModal,
      this.shopModal,
      this.marketModal,
      this.questModal,
      this.encyclopediaModal,
      this.mapModal,
      this.profileModal,
      this.statsModal,
      this.achievementsModal,
      this.npcModal,
    ]) {
      modal.dispose();
    }
  }

  private mountModals(): void {
    const root = this.ui.getRootElement();
    const onClose = (): void => {
      this.ui.notifyPauseSync();
    };
    const onStoreChanged = (): void => {
      this.syncHudFromStore();
    };
    const onNotify = (
      msg: string,
      level: 'info' | 'success' | 'warning' | 'error',
    ): void => {
      this.ui.notify(msg, level);
    };
    const onAudioSfx = (id: 'buy' | 'sell' | 'coin' | 'menu_error'): void => {
      this.events.emit('audio:playSfx', { id, intensity: 0.8 });
    };

    this.inventoryModal = new InventoryModal(root, this.store, {
      onStoreChanged,
      onNotify,
      onClose,
    });
    this.equipmentModal = new EquipmentModal(root, this.store, {
      onStoreChanged,
      onNotify,
      onClose,
    });
    this.shopModal = new ShopModal(root, this.store, {
      onStoreChanged,
      onNotify,
      onAudioSfx,
      onClose,
    });
    this.marketModal = new FishMarketModal(root, this.store, {
      onStoreChanged,
      onNotify,
      onAudioSfx,
      onClose,
    });
    this.questModal = new QuestJournalModal(root, this.store, {
      onStoreChanged,
      onNotify,
      onAudioSfx,
      onClose,
    });
    this.encyclopediaModal = new EncyclopediaModal(root, this.store, { onClose });
    this.mapModal = new WorldMapModal(root, this.store, {
      onTravel: (locId) => this.onLocationChanged?.(locId),
      onStoreChanged,
      onNotify,
      onClose,
    });
    this.profileModal = new ProfileSkillsModal(root, this.store, {
      onExportSaveJson: this.saveManager
        ? () => this.saveManager!.exportJson(this.store)
        : undefined,
      onImportSaveJson: this.saveManager
        ? async (json) => {
            const res = await this.saveManager!.importJson(json, {
              eventBus: this.events,
            });
            if (!res.ok || !res.store) {
              return { ok: false, messageVi: res.errorVi ?? 'File JSON không hợp lệ.' };
            }
            this.onStoreHydrated?.(res.store);
            return { ok: true, messageVi: 'Đã nhập và khôi phục dữ liệu lưu thành công!' };
          }
        : undefined,
      onOpenStatistics: () => this.openScreen('statistics'),
      onOpenAchievements: () => this.openScreen('achievements'),
      onNotify,
      onClose,
    });
    this.statsModal = new StatisticsModal(root, this.store, { onClose });
    this.achievementsModal = new AchievementsModal(root, this.store, { onClose });
    this.npcModal = new NpcDialogueModal(root, this.store, {
      onOpenScreen: (screenId, tabHint) => this.openScreen(screenId, tabHint),
      onClose,
    });
  }

  private allModals(): Array<{ isOpen: boolean; close: () => void }> {
    return [
      this.npcModal,
      this.inventoryModal,
      this.equipmentModal,
      this.shopModal,
      this.marketModal,
      this.questModal,
      this.encyclopediaModal,
      this.mapModal,
      this.profileModal,
      this.statsModal,
      this.achievementsModal,
    ];
  }

  private registerWithUiManager(): void {
    this.ui.setExternalModalHandlers({
      isOpen: () => this.allModals().some((m) => m.isOpen),
      closeTop: () => {
        for (const m of this.allModals()) {
          if (m.isOpen) {
            m.close();
            return true;
          }
        }
        return false;
      },
    });

    this.ui.registerPanels([
      {
        id: 'inventory',
        labelVi: 'Túi đồ',
        shortcut: 'I',
        available: true,
        onOpen: () => this.openScreen('inventory'),
      },
      {
        id: 'equipment',
        labelVi: 'Trang bị',
        shortcut: 'C',
        available: true,
        onOpen: () => this.openScreen('equipment'),
      },
      {
        id: 'quest_journal',
        labelVi: 'Nhiệm vụ',
        shortcut: 'J',
        available: true,
        onOpen: () => this.openScreen('quest_journal'),
      },
      {
        id: 'encyclopedia',
        labelVi: 'Bách khoa',
        shortcut: 'B',
        available: true,
        onOpen: () => this.openScreen('encyclopedia'),
      },
      {
        id: 'world_map',
        labelVi: 'Bản đồ',
        shortcut: 'M',
        available: true,
        onOpen: () => this.openScreen('world_map'),
      },
      {
        id: 'profile_skills',
        labelVi: 'Hồ sơ',
        shortcut: 'P',
        available: true,
        onOpen: () => this.openScreen('profile_skills'),
      },
    ]);
  }

  private closeAllModals(): void {
    for (const m of this.allModals()) {
      if (m.isOpen) m.close();
    }
  }

  openScreen(screenId: UIScreenId, tabHint?: string): void {
    this.closeAllModals();
    this.events.emit('audio:playSfx', { id: 'menu_open', intensity: 0.7 });

    switch (screenId) {
      case 'inventory':
        this.inventoryModal.open(tabHint === 'gear' ? 'gear' : 'fish');
        break;
      case 'equipment':
        this.equipmentModal.open();
        break;
      case 'shop':
        this.shopModal.open(tabHint === 'manage' ? 'manage' : 'buy');
        break;
      case 'fish_market':
        this.marketModal.open(tabHint === 'orders' ? 'orders' : 'market');
        break;
      case 'quest_journal':
        this.questModal.open();
        break;
      case 'encyclopedia':
        this.encyclopediaModal.open();
        break;
      case 'world_map':
        this.mapModal.open();
        break;
      case 'profile_skills':
        this.profileModal.open();
        break;
      case 'statistics':
        this.statsModal.open();
        break;
      case 'achievements':
        this.achievementsModal.open();
        break;
      case 'settings':
        this.ui.openSettings();
        break;
      case 'tutorial':
        this.ui.openTutorial();
        break;
      case 'pause':
        this.ui.openPauseMenu();
        break;
      default:
        break;
    }

    this.ui.notifyPauseSync();
  }

  handleInteractSpot(spot: InteractableSpot): void {
    if (spot.type === 'shop') {
      this.npcModal.openForNpc('npc_haruka') || this.openScreen('shop');
      return;
    }
    if (spot.type === 'market') {
      this.npcModal.openForNpc('npc_takahashi') || this.openScreen('fish_market');
      return;
    }
    if (spot.type === 'travel') {
      this.openScreen('world_map');
      return;
    }
    if (spot.type === 'npc') {
      const opened = this.npcModal.openForNpc(spot.id) || this.npcModal.openForNpc('npc_kenji');
      if (opened) {
        this.ui.notifyPauseSync();
      } else {
        this.openScreen('quest_journal');
      }
      return;
    }
    if (spot.type === 'bench') {
      this.ui.notify('Bạn ngồi nghỉ trên ghế gỗ ngắm làn nước trong xanh của Vịnh Seto.', 'info');
    }
  }

  showCatchWith3DPreview(vm: CatchResultViewModel): void {
    const rendered3D = this.catchPreview.showSpecies(vm.speciesId, vm.lengthCm);
    this.ui.setCatch3DPreviewActive(rendered3D);
    this.ui.showCatchResult(vm);
  }

  stopCatchPreview(): void {
    this.catchPreview.stop();
  }

  syncHudFromStore(): void {
    const lv = this.store.progression.getLevel();
    const activeQuests = this.store.quests.getActiveQuests();
    const firstQ = activeQuests[0];
    let questSummary: { questId: string; titleVi: string; progressText: string } | null = null;

    if (firstQ) {
      const firstObj = firstQ.def.objectives[0];
      const cur = firstObj ? (firstQ.state.objectiveProgress[firstObj.id] ?? 0) : 0;
      const target = firstObj?.targetCount ?? 1;
      questSummary = {
        questId: firstQ.def.id,
        titleVi: firstQ.def.titleVi,
        progressText:
          firstQ.state.status === 'completed_unclaimed'
            ? 'Hoàn thành! Mở [J] để nhận thưởng'
            : `${firstObj?.descriptionVi ?? ''}: ${cur}/${target}`,
      };
    }

    this.ui.updateExplorationHud({
      playerLevel: lv,
      expCurrent: this.store.progression.getExp(),
      expRequired: this.store.progression.getExpToNext(),
      titleVi: getLevelTitleVi(lv),
      locationId: this.store.currentLocationId,
      balanceJpy: this.store.wallet.getBalance(),
      activeQuest: questSummary,
    });
  }

  dispose(): void {
    this.catchPreview.dispose();
    this.disposeModalsOnly();
  }
}
