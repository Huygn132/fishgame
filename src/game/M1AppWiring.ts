import { gameEvents } from '../core/EventBus';
import type { LocationId } from '../core/GameEvents';
import { calculateCatchExp, getFishSpeciesById } from '../data';
import type { FishId, FishSpecies } from '../data/types';
import type { SceneManager } from '../engine/SceneManager';
import {
  FishingBridgeController,
  createSeededRng,
  type CatchResult,
  type FishingTelemetry,
} from '../fishing';
import { RpgGameStore } from '../rpg/RpgGameStore';
import { SaveManager } from '../save/SaveManager';
import {
  RpgUiController,
  UIManager,
  createGameUiBridge,
  type FishingHudTelemetry,
  type GameSettings,
} from '../ui';
import { GameCoordinator, type FishingBridge } from './GameCoordinator';

export interface M1AppInstance {
  coordinator: GameCoordinator;
  fishingBridge: FishingBridgeController;
  ui: UIManager;
  rpgUi: RpgUiController;
  saveManager: SaveManager;
  getStore: () => RpgGameStore;
  dispose: () => void;
}

function mapQualityStars(quality: CatchResult['quality']): 1 | 2 | 3 | 4 | 5 {
  switch (quality) {
    case 'trophy':
      return 5;
    case 'fresh':
      return 4;
    default:
      return 3;
  }
}

function mapTelemetryToHud(
  t: FishingTelemetry,
  coordinator: GameCoordinator,
  store: RpgGameStore,
): FishingHudTelemetry {
  const snap = coordinator.getSnapshot();
  const warnings: string[] = [];
  if (t.warnings.lineTension) warnings.push('Cảnh báo căng dây cực độ!');
  if (t.warnings.leaderDamage) warnings.push('Cá đang cắn mòn dây dẫn!');
  if (t.warnings.hookSlip) warnings.push('Dây chùng — giữ căng để tránh tuột lưỡi!');
  if (t.warnings.spoolLow) warnings.push('Sắp hết dây trên máy câu!');
  if (t.warnings.netNeeded) warnings.push('Cá lớn — cần Vợt cá khi đưa lên bờ!');

  const resolvedLoadout = store.equipment.resolveLoadoutDefs(store.inventory);
  const rodInst = store.equipment.getEquippedInstance('rod', store.inventory);
  const reelInst = store.equipment.getEquippedInstance('reel', store.inventory);
  const lineInst = store.equipment.getEquippedInstance('line', store.inventory);
  const leaderInst = store.equipment.getEquippedInstance('leader', store.inventory);
  const netInst = store.equipment.getEquippedInstance('landing_net', store.inventory);

  const ratioOf = (inst: { durability: number; maxDurability: number } | null): number =>
    inst ? Math.max(0, Math.min(1, inst.durability / Math.max(1, inst.maxDurability))) : 1;

  return {
    phase: t.phase,
    castCharge: t.castCharge,
    castAngleDeg: Math.round((t.aimYawRad * 180) / Math.PI),
    distanceM: Math.max(0, t.lurePosition.z),
    lureDepthM: t.lureDepthM,
    waterDepthM: snap.fishingZone.waterDepthM || 4.5,
    lineTensionRatio: t.lineTension,
    lineTensionKg: t.tensionKgf,
    maxSafeTensionKg: Math.max(0.5, t.weakestLinkKg),
    fishStaminaRatio: t.fish ? t.fish.staminaRatio : 1,
    fishDistanceM: t.fish ? t.fish.distanceM : 0,
    fishDepthM: t.fish ? t.fish.depthM : 0,
    dragRatio: t.dragSettingRatio,
    hookWindowRatio: t.phase === 'FishBite' ? Math.max(0, 1 - t.hookWindowProgress) : 1,
    lineConditionRatio: ratioOf(lineInst),
    leaderConditionRatio: leaderInst ? Math.min(ratioOf(leaderInst), t.leaderIntegrity / 100) : 1,
    hasLeader: Boolean(resolvedLoadout.leader && leaderInst && leaderInst.durability > 0),
    rodDurabilityRatio: ratioOf(rodInst),
    reelDurabilityRatio: ratioOf(reelInst),
    lureNameVi: resolvedLoadout.lure?.nameVi ?? 'Đầu Chì Mồi Mềm 3g',
    lureWeightG: resolvedLoadout.lure?.weightG ?? 3,
    retrieveSpeed: t.phase === 'Retrieving' ? 0.65 : 0,
    technique: t.retrieveTechnique === 'none' ? 'steady' : t.retrieveTechnique,
    warningMessageVi: warnings[0],
    requiresNet: t.fish?.requiresNet,
    hasLandingNet: Boolean(resolvedLoadout.landingNet && netInst && netInst.durability > 0),
    weather: snap.weather,
    tide: snap.tide,
    windSpeedMps: snap.windSpeedMps,
    timeOfDayHours: snap.timeOfDayHours,
  };
}

