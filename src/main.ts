import { gameEvents } from './core/EventBus';
import type { LocationId } from './core/GameEvents';
import { SceneManager } from './engine/SceneManager';
import type { FishingTelemetry } from './fishing';
import type { GameWorldSnapshot } from './game/GameCoordinator';
import { wireM1App } from './game/M1AppWiring';

declare global {
  interface Window {
    __FISH_GAME_TEST__?: {
      testSeed: number | null;
      getSnapshot: () => GameWorldSnapshot;
      getFishingTelemetry: () => FishingTelemetry;
      getRpgSummary: () => {
        level: number;
        exp: number;
        balanceJpy: number;
        locationId: LocationId;
        fishBagCount: number;
        gearBagCount: number;
        unlockedLocations: LocationId[];
      };
      setTimeOfDay: (hours: number) => void;
      setWeather: (weather: 'sunny' | 'cloudy' | 'rain' | 'fog') => void;
      switchLocation: (locationId: LocationId) => void;
      teleportToSafeSpawn: () => void;
      toggleFishingMode: () => boolean;
      startNewGame: () => void;
      openScreen: (screenId: string) => void;
    };
  }
}

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Missing #game-canvas element');
  }

  const params = new URLSearchParams(window.location.search);
  const rawSeed = params.get('testSeed');
  const testMode = params.get('testMode') === '1';
  const parsedSeed =
    rawSeed !== null && Number.isFinite(Number(rawSeed)) ? Number(rawSeed) : null;

  const sceneManager = new SceneManager({
    canvas,
    events: gameEvents,
  });

  const app = wireM1App(sceneManager, parsedSeed);

  // Expose read-only & deterministic test hooks ONLY when ?testSeed or ?testMode=1 is active
  if (rawSeed !== null || testMode) {
    window.__FISH_GAME_TEST__ = {
      testSeed: parsedSeed,
      getSnapshot: () => app.coordinator.getSnapshot(),
      getFishingTelemetry: () => app.fishingBridge.getFullTelemetry(),
      getRpgSummary: () => {
        const s = app.getStore();
        return {
          level: s.progression.getLevel(),
          exp: s.progression.getExp(),
          balanceJpy: s.wallet.getBalance(),
          locationId: s.currentLocationId,
          fishBagCount: s.inventory.getFishBag().length,
          gearBagCount: s.inventory.getGearBag().length,
          unlockedLocations: s.progression.getUnlockedLocations(),
        };
      },
      setTimeOfDay: (hours) => app.coordinator.environment.setTimeOfDay(hours),
      setWeather: (weather) => app.coordinator.environment.setWeather(weather),
      switchLocation: (locationId) => {
        app.coordinator.switchLocation(locationId);
        app.getStore().currentLocationId = locationId;
        app.rpgUi.syncHudFromStore();
      },
      teleportToSafeSpawn: () => app.coordinator.player.teleportToSafeSpawn(),
      toggleFishingMode: () => app.coordinator.toggleFishingMode(),
      startNewGame: () => {
        app.coordinator.setUiModalOpen(false);
        app.ui.setMode('exploration');
      },
      openScreen: (screenId) => {
        app.rpgUi.openScreen(screenId as Parameters<typeof app.rpgUi.openScreen>[0]);
      },
    };
  }

  sceneManager.start();

  window.addEventListener('beforeunload', () => {
    app.dispose();
    sceneManager.dispose();
  });
}

bootstrap();
