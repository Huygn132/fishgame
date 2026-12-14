import type { GameWorldSnapshot, UiBridge } from '@/game/GameCoordinator';
import type { InteractableSpot } from '@/world/BlueHarborWorld';
import type { UIManager } from './UIManager';

export interface GameUiBridgeHooks {
  onInteractSpot?: (spot: InteractableSpot) => void;
  getFps?: () => number | undefined;
}

/**
 * Adapter connecting `GameCoordinator` world snapshots and interaction events
 * directly to `UIManager`.
 */
export function createGameUiBridge(
  ui: UIManager,
  hooks: GameUiBridgeHooks = {},
): UiBridge {
  return {
    updateWorldState(snapshot: GameWorldSnapshot): void {
      if (ui.getMode() === 'main_menu') {
        return;
      }

      const targetMode = snapshot.isFishingMode ? 'fishing' : 'exploration';
      if (ui.getMode() !== targetMode) {
        ui.setMode(targetMode);
      }

      ui.updateExplorationHud({
        locationId: snapshot.locationId,
        timeOfDayHours: snapshot.timeOfDayHours,
        weather: snapshot.weather,
        tide: snapshot.tide,
        windSpeedMps: snapshot.windSpeedMps,
        waterTempC: snapshot.waterTempC,
        canStartFishing: snapshot.fishingZone.inZone,
        fps: ui.getSettings().showFps ? hooks.getFps?.() : undefined,
        interactionPrompt: snapshot.nearestInteractable
          ? {
              visible: true,
              keyLabel: 'E',
              actionText: snapshot.nearestInteractable.labelVi,
              targetId: snapshot.nearestInteractable.id,
              targetType: snapshot.nearestInteractable.type,
            }
          : null,
      });

      if (snapshot.isFishingMode && snapshot.fishingTelemetry) {
        const ft = snapshot.fishingTelemetry;
        ui.updateFishingTelemetry({
          phase: ft.phase,
          castCharge: 0,
          castAngleDeg: 0,
          distanceM: Math.max(0, ft.lureLocalPos.z),
          lureDepthM: Math.max(0, -ft.lureLocalPos.y),
          waterDepthM: snapshot.fishingZone.waterDepthM || 4.5,
          lineTensionRatio: Math.max(0, Math.min(1, ft.lineTension)),
          lineTensionKg: ft.lineTension * 3.5,
          maxSafeTensionKg: 3.5,
          fishStaminaRatio: 1,
          fishDistanceM: ft.fishLocalPos ? Math.max(0, ft.fishLocalPos.z) : 0,
          fishDepthM: ft.fishLocalPos ? Math.max(0, -ft.fishLocalPos.y) : 0,
          dragRatio: 0.45,
          hookWindowRatio: 1,
          lineConditionRatio: 1,
          leaderConditionRatio: 1,
          hasLeader: false,
          rodDurabilityRatio: 1,
          reelDurabilityRatio: 1,
          lureNameVi: 'Đầu Chì Mồi Mềm 3g',
          lureWeightG: 3,
          retrieveSpeed: 0,
          technique: 'steady',
          weather: snapshot.weather,
          tide: snapshot.tide,
          windSpeedMps: snapshot.windSpeedMps,
          timeOfDayHours: snapshot.timeOfDayHours,
        });
      }
    },

    onInteract(spot: InteractableSpot): void {
      if (hooks.onInteractSpot) {
        hooks.onInteractSpot(spot);
        return;
      }

      if (spot.type === 'bench') {
        ui.notify('Bạn ngồi nghỉ trên ghế gỗ ngắm bến cảng xanh yên bình.', 'info');
      } else {
        ui.notify(`${spot.labelVi} — khu vực này sẽ mở khóa đầy đủ giao dịch ở M3!`, 'info');
      }
    },
  };
}