/**
 * Wires SceneManager, GameCoordinator, WorldManager, AudioManager,
 * FishingBridgeController, RpgGameStore, SaveManager, UIManager, and RpgUiController.
 */
export function wireM1App(sceneManager: SceneManager, testSeed: number | null): M1AppInstance {
  const coordinator = new GameCoordinator(sceneManager, gameEvents);
  const saveManager = new SaveManager();
  let store = RpgGameStore.createNewGame({ eventBus: gameEvents });

  const pendingCatches = new Map<string, CatchResult>();
  let uiRef: UIManager | null = null;
  let rpgUiRef: RpgUiController | null = null;

  const fishingBridge = new FishingBridgeController({
    eventBus: gameEvents,
    rng: testSeed !== null ? createSeededRng(testSeed) : undefined,
    onCatchVerified: (result) => {
      pendingCatches.set(result.catchId, result);

      const speciesId = result.speciesId as FishId;
      const sp: FishSpecies | undefined = getFishSpeciesById(speciesId);
      const prevEntry = store.progression.getEncyclopediaEntry(speciesId);
      const isFirstDiscovery = !prevEntry.discovered;
      const isNewRecord = result.weightKg > prevEntry.bestWeightKg;

      const quality =
        result.quality === 'normal' &&
        store.equipment.getFreshnessPreserveFactor(store.inventory) >= 0.9
          ? 'fresh'
          : result.quality;

      const bizLevel = store.progression.getSkill('business').level;
      const quote = store.market.quoteFish(
        {
          uid: result.catchId,
          speciesId,
          weightKg: result.weightKg,
          lengthCm: result.lengthCm,
          quality,
          caughtAt: result.caughtAtMs,
          locationId: result.locationId,
          zoneId: result.spotId,
          sold: false,
        },
        bizLevel,
      );

      const expGained = sp
        ? calculateCatchExp({
            species: sp,
            weightKg: result.weightKg,
            quality,
            isFirstCatch: isFirstDiscovery,
          })
        : 30;

      const vm = {
        catchId: result.catchId,
        speciesId: result.speciesId,
        nameVi: result.speciesNameVi,
        nameJp: sp?.nameJa,
        rarity: result.rarity,
        lengthCm: result.lengthCm,
        weightKg: result.weightKg,
        qualityStars: mapQualityStars(quality),
        estimatedValueJpy: quote.unitPriceJpy,
        expGained,
        isNewRecord,
        isFirstDiscovery,
        canQuickSell: true,
        canRelease: true,
      };

      if (rpgUiRef) {
        rpgUiRef.showCatchWith3DPreview(vm);
      } else {
        uiRef?.showCatchResult(vm);
      }
    },
  });

  const syncTackleAndSkillsToFishing = (): void => {
    const payload = store.equipment.toFishingTackleSetup(store.inventory);
    if (payload.ok && payload.data) {
      fishingBridge.trySwapTackle(payload.data);
    }
    fishingBridge.simulation.updateSkills({
      fishing: store.progression.getSkill('fishing').level,
      casting: store.progression.getSkill('casting').level,
      fighting: store.progression.getSkill('fighting').level,
      equipmentKnowledge: store.progression.getSkill('equipment').level,
    });
  };

  syncTackleAndSkillsToFishing();

  const adjustDrag = (delta: number): void => {
    fishingBridge.adjustDrag(delta);
  };

  const bridgeAdapter: FishingBridge = {
    enterFishingMode: (ctx) => {
      syncTackleAndSkillsToFishing();
      fishingBridge.enterFishingMode(ctx);
    },
    exitFishingMode: () => fishingBridge.exitFishingMode(),
    update: (dt, ctx) => {
      const vis = fishingBridge.update(dt, ctx);
      const full = fishingBridge.getFullTelemetry();
      return {
        ...vis,
        castCharge: full.castCharge,
        speciesId: full.fish?.speciesId,
      };
    },
    handleActionPress: () => {
      if (fishingBridge.simulation.phase === 'Idle') {
        const compat = store.equipment.validateCompatibility(store.inventory);
        if (!compat.canFish) {
          const msg = compat.issues[0]?.messageVi ?? 'Cần trang bị đủ cần, máy, dây và mồi hợp lệ!';
          uiRef?.notify(msg, 'warning');
          return;
        }
        syncTackleAndSkillsToFishing();
      }
      fishingBridge.handleActionPress();
    },
    handleActionRelease: () => fishingBridge.handleActionRelease(),
    setReeling: (active) => fishingBridge.setReeling(active),
    triggerRodAction: (action) => fishingBridge.triggerRodAction(action),
    adjustDrag,
  };
  coordinator.attachFishingBridge(bridgeAdapter);

  const applySettingsToEngines = (settings: GameSettings): void => {
    sceneManager.setShadowQuality(settings.shadowQuality);
    sceneManager.setPixelRatioCap(settings.pixelRatio);
    coordinator.audio.applySettings({
      masterVolume: settings.masterVolume,
      musicVolume: settings.musicVolume,
      ambientVolume: settings.ambientVolume,
      sfxVolume: settings.sfxVolume,
      muted: settings.muted,
    });
    store.settings = { ...settings };
  };

  const commitCatchResolution = (
    catchId: string,
    resolution: 'keep' | 'quick_sell' | 'release',
  ): void => {
    const result = pendingCatches.get(catchId);
    pendingCatches.delete(catchId);

    if (fishingBridge.simulation.phase === 'Success' || fishingBridge.simulation.phase === 'Failed') {
      fishingBridge.simulation.acknowledgeResult();
    }

    if (result) {
      const res = store.processCatch({
        catchId: result.catchId,
        speciesId: result.speciesId as FishId,
        weightKg: result.weightKg,
        lengthCm: result.lengthCm,
        quality: result.quality,
        locationId: result.locationId,
        zoneId: result.spotId,
        caughtAtMs: result.caughtAtMs,
        resolution,
      });

      if (res.ok && res.data?.bagFull) {
        uiRef?.notify('Giỏ cá đã đầy! Hãy bán bớt tại Chợ Cá hoặc nâng cấp Thùng giữ cá.', 'warning');
      }
      syncTackleAndSkillsToFishing();
      rpgUiRef?.syncHudFromStore();
      store.timeOfDayHours = coordinator.environment.getState().timeOfDayHours;
      void saveManager.autosave(store, gameEvents);
    }
  };

  const refreshSaveSummary = async (): Promise<void> => {
    const preview = await saveManager.getSavePreview();
    ui.setSaveSummary(preview);
  };

  const applyStoreState = (nextStore: RpgGameStore, unlockAudio = false): void => {
    store = nextStore;
    rpgUiRef?.setStore(store);
    coordinator.switchLocation(store.currentLocationId);
    coordinator.environment.setTimeOfDay(store.timeOfDayHours);
    syncTackleAndSkillsToFishing();
    rpgUiRef?.syncHudFromStore();
    if (unlockAudio) {
      void coordinator.audio.unlock();
    }
    coordinator.setUiModalOpen(false);
    ui.setMode('exploration');
  };

  const ui = new UIManager({
    events: gameEvents,
    callbacks: {
      onNewGame: () => {
        const fresh = RpgGameStore.createNewGame({ eventBus: gameEvents });
        applyStoreState(fresh, true);
      },
      onContinueGame: () => {
        void (async () => {
          const loaded = await saveManager.loadGame('main', gameEvents);
          if (!loaded.result.ok || !loaded.store) {
            ui.notify(loaded.result.errorVi ?? 'Không tìm thấy dữ liệu lưu.', 'warning');
            return;
          }
          applyStoreState(loaded.store, true);
          if (loaded.result.recoveredFrom && loaded.result.recoveredFrom !== 'main') {
            ui.notify('Đã khôi phục hành trình từ bản sao lưu an toàn.', 'info');
          }
        })();
      },
      onSaveGame: async () => {
        store.currentLocationId = coordinator.worldManager.getActiveLocationId();
        store.timeOfDayHours = coordinator.environment.getState().timeOfDayHours;
        const res = await saveManager.saveGame(store, 'main', gameEvents);
        if (res.ok) {
          await refreshSaveSummary();
        }
        return res.ok;
      },
      onResetSave: async () => {
        const req = saveManager.requestResetConfirmation();
        const res = await saveManager.resetSaveData({ confirmed: true, token: req.token });
        if (res.ok) {
          const fresh = RpgGameStore.createNewGame({ eventBus: gameEvents });
          store = fresh;
          rpgUiRef?.setStore(store);
          coordinator.switchLocation('blue_harbor');
          syncTackleAndSkillsToFishing();
          await refreshSaveSummary();
        }
        return res.ok;
      },
      onPauseChanged: (paused) => {
        coordinator.setUiModalOpen(paused);
        if (!paused) {
          syncTackleAndSkillsToFishing();
        }
      },
      onSettingsChanged: (settings) => {
        applySettingsToEngines(settings);
      },
      onReturnToMainMenu: () => {
        coordinator.exitFishingMode();
        coordinator.setUiModalOpen(true);
        ui.setMode('main_menu');
        void refreshSaveSummary();
      },
      onInteract: () => {
        coordinator.triggerNearestInteraction();
      },
      onStartFishing: () => {
        const compat = store.equipment.validateCompatibility(store.inventory);
        if (!compat.canFish) {
          ui.notify(compat.issues[0]?.messageVi ?? 'Ngư cụ chưa sẵn sàng!', 'warning');
          return;
        }
        syncTackleAndSkillsToFishing();
        coordinator.enterFishingMode();
      },
      onAdjustDrag: (delta) => {
        adjustDrag(delta);
      },
      onHookSet: () => {
        fishingBridge.handleActionPress();
      },
      onCutLine: () => {
        fishingBridge.simulation.cancelOrRetrieveOut();
        if (fishingBridge.simulation.phase === 'Failed') {
          fishingBridge.simulation.acknowledgeResult();
        }
      },
      onCatchKeep: (catchId) => commitCatchResolution(catchId, 'keep'),
      onCatchQuickSell: (catchId) => commitCatchResolution(catchId, 'quick_sell'),
      onCatchRelease: (catchId) => commitCatchResolution(catchId, 'release'),
    },
  });
  uiRef = ui;

  const rpgUi = new RpgUiController({
    ui,
    store,
    events: gameEvents,
    saveManager,
    onLocationChanged: (locationId: LocationId) => {
      coordinator.switchLocation(locationId);
      store.currentLocationId = locationId;
      rpgUi.syncHudFromStore();
      void saveManager.autosave(store, gameEvents);
    },
    onStoreHydrated: (hydratedStore) => {
      applyStoreState(hydratedStore, false);
      void saveManager.saveGame(hydratedStore, 'main', gameEvents).then(() => refreshSaveSummary());
    },
  });
  rpgUiRef = rpgUi;

  // Hook RPG cast / failure telemetry updates
  const unsubCast = gameEvents.on('fishing:cast', () => {
    store.recordCast();
    rpgUi.syncHudFromStore();
  });
  const unsubFail = gameEvents.on('fishing:failed', () => {
    store.recordFailedAttempt();
    syncTackleAndSkillsToFishing();
    rpgUi.syncHudFromStore();
  });

  // Start paused on Main Menu and load Save Preview for Continue button
  coordinator.setUiModalOpen(true);
  applySettingsToEngines(ui.getSettings());
  void refreshSaveSummary();

  let smoothedFps = 60;
  coordinator.attachUiBridge(
    createGameUiBridge(ui, {
      getFps: () => Math.round(smoothedFps),
      onInteractSpot: (spot) => {
        rpgUi.handleInteractSpot(spot);
      },
    }),
  );

  const removeUpdateHook = sceneManager.onUpdate((dt) => {
    if (dt > 0.001) {
      const instantFps = Math.min(240, 1 / dt);
      smoothedFps = smoothedFps * 0.9 + instantFps * 0.1;
    }

    coordinator.update(dt);

    if (coordinator.getSnapshot().isFishingMode) {
      const full = fishingBridge.getFullTelemetry();
      ui.updateFishingTelemetry(mapTelemetryToHud(full, coordinator, store));
    }
  });

  return {
    coordinator,
    fishingBridge,
    ui,
    rpgUi,
    saveManager,
    getStore: () => store,
    dispose: () => {
      unsubCast();
      unsubFail();
      removeUpdateHook();
      rpgUi.dispose();
      ui.dispose();
      coordinator.dispose();
    },
  };
}
